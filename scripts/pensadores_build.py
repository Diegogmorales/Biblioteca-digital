"""HTML catalogues and conservative work matching, generated from the source JSON.

New catalogo-<slug>.json files are discovered automatically. They may use the
Spinoza identifications schema or records with title/author/source_url fields.
Add reviewed translated titles to equivalencias.json; generic names never auto-match.
"""
from collections import defaultdict
from hashlib import sha256
from html import escape
import json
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
            'source_reference':raw.get('source_reference',''),
            'author_label':raw.get('author_label',''),
            'matching_eligible':raw.get('matching_eligible',True),
            'url':record_url(slug,raw['id']),
            'source_label':'ATSS · ILIESI–CNR' if 'identifications' in raw else data.get('source_short','MONLOE · Universidad de Tours') if slug=='montaigne' else data.get('source_short','Catálogo de la fuente')})
    return records


def load_collections(root):
    result=[]
    for path in sorted((root/'static/pensadores').glob('catalogo-*.json')):
        data=json.loads(path.read_text());slug=path.stem.removeprefix('catalogo-')
        result.append({'id':slug,'name':data.get('short_name') or data['collection'].removeprefix('Biblioteca de '),
            'title':data['collection'],'source':data['source'],'records':normalize_records(slug,data)})
    return result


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


def badge_links(record,matches,collections):
    names={c['id']:c['name'] for c in collections};items=[]
    related=[m for m in matches if any(r['key']==record['key'] for r in m['members'])]
    for m in related:
        others=[names[s] for s in m['libraries'] if s!=record['collection']]
        items.append(f'<a class="coincidence-badge" href="/pensadores/coincidencias/?obra={escape(m["id"])}">También en {escape(", ".join(others))}</a>')
    return ''.join(items)


def readable_catalog(collection,matches,collections):
    parts=['<div class="readable-catalog">']
    for r in collection['records']:
        parts.append(f'<article class="readable-entry" id="{escape(r["id"])}"><h3><a href="{r["url"]}">{escape(r["title"])}</a></h3><p>{escape(r["author"])}</p>')
        reference=(' · '+escape(r['source_reference'])) if r.get('source_reference') else ''
        parts.append(f'<p class="catalog-source">Fuente: <a href="{escape(r["source_url"],quote=True)}" target="_blank" rel="noopener">{escape(r["source_label"])}</a>{reference}</p>')
        parts.append(badge_links(r,matches,collections)+'</article>')
    parts.append('</div>');return ''.join(parts)


def layout(title,body,extra_head='',scripts=''):
    return f'''<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#153e35"><title>{escape(title)} · Un rincón del universo</title><link rel="stylesheet" href="/static/pensadores/coleccion.css"><link rel="stylesheet" href="/static/pensadores/coincidencias.css">{extra_head}</head><body><header class="top"><div class="wrap"><a class="brand" href="/pensadores/">Un rincón del universo<small>BIBLIOTECAS DE PENSADORES</small></a><nav class="collection-nav" aria-label="Navegación"><a href="/pensadores/">Todas las bibliotecas</a><a href="/pensadores/coincidencias/">Mapa de coincidencias</a></nav></div></header>{body}<footer class="foot"><div class="wrap"><p>Un proyecto de Diego Morales Rosillo</p><a href="/pensadores/">Todas las bibliotecas</a></div></footer>{scripts}</body></html>'''


def detail_page(r,collection,matches,collections):
    links=''.join(f'<a href="{escape(v["source_url"],quote=True)}" target="_blank" rel="noopener">{escape(r["source_label"])}{": "+escape(v["title"]) if len(r["variants"])>1 else ""}</a>' for v in r['variants'])
    note=''
    if r['ambiguous']:note='<p>La fuente vincula esta entrada con varias obras o identificaciones. Consultá sus fichas para conocer el detalle.</p>'
    if r['id']=='MON-063':note='<p>La fuente documenta la cubierta conservada de un libro de cuentas.</p>'
    if r['id']=='MON-091':note='<p>La fuente documenta un fragmento de portada con la firma de Montaigne.</p>'
    source='<p>Fuente que documenta esta entrada en la biblioteca: '+escape(r['source_label'])+'.</p>'
    if r.get('source_reference'):source+='<p>'+escape(r['source_reference'])+'.</p>'
    related=badge_links(r,matches,collections)
    if related:related='<aside class="record-coincidences"><h2>Esta obra en otras bibliotecas</h2>'+related+'</aside>'
    author_label = f'<p class="eyebrow">{escape(r["author_label"])}</p>' if r.get('author_label') else ''
    body=f'''<main class="wrap standalone-record"><p class="breadcrumb"><a href="/pensadores/{collection['id']}/">{escape(collection['title'])}</a> · <a href="/pensadores/{collection['id']}/catalogo/">Catálogo HTML</a></p><article><p class="eyebrow">Entrada documentada</p><h1>{escape(r['title'])}</h1>{author_label}<p class="record-author">{escape(r['author'])}</p><section class="record-source"><h2>Fuente</h2>{source}{note}<div class="downloads">{links}<a href="{escape(r['catalog_source'],quote=True)}" target="_blank" rel="noopener">Consultar catálogo de la fuente</a></div></section>{related}</article></main>'''
    return layout(r['title'],body)


