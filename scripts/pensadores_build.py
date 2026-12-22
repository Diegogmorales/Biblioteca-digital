"""HTML catalogues and conservative work matching, generated from the source JSON.

New catalogo-<slug>.json files are discovered automatically. They may use the
Spinoza identifications schema or records with title/author/source_url fields.
Add reviewed translated titles to equivalencias.json; generic names never auto-match.
"""
from collections import defaultdict
import csv
import gzip
from hashlib import sha256
from html import escape
from itertools import combinations
import json
from math import cos, sin, pi, log1p
from pathlib import Path
import re
import unicodedata


def norm(value):
    value=value.casefold().replace('æ','ae').replace('œ','oe')
    value=''.join(c for c in unicodedata.normalize('NFD',value) if not unicodedata.combining(c))
    return ' '.join(re.findall(r'\w+',value,flags=re.UNICODE))


def author_key(value):
    return ' '.join(sorted(norm(value).split()))


def specific_title(value):
    title=norm(value)
    # A classical author's collected tragedies or German collected works do not
    # identify an individual work without a reviewed equivalence.
    if re.fullmatch(r'\w+ (?:tragoediae|opera)',title) or re.search(r'\b(?:samtliche|sammtliche|gesammelte) werke\b',title):
        return False
    return bool(title) and not re.match(r'^(opera|obras|obra|epistolae|epistolas|cartas|poesias|poemas|tragedias|tragoediae|comoediae|comedias|commentarii|comentarios|works|letters|biblia|bible)( |$)',title)


def record_url(slug,record_id):
    if not re.fullmatch(r'[a-z0-9-]+',slug) or not re.fullmatch(r'[A-Za-z0-9_-]+',record_id):
        raise ValueError('Unsafe collection or record identifier')
    return f'/pensadores/{slug}/libros/{record_id}/'


def normalize_records(slug,data):
    records=[]
    for raw in data['records']:
        identifications=raw.get('identifications') or [{'title':raw['title'],'author':raw['author'],'source_url':raw['source_url']}]
        variants=[{'title':c['title'],'author':c['author'],'source_url':c['source_url']} for c in identifications]
        records.append({'id':raw['id'],'collection':slug,'key':slug+'/'+raw['id'],
            'title':' / '.join(dict.fromkeys(c['title'] for c in variants)),
            'author':' / '.join(dict.fromkeys(c['author'] for c in variants)),
            'variants':variants,'ambiguous':len(variants)>1,
            'source_url':variants[0]['source_url'],
            'catalog_source':raw.get('catalog_source') or raw.get('inventory_source') or data['source'],
            'digitized_url':raw.get('digitized_url'),
            'publication':raw.get('publication', ''),
            'copies':raw.get('copies', []),
            'source_reference':raw.get('source_reference',''),
            'author_label':raw.get('author_label',''),
            'matching_eligible':raw.get('matching_eligible',True),
            'scope_note':data.get('scope_note',''),
            'source_note':raw.get('source_note',''),
            **({'source_links':raw['source_links']} if raw.get('source_links') else {}),
            'url':record_url(slug,raw['id']),
            'source_label':raw.get('source_label') or ('ATSS · ILIESI–CNR' if 'identifications' in raw else data.get('source_short','MONLOE · Universidad de Tours') if slug=='montaigne' else data.get('source_short','Catálogo de la fuente'))})
    return records


def load_collections(root):
    result=[]
    identities_path=root/'static/pensadores/propietarios.json'
    identities=json.loads(identities_path.read_text()).get('libraries',{}) if identities_path.exists() else {}
    files = list((root/'static/pensadores').glob('catalogo-*.json'))
    popper = root/'sources/catalogo-popper.json.gz'
    if popper.exists():
        files.append(popper)
    for path in sorted(files, key=lambda item: item.name):
        data = read_catalogue(path)
        slug = path.name.removeprefix('catalogo-').split('.', 1)[0]
        name=data.get('short_name') or data['collection'].removeprefix('Biblioteca de ')
        identity=identities.get(slug,{})
        result.append({'id':slug,'name':name,'map_label':identity.get('label') or data.get('map_label') or name.split()[-1],
            'owner_author_names':[name]+identity.get('aliases',[])+data.get('owner_author_names',[]),
            'title':data['collection'],'source':data['source'],'scope_note':data.get('scope_note',''),'records':normalize_records(slug,data)})
    return result


def read_catalogue(path):
    if path.suffix == '.gz':
        with gzip.open(path, 'rt', encoding='utf-8') as stream:
            return json.load(stream)
    return json.loads(path.read_text())


def popper_assets(root, dist):
    path = root/'sources/catalogo-popper.json.gz'
    if not path.exists():
        return
    data = read_catalogue(path)
    target = dist/'static/pensadores'
    fields = ('id', 'source_number', 'title', 'title_source', 'author', 'subject',
              'year', 'year_sort', 'publication', 'material', 'status', 'status_code')
    compact = {'records': [{field: r[field] for field in fields} for r in data['records']]}
    for filename, payload in (('popper-ui.json', compact), ('catalogo-popper.json', data)):
        (target/filename).write_text(json.dumps(payload, ensure_ascii=False, separators=(',', ':'))+'\n')
    with (target/'catalogo-popper.csv').open('w', newline='', encoding='utf-8-sig') as stream:
        fields = ('id', 'title_source', 'author', 'year', 'publication', 'classification',
                  'status', 'material', 'source_reference', 'source_url')
        writer = csv.DictWriter(stream, fieldnames=fields)
        writer.writeheader()
        for record in data['records']:
            writer.writerow({field: csv_literal(record[field]) for field in fields})
    bundles = defaultdict(dict)
    for page in (dist/'pensadores/popper/libros').glob('*/index.html'):
        identifier = page.parent.name
        bucket = format(int(identifier.removeprefix('POP-AC')) % 128, '02x')
        bundles[bucket][identifier] = page.read_text()
    bundle_dir = target/'popper-fichas'
    bundle_dir.mkdir()
    for bucket, pages in bundles.items():
        (bundle_dir/f'{bucket}.json').write_text(json.dumps(pages, ensure_ascii=False, separators=(',', ':'))+'\n')
    with (dist/'.assetsignore').open('a') as stream:
        stream.write('/pensadores/popper/libros/*/index.html\n')


def csv_literal(value):
    return "'"+value if isinstance(value, str) and value.startswith(('=', '+', '-', '@')) else value


