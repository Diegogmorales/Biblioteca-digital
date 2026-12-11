"""Import Salzburg's item export, respecting its ownership exclusion marks.

Usage: python scripts/import_hayek.py /path/Standort_Hayek-Bibliothek.xlsx
The input stays private; only bibliographic facts and an exclusion audit are written.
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

NS = {'m': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
HEADERS = ['Strichcode', 'Titel', 'Typ', 'Autor / Impressum', 'Exemplar-Signatur',
           'Signatur', 'Beschreibung', 'Jahr', 'Band', 'Materialart', 'Kurztitel']
SOURCE = 'https://ubsearch.sbg.ac.at/primo-explore/collectionDiscovery?vid=USB&inst=USB&collectionId=81311699750003341'


def read_export(path):
    with ZipFile(path) as z:
        strings = [''.join(t.text or '' for t in s.findall('.//m:t', NS))
                   for s in ET.fromstring(z.read('xl/sharedStrings.xml'))]
        styles = ET.fromstring(z.read('xl/styles.xml'))
        fills = list(styles.find('m:fills', NS))
        xfs = list(styles.find('m:cellXfs', NS))
        # The supplied workbook has exactly one non-header marking: its pale
        # accent2 fill. The accompanying email identifies those rows as exclusions.
        marked_fills = {i for i, fill in enumerate(fills)
                        if fill.find('m:patternFill/m:fgColor', NS) is not None
                        and fill.find('m:patternFill/m:fgColor', NS).get('theme') == '5'}
        marked_styles = {str(i) for i, xf in enumerate(xfs)
                         if int(xf.get('fillId', '0')) in marked_fills}
        assert marked_fills and marked_styles, 'Ownership marks missing; review the original workbook'
        sheet = ET.fromstring(z.read('xl/worksheets/sheet1.xml'))
        assert not sheet.findall('m:conditionalFormatting', NS), 'Review conditional marks'
        rows = []
        for row in sheet.findall('m:sheetData/m:row', NS):
            values = {chr(65+i): '' for i in range(11)}
            populated_styles = set()
            for cell in row:
                column = re.sub(r'\d', '', cell.get('r'))
                value = cell.find('m:v', NS)
                value = value.text or '' if value is not None else ''
                if cell.get('t') == 's' and value:
                    value = strings[int(value)]
                elif cell.get('t') == 'inlineStr':
                    value = ''.join(t.text or '' for t in cell.findall('.//m:t', NS))
                values[column] = value
                if value:
                    populated_styles.add(cell.get('s', '0'))
            if int(row.get('r')) == 1:
                assert list(values.values()) == HEADERS, 'Unexpected source columns'
                continue
            marked = bool(populated_styles & marked_styles)
            assert not marked or populated_styles <= marked_styles, 'Partially marked row; review ownership'
            rows.append({'row': int(row.get('r')), 'excluded': marked, 'values': values})
        return rows


def author_and_imprint(text):
    match = re.match(r'^(.*?)\s*\((.*)\)$', text)
    author, imprint = match.groups() if match else (text, '')
    author = author.strip()
    canonical = {'Spinoza, Benedictus <<de>>': 'Baruch Spinoza',
                 'Von Mises, Ludwig': 'Ludwig von Mises',
                 'Smith, Adam': 'Adam Smith', 'Ferguson, Adam': 'Adam Ferguson',
                 'Hume, David': 'David Hume', 'Darwin, Charles': 'Charles Darwin',
                 'Abbott, Edwin Abbott': 'Edwin A. Abbott',
                 'Mill, John Stuart': 'John Stuart Mill',
                 'Bacon, Francis': 'Francis Bacon',
                 'Wittgenstein, Ludwig': 'Ludwig Wittgenstein'}
    return canonical.get(author, author) or 'Autor no indicado en el listado', author, imprint


def build(path, root):
    rows = read_export(path)
    assert len(rows) == 6816
    assert len({r['values']['A'] for r in rows}) == len(rows)
    excluded = [r for r in rows if r['excluded']]
    assert len(excluded) == 19, 'Changed exclusion count; review before importing'
    records = []
    for r in rows:
        if r['excluded']:
            continue
        v = r['values']; author, heading, imprint = author_and_imprint(v['D'])
        number = r['row']; barcode = v['A']
        identifier = 'HAY-' + re.sub(r'[^A-Za-z0-9_-]', '', barcode)
        source_page = (number - 2) // 100 + 1
        records.append({
            'id': identifier, 'source_number': number - 1, 'source_row': number,
            'barcode': barcode, 'title': v['K'], 'title_source': v['B'],
            'author': author, 'author_source': heading, 'author_imprint_source': v['D'],
            'imprint_source': imprint, 'year': v['H'], 'volume': v['I'],
            'description': v['G'], 'item_call_number': v['E'], 'call_number': v['F'],
            'material_source': v['J'], 'type_source': v['C'],
            'material': 'Publicación periódica' if v['C'].startswith('Zeitschrift') else 'Libro',
            'source_reference': f'Listado de Salzburgo · Fila {number} · Signatura {v["E"] or v["F"]} · Código {barcode}',
            'source_url': f'/pensadores/hayek/fuente/{source_page:04}/#fila-{number}',
            'catalog_source': SOURCE,
            'source_fields': {key: v[chr(65+i)] for i, key in enumerate(HEADERS)},
        })
    assert len(records) == 6797
    assert len({r['id'] for r in records}) == len(records)
    metadata = {
        'collection': 'Biblioteca de Friedrich Hayek', 'short_name': 'Friedrich Hayek',
        'version': '1.0', 'retrieved_at': '2026-12-11', 'source': SOURCE,
        'source_short': 'Universitätsbibliothek Salzburg · Listado de ejemplares',
        'source_credit': 'Listado Standort_Hayek-Bibliothek.xlsx, facilitado por la Universitätsbibliothek Salzburg. La biblioteca aclaró que las filas marcadas no pertenecieron a Hayek y que las restantes proceden de su propiedad.',
        'counting_note': '6.816 filas de ejemplares menos 19 marcadas como ajenas a Hayek: 6.797 registros incluidos. Se conservan ejemplares, volúmenes y publicaciones periódicas separados. No es una cuenta de obras diferentes ni una reconstrucción de todos los libros que tuvo.',
        'display_note': 'Los títulos breves proceden de Kurztitel; Titel y los once campos originales se conservan en cada registro. Autor / Impressum se separa en encabezamiento de responsabilidad e imprenta. Solo algunos nombres se normalizan; no se infieren autores, idiomas o materias ausentes. La atribución de propiedad procede de la aclaración de Salzburgo, no de una búsqueda temática.',
        'provenance': {'filename': path.name, 'sheet': 'Physical items export',
                       'sha256': sha256(path.read_bytes()).hexdigest(), 'total_rows': len(rows),
                       'excluded_count': len(excluded), 'included_count': len(records),
                       'excluded_source_rows': [r['row'] for r in excluded]},
        'material_counts': dict(Counter(r['material'] for r in records)), 'records': records,
    }
    out = root / 'static/pensadores'
    (out / 'catalogo-hayek.json').write_text(json.dumps(metadata, ensure_ascii=False, indent=2) + '\n')
    fields = [k for k in records[0] if k != 'source_fields'] + HEADERS
    with (out / 'catalogo-hayek.csv').open('w', encoding='utf-8-sig', newline='') as stream:
        writer = csv.DictWriter(stream, fieldnames=fields)
        writer.writeheader()
        for record in records:
            writer.writerow({**{k: v for k, v in record.items() if k != 'source_fields'}, **record['source_fields']})
    audit = {'source': metadata['provenance'], 'criterion': metadata['source_credit'],
             'excluded_records': [{'source_row': r['row'], 'barcode': r['values']['A'],
                                    'title': r['values']['K'], 'reason': 'Marcado por Salzburgo: no perteneció a Hayek'} for r in excluded]}
    target = root / 'sources/hayek-exclusion-audit.json'; target.parent.mkdir(exist_ok=True)
    target.write_text(json.dumps(audit, ensure_ascii=False, indent=2) + '\n')
    print(f'Hayek: {len(rows)} filas, {len(excluded)} excluidas, {len(records)} incluidas; {metadata["material_counts"]}')
    return metadata


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    args = parser.parse_args()
    build(args.source, Path(__file__).resolve().parents[1])