def map_svg(matches,collections):
    shown=matches[:12];ids={s for w in shown for s in w['libraries']}
    libraries=[c for c in collections if c['id'] in ids]
    if not shown:return '<p class="map-empty">No hay coincidencias con estos filtros.</p>'
    height=max(260,90+max(len(shown),len(libraries))*76)
    pos=lambda i,n:60+(height-120)*(i/(n-1) if n>1 else .5)
    ys={c['id']:pos(i,len(libraries)) for i,c in enumerate(libraries)}
    parts=[f'<svg class="coincidence-map" viewBox="0 0 960 {height}" role="img" aria-labelledby="map-title map-desc"><title id="map-title">Bibliotecas conectadas por obras compartidas</title><desc id="map-desc">Cada línea une una biblioteca con una obra registrada en ella. El listado debajo ofrece los mismos vínculos y sus fuentes.</desc>']
    for i,w in enumerate(shown):
        y=pos(i,len(shown))
        for slug in w['libraries']:parts.append(f'<path class="map-edge" d="M 248 {ys[slug]} C 400 {ys[slug]}, 400 {y}, 548 {y}"/>')
    for c in libraries:
        y=ys[c['id']];parts.append(f'<a href="/pensadores/{c["id"]}/"><rect class="map-library" x="18" y="{y-28}" width="230" height="56" rx="28"/><text class="map-library-label" x="133" y="{y+6}" text-anchor="middle">{escape(c["name"])}</text></a>')
    for i,w in enumerate(shown):
        y=pos(i,len(shown));short=w['title'] if len(w['title'])<=36 else w['title'][:33]+'…'
        parts.append(f'<a href="#obra-{w["id"]}"><title>{escape(w["title"]+" · "+w["author"])}</title><rect class="map-work" x="548" y="{y-29}" width="394" height="58" rx="8"/><text class="map-work-label" x="566" y="{y-2}">{escape(short)}</text><text class="map-work-author" x="566" y="{y+18}">{escape(w["author"])}</text></a>')
    parts.append('</svg>');return ''.join(parts)


def work_cards(matches,collections):
    names={c['id']:c['name'] for c in collections};parts=[]
    for w in matches:
        kind='Equivalencia revisada' if w['kind']=='reviewed' else 'Título y autor coincidentes'
        parts.append(f'<article class="shared-work" id="obra-{w["id"]}" data-work="{w["id"]}"><div><p class="eyebrow">{len(w["libraries"])} bibliotecas · {kind}</p><h2>{escape(w["title"])}</h2><p>{escape(w["author"])}</p></div><ul>')
        for slug in w['libraries']:
            rows=[r for r in w['members'] if r['collection']==slug]
            parts.append(f'<li><strong>{escape(names[slug])}</strong>')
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