def is_owner_author(collection, author):
    identities={author_key(name) for name in collection.get('owner_author_names',[collection.get('name','')]) if name}
    # Explicit separators only: a surname or a mention in a book title never
    # establishes owner identity. Coauthored works can contain an owner too.
    names=[author]+re.split(r'\s*(?:;| / )\s*',author)
    return any(author_key(name) in identities for name in names if name)


def find_matches(collections,equivalences):
    rules=equivalences.get('works',[])
    aliases={}
    for rule in rules:
        for title in rule['titles']:
            for author in rule['authors']:
                key=(norm(title),author_key(author))
                if key in aliases and aliases[key]['id']!=rule['id']:raise ValueError('Conflicting work aliases')
                aliases[key]=rule
    all_records={r['key']:r for c in collections for r in c['records']}
    for rule in rules:
        for key in rule.get('references',[]):
            if key not in all_records:raise ValueError('Missing reviewed reference: '+key)
            r=all_records[key]
            if not any(aliases.get((norm(v['title']),author_key(v['author']))) is rule for v in r['variants']):
                raise ValueError('Reviewed reference does not match its aliases: '+key)
    groups={}
    for c in collections:
        for r in c['records']:
            # Several candidate identifications are not asserted to be one work.
            if r['ambiguous'] or not r.get('matching_eligible', True):continue
            v=r['variants'][0];title=norm(v['title']);author=author_key(v['author'])
            rule=aliases.get((title,author))
            if is_owner_author(c,v['author']) or (rule and is_owner_author(c,rule['author'])):continue
            if rule:
                key='reviewed:'+rule['id'];display_title=rule['title'];display_author=rule['author'];kind='reviewed'
            else:
                if not specific_title(title) or not author or any(t in norm(v['author']) for t in ('atribucion','indicado','varios autores','anonymous','anonimo')):continue
                key='exact:'+title+'|'+author;display_title=v['title'];display_author=v['author'];kind='exact'
            if key not in groups:
                groups[key]={'id':rule['id'] if rule else 'titulo-'+sha256(key.encode()).hexdigest()[:12],
                    'title':display_title,'author':display_author,'kind':kind,'members':[]}
            if r['key'] not in [x['key'] for x in groups[key]['members']]:groups[key]['members'].append(r)
    matches=[]
    for g in groups.values():
        g['libraries']=sorted(set(r['collection'] for r in g['members']))
        if len(g['libraries'])>=2:matches.append(g)
    return sorted(matches,key=lambda w:(norm(w['title']),norm(w['author'])))


def catalogue_badges(matches, collections):
    names = {c['id']: c['name'] for c in collections}
    badges = defaultdict(list)
    for work in matches:
        provisional = ', '.join(names[slug] for slug in sorted({
            member['collection'] for member in work['members'] if member.get('scope_note')
        }))
        note = ' · Presencia provisional: '+escape(provisional) if provisional else ''
        for member in work['members']:
            others = ', '.join(names[slug] for slug in work['libraries'] if slug != member['collection'])
            badges[member['key']].append(f'<a class="coincidence-badge" href="/pensadores/coincidencias/?obra={escape(work["id"])}">También en {escape(others)}{note}</a>')
    return {key: ''.join(items) for key, items in badges.items()}


def readable_catalog(collection,badges):
    parts=['<div class="readable-catalog">']
    for r in collection['records']:
        parts.append(f'<article class="readable-entry" id="{escape(r["id"])}"><h3><a href="{r["url"]}">{escape(r["title"])}</a></h3><p>{escape(r["author"])}</p>')
        reference=(' · '+escape(r['source_reference'])) if r.get('source_reference') else ''
        parts.append(f'<p class="catalog-source">Fuente: <a href="{escape(r["source_url"],quote=True)}" target="_blank" rel="noopener">{escape(r["source_label"])}</a>{reference}</p>')
        parts.append(badges.get(r['key'],'')+'</article>')
    parts.append('</div>');return ''.join(parts)


def layout(title,body,extra_head='',scripts=''):
    return f'''<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#153e35"><title>{escape(title)} · Un rincón del universo</title><link rel="stylesheet" href="/static/pensadores/coleccion.css"><link rel="stylesheet" href="/static/pensadores/coincidencias.css">{extra_head}</head><body><header class="top"><div class="wrap"><a class="brand" href="/pensadores/">Un rincón del universo<small>BIBLIOTECAS DE PENSADORES</small></a><nav class="collection-nav" aria-label="Navegación"><a href="/pensadores/">Todas las bibliotecas</a><a href="/pensadores/coincidencias/">Mapa de coincidencias</a></nav></div></header>{body}<footer class="foot"><div class="wrap"><p>Un proyecto de Diego Morales Rosillo</p><a href="/pensadores/">Todas las bibliotecas</a></div></footer>{scripts}</body></html>'''


def detail_page(r,collection,badges):
    links=''.join(f'<a href="{escape(v["source_url"],quote=True)}" target="_blank" rel="noopener">{escape(r["source_label"])}{": "+escape(v["title"]) if len(r["variants"])>1 else ""}</a>' for v in r['variants'])
    links+=''.join(f'<a href="{escape(link["url"],quote=True)}" target="_blank" rel="noopener">{escape(link["label"])}</a>' for link in r.get('source_links', []))
    note=''
    if r['ambiguous']:note='<p>La fuente vincula esta entrada con varias obras o identificaciones. Consultá sus fichas para conocer el detalle.</p>'
    if r['id']=='MON-063':note='<p>La fuente documenta la cubierta conservada de un libro de cuentas.</p>'
    if r['id']=='MON-091':note='<p>La fuente documenta un fragmento de portada con la firma de Montaigne.</p>'
    if r.get('source_note'):note+='<p>'+escape(r['source_note'])+'</p>'
    source='<p>Fuente que documenta esta entrada en la biblioteca: '+escape(r['source_label'])+'.</p>'
    if r.get('scope_note'):
        source='<p>Fuente de esta entrada: '+escape(r['source_label'])+'.</p><p>'+escape(r['scope_note'])+'</p>'
    if r.get('source_reference'):source+='<p>'+escape(r['source_reference'])+'.</p>'
    if r.get('publication'):source+='<p>'+escape(r['publication'])+'</p>'
    copies=[]
    for copy in r.get('copies', []):
        label=' · '.join(part for part in (copy['kind'], copy['volume'], copy['institution']) if part)
        copies.append(f'<a href="{escape(copy["url"], quote=True)}" target="_blank" rel="noopener">{escape(label)}</a>')
    digital_copies = '<h2>Digitalizaciones vinculadas</h2><div class="downloads">'+''.join(copies)+'</div>' if copies else ''
    related=badges.get(r['key'],'')
    if related:related='<aside class="record-coincidences"><h2>Esta obra en otras bibliotecas</h2>'+related+'</aside>'
    author_label = f'<p class="eyebrow">{escape(r["author_label"])}</p>' if r.get('author_label') else ''
    body=f'''<main class="wrap standalone-record"><p class="breadcrumb"><a href="/pensadores/{collection['id']}/">{escape(collection['title'])}</a> · <a href="/pensadores/{collection['id']}/catalogo/">Catálogo HTML</a></p><article><p class="eyebrow">Entrada documentada</p><h1>{escape(r['title'])}</h1>{author_label}<p class="record-author">{escape(r['author'])}</p><section class="record-source"><h2>Fuente</h2>{source}{note}<div class="downloads">{links}<a href="{escape(r['catalog_source'],quote=True)}" target="_blank" rel="noopener">Consultar catálogo de la fuente</a></div>{digital_copies}</section>{related}</article></main>'''
    return layout(r['title'],body)


