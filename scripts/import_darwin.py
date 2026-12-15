"""Import every bibliographic block from the user-supplied Darwin Online snapshot.

No web requests, title selection, date cutoffs or deduplication. Repairs only
observed HTML boundaries; the original bytes and a coverage audit are retained.
"""
import argparse
from collections import Counter
import csv
import gzip
from hashlib import sha256
from html.parser import HTMLParser
import json
from pathlib import Path
import re
from urllib.parse import urljoin, urlsplit

SOURCE = 'https://darwin-online.org.uk/Complete_Library_of_Charles_Darwin.html'
SPACE = re.compile(r'\s+')
DATE = re.compile(r'(?<!\d)(?:\[?\??(?:1[4-9]\d{2})(?:s\??)?(?:\s*[-–]\s*(?:1[4-9]\d{2}|\d{2}))?[a-z]?\??\]?|n\.\s*d\.)\s*\.?\s*', re.I)

def clean(value):
    return SPACE.sub(' ', value).strip()

class SnapshotParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.zone = 0
        self.in_p = False
        self.blocks = []
        self.current = []
        self.links = []
        self.anchor = None
        self.em = 0
        self.em_spans = []
        self.em_start = None
        self.full_text = []
        self.source_http_links = []
        self.non_http_links = 0

    def finish_anchor(self):
        if self.anchor:
            self.anchor['end'] = len(''.join(self.current))
            self.anchor['label'] = clean(self.anchor['label'])
            if urlsplit(self.anchor['url']).scheme in ('http', 'https'):
                self.links.append(self.anchor)
            self.anchor = None

    def flush(self):
        self.finish_anchor()
        if clean(''.join(self.current)) or self.links:
            self.blocks.append({'text': ''.join(self.current), 'links': self.links,
                                'em_spans': self.em_spans, 'paragraph': self.in_p})
        self.current, self.links, self.em_spans = [], [], []
        self.anchor, self.em_start, self.em = None, None, 0

    def handle_starttag(self, tag, attributes):
        attrs = dict(attributes)
        if tag == 'hr':
            self.flush()
            self.zone += 1
        if self.zone != 1:
            return
        if tag == 'p':
            self.flush()
            self.in_p = True
        if tag == 'br':
            self.handle_data(' ')
        if tag == 'a':
            self.finish_anchor()
            url = urljoin(SOURCE, attrs.get('href', ''))
            if urlsplit(url).scheme in ('http', 'https'):
                self.source_http_links.append(url)
            else:
                self.non_http_links += 1
            self.anchor = {'url': urljoin(SOURCE, attrs.get('href', '')), 'label': '',
                           'start': len(''.join(self.current))}
        if tag == 'em':
            if not self.em:
                self.em_start = len(''.join(self.current))
            self.em += 1

    def handle_endtag(self, tag):
        if self.zone != 1:
            return
        if tag == 'a':
            self.finish_anchor()
        if tag == 'em' and self.em:
            self.em -= 1
            if not self.em and self.em_start is not None:
                self.em_spans.append((self.em_start, len(''.join(self.current))))
                self.em_start = None
        if tag == 'p':
            self.flush()
            self.in_p = False

    def handle_data(self, value):
        if self.zone == 1:
            self.current.append(value)
            self.full_text.append(value)
            if self.anchor:
                self.anchor['label'] += value


def append_block(target, extra):
    offset = len(target['text']) + 1
    target['text'] += ' ' + extra['text']
    target['links'] += [{**link, 'start': link['start']+offset, 'end': link['end']+offset} for link in extra['links']]
    target['em_spans'] += [(a+offset,b+offset) for a,b in extra['em_spans']]


