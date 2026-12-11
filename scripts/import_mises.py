"""Import the bibliographic RIS supplied for Hillsdale's Mises Library location.

Usage: python scripts/import_mises.py /path/Export_All_12670119620007081.ris
Records dated after Mises's death stay in a review appendix, never asserted owned.
"""
import argparse
from collections import Counter
import csv
from hashlib import sha256
import json
from pathlib import Path
import re

SOURCE = 'https://lib.hillsdale.edu/about/collections/'
CATALOG = 'https://librarysearch.hillsdale.edu/nde/search?query=sub,contains,Ludwig%20von%20Mises&tab=ALL&search_scope=ARCHIVES_SPECIALCOLLECTIONS&mode=advanced&offset=0&lang=en&vid=01HC_INST:01HC_INST_NDE'
TYPES = {'BOOK': 'Libro', 'JOUR': 'Publicación periódica', 'THES': 'Tesis', 'MAP': 'Mapa'}
NAMES = {
    'Smith, Adam': 'Adam Smith', 'Hayek, Friedrich A. von': 'Friedrich Hayek',
    'Menger, Carl': 'Carl Menger', 'Menger, Karl': 'Karl Menger',
    'Keynes, John Maynard': 'John Maynard Keynes', 'Keynes, John Neville': 'John Neville Keynes',
    'Bergson, Henri': 'Henri Bergson', 'Flaubert, Gustave': 'Gustave Flaubert',
    'Mill, John Stuart': 'John Stuart Mill', 'Böhm-Bawerk, Eugen von': 'Eugen von Böhm-Bawerk',
    'Von Mises, Ludwig': 'Ludwig von Mises',
}
# These responsibilities are explicitly stated in T1. Do not promote every AU
# entry to coauthor: this export mixes authors, editors, honorees and translators.
REVIEWED_AUTHORS = {
    'alma991001901509707081': 'Eugen von Böhm-Bawerk',
    'alma991002297629707081': 'Gustave Flaubert',
    'alma991002297639707081': 'Gustave Flaubert',
    'alma991002299179707081': 'Gustave Flaubert',
    'alma991001702109707081': 'Friedrich Hayek',
    'alma991002468609707081': 'John Stuart Mill',
    'alma991002290999707081': 'John Stuart Mill',
    'alma991001800289707081': 'Carl Menger',
}


def parse_ris(text):
    result = []; current = None; last = None
    for number, line in enumerate(text.splitlines(), 1):
        match = re.match(r'^([A-Z0-9]{2})  - ?(.*)$', line)
        if match:
            tag, value = match.groups()
            if tag == 'TY':
                if current is not None:
                    raise ValueError(f'Missing ER before line {number}')
                current = {}; last = None
            if current is None:
                raise ValueError(f'Tag outside record at line {number}')
            current.setdefault(tag, []).append(value); last = tag
            if tag == 'ER':
                result.append(current); current = None; last = None
        elif line.strip():
            if current is None or not last:
                raise ValueError(f'Unexpected content at line {number}')
            current[last][-1] += ' ' + line.strip()
    if current is not None:
        raise ValueError('Unclosed record')
    return result


def display_title(value):
    value = value.split(' / ', 1)[0].split(';', 1)[0]
    value = re.split(r',\s+(?:by|par|von|por|edited by)\b|\.\s+(?:Von dr\.|Von|By)\s', value, maxsplit=1)[0]
    return value.strip(' .')