def library_pairs(matches):
    pairs={}
    for work in matches:
        for a,b in combinations(sorted(set(work['libraries'])),2):
            pairs.setdefault((a,b),[]).append(work['id'])
    return [{'id':a+'--'+b,'libraries':[a,b],'count':len(ids),'work_ids':ids}
            for (a,b),ids in sorted(pairs.items(),key=lambda item:(-len(item[1]),item[0]))]


def map_svg(matches,collections):
    pairs=library_pairs(matches);count=len(collections)
    positions={c['id']:(500+360*cos(-pi/2+2*pi*i/max(1,count)),310+245*sin(-pi/2+2*pi*i/max(1,count))) for i,c in enumerate(collections)}
    names={c['id']:c['name'] for c in collections}
    maximum=max((pair['count'] for pair in pairs),default=1)
    parts=['<svg class="coincidence-map library-network" viewBox="0 0 1000 620" role="group" aria-labelledby="map-title map-desc"><title id="map-title">Conexiones entre todas las bibliotecas</title><desc id="map-desc">Cada nodo es una biblioteca y cada línea representa obras compartidas. El listado de cruces muestra los recuentos completos y permite consultar los libros.</desc>']
    for pair in pairs:
        a,b=pair['libraries'];x1,y1=positions[a];x2,y2=positions[b]
        title=f'{names[a]} y {names[b]}: {pair["count"]} obras compartidas'
        width=1.5+4.5*log1p(pair['count'])/log1p(maximum)
        parts.append(f'<a class="network-connection" href="?par={a},{b}#obras" data-pair="{a},{b}" aria-label="{escape(title,quote=True)}"><title>{escape(title)}</title><path class="network-edge" style="stroke-width:{width:.2f}" d="M{x1:.1f},{y1:.1f} Q500,310 {x2:.1f},{y2:.1f}"/><path class="network-edge-hit" d="M{x1:.1f},{y1:.1f} Q500,310 {x2:.1f},{y2:.1f}"/></a>')
    for c in collections:
        x,y=positions[c['id']];total=sum(c['id'] in work['libraries'] for work in matches)
        parts.append(f'<a href="?biblioteca={c["id"]}" data-library="{c["id"]}" class="network-node" aria-label="{escape(c["name"],quote=True)}: {total} obras compartidas"><title>{escape(c["name"])}</title><rect x="{x-80:.1f}" y="{y-30:.1f}" width="160" height="60" rx="12"/><text class="network-label" x="{x:.1f}" y="{y-3:.1f}" text-anchor="middle">{escape(c.get("map_label",c["name"]))}</text><text class="network-total" x="{x:.1f}" y="{y+18:.1f}" text-anchor="middle">{total} obras</text></a>')
    parts.append('</svg>');return ''.join(parts)


def pair_cards(matches,collections):
    names={c['id']:c['name'] for c in collections};parts=[]
    for pair in library_pairs(matches):
        a,b=pair['libraries'];count=pair['count']
        parts.append(f'<a class="pair-card" href="?par={a},{b}#obras" data-pair="{a},{b}"><span>{escape(names[a])}<br>{escape(names[b])}</span><strong>{count}<small>{"obra compartida" if count==1 else "obras compartidas"}</small></strong></a>')
    return ''.join(parts)


def work_cards(matches,collections):
    names={c['id']:c['name'] for c in collections};parts=[]
    for w in matches:
        kind='Equivalencia revisada' if w['kind']=='reviewed' else 'Título y autor coincidentes'
        parts.append(f'<article class="shared-work" id="obra-{w["id"]}" data-work="{w["id"]}"><div><p class="eyebrow">{len(w["libraries"])} bibliotecas · {kind}</p><h2>{escape(w["title"])}</h2><p>{escape(w["author"])}</p></div><ul>')
        for slug in w['libraries']:
            rows=[r for r in w['members'] if r['collection']==slug]
            provisional=' · presencia provisional' if any(r.get('scope_note') for r in rows) else ''
            parts.append(f'<li><strong>{escape(names[slug])}{provisional}</strong>')
            for r in rows:parts.append(f'<a href="{r["url"]}">{escape(r["title"])}</a>')
            parts.append('</li>')
        parts.append('</ul></article>')
    return ''.join(parts)


