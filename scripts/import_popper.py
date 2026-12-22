"""Reconcile Klagenfurt's Excel and RIS exports by their OBV identifier."""
import argparse
from collections import Counter, defaultdict
import gzip
from hashlib import sha256
import json
from pathlib import Path
import re

from import_mises import parse_ris

SOURCE = 'https://www.aau.at/universitaetsbibliothek-klagenfurt/karl-popper-archiv/karl-poppers-werke-und-bibliothek/'
LIVY_SOURCE = 'https://www.aau.at/universitaetsbibliothek-klagenfurt/sondersammlungen/kostbarkeiten-aus-der-bibliothek/supralibros/'
LABELS = {
    'trabajo': 'Biblioteca de trabajo',
    'archivo': 'Obra y estudios sobre Popper',
    'revision': 'Procedencia por cotejar',
    'posterior': 'Edición fechada después de 1994',
}
FORMATS = {'BOOK': 'Libro (RIS)', 'JOUR': 'Revista (RIS)', 'SER': 'Serie (RIS)',
           'GEN': 'Tipo general (RIS)', 'SOUND': 'Grabación sonora (RIS)'}
AUTHOR_DATES = re.compile(r'[, ]+(?:[vV] ?)?\d{3,4}[-–](?:[vV] ?)?\d{0,4}$')
YEARS = re.compile(r'(?<!\d)(?:1[4-9]\d{2}|20\d{2})(?!\d)')


def clean(value):
    return ' '.join(str(value).split()) if value is not None else ''


def first(record, key):
    return next((clean(value) for value in record.get(key, []) if clean(value)), '')


def author_name(value):
    heading = value.split('$$', 1)[0].split(' [', 1)[0]
    return AUTHOR_DATES.sub('', heading).strip(' ,')


def read_excel(path):
    from openpyxl import load_workbook

    workbook = load_workbook(path, read_only=True, data_only=True)
    try:
        rows = iter(workbook.active.values)
        next(rows)
        next(rows)
        headers = next(rows)
        if headers != ('ID', 'Title (Complete)', 'Author', 'Publication Date', 'Publication Place',
                       'Publisher', 'Edition', 'General Note', 'Location Code', 'Material Type',
                       'Aufstellungssystematik'):
            raise ValueError('Cambió la estructura de la exportación de Klagenfurt.')
        results = defaultdict(list)
        for number, row in enumerate(rows, 4):
            if not re.fullmatch(r'AC\d{8}', clean(row[0])):
                raise ValueError(f'Identificador inesperado en la fila {number}.')
            results[row[0]].append({'row': number, 'values': dict(zip(headers[1:], row[1:]))})
        return results
    finally:
        workbook.close()


def read_ris(path):
    results = defaultdict(list)
    for number, fields in enumerate(parse_ris(path.read_text(encoding='utf-8-sig')), 1):
        identifier = first(fields, 'ID')
        if not re.fullmatch(r'AC\d{8}', identifier):
            raise ValueError(f'Identificador RIS inesperado en la entrada {number}.')
        results[identifier].append({'entry': number, 'fields': fields})
    return results