def parse_snapshot(raw):
    original = raw.decode('utf-8-sig')
    # The source literally has <pBevington, Louisa Sarah. 1879. <em>.
    # Recover its swallowed author/date rather than dropping that work.
    malformed = '<pBevington, Louisa Sarah. 1879. <em>'
    repaired = original.replace(malformed, '<p>Bevington, Louisa Sarah. 1879. <em>')
    parser = SnapshotParser()
    parser.feed(repaired)
    parser.flush()
    if parser.zone != 2:
        raise ValueError('Expected exactly two catalogue delimiters')
    paragraph_count = sum(b['paragraph'] and bool(clean(b['text'])) for b in parser.blocks)
    entries, pending, orphan_entries, continuations = [], None, [], []
    for block in parser.blocks:
        text = clean(block['text'])
        if not text:
            if not entries:
                raise ValueError('Unattached empty link block')
            append_block(entries[-1], block)
            continue
        if not block['paragraph'] and text == '*':
            pending = block
            continue
        # Standalone citations lacking <p> are entries. A review's trailing
        # [Review of ...] and stray link groups belong to the preceding entry.
        starts_citation = bool(re.match(r'^[*\s]*[A-Z][^\n]{0,100}?\b(?:1[4-9]\d{2}|n\.d\.)', text))
        if not block['paragraph'] and not starts_citation:
            if not entries:
                raise ValueError('Unattached catalogue text: '+text)
            append_block(entries[-1], block)
            continuations.append(text)
            continue
        if pending:
            append_block(pending, block)
            pending['paragraph'] = block['paragraph']
            block, pending = pending, None
        entries.append(block)
        if not block['paragraph']:
            orphan_entries.append(text)
    if pending:
        raise ValueError('Unattached annotation mark')
    original_text = clean(''.join(parser.full_text))
    imported_text = clean(' '.join(block['text'] for block in entries))
    # Compare all non-whitespace characters: paragraph and line boundaries
    # have no bibliographic meaning, but no source text may disappear.
    compact = lambda value: re.sub(r'\s+', '', value)
    if compact(original_text) != compact(imported_text):
        raise ValueError('Source text coverage is not complete')
    imported_links = [link['url'] for entry in entries for link in entry['links']]
    if Counter(imported_links) != Counter(parser.source_http_links):
        raise ValueError('Source HTTP link coverage is not complete')
    audit = {'source_http_link_count': len(parser.source_http_links),
             'imported_http_link_count': len(imported_links),
             'non_http_links_not_activated': parser.non_http_links,
             'source_sha256': sha256(raw).hexdigest(), 'source_bytes': len(raw),
             'paragraph_blocks': paragraph_count,
             'source_blocks': len(parser.blocks), 'entry_count': len(entries),
             'recovered_orphan_citations': orphan_entries,
             'attached_continuations': continuations,
             'repaired_malformed_tags': int(malformed in original),
             'complete_text_coverage': True,
             'source_text_sha256': sha256(compact(original_text).encode()).hexdigest(),
             'imported_text_sha256': sha256(compact(imported_text).encode()).hexdigest()}
    return entries, audit