def build(path, root):
    original = path.read_bytes(); raw = parse_ris(original.decode('utf-8-sig'))
    assert len(raw) == 2268
    assert len({r['ID'][0] for r in raw}) == len(raw)
    records = []; review = []
    for number, r in enumerate(raw, 1):
        identifier = r['ID'][0]
        assert re.fullmatch(r'alma\d+', identifier)
        title = r['T1'][0]; year = ' / '.join(r.get('Y1', []))
        years = [int(y) for y in re.findall(r'\b(?:18|19|20)\d{2}\b', year)]
        posthumous = bool(years and min(years) > 1973)
        headings = list(dict.fromkeys(r.get('AU', [])))
        names = [NAMES.get(a, a) for a in headings]
        author = REVIEWED_AUTHORS.get(identifier) or '; '.join(names) or 'Responsabilidad no indicada en el RIS'
        label = 'Autor' if identifier in REVIEWED_AUTHORS else 'Responsabilidad según el catálogo'
        entry = {
            'id': 'MIS-' + identifier.removeprefix('alma'), 'alma_id': identifier,
            'source_number': number, 'title': display_title(title), 'title_source': title,
            'author': author, 'author_label': label, 'contributors_source': r.get('AU', []),
            'matching_eligible': len(headings) == 1 or identifier in REVIEWED_AUTHORS,
            'year': year, 'publisher': ' / '.join(r.get('PB', [])),
            'publication_place': ' / '.join(r.get('CY', [])), 'edition': ' / '.join(r.get('ET', [])),
            'material': TYPES.get(r['TY'][0].upper(), r['TY'][0]), 'type_source': r['TY'][0],
            'subjects': r.get('KW', []), 'notes': r.get('N1', []), 'source_fields': r,
            'inclusion_status': 'por_revisar' if posthumous else 'incluido',
            'review_reason': 'El RIS fecha este registro después de 1973, año de la muerte de Mises. Puede tratarse de una incorporación posterior, de una descripción compartida o de un dato a corregir; no se afirma que ese ejemplar le perteneciera.' if posthumous else '',
            'source_reference': f'Hillsdale · Registro {identifier} · Entrada RIS {number}',
            'source_url': f'/pensadores/mises/fuente/{(number-1)//100+1:04}/#registro-{identifier}',
            'catalog_source': SOURCE,
        }
        (review if posthumous else records).append(entry)
    assert len(records) == 2261 and len(review) == 7
    data = {
        'collection': 'Biblioteca de Ludwig von Mises', 'short_name': 'Ludwig von Mises',
        'version': '1.0', 'retrieved_at': '2026-12-11', 'source': SOURCE,
        'source_short': 'Mossey Library · Hillsdale College · Exportación RIS',
        'source_catalog': CATALOG,
        'source_credit': 'RIS facilitado por el personal de Mossey Library, Hillsdale College, para todos los registros bibliográficos de la ubicación Mises Library. La pertenencia al conjunto se basa en esa selección institucional por ubicación, no en una búsqueda temática ni en las palabras clave de cada registro.',
        'counting_note': '2.268 registros bibliográficos, con 2.268 identificadores Alma distintos. Se incluyen 2.261 en la reconstrucción principal y se conservan 7 fechados después de 1973 en un apartado por revisar. Los registros bibliográficos no equivalen a ejemplares físicos, volúmenes u obras distintas. La ausencia de una fecha posterior no verifica por sí sola la propiedad histórica individual.',
        'display_note': 'Se conserva cada campo RIS, con sus valores repetidos. Los nombres AU pueden incluir autores, editores, traductores y personas relacionadas; no se convierten automáticamente en coautores. Se muestran como responsabilidad catalográfica, salvo atribuciones cotejadas con el título. Los registros con varias responsabilidades sin diferenciar quedan fuera del cruce automático. Los títulos completos originales permanecen en la transcripción y las descargas.',
        'provenance': {'filename': path.name, 'sha256': sha256(original).hexdigest(),
                       'total_records': len(raw), 'included_count': len(records), 'review_count': len(review),
                       'review_alma_ids': [r['alma_id'] for r in review]},
        'source_type_counts': dict(Counter(TYPES.get(r['TY'][0].upper(), r['TY'][0]) for r in raw)),
        'material_counts': dict(Counter(r['material'] for r in records)), 'records': records,
        'review_records': review,
    }
    target = root / 'static/pensadores'
    (target / 'catalogo-mises.json').write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')
    (target / 'fuente-mises.ris').write_bytes(original)
    with (target / 'catalogo-mises.csv').open('w', encoding='utf-8-sig', newline='') as stream:
        writer = csv.DictWriter(stream, fieldnames=['id','alma_id','title','author','author_label','year','material','publisher','publication_place','source_reference','source_url','title_source','ris_fields_json'])
        writer.writeheader()
        for row in records:
            writer.writerow({**{k:row[k] for k in writer.fieldnames if k != 'ris_fields_json'}, 'ris_fields_json':json.dumps(row['source_fields'],ensure_ascii=False)})
    print(f'Mises: {len(raw)} registros, {len(records)} incluidos, {len(review)} por revisar; {data["material_counts"]}')
    return data


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__); parser.add_argument('source', type=Path)
    build(parser.parse_args().source, Path(__file__).resolve().parents[1])
