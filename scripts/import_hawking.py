"""Build the complete bibliographic selection from the official SMG office snapshot.

No network access is required for rebuilding. The 841-object snapshot and a
decision for every object preserve coverage beyond the site's 'book' facet.
"""
from collections import Counter
import csv
import gzip
from hashlib import sha256
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
SOURCE = 'https://collection.sciencemuseumgroup.org.uk/search/collection/stephen-hawking%E2%80%99s-office'
DATASET = 'https://coimages.sciencemuseumgroup.org.uk/datasets/smg_object_records_all_09_04_2025.json.zip'
BIBLIOGRAPHIC_TYPES = {
    'book','books','article','thesis','dissertation','proceedings',
    'journal - periodical','magazine - periodical','magazine - podical',
    'essays','essay','festschrift','newsletter','newsletters','annual report',
    'yearbook','booklet','brochure','pamphlet','publications','catalogue',
    'manuals','manual','lectures','ring binder',
}
REVIEWED_INCLUSIONS = {
    'co8863442': 'Prueba de imprenta de Einstein’s mirror, descrita como manuscrito.',
    'co8863664': 'Edición sonora de My brief history, en dos discos compactos.',
    'co8919663': 'Publicación y folleto de los premios BBVA, conservados con su estuche.',
}
OWNER_NAMES = ['Stephen Hawking','Stephen William Hawking','Hawking, Stephen',
               'Hawking, Stephen William','Hawking, S.W.','Hawking, S. W.',
               'S. W. Hawking','S.W. Hawking','Hawking, S.','SWH','SHW']


def primary(record, key):
    values = record.get(key) or []
    if not isinstance(values, list):
        return ''
    return next((v.get('value','') for v in values if v.get('primary')),
                values[0].get('value','') if values else '')


def classify(record):
    uid = record['@admin']['uid']
    kinds = {s.strip() for s in re.split('[;,]',primary(record,'name'))}
    if uid in REVIEWED_INCLUSIONS:
        return True, REVIEWED_INCLUSIONS[uid]
    if kinds & BIBLIOGRAPHIC_TYPES:
        return True, ('Carpeta con preprints: se conserva el conjunto inventariado, sin convertirlo en una sola obra.'
                      if 'ring binder' in kinds else 'Material bibliográfico según el tipo consignado por el museo.')
    return False, ('Carpeta vacía; el museo indica que no conserva documentos.' if uid=='co8796169'
                   else 'Objeto o documento ajeno al alcance bibliográfico de esta reconstrucción.')


def material(record):
    uid=record['@admin']['uid']
    kinds={s.strip() for s in re.split('[;,]',primary(record,'name'))}
    if uid=='co8863442':return 'Prueba de imprenta'
    if uid=='co8863664':return 'Audiolibro'
    if uid=='co8919663':return 'Publicación institucional'
    if 'ring binder' in kinds:return 'Carpeta de preprints'
    if kinds & {'thesis','dissertation'}:return 'Tesis y disertación'
    if 'article' in kinds:return 'Artículo y separata'
    if kinds & {'journal - periodical','magazine - periodical','magazine - podical','newsletter','newsletters'}:return 'Revista y boletín'
    if kinds & {'proceedings','festschrift'}:return 'Actas y homenaje'
    if kinds & {'essays','essay','lectures'}:return 'Ensayo y conferencia'
    if kinds & {'catalogue','brochure','pamphlet','booklet','annual report','publications','yearbook'}:return 'Otros impresos'
    return 'Libro'


def accession(record):
    return primary(record,'identifier')