def bibliographic_fields(block):
    text = block['text']
    # Remove only navigation link labels, retaining meaningful linked words.
    remove = []
    for link in block['links']:
        if re.fullmatch(r'(?:\*|Text|Image|PDF|link|Darwin.s abstracts|CUL[-\w.]+|\d{4} PDF|vol\.?\s*\d+\.?|\d+)', link['label'], re.I):
            remove.append((link['start'],link['end']))
    chars = list(text)
    for a,b in remove:
        chars[a:b] = ' '*(b-a)
    bibliography = ''.join(chars)
    date = DATE.search(bibliography)
    # A year in a title or archival note is not enough to infer an author.
    initial = len(bibliography)-len(bibliography.lstrip('* \n\r\t'))
    leading_title = next(((a,b) for a,b in block['em_spans'] if a <= initial+2 and b > initial), None)
    prefix = bibliography[:date.start()].strip() if date else ''
    has_author = bool(date and date.start() < 180 and not leading_title and
                      (re.search(r'\.\s*(?:\([^)]*\)\s*)?\[?\??$',prefix) or ',' in prefix))
    before_date = [(a,b) for a,b in block['em_spans'] if date and a < date.start() and b <= date.start() and len(clean(bibliography[a:b])) > 8]
    if before_date and not leading_title:
        a,b = before_date[0]
        journal = clean(bibliography[a:b]).rstrip('. ')
        institution = clean(bibliography[:a]).lstrip('* ').rstrip('. ')
        return journal, institution or 'Autor no indicado', clean(date.group()).rstrip('. '), False
    if has_author:
        author = clean(bibliography[:date.start()]).lstrip('* ').rstrip('. ')
        year = clean(date.group()).rstrip('. ')
        body_start = date.end()
        body = bibliography[body_start:].lstrip()
        body_start = len(bibliography)-len(body)
    else:
        author = 'Autor no indicado'
        year = ''
        body_start = 0
        body = bibliography.lstrip('* ')
        body_start = len(bibliography)-len(body)
    if leading_title:
        title = clean(bibliography[leading_title[0]:leading_title[1]]).rstrip('. ')
        return title, 'Autor no indicado', clean(date.group()).rstrip('. ') if date else '', False
    spans = [(a,b) for a,b in block['em_spans'] if b > body_start]
    if spans and spans[0][0] <= body_start + 2:
        # A book title italicised in full; retain internal sentence breaks.
        a,b = spans[0]
        following = bibliography[b:].lstrip()
        if following.startswith((',', ';')) or (following and following[0].islower()):
            # Italic species names at the start of an article are not the
            # whole title (e.g. Passiflora laurifolia, or Water lemon).
            next_start = spans[1][0] if len(spans)>1 else len(bibliography)
            prefix = clean(bibliography[body_start:next_start])
            title = prefix.rstrip('. ') if prefix.endswith('.') else clean(body.split('. ',1)[0])
        else:
            title = clean(bibliography[body_start:b]).rstrip('. ')

    else:
        # In articles, the title precedes the italicised journal. If italic
        # words occur inside a title, use its first sentence instead.
        journal_start = spans[0][0] if spans else len(bibliography)
        prefix = clean(bibliography[body_start:journal_start])
        if prefix.endswith('.') and len(prefix) > 5:
            title = prefix.rstrip('. ')
        else:
            end = re.search(r'\.(?=\s+(?:[A-Z\[\d]|$))',body)
            title = clean(body[:end.start()] if end else body).rstrip('. ')
    if not title:
        title = clean(body) or clean(bibliography)
    # These references remain searchable but cannot create weak automatic
    # coincidences using unknown/anonymous attribution or unclear parsing.
    eligible = has_author and not re.search(r'\b(?:Anon|anonymous|various)\b', author, re.I) and len(title) > 8
    return title, author, year, eligible