def record_for(identifier, number, excel_rows, ris_entries):
    excel = next((item['values'] for item in excel_rows if item['values']['Title (Complete)']), {})
    ris = ris_entries[0]['fields'] if ris_entries else {}
    title_source = clean(excel.get('Title (Complete)')) or first(ris, 'T1')
    title = (first(ris, 'T1') or title_source).split(' / ', 1)[0].strip()
    excel_author = clean(excel.get('Author'))
    ris_authors = [author_name(value) for value in ris.get('AU', []) if '[VerfasserIn]' in value]
    author = ' / '.join(ris_authors) or author_name(excel_author)
    year = clean(excel.get('Publication Date')) or first(ris, 'Y1')
    years = [int(value) for value in YEARS.findall(year)]
    classification = clean(excel.get('Aufstellungssystematik'))
    normalized_class = classification.replace('-', '.').rstrip('.')
    group = normalized_class.partition('.')[0]
    if years and min(years) > 1994 and not re.search(r'\b(?:vor|ante)\b', year, re.I):
        status = 'posterior'
    elif group == '1':
        status = 'archivo'
    elif identifier == 'AC07674686' or (group == '2' and years and max(years) < 1994
                                         and not year.endswith(('-', '–', '—'))
                                         and not re.search(r'\b(?:nach|post)\b', year, re.I)):
        status = 'trabajo'
    else:
        status = 'revision'
    place = clean(excel.get('Publication Place'))
    publisher = clean(excel.get('Publisher'))
    imprint = ' / '.join(dict.fromkeys(map(clean, ris.get('PB', [])))) if not (place or publisher) else ' · '.join(filter(None, (place, publisher)))
    edition = clean(excel.get('Edition')) or first(ris, 'ET')
    references = [LABELS[status]]
    if classification:
        references.append(f'Clasificación {classification}')
    if excel_rows:
        references.append('Excel, ' + ', '.join(str(item['row']) for item in excel_rows))
    if ris_entries:
        references.append('RIS, ' + ', '.join(str(item['entry']) for item in ris_entries))
    notes = [clean(excel.get('General Note'))]
    if identifier == 'AC07674686':
        notes.insert(0, 'La Universidad de Klagenfurt documenta a Karl Popper entre los propietarios de este ejemplar. Signatura PO II 556925.')
    return {
        'id': f'POP-{identifier}', 'source_number': number, 'title': title or '[Título sin consignar]',
        'title_source': title_source, 'author': author or 'Autor no consignado',
        'author_label': 'Responsabilidad según el catálogo', 'year': year,
        'year_sort': min(years) if years else None, 'classification': classification,
        'status': LABELS[status], 'status_code': status,
        'subject': ' · '.join(ris.get('KW', [])), 'material': 'Libro (Excel)' if excel else FORMATS.get(first(ris, 'TY'), first(ris, 'TY') or 'Sin tipo consignado'),
        'publication': ' · '.join(filter(None, (imprint, year, edition))),
        'source_reference': ' · '.join(references),
        'source_note': ' '.join(filter(None, notes)),
        'source_url': 'https://permalink.obvsg.at/UKL/' + identifier,
        'source_links': [{'url': LIVY_SOURCE, 'label': 'Procedencia del ejemplar · Klagenfurt'}] if identifier == 'AC07674686' else [],
        'matching_eligible': status == 'trabajo' and bool(author) and '/' not in author
            and not re.search(r'\b(?:Popper\s*,\s*Karl|Karl\s+(?:Raimund\s+|R\.\s+)?Popper)\b', author, re.I),
        'excel_rows': excel_rows, 'ris_entries': ris_entries,
    }


def build(excel_path, ris_path, output):
    excel = read_excel(excel_path)
    ris = read_ris(ris_path)
    records = [record_for(ident, number, excel.get(ident, []), ris.get(ident, []))
               for number, ident in enumerate(dict.fromkeys([*excel, *ris]), 1)]
    data = {
        'collection': 'Biblioteca de Karl Popper', 'short_name': 'Karl Popper',
        'source': SOURCE, 'source_short': 'Karl-Popper-Archiv · Universidad de Klagenfurt',
        'owner_author_names': ['Karl Raimund Popper', 'Karl R. Popper', 'K. R. Popper'],
        'scope_note': 'Reconstrucción del catálogo de Klagenfurt. La asignación a la biblioteca de trabajo y una fecha compatible sustentan una inclusión provisional. La propiedad del ejemplar se señala cuando está documentada.',
        'provenance': {
            'excel': {'file': excel_path.name, 'sha256': sha256(excel_path.read_bytes()).hexdigest(),
                      'rows': sum(map(len, excel.values())), 'ids': len(excel)},
            'ris': {'file': ris_path.name, 'sha256': sha256(ris_path.read_bytes()).hexdigest(),
                    'rows': sum(map(len, ris.values())), 'ids': len(ris)},
            'common_ids': len(excel.keys() & ris.keys()),
            'status_counts': dict(Counter(record['status_code'] for record in records)),
        },
        'records': records,
    }
    output.write_bytes(gzip.compress(json.dumps(data, ensure_ascii=False, separators=(',', ':')).encode(), mtime=0))
    print(len(records), data['provenance'])


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('excel', type=Path)
    parser.add_argument('ris', type=Path)
    args = parser.parse_args()
    build(args.excel, args.ris, Path(__file__).resolve().parents[1] / 'sources/catalogo-popper.json.gz')