def build(root,dist):
    collections=load_collections(root)
    equivalences=json.loads((root/'static/pensadores/equivalencias.json').read_text())
    matches=find_matches(collections,equivalences)
    payload={'collections':[{k:c[k] for k in ('id','name','title')} for c in collections],'works':matches}
    encoded=json.dumps(payload,ensure_ascii=False).replace('</','<\\/')
    (dist/'static/pensadores/coincidencias.json').write_text(json.dumps(payload,ensure_ascii=False,indent=2)+'\n')
    data_script='<script id="coincidences-data" type="application/json">'+encoded+'</script>'
    for c in collections:
        page=dist/f'pensadores/{c["id"]}/index.html'
        if not page.exists():
            page.parent.mkdir(parents=True,exist_ok=True)
            page.write_text(layout(c['title'],f'<main class="wrap html-catalog"><h1>{escape(c["title"])}</h1><p>Catálogo documentado con acceso a sus fuentes.</p><!-- COINCIDENCE_SUMMARY --><div id="books"><!-- CATALOG_HTML --></div></main>'))
        html=page.read_text()
        html=html.replace('<!-- CATALOG_HTML -->',readable_catalog(c,matches,collections))
        total=len([w for w in matches if c['id'] in w['libraries']])
        summary=f'<a class="coincidence-summary" href="/pensadores/coincidencias/?biblioteca={c["id"]}">{total} '+('obra compartida' if total==1 else 'obras compartidas')+' con otras bibliotecas · Ver mapa</a>'
        html=html.replace('<!-- COINCIDENCE_SUMMARY -->',summary)
        html=html.replace('<!-- COINCIDENCES_DATA -->',data_script.replace('id="coincidences-data"','id="coincidences-data" data-library="'+c['id']+'"')+'<script src="/static/pensadores/coincidencias-ui.js"></script>')
        page.write_text(html)
        catalog=dist/f'pensadores/{c["id"]}/catalogo/index.html';catalog.parent.mkdir(parents=True,exist_ok=True)
        catalog.write_text(layout('Catálogo · '+c['title'],f'<main class="wrap html-catalog"><p class="breadcrumb"><a href="/pensadores/{c["id"]}/">Volver a los estantes</a></p><p class="eyebrow">{escape(c["name"])}</p><h1>Catálogo documentado</h1><p>{len(c["records"])} entradas con sus fuentes. Esta lista puede leerse sin JavaScript.</p>'+readable_catalog(c,matches,collections)+'</main>'))
        for r in c['records']:
            target=dist/(r['url'].lstrip('/')+'index.html');target.parent.mkdir(parents=True,exist_ok=True);target.write_text(detail_page(r,c,matches,collections))
    portal=dist/'pensadores/index.html'
    teaser=f'<section class="wrap connections-teaser"><div><p class="eyebrow">Cruzar las bibliotecas</p><h2>¿Qué libros compartían?</h2><p>{len(matches)} obras conectan las bibliotecas disponibles. Explorá el mapa y seguí cada coincidencia hasta sus fuentes.</p></div><a class="button" href="/pensadores/coincidencias/">Explorar coincidencias</a></section>'
    portal.write_text(portal.read_text().replace('<!-- MATCH_TEASER -->',teaser))
    map_page=dist/'pensadores/coincidencias/index.html';map_page.parent.mkdir(parents=True,exist_ok=True)
    options=''.join(f'<option value="{c["id"]}">{escape(c["name"])}</option>' for c in collections)
    minimum=''.join(f'<option value="{i}">{i} o más bibliotecas</option>' for i in range(2,max(2,len(collections))+1))
    body=f'''<section class="hero"><div class="wrap"><p class="eyebrow">Bibliotecas de pensadores</p><h1>Libros que<br><em>conectan bibliotecas.</em></h1><p class="intro">Explorá las obras que aparecen en dos o más colecciones y seguí sus vínculos hasta las fichas y las fuentes.</p></div></section><main class="wrap matches-page"><div class="map-controls" data-js-control hidden><label>Buscá una obra o autor<input id="match-search" type="search" placeholder="Título o autor…"></label><label>Biblioteca<select id="match-library"><option value="">Todas las bibliotecas</option>{options}</select></label><label>Presencia<select id="match-minimum">{minimum}</select></label></div><p class="map-summary" id="match-count" aria-live="polite">{len(matches)} obras compartidas entre {len(collections)} bibliotecas</p><div class="map-container" id="map">{map_svg(matches,collections)}</div><p class="map-caption" id="map-caption">Cada línea conecta una biblioteca con una obra. Las coincidencias se refieren a obras; las ediciones, traducciones y ejemplares pueden ser distintos.</p><div id="shared-works">{work_cards(matches,collections)}</div><p id="no-matches" class="map-empty" hidden>No hay obras compartidas con estos filtros. Probá otra búsqueda o biblioteca.</p><section class="match-method"><h2>Cómo encontramos las coincidencias</h2><p>Comparamos títulos y autores, normalizando mayúsculas, acentos y puntuación. Las equivalencias entre idiomas se incorporan cuando fueron revisadas contra las fuentes. Marcamos cada cruce como «Equivalencia revisada» o «Título y autor coincidentes».</p><p>Un mismo autor o un título genérico como «Obras», «Cartas» o «Tragedias» no bastan para unir registros automáticamente. Varias entradas de una misma biblioteca cuentan como una sola presencia. Las identificaciones alternativas quedan fuera del cruce automático.</p><p>El mapa se recalcula al incorporar nuevas bibliotecas. No es una lista exhaustiva de todas las obras en común: puede haber equivalencias todavía sin revisar.</p></section></main>'''
    map_page.write_text(layout('Mapa de coincidencias',body,scripts=data_script+'<script src="/static/pensadores/coincidencias-map.js"></script>'))
    hayek_source_pages(root, dist)
    mises_source_pages(root, dist)
    print(f'Catálogos HTML: {sum(len(c["records"]) for c in collections)} fichas; {len(matches)} obras compartidas')
    return collections,matches
