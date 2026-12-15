"""Reproduce the supplied McMaster export without discarding copies or volumes.

Uses the XLSX package directly, so rebuilding needs only Python's standard library.
Publication dates are a chronological filter, never evidence of ownership.
"""
import argparse
from collections import Counter
import csv
from hashlib import sha256
import json
from pathlib import Path
import re
from xml.etree import ElementTree as ET
from zipfile import ZipFile

HEADERS = ['MMS Id', 'Author', 'Title', 'Publisher', 'Publication Date',
           'Location Code', 'Location Name', 'Barcode', 'Description',
           'Permanent Call Number', 'Normalized Call Number']
SOURCE = 'https://library.mcmaster.ca/spaces/archives/russell'
SCOPE = ('Reconstrucción provisional a partir de la exportación de McMaster. '
         'El archivo no incluye las notas de propiedad: una fecha anterior a 1970 '
         'permite incluir la entrada por criterio cronológico, pero no confirma '
         'que ese ejemplar perteneciera personalmente a Russell.')
REASONS = {
    'incluido': 'Fecha o intervalo consignado anterior a 1970; propiedad individual sin verificar.',
    '1970': 'La fecha incluye 1970; el año por sí solo no permite situar el ejemplar antes de su muerte.',
    'posterior': 'La fecha consignada es posterior a 1970.',
    'intervalo': 'El intervalo de publicación alcanza años posteriores a 1970.',
    'abierto': 'La fecha tiene un intervalo abierto o un extremo sin determinar.',
    'sin_fecha': 'No se puede interpretar una fecha o un intervalo suficiente para aplicar el corte.',
}
NS = {'s': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}


def source_rows(path):
    """Return exact stored strings, including blanks and original Excel row numbers."""
    with ZipFile(path) as z:
        shared = [''.join(si.itertext()) for si in ET.fromstring(z.read('xl/sharedStrings.xml'))]
        sheet = ET.fromstring(z.read('xl/worksheets/sheet1.xml'))
        rows = []
        for row in sheet.findall('s:sheetData/s:row', NS):
            values = [''] * len(HEADERS)
            for cell in row.findall('s:c', NS):
                letters = re.match('[A-Z]+', cell.attrib['r'])[0]
                column = 0
                for ch in letters:
                    column = column * 26 + ord(ch) - 64
                assert column <= len(HEADERS), 'Unexpected source column'
                value = cell.find('s:v', NS)
                text = value.text if value is not None and value.text else ''
                if cell.get('t') == 's':
                    text = shared[int(text)]
                elif cell.get('t') == 'inlineStr':
                    text = ''.join(cell.find('s:is', NS).itertext())
                values[column - 1] = text
            rows.append((int(row.attrib['r']), values))
    assert rows[0][1] == HEADERS
    return [(n, dict(zip(HEADERS, values))) for n, values in rows[1:] if any(values)]


def date_status(value):
    """Interpret bounded years and abbreviations; do not guess open series' end dates."""
    text = value.casefold().strip()
    if re.search(r'(?<!\d)\d{5,}(?!\d)', text):
        return 'sin_fecha', []
    years = [int(y) for y in re.findall(r'(?<!\d)(?:1[5-9]|20)\d{2}(?!\d)', text)]
    # 1845-50, 1921-2, 1910-[37]. The end is not a second independent century.
    for match in re.finditer(r'(?<!\d)((?:1[5-9]|20)\d{2})\s*-\s*\[?(\d{1,2})(?!\d)', text):
        start, tail = match.groups()
        end = int(start[:-len(tail)] + tail)
        if end < int(start):
            end += 10 ** len(tail)
        years.append(end)
    # Partial decades/centuries from the catalogue, e.g. 194u or [186-?].
    for match in re.finditer(r'(?<!\d)((?:18|19)\d?)([u?\-]+)', text):
        prefix, unknown = match.groups()
        if len(prefix) == 3 and len(unknown) >= 1 or len(prefix) == 2 and len(unknown) >= 1:
            years.extend([int(prefix.ljust(4, '0')), int(prefix.ljust(4, '9'))])
    if not years:
        return 'sin_fecha', []
    bounds = [min(years), max(years)]
    # MARC 9999 and trailing hyphens describe a continuing/open publication.
    if '9999' in text or re.search(r'\d{4}[?\].\s]*-\s*\]?\.?\s*$', text):
        return 'abierto', bounds
    if bounds[0] > 1970:
        return 'posterior', bounds
    if bounds[1] > 1970:
        return 'intervalo', bounds
    if bounds[1] == 1970:
        return '1970', bounds
    return 'incluido', bounds