def hayek_source_pages(root, dist):
    """Publish bounded transcriptions, not the private email or original attachment."""
    path = root / 'static/pensadores/catalogo-hayek.json'
    if not path.exists():
        return
    data = json.loads(path.read_text())
    # Keep original fields in the download, but avoid sending them twice to the
    # interactive shelves. This compact view is generated from the same records.
    fields = ('id', 'source_number', 'title', 'author', 'title_source', 'year',
              'material', 'call_number', 'barcode', 'source_reference', 'source_url')
    interactive = {'source': data['source'], 'records': [
        {key: record[key] for key in fields} for record in data['records']]}
    (dist / 'static/pensadores/catalogo-hayek-ui.json').write_text(
        json.dumps(interactive, ensure_ascii=False, separators=(',', ':')) + '\n')
    groups = defaultdict(list)
    for r in data['records']:
        groups[(r['source_row'] - 2) // 100 + 1].append(r)
    last = max(groups)
    for page, records in sorted(groups.items()):
        navigation = '<nav class="source-pager" aria-label="Páginas del listado">'
        if page > 1:
            navigation += f'<a href="/pensadores/hayek/fuente/{page-1:04}/">Página anterior</a>'
        navigation += f'<span>Página {page} de {last}</span>'
        if page < last:
            navigation += f'<a href="/pensadores/hayek/fuente/{page+1:04}/">Página siguiente</a>'
        navigation += '</nav>'
        provenance = data['provenance']
        parts = [f'''<main class="wrap html-catalog"><p class="breadcrumb"><a href="/pensadores/hayek/">Biblioteca de Hayek</a> · <a href="/pensadores/hayek/catalogo/">Catálogo HTML</a></p><div class="source-intro"><p class="eyebrow">Transcripción de la fuente recibida</p><h1>Listado de Salzburgo</h1><p>Los siguientes datos transcriben las filas incluidas de <em>{escape(provenance['filename'])}</em>, hoja <em>{escape(provenance['sheet'])}</em>, facilitado por la Universitätsbibliothek Salzburg y recibido el 11 de diciembre de 2026. Esta página pertenece a nuestra reconstrucción; no es una página institucional.</p><p>La biblioteca confirmó que las filas marcadas no habían pertenecido a Hayek y que las restantes proceden de su propiedad. De las 6.816 filas, excluimos las 19 marcadas; aquí se transcriben únicamente los 6.797 ejemplares incluidos. Las filas conservan su número original, por lo que hay saltos.</p><p>Se mantienen los once campos del archivo sin completar los vacíos. «Autor / Impressum» es un campo combinado de responsabilidad y publicación, no una verificación independiente de autoría.</p><p>SHA-256 del archivo recibido: <code>{escape(provenance['sha256'])}</code></p><div class="downloads"><a href="{escape(data['source'], quote=True)}" target="_blank" rel="noopener">Colección en UBsearch</a><a href="/static/pensadores/catalogo-hayek.json" download>Datos y campos originales · JSON</a><a href="/static/pensadores/catalogo-hayek.csv" download>Datos y campos originales · CSV</a></div></div>''', navigation]
        for r in records:
            values = ''.join(f'<dt>{escape(key)}</dt><dd>{escape(value) if value else "<span class=source-empty>No consignado</span>"}</dd>' for key, value in r['source_fields'].items())
            parts.append(f'<article class="source-record" id="fila-{r["source_row"]}"><p class="eyebrow">Fila original {r["source_row"]} · {escape(r["id"])}</p><h2>{escape(r["title"])}</h2><dl>{values}</dl><a href="/pensadores/hayek/libros/{r["id"]}/">Ver ficha del ejemplar</a></article>')
        parts.extend([navigation, '</main>'])
        target = dist / f'pensadores/hayek/fuente/{page:04}/index.html'
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(layout('Listado de Salzburgo · Hayek', ''.join(parts), extra_head='<link rel="stylesheet" href="/static/pensadores/hayek.css">'))


def mises_source_pages(root, dist):
    path = root / 'static/pensadores/catalogo-mises.json'
    if not path.exists():
        return
    data = json.loads(path.read_text())
    all_records = sorted(data['records'] + data['review_records'], key=lambda r: r['source_number'])
    compact_fields = ('id', 'source_number', 'title', 'author', 'author_label', 'title_source', 'year', 'material', 'source_reference', 'source_url')
    compact = {'source': data['source'], 'records': [{k:r[k] for k in compact_fields} for r in data['records']]}
    (dist / 'static/pensadores/mises-ui.json').write_text(json.dumps(compact, ensure_ascii=False, separators=(',', ':')) + '\n')
    groups = defaultdict(list)
    for r in all_records:
        groups[(r['source_number'] - 1) // 100 + 1].append(r)
    labels = {'TY':'Tipo RIS', 'T1':'Título completo', 'AU':'Personas y entidades', 'Y1':'Fecha', 'ID':'Identificador', 'PB':'Editorial', 'CY':'Lugar', 'KW':'Materias y otras etiquetas', 'ET':'Edición', 'N1':'Notas', 'N2':'Resumen', 'T3':'Serie', 'SN':'ISBN / ISSN', 'ER':'Fin de registro'}
    for number, records in sorted(groups.items()):
        nav = '<nav class="source-pager" aria-label="Páginas de la fuente">'
        if number > 1:
            nav += f'<a href="/pensadores/mises/fuente/{number-1:04}/">Página anterior</a>'
        nav += f'<span>Página {number} de {max(groups)}</span>'
        if number < max(groups):
            nav += f'<a href="/pensadores/mises/fuente/{number+1:04}/">Página siguiente</a>'
        nav += '</nav>'
        parts = [f'''<main class="wrap html-catalog"><p class="breadcrumb"><a href="/pensadores/mises/">Biblioteca de Mises</a> · <a href="/pensadores/mises/por-revisar/">Registros por revisar</a></p><div class="source-intro"><p class="eyebrow">Transcripción de la exportación recibida</p><h1>Registros de Hillsdale</h1><p>Transcribimos los campos del archivo <em>{escape(data['provenance']['filename'])}</em>, facilitado por el personal de Mossey Library para la ubicación <em>Mises Library</em>, recibido el 11 de diciembre de 2026. Esta página es parte de nuestra reconstrucción; no es una página institucional.</p><p>La exportación contiene 2.268 registros bibliográficos distintos. La reconstrucción principal incluye 2.261; siete con fechas posteriores a 1973 se conservan por revisar, sin afirmar que esas ediciones pertenecieran a Mises. Un registro bibliográfico puede describir varios ejemplares o volúmenes y mencionar otras colecciones.</p><p>AU no distingue siempre autores, editores, traductores y otras personas relacionadas. Conservamos las entradas repetidas del RIS. La inclusión en el conjunto procede del filtro por ubicación comunicado por la biblioteca, no de la presencia de una etiqueta KW.</p><p>SHA-256 del archivo recibido: <code>{escape(data['provenance']['sha256'])}</code></p><div class="downloads"><a href="{escape(data['source'],quote=True)}" target="_blank" rel="noopener">Colecciones de Mossey Library</a><a href="/static/pensadores/fuente-mises.ris" download>Descargar RIS original · 2.268 registros</a><a href="/static/pensadores/catalogo-mises.json" download>Catálogo y revisión · JSON</a></div></div>''', nav]
        for r in records:
            values = ''.join(f'<dt>{escape(k)} · {escape(labels.get(k,k))}</dt><dd>'+('<br>'.join(escape(v) for v in vs) if any(vs) else '<span class="source-empty">Sin valor</span>')+'</dd>' for k,vs in r['source_fields'].items())
            status = '<p class="review-note">Por revisar: '+escape(r['review_reason'])+'</p>' if r['inclusion_status'] == 'por_revisar' else '<p>Incluido en la reconstrucción por su asignación a la ubicación Mises Library.</p>'
            dest = '/pensadores/mises/por-revisar/#'+r['id'] if r['inclusion_status'] == 'por_revisar' else record_url('mises',r['id'])
            parts.append(f'<article class="source-record" id="registro-{r["alma_id"]}"><p class="eyebrow">Entrada RIS {r["source_number"]} · {escape(r["alma_id"])}</p><h2>{escape(r["title"])}</h2>{status}<dl>{values}</dl><a href="{dest}">Ver ficha o estado del registro</a></article>')
        parts.extend([nav,'</main>'])
        target = dist / f'pensadores/mises/fuente/{number:04}/index.html'
        target.parent.mkdir(parents=True,exist_ok=True)
        target.write_text(layout('Fuente RIS · Mises', ''.join(parts), extra_head='<link rel="stylesheet" href="/static/pensadores/hayek.css"><link rel="stylesheet" href="/static/pensadores/mises.css">'))
    body = '<main class="wrap html-catalog"><p class="breadcrumb"><a href="/pensadores/mises/">Volver a la biblioteca de Mises</a></p><p class="eyebrow">Fuera de la reconstrucción principal</p><h1>Siete registros por revisar</h1><p>Estos registros están en la exportación institucional, pero su fecha RIS es posterior a 1973. Se conservan para revisión sin incorporarlos a los estantes, las recomendaciones o las coincidencias. No se decide aquí si la fecha es un error, una descripción compartida o una incorporación posterior.</p>'
    for r in data['review_records']:
        body += f'<article class="source-record" id="{r["id"]}"><p class="eyebrow">{escape(r["year"])} · {escape(r["alma_id"])}</p><h2>{escape(r["title"])}</h2><p>{escape(r["author"])}</p><p>{escape(r["review_reason"])}</p><a href="{escape(r["source_url"],quote=True)}">Consultar registro RIS transcrito</a></article>'
    body += '</main>'
    target = dist / 'pensadores/mises/por-revisar/index.html'; target.parent.mkdir(parents=True,exist_ok=True)
    target.write_text(layout('Registros por revisar · Mises', body, extra_head='<link rel="stylesheet" href="/static/pensadores/hayek.css"><link rel="stylesheet" href="/static/pensadores/mises.css">'))


def russell_source_pages(root, dist):
    path = root/'static/pensadores/catalogo-russell.json'
    if not path.exists():
        return
    data = json.loads(path.read_text())
    rows = sorted(data['records']+data['review_records'], key=lambda r:r['source_row'])
    fields = ('id','source_number','title','author','year','title_source','publication','contributors_source')
    compact = {'records':[{**{k:r[k] for k in fields}, 'year_sort':r['date_bounds'][0]} for r in data['records']]}
    (dist/'static/pensadores/russell-ui.json').write_text(json.dumps(compact,ensure_ascii=False,separators=(',',':'))+'\n')
    intro = '<p>'+escape(data['scope_note'])+'</p>'
    downloads = '<div class="downloads"><a href="/static/pensadores/catalogo-russell.json" download>Exportación completa y clasificación · JSON</a><a href="/static/pensadores/catalogo-russell.csv" download>Las 3.885 filas y sus once campos · CSV</a></div>'
    groups = defaultdict(list)
    for r in rows:
        groups[(r['source_number']-1)//100+1].append(r)
    for page, records in sorted(groups.items()):
        nav = '<nav class="source-pager" aria-label="Páginas del archivo">'
        if page > 1:
            nav += f'<a href="/pensadores/russell/fuente/{page-1:04}/">Página anterior</a>'
        nav += f'<span>Página {page} de {len(groups)}</span>'
        if page < len(groups):
            nav += f'<a href="/pensadores/russell/fuente/{page+1:04}/">Página siguiente</a>'
        nav += '</nav>'
        parts = ['<main class="wrap html-catalog"><p class="breadcrumb"><a href="/pensadores/russell/">Biblioteca de Russell</a> · <a href="/pensadores/russell/por-revisar/">Entradas por revisar</a></p><p class="eyebrow">Transcripción de la exportación recibida</p><h1>El archivo de McMaster</h1><p>'+escape(data['source_credit'])+'</p>'+intro+'<p>Se transcriben las 3.885 filas de la hoja <em>Russell’s Library</em> y sus once campos originales, incluidos los vacíos. Esta transcripción forma parte de nuestro proyecto; no es una página institucional.</p><p>SHA-256 del archivo recibido: <code>'+data['provenance']['sha256']+'</code></p>'+downloads, nav]
        for r in records:
            values = ''.join('<dt>'+escape(k)+'</dt><dd>'+(escape(v) if v else '<span class="source-empty">No consignado</span>')+'</dd>' for k,v in r['source_fields'].items())
            parts.append(f'<article class="source-record" id="fila-{r["source_row"]}"><p class="eyebrow">Fila {r["source_row"]} · MMS {r["mms_id"]}</p><h2>{escape(r["title"])}</h2><p>{escape(r["review_reason"])}</p><dl>{values}</dl><a href="{record_url("russell",r["id"])}">Ver ficha y criterio de inclusión</a></article>')
        parts.extend([nav,'</main>'])
        target = dist/f'pensadores/russell/fuente/{page:04}/index.html'
        target.parent.mkdir(parents=True,exist_ok=True)
        target.write_text(layout('Archivo de McMaster · Russell',''.join(parts),extra_head='<link rel="stylesheet" href="/static/pensadores/hayek.css">'))
    collection = {'id':'russell','title':data['collection']}
    normalized = normalize_records('russell',data|{'records':data['review_records']})
    parts = ['<main class="wrap html-catalog"><p class="breadcrumb"><a href="/pensadores/russell/">Volver a la biblioteca de Russell</a></p><p class="eyebrow">Fuera de la reconstrucción principal</p><h1>295 entradas por revisar</h1><p>Conservamos aquí las fechas de 1970, posteriores, los intervalos que atraviesan el corte y las fechas abiertas o insuficientes. Estas entradas no se suman a los estantes ni a las coincidencias. No se interpreta una fecha abierta como prueba de una adquisición posterior.</p>'+intro+downloads]
    for r, normalized_r in zip(data['review_records'],normalized):
        parts.append(f'<article class="source-record" id="{r["id"]}"><p class="eyebrow">Fila {r["source_row"]} · {escape(r["year"] or "Sin fecha")}</p><h2><a href="{normalized_r["url"]}">{escape(r["title"])}</a></h2><p>{escape(r["author"])}</p><p>{escape(r["review_reason"])}</p><a href="{escape(r["source_url"],quote=True)}">Consultar los once campos originales</a></article>')
        html = detail_page(normalized_r,collection,{})
        html = html.replace('<p class="eyebrow">Entrada documentada</p>','<p class="eyebrow">Entrada por revisar · Fuera del catálogo principal</p><p>'+escape(r['review_reason'])+'</p>')
        target = dist/(normalized_r['url'].lstrip('/')+'index.html')
        target.parent.mkdir(parents=True,exist_ok=True)
        target.write_text(html)
    parts.append('</main>')
    target = dist/'pensadores/russell/por-revisar/index.html'
    target.parent.mkdir(parents=True,exist_ok=True)
    target.write_text(layout('Entradas por revisar · Russell',''.join(parts),extra_head='<link rel="stylesheet" href="/static/pensadores/hayek.css">'))
    # Keep every pre-rendered page and URL, using the same serving strategy as
    # Darwin. Group by original row, including the review appendix's fichas.
    bundles = defaultdict(dict)
    for r in rows:
        page = dist/(record_url('russell',r['id']).lstrip('/')+'index.html')
        bucket = f'{(r["source_row"]-2)//100+1:04}'
        bundles[bucket][r['id']] = page.read_text()
    target = dist/'static/pensadores/russell-fichas'
    target.mkdir(parents=True,exist_ok=True)
    for bucket, pages in bundles.items():
        (target/f'{bucket}.json').write_text(json.dumps(pages,ensure_ascii=False,separators=(',',':'))+'\n')
    with (dist/'.assetsignore').open('a') as stream:
        stream.write('/pensadores/russell/libros/*/index.html\n')


def hawking_source_pages(root, dist):
    path=root/'static/pensadores/catalogo-hawking.json'
    if not path.exists():return
    data=json.loads(path.read_text())
    fields=('id','source_number','title','title_source','author','contributors_source','year','material','publication')
    (dist/'static/pensadores/hawking-ui.json').write_text(json.dumps({'records':[{k:r[k] for k in fields} for r in data['records']]},ensure_ascii=False,separators=(',',':'))+'\n')
    download='<div class="downloads"><a href="/static/pensadores/catalogo-hawking.json" download>Catálogo y revisión de los 841 objetos · JSON</a><a href="/static/pensadores/fuente-hawking.json.gz" download>Instantánea original de los 841 objetos · JSON comprimido</a></div>'
    last=(len(data['records'])+99)//100
    for offset in range(0,len(data['records']),100):
        number=offset//100+1
        nav='<nav class="source-pager" aria-label="Páginas de la fuente">'
        if number>1:nav+=f'<a href="/pensadores/hawking/fuente/{number-1:04}/">Página anterior</a>'
        nav+=f'<span>Página {number} de {last}</span>'
        if number<last:nav+=f'<a href="/pensadores/hawking/fuente/{number+1:04}/">Página siguiente</a>'
        nav+='</nav>'
        parts=['<main class="wrap html-catalog"><p class="breadcrumb"><a href="/pensadores/hawking/">Biblioteca de Hawking</a></p><p class="eyebrow">Fuente de la reconstrucción</p><h1>Los registros del museo</h1><p>'+escape(data['source_credit'])+'</p><p>Transcripción de los datos bibliográficos de la exportación oficial del 9 de abril de 2025, descargada el 15 de diciembre de 2026. Esta página forma parte de nuestro proyecto. Cada entrada enlaza al registro institucional.</p><p>'+escape(data['counting_note'])+'</p>'+download,nav]
        for r in data['records'][offset:offset+100]:
            makers='; '.join(r['contributors_source']) or 'No consignado'
            parts.append(f'<article class="source-record" id="{r["id"]}"><p class="eyebrow">{escape(r["object_number"])} · {escape(r["material"])}</p><h2>{escape(r["title"])}</h2><dl><dt>Título de la ficha del museo</dt><dd>{escape(r["museum_title"])}</dd><dt>Descripción bibliográfica original</dt><dd>{escape(r["title_source"])}</dd><dt>Campo maker original</dt><dd>{escape(makers)}</dd><dt>Tipo original</dt><dd>{escape(r["material_source"])}</dd><dt>Fecha consignada</dt><dd>{escape(r["year"] or "No consignada")}</dd></dl><div class="downloads"><a href="{escape(r["source_url"],quote=True)}" target="_blank" rel="noopener">Ficha en Science Museum Group</a><a href="{record_url("hawking",r["id"])}">Ver ficha en nuestra biblioteca</a></div></article>')
        parts.extend([nav,'</main>'])
        target=dist/f'pensadores/hawking/fuente/{number:04}/index.html'
        target.parent.mkdir(parents=True,exist_ok=True)
        target.write_text(layout('Fuente · Biblioteca de Hawking',''.join(parts),extra_head='<link rel="stylesheet" href="/static/pensadores/hayek.css">'))
    bundles=defaultdict(dict)
    for r in data['records']:
        bucket=format(int(r['museum_id'][2:])%16,'x')
        page=dist/(record_url('hawking',r['id']).lstrip('/')+'index.html')
        bundles[bucket][r['id']]=page.read_text()
    target=dist/'static/pensadores/hawking-fichas';target.mkdir(parents=True,exist_ok=True)
    for bucket,pages in bundles.items():
        (target/f'{bucket}.json').write_text(json.dumps(pages,ensure_ascii=False,separators=(',',':'))+'\n')
    with (dist/'.assetsignore').open('a') as f:f.write('/pensadores/hawking/libros/*/index.html\n')


def darwin_source_pages(root, dist):
    path = root / 'static/pensadores/catalogo-darwin.json'
    if not path.exists():
        return
    data = json.loads(path.read_text())
    if 'legacy_bhl' not in data:
        return
    records = data['records']
    ui_fields = ('id','source_number','title','title_source','author','year')
    (dist/'static/pensadores/darwin-ui.json').write_text(json.dumps({'records':[{k:r.get(k,'') for k in ui_fields} for r in records]},ensure_ascii=False,separators=(',',':'))+'\n')
    last = (len(records)+99)//100
    for offset in range(0, len(records), 100):
        number = offset//100+1
        nav = '<nav class="source-pager" aria-label="Páginas de la fuente">'
        if number > 1:
            nav += f'<a href="/pensadores/darwin/fuente/{number-1:04}/">Página anterior</a>'
        nav += f'<span>Página {number} de {last}</span>'
        if number < last:
            nav += f'<a href="/pensadores/darwin/fuente/{number+1:04}/">Página siguiente</a>'
        nav += '</nav>'
        parts = [f'<main class="wrap html-catalog"><p class="breadcrumb"><a href="/pensadores/darwin/">Biblioteca de Darwin</a></p><p class="eyebrow">Transcripción de la fuente</p><h1>El catálogo de Darwin Online</h1><p>Conservamos la referencia completa y los enlaces del archivo de <em>The Complete Library of Charles Darwin</em>, editado por John van Wyhe. Esta página forma parte de nuestra reconstrucción.</p><p><a href="{escape(data["source"],quote=True)}" target="_blank" rel="noopener">Consultar Darwin Online</a></p>', nav]
        for r in records[offset:offset+100]:
            links = ''.join(f'<a href="{escape(link["url"],quote=True)}" target="_blank" rel="noopener">{escape(link["label"])}</a>' for link in r['source_links'])
            parts.append(f'<article class="source-record" id="entrada-{r["source_number"]}"><p class="eyebrow">Entrada {r["source_number"]}</p><h2>{escape(r["title"])}</h2><p>{escape(r["citation"])}</p><div class="downloads">{links}</div><p><a href="{record_url("darwin",r["id"])}">Ver ficha</a></p></article>')
        parts.extend([nav,'</main>'])
        target = dist/f'pensadores/darwin/fuente/{number:04}/index.html'
        target.parent.mkdir(parents=True,exist_ok=True)
        target.write_text(layout('Fuente · Darwin Online',''.join(parts),extra_head='<link rel="stylesheet" href="/static/pensadores/hayek.css">'))
    # Preserve every old BHL URL, without counting the digitised subset twice.
    legacy = data['legacy_bhl']
    old_collection = {'id':'darwin','name':'Charles Darwin','title':data['collection']}
    old_records = normalize_records('darwin',legacy)
    existing = {r['id'] for r in records}
    for r in old_records:
        if r['id'] in existing:
            continue
        target = dist/(r['url'].lstrip('/')+'index.html')
        target.parent.mkdir(parents=True,exist_ok=True)
        page = detail_page(r,old_collection,{})
        page = page.replace('<p class="eyebrow">Entrada documentada</p>','<p class="eyebrow">Archivo de la selección digitalizada de BHL</p><p>Esta ficha conserva el enlace de la primera selección de BHL. <a href="/pensadores/darwin/">Explorar el catálogo completo de Darwin Online</a>.</p>')
        target.write_text(page)
    body = '<main class="wrap html-catalog"><p class="breadcrumb"><a href="/pensadores/darwin/">Volver a la biblioteca de Darwin</a></p><h1>La selección digitalizada de BHL</h1><p>Conservamos las 317 fichas anteriores y sus digitalizaciones como recurso complementario. No se suman al recuento del catálogo completo ni se cuentan como una segunda presencia en las coincidencias.</p>'+readable_catalog(old_collection|{'records':old_records},{})+'</main>'
    target = dist/'pensadores/darwin/bhl/index.html'
    target.parent.mkdir(parents=True,exist_ok=True)
    target.write_text(layout('Selección digitalizada · BHL',body))
    # Keep all standalone HTML pages for offline use and validation. Group
    # their identical contents for production delivery so the complete
    # library fits the existing 20,000-static-assets hosting allowance.
    bundles = defaultdict(dict)
    for page in (dist/'pensadores/darwin/libros').glob('*/index.html'):
        ident = page.parent.name
        bucket = ident[7:9] if ident.startswith('DAR-DO-') else 'bhl'
        bundles[bucket][ident] = page.read_text()
    target = dist/'static/pensadores/darwin-fichas'
    target.mkdir(parents=True,exist_ok=True)
    for bucket, pages in bundles.items():
        (target/f'{bucket}.json').write_text(json.dumps(pages,ensure_ascii=False,separators=(',',':'))+'\n')
    (dist/'.assetsignore').write_text('/pensadores/darwin/libros/*/index.html\n')



def build(root,dist):
    collections=load_collections(root)
    equivalences=json.loads((root/'static/pensadores/equivalencias.json').read_text())
    matches=find_matches(collections,equivalences)
    badges=catalogue_badges(matches,collections)
    payload={'collections':[{k:c[k] for k in ('id','name','title','map_label')} for c in collections],'works':matches,'matching_policy':{'exclude_owner_authored':True}}
    encoded=json.dumps(payload,ensure_ascii=False).replace('</','<\\/')
    (dist/'static/pensadores/coincidencias.json').write_text(json.dumps(payload,ensure_ascii=False,indent=2)+'\n')
    data_script='<script id="coincidences-data" type="application/json">'+encoded+'</script>'
    for c in collections:
        page=dist/f'pensadores/{c["id"]}/index.html'
        if not page.exists():
            page.parent.mkdir(parents=True,exist_ok=True)
            page.write_text(layout(c['title'],f'<main class="wrap html-catalog"><h1>{escape(c["title"])}</h1><p>Catálogo documentado con acceso a sus fuentes.</p><!-- COINCIDENCE_SUMMARY --><div id="books"><!-- CATALOG_HTML --></div></main>'))
        html=page.read_text()
        html=html.replace('<!-- CATALOG_HTML -->',readable_catalog(c,badges))
        total=len([w for w in matches if c['id'] in w['libraries']])
        summary=f'<a class="coincidence-summary" href="/pensadores/coincidencias/?biblioteca={c["id"]}">{total} '+('obra compartida' if total==1 else 'obras compartidas')+' con otras bibliotecas · Ver mapa</a>'
        html=html.replace('<!-- COINCIDENCE_SUMMARY -->',summary)
        html=html.replace('<!-- COINCIDENCES_DATA -->',data_script.replace('id="coincidences-data"','id="coincidences-data" data-library="'+c['id']+'"')+'<script src="/static/pensadores/coincidencias-ui.js"></script>')
        page.write_text(html)
        catalog=dist/f'pensadores/{c["id"]}/catalogo/index.html';catalog.parent.mkdir(parents=True,exist_ok=True)
        scope='<p>'+escape(c['scope_note'])+'</p>' if c.get('scope_note') else ''
        catalog.write_text(layout('Catálogo · '+c['title'],f'<main class="wrap html-catalog"><p class="breadcrumb"><a href="/pensadores/{c["id"]}/">Volver a los estantes</a></p><p class="eyebrow">{escape(c["name"])}</p><h1>Catálogo documentado</h1><p>{len(c["records"])} entradas con sus fuentes. Esta lista puede leerse sin JavaScript.</p>'+scope+readable_catalog(c,badges)+'</main>'))
        for r in c['records']:
            target=dist/(r['url'].lstrip('/')+'index.html');target.parent.mkdir(parents=True,exist_ok=True);target.write_text(detail_page(r,c,badges))
    portal=dist/'pensadores/index.html'
    teaser=f'<section class="wrap connections-teaser"><div><p class="eyebrow">Cruzar las bibliotecas</p><h2>¿Qué libros compartían?</h2><p>{len(matches)} obras conectan las bibliotecas disponibles. Explorá el mapa y seguí cada coincidencia hasta sus fuentes.</p></div><a class="button" href="/pensadores/coincidencias/">Explorar coincidencias</a></section>'
    portal.write_text(portal.read_text().replace('<!-- MATCH_TEASER -->',teaser))
    map_page=dist/'pensadores/coincidencias/index.html';map_page.parent.mkdir(parents=True,exist_ok=True)
    options=''.join(f'<option value="{c["id"]}">{escape(c["name"])}</option>' for c in collections)
    minimum=''.join(f'<option value="{i}">{i} o más bibliotecas</option>' for i in range(2,max(2,len(collections))+1))
    body=f'''<section class="hero"><div class="wrap"><p class="eyebrow">Bibliotecas de pensadores</p><h1>Bibliotecas que<br><em>se encuentran.</em></h1><p class="intro">Cada biblioteca tiene su lugar en el mapa. Elegí una conexión para descubrir qué libros comparten, o buscá una obra y seguí sus fuentes.</p></div></section><main class="wrap matches-page"><div class="map-controls" data-js-control hidden><label>Buscá una obra o autor<input id="match-search" type="search" placeholder="Título o autor…"></label><label>Biblioteca<select id="match-library" aria-label="Biblioteca"><option value="">Todas las bibliotecas</option>{options}</select></label><label>Presencia de la obra<select id="match-minimum" aria-label="Presencia de la obra">{minimum}</select></label></div><div class="map-overview-heading"><p class="map-summary" id="match-count" aria-live="polite">{len(matches)} obras compartidas · {len(library_pairs(matches))} cruces entre bibliotecas</p><button type="button" class="random" id="reset-map" data-js-control hidden>Quitar filtros</button></div><div class="map-container" id="map">{map_svg(matches,collections)}</div><p class="map-caption" id="map-caption">Cada nodo es una biblioteca. Las líneas reúnen todas sus obras compartidas; su grosor indica la cantidad. Elegí una conexión o consultá sus recuentos debajo. Las obras del propio dueño se conservan en su catálogo y quedan fuera de estas coincidencias.</p><details class="pair-directory"><summary id="pairs-summary">Ver los {len(library_pairs(matches))} cruces y sus recuentos</summary><div class="pair-grid" id="library-pairs">{pair_cards(matches,collections)}</div></details><section class="work-explorer" id="obras" aria-labelledby="works-heading"><div class="works-heading"><div><p class="eyebrow">El detalle de las conexiones</p><h2 id="works-heading">Obras compartidas</h2><p id="selection-description">Explorá las obras que conectan más bibliotecas y consultá sus fichas.</p></div><button type="button" class="text-btn" id="clear-pair" data-js-control hidden>Quitar cruce seleccionado</button></div><p id="work-range" class="work-range" data-js-control hidden></p><div id="shared-works">{work_cards(sorted(matches,key=lambda w:(-len(w['libraries']),norm(w['title']))),collections)}</div><p id="no-matches" class="map-empty" hidden>No hay obras compartidas con estos filtros. Probá otra búsqueda o quitá el cruce seleccionado.</p><nav class="pagination work-pagination" id="work-pagination" aria-label="Páginas de obras compartidas" data-js-control hidden><button type="button" id="works-prev">Anterior</button><span id="works-page"></span><button type="button" id="works-next">Siguiente</button></nav></section><section class="match-method"><h2>Cómo encontramos las coincidencias</h2><p>Comparamos títulos y autores, normalizando mayúsculas, acentos y puntuación. Las equivalencias entre idiomas se incorporan cuando fueron revisadas contra las fuentes. Marcamos cada cruce como «Equivalencia revisada» o «Título y autor coincidentes».</p><p>Una obra escrita por el dueño de una biblioteca no cuenta como coincidencia desde esa biblioteca. Por ejemplo, <em>La riqueza de las naciones</em> permanece en el catálogo de Smith, pero aquí conecta a las otras bibliotecas que la tenían. Comparamos nombres completos y variantes identificadas, no solo apellidos. Si una obra queda en menos de dos bibliotecas tras aplicar este criterio, deja de aparecer como coincidencia.</p><p>Un mismo autor o un título genérico como «Obras», «Cartas» o «Tragedias» no bastan para unir registros automáticamente. Varias entradas de una misma biblioteca cuentan como una sola presencia. Las identificaciones alternativas y las responsabilidades múltiples sin diferenciar quedan fuera del cruce automático.</p><p>El mapa incluye todas las conexiones que corresponden a los filtros. Una obra presente en tres bibliotecas se cuenta una vez como obra y conecta cada par de esas bibliotecas; por eso los recuentos de los cruces no se suman para obtener el total de obras. Las cifras de cada cruce son exactas para el catálogo actual; el grosor de las líneas es orientativo.</p><p>El mapa se recalcula al incorporar nuevas bibliotecas. No es una lista exhaustiva de todas las obras en común: puede haber equivalencias todavía sin revisar. Las ediciones, traducciones y ejemplares pueden ser distintos.</p></section></main>'''
    provisional_notes=''.join('<p><strong>'+escape(c['name'])+':</strong> '+escape(c['scope_note'])+' Sus coincidencias indican una presencia provisional en el conjunto seleccionado.</p>' for c in collections if c.get('scope_note'))
    body=body.replace('<section class="match-method"><h2>Cómo encontramos las coincidencias</h2>','<section class="match-method"><h2>Cómo encontramos las coincidencias</h2>'+provisional_notes)
    if provisional_notes:
        body=body.replace('<p class="map-caption"','<p class="map-caption">La presencia de Russell es provisional: el archivo de McMaster no incluye notas de propiedad. <a href="/pensadores/russell/#fuentes">Consultar el alcance</a>.</p><p class="map-caption"',1)
    map_page.write_text(layout('Mapa de coincidencias',body,extra_head='<link rel="stylesheet" href="/static/pensadores/red-bibliotecas.css">',scripts=data_script+'<script src="/static/pensadores/coincidencias-map.js"></script>'))
    hayek_source_pages(root, dist)
    mises_source_pages(root, dist)
    darwin_source_pages(root, dist)
    russell_source_pages(root, dist)
    hawking_source_pages(root, dist)
    popper_assets(root, dist)
    print(f'Catálogos HTML: {sum(len(c["records"]) for c in collections)} fichas; {len(matches)} obras compartidas')
    return collections,matches