def build_data(raw, previous):
    entries, audit = parse_snapshot(raw)
    records, seen = [], Counter()
    for number, block in enumerate(entries, 1):
        citation = clean(block['text'])
        fingerprint = sha256(citation.encode()).hexdigest()[:16]
        seen[fingerprint] += 1
        ident = 'DAR-DO-'+fingerprint+(f'-{seen[fingerprint]}' if seen[fingerprint] > 1 else '')
        title,author,year,eligible = bibliographic_fields(block)
        title = re.split(r'\s*\[(?:CUL[- ]|Darwin (?:Library|Pamphlet)|inscribed|signed|Copy not found)', title, maxsplit=1, flags=re.I)[0].rstrip('. ')

        copies = [{'url':a['url'], 'label':a['label'] or 'Consultar recurso'} for a in block['links']]
        records.append({'id':ident, 'source_number':number, 'title':title, 'author':author,
                        'year':year, 'publication':'', 'title_source':title,
                        'source_reference':f'Darwin Online · Entrada {number}',
                        'source_url':f'/pensadores/darwin/fuente/{(number-1)//100+1:04}/#entrada-{number}',
                        'catalog_source':SOURCE, 'matching_eligible':bool(eligible),
                        'citation':citation, 'source_links':copies})
    # Keep the five reviewed recommendation IDs and their existing links.
    # Their identifications are independently corroborated by both catalogues.
    checked = [('DAR-BHL-50199','Lyell, Charles','1830-1833','Principles of geology'),
               ('DAR-BHL-49216','Malthus, Thomas','1826','An essay on the principle of population'),
               ('DAR-BHL-49461','Wallace, Alfred Russel','1869','The Malay Archipelago'),
               ('DAR-BHL-50194','Lamarck, Jean','1830','Philosophie zoologique'),
               ('DAR-BHL-21335','Bates, Henry Walter','1863','The naturalist on the River Amazons')]
    old = {r['id']:r for r in previous['records']}
    mappings = {}
    for ident,author,year,title in checked:
        hits = [r for r in records if author in r['author'] and year == r['year'] and title.casefold() in r['title'].casefold()]
        if len(hits) != 1:
            raise ValueError(f'Expected one reviewed match for {ident}: {[(r["source_number"],r["title"],r["year"]) for r in hits]}')
        record = hits[0]
        mappings[ident] = record['source_number']
        record.update(id=ident, title=old[ident]['title'], author=old[ident]['author'],
                      copies=old[ident]['copies'], bhl_id=old[ident]['bhl_id'],
                      bhl_source_url=old[ident]['source_url'], matching_eligible=True)
    audit['preserved_recommendation_ids'] = mappings
    audit['duplicate_citation_blocks'] = sum(v-1 for v in seen.values())
    headline = re.search(r'more than\s*<strong>([\d,]+)</strong>', raw.decode('utf-8-sig'))
    audit['source_stated_titles'] = int(headline[1].replace(',','')) if headline else None
    return {'collection':'Biblioteca de Charles Darwin', 'short_name':'Charles Darwin',
            'source':SOURCE, 'source_short':'Darwin Online · John van Wyhe',
            'owner_author_names':['Charles Robert Darwin','Darwin, Charles Robert','Darwin, Charles','C. R. Darwin','Darwin, C. R.'],
            'counting_note':'Se conserva cada entrada bibliográfica del archivo, incluidos libros, revistas, artículos, folletos y otros impresos. Las entradas no equivalen a volúmenes físicos ni a obras únicas.',
            'provenance':audit, 'records':records,
            'legacy_bhl':{k:v for k,v in previous.items() if k!='legacy_bhl'}}, audit


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('snapshot',type=Path)
    parser.add_argument('--root',type=Path,default=Path(__file__).resolve().parents[1])
    args = parser.parse_args()
    root = args.root
    path = root/'static/pensadores/catalogo-darwin.json'
    prior = json.loads(path.read_text())
    prior = prior.get('legacy_bhl',prior)
    raw = gzip.decompress(args.snapshot.read_bytes()) if args.snapshot.suffix == '.gz' else args.snapshot.read_bytes()
    data,audit = build_data(raw,prior)
    path.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')
    with (root/'static/pensadores/catalogo-darwin.csv').open('w',encoding='utf-8-sig',newline='') as handle:
        fields = ['id','source_number','title','author','year','source_reference','source_url','catalog_source','citation','source_links']
        writer=csv.DictWriter(handle,fieldnames=fields,extrasaction='ignore',lineterminator='\n');writer.writeheader()
        for record in data['records']:
            writer.writerow({**record,'source_links':json.dumps(record['source_links'],ensure_ascii=False)})
    (root/'sources').mkdir(exist_ok=True)
    (root/'sources/darwin-complete-library.html.gz').write_bytes(gzip.compress(raw,mtime=0))
    (root/'sources/darwin-import-audit.json').write_text(json.dumps(audit,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps({k:v for k,v in audit.items() if k not in ['recovered_orphan_citations','attached_continuations']},ensure_ascii=False,indent=2))

if __name__ == '__main__':
    main()