def author_name(value):
    # Remove catalogue life dates, not the source field or a person's name.
    name = re.sub(r',?\s*\d{3,4}\s*-\s*\d{0,4}[?.]?', '', value)
    name = re.sub(r',\s*(?:ed|tr|comp)\.?\s*$', '', name).strip(' ,.')
    return name or 'Responsabilidad no indicada en el catálogo'


def build_data(path):
    rows = source_rows(path)
    records, review = [], []
    for row, fields in rows:
        number = row - 1
        mms = fields['MMS Id']
        assert re.fullmatch(r'\d+', mms)
        status, bounds = date_status(fields['Publication Date'])
        author = author_name(fields['Author'])
        title = fields['Title'].rstrip(' /')
        entry = {
            'id': f'RUS-{mms}-R{row:04}', 'mms_id': mms,
            'source_number': number, 'source_row': row,
            'title': title, 'title_source': fields['Title'],
            'author': author, 'author_label': 'Responsabilidad según el catálogo',
            'contributors_source': [fields['Author']],
            'matching_eligible': bool(fields['Author']) and not re.search(r'\b(?:ed|tr|comp|editor|translator|compiler)\.?\s*$', fields['Author']) and not re.match(r'^Russell, Bertrand(?:,|$)', author) and not title.casefold().startswith('principia mathematica'),
            'year': fields['Publication Date'], 'date_bounds': bounds,
            'publisher': fields['Publisher'], 'description': fields['Description'],
            'publication': ' · '.join(x for x in [fields['Publisher'], fields['Publication Date'], fields['Description']] if x),
            'source_fields': fields, 'inclusion_status': status,
            'review_reason': REASONS[status],
            'source_reference': f'McMaster · Fila {row} · MMS {mms}' + (f' · {fields["Description"]}' if fields['Description'] else ''),
            'source_url': f'/pensadores/russell/fuente/{(number-1)//100+1:04}/#fila-{row}',
            'catalog_source': SOURCE,
        }
        (records if status == 'incluido' else review).append(entry)
    assert len(rows) == 3885 and len({r['id'] for r in records+review}) == len(rows)
    return {
        'collection': 'Biblioteca de Bertrand Russell', 'short_name': 'Bertrand Russell',
        'map_label': 'Russell', 'owner_author_names': ['Russell, Bertrand', 'Bertrand Arthur William Russell'],
        'version': '1.0', 'retrieved_at': '2026-12-15', 'source': SOURCE,
        'source_short': 'Bertrand Russell Archives · McMaster University · Exportación del catálogo',
        'scope_note': SCOPE,
        'source_credit': 'Exportación facilitada por Bridget Whittle, Archives and Research Collections, McMaster University Library. El archivo recibido no contiene las notas de propiedad.',
        'counting_note': 'Se conserva cada fila del Excel, incluidos volúmenes y ejemplares con el mismo MMS. Las filas no equivalen a obras únicas. El catálogo principal aplica un filtro de fecha anterior a 1970; el resto se mantiene íntegro en el apartado por revisar.',
        'provenance': {'filename': "Russell's Library.xlsx", 'sheet': "Russell's Library", 'sha256': sha256(path.read_bytes()).hexdigest(),
                       'total_rows': len(rows), 'bibliographic_records': len({f['MMS Id'] for _, f in rows}),
                       'included_rows': len(records), 'review_rows': len(review),
                       'status_counts': dict(Counter(r['inclusion_status'] for r in records+review)),
                       'source_headers': HEADERS},
        'records': records, 'review_records': review,
    }


def build(path, root):
    data = build_data(path)
    target = root/'static/pensadores'
    (target/'catalogo-russell.json').write_text(json.dumps(data, ensure_ascii=False, indent=2)+'\n')
    with (target/'catalogo-russell.csv').open('w', encoding='utf-8-sig', newline='') as f:
        writer = csv.DictWriter(f, fieldnames=['id', 'source_row', 'inclusion_status', 'review_reason']+HEADERS)
        writer.writeheader()
        for r in sorted(data['records']+data['review_records'], key=lambda r:r['source_row']):
            writer.writerow({**{k:r[k] for k in ['id', 'source_row', 'inclusion_status', 'review_reason']}, **r['source_fields']})
    print(json.dumps(data['provenance'], ensure_ascii=False, indent=2))
    return data


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    build(parser.parse_args().source, Path(__file__).resolve().parents[1])