def build_data(root=ROOT):
    snapshot = root/'sources/hawking-office-smg-2025.json.gz'
    raw = gzip.decompress(snapshot.read_bytes())
    pool = json.loads(raw)
    identities = json.loads((root/'sources/hawking-bibliographic-identifications.json').read_text())
    if 'records' in identities:
        identities=identities['records']
    assert len(pool)==841 and len({r['@admin']['uid'] for r in pool})==841
    expected={r['@admin']['uid'] for r in pool if classify(r)[0]}
    assert set(identities)==expected, 'Every included object needs a reviewed identification'
    selected=sorted((r for r in pool if classify(r)[0]),key=lambda r:tuple(int(n) for n in re.findall(r'\d+',accession(r))))
    records=[]
    from scripts.pensadores_build import is_owner_author
    for number,r in enumerate(selected,1):
        uid=r['@admin']['uid'];identity=identities[uid]
        years=r.get('creation',{}).get('date',[]) or []
        year=next((v.get('value','') for v in years if v.get('source')=='catalogue'),years[0].get('value','') if years else '')
        responsibility=identity['author']
        source_note=identity.get('note','')
        if source_note.startswith('Título y responsabilidad transcritos de la cita bibliográfica principal'):
            source_note=''
        entry={
            'id':'HAW-'+uid, 'museum_id':uid, 'source_number':number,
            'title':identity['title'], 'title_source':primary(r,'description'),
            'museum_title':primary(r,'title'), 'author':responsibility,
            'author_label':identity.get('author_label','Responsabilidad según el catálogo'),
            'matching_eligible':bool(identity.get('matching_eligible')) and not is_owner_author({'owner_author_names':OWNER_NAMES},responsibility),
            'source_note':source_note,
            'year':str(year), 'material':material(r), 'material_source':primary(r,'name'),
            'publication':' · '.join(x for x in (material(r),str(year)) if x),
            'object_number':accession(r), 'source_reference':'Science Museum Group · '+accession(r),
            'source_url':'https://collection.sciencemuseumgroup.org.uk/objects/'+uid,
            'source_json_url':'https://collection.sciencemuseumgroup.org.uk/api/objects/'+uid,
            'catalog_source':SOURCE,
            'contributors_source':list(dict.fromkeys(m.get('summary',{}).get('title','') for m in r.get('creation',{}).get('maker',[]) if m.get('summary',{}).get('title'))),
            'source_fields':{k:r[k] for k in ('title','description','name','identifier','creation','language','legal','category','cumulation','parent','child','counts','physical') if k in r},
        }
        records.append(entry)
    audit=[{'museum_id':r['@admin']['uid'],'object_number':accession(r),'title':primary(r,'title'),
            'material_source':primary(r,'name'),'included':classify(r)[0],'reason':classify(r)[1],
            'source_url':'https://collection.sciencemuseumgroup.org.uk/objects/'+r['@admin']['uid']}
           for r in pool]
    assert len(records)==349
    data={
        'collection':'Biblioteca de Stephen Hawking','short_name':'Stephen Hawking','map_label':'Hawking',
        'owner_author_names':OWNER_NAMES,'source':SOURCE,'source_short':'Science Museum Group · Stephen Hawking’s Office',
        'retrieved_at':'2026-12-15','snapshot_date':'2025-04-09','version':'1.0',
        'source_credit':'© The Board of Trustees of the Science Museum. Metadatos del catálogo: CC0; descripciones y otros textos: CC BY 4.0. Se enlaza cada ejemplar con su ficha institucional.',
        'counting_note':'349 entradas bibliográficas del conjunto Stephen Hawking’s Office, después de revisar los 841 objetos de la instantánea oficial. Incluye libros, tesis, revistas, separatas, actas, carpetas de preprints, otros impresos, una prueba de imprenta y un audiolibro. Los conjuntos de varios volúmenes o artículos permanecen agrupados según el inventario del museo. No equivale a 349 obras únicas o volúmenes físicos, ni a toda la biblioteca que Hawking tuvo durante su vida.',
        'provenance':{'dataset_url':DATASET,'dataset_filename':'smg_object_records_all_09_04_2025.json.zip',
            'dataset_zip_sha256':'6f341be6c67df59caf8d348edb7709dce6e65dbe43fd936aedca7b423b731fa0',
            'dataset_records_scanned':424565,'snapshot_sha256':sha256(raw).hexdigest(),
            'snapshot_object_count':len(pool),'included_count':len(records),'excluded_count':len(pool)-len(records),
            'identifications_sha256':sha256((root/'sources/hawking-bibliographic-identifications.json').read_bytes()).hexdigest()},
        'material_counts':dict(Counter(r['material'] for r in records)),
        'records':records,'selection_audit':audit,
    }
    return data


def build(root=ROOT):
    data=build_data(root);target=root/'static/pensadores'
    (target/'catalogo-hawking.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')
    (target/'fuente-hawking.json.gz').write_bytes((root/'sources/hawking-office-smg-2025.json.gz').read_bytes())
    with (target/'catalogo-hawking.csv').open('w',encoding='utf-8-sig',newline='') as f:
        fields=['id','museum_id','source_number','title','author','author_label','year','material','object_number','source_url','museum_title','title_source','source_note']
        writer=csv.DictWriter(f,fieldnames=fields,extrasaction='ignore');writer.writeheader();writer.writerows(data['records'])
    print(json.dumps({'provenance':data['provenance'],'materials':data['material_counts']},ensure_ascii=False,indent=2))
    return data


if __name__=='__main__':
    # Allows both python -m scripts.import_hawking and direct script execution.
    import sys
    sys.path.insert(0,str(ROOT))
    build()
