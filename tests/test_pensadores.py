import json
import shutil
import tempfile
from scripts.pensadores_build import build
import re
import unittest
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

ROOT=Path(__file__).resolve().parents[1]

class Links(HTMLParser):
    def __init__(self,text):
        super().__init__();self.hrefs=[];self.feed(text)
    def handle_starttag(self,tag,attrs):
        if tag in ('a','link','img'):
            a=dict(attrs)
            if a.get('href') or a.get('src'):self.hrefs.append(a.get('href') or a['src'])

class ThinkersPortalTests(unittest.TestCase):
    def test_newton_catalogue_covers_every_numbered_and_supplementary_entry(self):
        data=json.loads((ROOT/'static/pensadores/catalogo-newton.json').read_text())
        records={row['id']:row for row in data['records']}
        expected={f'NEW-H{number}' for number in range(1,1764)}|{'NEW-H350a','NEW-H793a'}
        self.assertEqual(expected,set(records))
        self.assertEqual(1765,len(data['records']))
        self.assertEqual(1765,data['provenance']['source_entry_count'])
        for record in records.values():
            self.assertTrue(record['title'],record['id'])
            self.assertIn(record['source_code'],record['source_reference'])
            if record['related_edition']:
                self.assertIn('NEW-'+record['related_edition'],records)
        self.assertEqual(records['NEW-H822']['title_source'],records['NEW-H823']['title_source'])
        self.assertEqual(records['NEW-H793']['title_source'],records['NEW-H793a']['title_source'])
        self.assertEqual('Newton, Isaac',records['NEW-H1157']['author'])
        self.assertEqual('1699',records['NEW-H648']['year'])

    @classmethod
    def setUpClass(cls):
        cls.temp=tempfile.TemporaryDirectory()
        cls.output=Path(cls.temp.name)
        shutil.copytree(ROOT/'templates/pensadores',cls.output/'pensadores')
        (cls.output/'static/pensadores').mkdir(parents=True)
        cls.collections,cls.matches=build(ROOT,cls.output)

    @classmethod
    def tearDownClass(cls):
        cls.temp.cleanup()

    def test_complete_darwin_pages_are_bundled_without_losing_html_or_old_urls(self):
        data=json.loads((ROOT/'static/pensadores/catalogo-darwin.json').read_text())
        pages={}
        for path in (self.output/'static/pensadores/darwin-fichas').glob('*.json'):
            pages.update(json.loads(path.read_text()))
        expected={r['id'] for r in data['records']}|{r['id'] for r in data['legacy_bhl']['records']}
        self.assertEqual(expected,set(pages))
        for ident,html in pages.items():
            self.assertEqual(html,(self.output/f'pensadores/darwin/libros/{ident}/index.html').read_text())
            self.assertNotIn('buscalibre',html.lower())
        ui=json.loads((self.output/'static/pensadores/darwin-ui.json').read_text())
        self.assertEqual([r['id'] for r in data['records']],[r['id'] for r in ui['records']])
        self.assertEqual(['/pensadores/darwin/libros/*/index.html','/pensadores/russell/libros/*/index.html','/pensadores/hawking/libros/*/index.html','/pensadores/popper/libros/*/index.html'], (self.output/'.assetsignore').read_text().splitlines())
        source_pages=list((self.output/'pensadores/darwin/fuente').glob('*/index.html'))
        self.assertEqual(103,len(source_pages))
        self.assertEqual(10298,sum(page.read_text().count('class="source-record"') for page in source_pages))

    def test_russell_source_review_and_scope_survive_static_generation(self):
        data=json.loads((ROOT/'static/pensadores/catalogo-russell.json').read_text())
        source_pages=list((self.output/'pensadores/russell/fuente').glob('*/index.html'))
        self.assertEqual(39,len(source_pages))
        self.assertEqual(3885,sum(p.read_text().count('class="source-record"') for p in source_pages))
        review=(self.output/'pensadores/russell/por-revisar/index.html').read_text()
        self.assertEqual(295,review.count('class="source-record"'))
        bundles={}
        for path in (self.output/'static/pensadores/russell-fichas').glob('*.json'):
            bundles.update(json.loads(path.read_text()))
        self.assertEqual(3885,len(bundles))
        self.assertNotIn('buscalibre',review.lower())
        ui=json.loads((self.output/'static/pensadores/russell-ui.json').read_text())
        self.assertEqual([r['id'] for r in data['records']],[r['id'] for r in ui['records']])
        for r in data['records']+data['review_records']:
            source,anchor=r['source_url'].split('#')
            text=(self.output/(source.lstrip('/')+'index.html')).read_text()
            self.assertIn('id="'+anchor+'"',text)
            detail=(self.output/f'pensadores/russell/libros/{r["id"]}/index.html').read_text()
            self.assertEqual(detail,bundles[r['id']])
            self.assertIn(data['scope_note'],detail)
            self.assertNotIn('buscalibre',detail.lower())
            if r['inclusion_status']!='incluido':
                self.assertIn('Fuera del catálogo principal',detail)
        map_html=(self.output/'pensadores/coincidencias/index.html').read_text()
        self.assertIn('presencia provisional',map_html)
        self.assertIn('no incluye notas de propiedad',map_html)

    def test_hawking_complete_html_sources_and_routes_preserve_all_entries(self):
        data=json.loads((ROOT/'static/pensadores/catalogo-hawking.json').read_text())
        sources=list((self.output/'pensadores/hawking/fuente').glob('*/index.html'))
        self.assertEqual(4,len(sources))
        self.assertEqual(349,sum(p.read_text().count('class="source-record"') for p in sources))
        bundles={}
        paths=list((self.output/'static/pensadores/hawking-fichas').glob('*.json'))
        self.assertEqual(16,len(paths))
        for path in paths:bundles.update(json.loads(path.read_text()))
        ui=json.loads((self.output/'static/pensadores/hawking-ui.json').read_text())
        self.assertEqual([r['id'] for r in data['records']],[r['id'] for r in ui['records']])
        self.assertEqual(349,len(bundles))
        for r in data['records']:
            html=(self.output/f'pensadores/hawking/libros/{r["id"]}/index.html').read_text()
            self.assertEqual(html,bundles[r['id']])
            self.assertIn(r['source_url'],html)
            self.assertNotIn('buscalibre',html.lower())
        readable=(self.output/'pensadores/hawking/catalogo/index.html').read_text()
        self.assertEqual(349,readable.count('class="readable-entry"'))
        home=(self.output/'pensadores/hawking/index.html').read_text()
        self.assertIn('id="material-filter"',home)
        self.assertIn('841',home)

    def test_personal_library_entry_points(self):
        for name in ('index.html','salas.html','biblioteca_3d.html','estadisticas.html'):
            self.assertIn('/pensadores/',Links((ROOT/'templates'/name).read_text()).hrefs,name)

    def test_popper_export_and_fichas_preserve_both_sources(self):
        from collections import Counter

        directory = self.output/'static/pensadores'
        data = json.loads((directory/'catalogo-popper.json').read_text())
        records = {row['id']: row for row in data['records']}
        self.assertEqual(8002, len(records))
        self.assertEqual(7158, sum(len(r['excel_rows']) for r in records.values()))
        self.assertEqual(5000, sum(len(r['ris_entries']) for r in records.values()))
        self.assertEqual({'trabajo':5580,'archivo':749,'revision':1115,'posterior':558},
                         Counter(r['status_code'] for r in records.values()))
        self.assertTrue(all(r['status_code']=='trabajo' for r in records.values() if r['matching_eligible']))
        pages = {}
        for path in (directory/'popper-fichas').glob('*.json'):
            pages.update(json.loads(path.read_text()))
        self.assertEqual(records.keys(), pages.keys())
        self.assertIn('PO II 556925', pages['POP-AC07674686'])
        self.assertIn('id="scope-filter"', (self.output/'pensadores/popper/index.html').read_text())

    def test_collection_return_and_download_links_resolve(self):
        for page in (ROOT/'templates/pensadores/index.html',ROOT/'templates/pensadores/spinoza/index.html',ROOT/'templates/pensadores/montaigne/index.html',ROOT/'templates/pensadores/kant/index.html',ROOT/'templates/pensadores/adam-smith/index.html',ROOT/'templates/pensadores/borges/index.html',ROOT/'templates/pensadores/nietzsche/index.html'):
            for href in Links(page.read_text()).hrefs:
                u=urlsplit(href)
                if u.scheme or not u.path.startswith('/pensadores/') and not u.path.startswith('/static/pensadores/'):
                    continue
                target=ROOT/('static' if u.path.startswith('/static/') else 'templates')/u.path.lstrip('/').removeprefix('static/')
                if target.is_dir():target=target/'index.html'
                if not target.exists() and u.path.startswith('/pensadores/'):
                    target=self.output/u.path.lstrip('/')/'index.html'
                self.assertTrue(target.is_file(),f'{page.name}: {href}')
        spinoza=(ROOT/'templates/pensadores/spinoza/index.html').read_text()
        self.assertIn('/pensadores/',Links(spinoza).hrefs)
        self.assertIn('id="fuentes"',spinoza)

    def test_montaigne_catalogue_provenance(self):
        import csv
        data=json.loads((ROOT/'static/pensadores/catalogo-montaigne.json').read_text())
        html=(ROOT/'templates/pensadores/montaigne/index.html').read_text()
        inline=json.loads(re.search(r'<script id="collection-data" type="application/json">(.*?)</script>',html,re.S)[1])
        self.assertEqual(data,inline)
        rows=data['records']
        self.assertEqual([f'MON-{n:03}' for n in range(1,109)],[r['id'] for r in rows])
        self.assertEqual(list(range(1,109)),[r['source_number'] for r in rows])
        self.assertEqual(108,len({r['source_url'] for r in rows}))
        for row in rows:
            self.assertTrue(row['title'] and row['author'])
            self.assertEqual('montaigne.univ-tours.fr',urlsplit(row['source_url']).hostname)
            self.assertEqual(data['source'],row['catalog_source'])
        with (ROOT/'static/pensadores/catalogo-montaigne.csv').open(encoding='utf-8-sig') as f:
            csv_rows=list(csv.DictReader(f))
        self.assertEqual([r['id'] for r in rows],[r['id'] for r in csv_rows])
        self.assertEqual('Bernardino Ochino',rows[-1]['author'])

    def test_catalogues_and_all_detail_pages_exist_as_html_without_javascript(self):
        for collection in self.collections:
            slug=collection['id']
            homepage=(self.output/f'pensadores/{slug}/index.html').read_text()
            catalogue=(self.output/f'pensadores/{slug}/catalogo/index.html').read_text()
            for markup in (homepage,catalogue):
                self.assertEqual(len(collection['records']),markup.count('class="readable-entry"'))
                self.assertNotIn('<!-- CATALOG_HTML -->',markup)
            for record in collection['records']:
                target=self.output/(record['url'].lstrip('/')+'index.html')
                detail=target.read_text()
                self.assertIn('<h1>',detail)
                self.assertIn(record['source_url'],Links(detail).hrefs)
                self.assertNotIn('buscalibre',detail.lower())
        map_html=(self.output/'pensadores/coincidencias/index.html').read_text()
        self.assertIn('<svg',map_html)
        self.assertEqual(len(self.matches),map_html.count('class="shared-work"'))

    def test_kant_catalogue_preserves_sections_and_excludes_nested_edition_links(self):
        import csv
        data=json.loads((ROOT/'static/pensadores/catalogo-kant.json').read_text())
        markup=(ROOT/'templates/pensadores/kant/index.html').read_text()
        inline=json.loads(re.search(r'<script id="collection-data" type="application/json">(.*?)</script>',markup,re.S)[1])
        self.assertEqual(data,inline)
        rows=data['records']
        self.assertEqual(326,len(rows))
        self.assertEqual(list(range(1,327)),[r['source_number'] for r in rows])
        self.assertEqual(326,len({r['id'] for r in rows}))
        self.assertEqual([28,25,33,17,33,8,28,17,13,124],[s['count'] for s in data['subjects']])
        for section in data['subjects']:
            group=[r for r in rows if r['section']==section['section']]
            self.assertEqual(list(range(1,section['count']+1)),[r['section_number'] for r in group])
            for r in group:
                self.assertTrue(r['title'] and r['author'])
                self.assertEqual(data['source']+'#'+section['anchor'],r['source_url'])
                self.assertIn(r['source_reference'],(self.output/f'pensadores/kant/libros/{r["id"]}/index.html').read_text())
        crusius=next(r for r in rows if r['id']=='KAN-X-027')
        self.assertEqual(('Logica','Crusius'),(crusius['title'],crusius['author']))
        with (ROOT/'static/pensadores/catalogo-kant.csv').open(encoding='utf-8-sig') as f:
            self.assertEqual([r['id'] for r in rows],[r['id'] for r in csv.DictReader(f)])

    def test_nietzsche_keeps_source_records_and_distinguishes_authors_from_contributors(self):
        import csv
        data=json.loads((ROOT/'static/pensadores/catalogo-nietzsche.json').read_text())
        rows=data['records']
        self.assertEqual(1399,len(rows))
        self.assertEqual(1399,len({r['ppn'] for r in rows}))
        self.assertEqual(1399,sum(p['records'] for p in data['source_pages']))
        self.assertEqual(list(range(1,48)),[p['page'] for p in data['source_pages']])
        for r in rows:
            self.assertEqual('NIE-'+r['ppn'],r['id'])
            self.assertEqual('https://suche.klassik-stiftung.de/#/details?id=/resources/id/object/haab/'+r['ppn'],r['source_url'])
            self.assertTrue(r['title'] and r['author'])
            if not r['author_source']:
                self.assertEqual('Autor no indicado en la fuente',r['author'])
        aristotle=next(r for r in rows if r['ppn']=='211288209')
        self.assertEqual('Aristóteles',aristotle['author'])
        self.assertIn('Ueberweg',aristotle['title_source'])
        self.assertEqual('Lucrecio',next(r for r in rows if r['ppn']=='333725972')['author'])
        with (ROOT/'static/pensadores/catalogo-nietzsche.csv').open(encoding='utf-8-sig') as f:
            self.assertEqual([r['id'] for r in rows],[r['id'] for r in csv.DictReader(f)])

    def test_inventory_survives_integration(self):
        path=ROOT/'static/pensadores/catalogo-spinoza.json'
        data=json.loads(path.read_text())
        html=(ROOT/'templates/pensadores/spinoza/index.html').read_text()
        inline=json.loads(re.search(r'<script id="collection-data" type="application/json">(.*?)</script>',html,re.S)[1])
        self.assertEqual(data,inline)
        rows=data['records']
        self.assertEqual(159,len(rows))
        self.assertEqual(159,len({r['id'] for r in rows}))
        self.assertEqual(162,sum(len(r['identifications']) for r in rows))
        for row in rows:
            for ident in row['identifications']:
                self.assertEqual('www.iliesi.cnr.it',urlsplit(ident['source_url']).hostname)

    def test_smith_preserves_asl_identifiers_locations_and_full_html_fallback(self):
        import csv
        data=json.loads((ROOT/'static/pensadores/catalogo-adam-smith.json').read_text())
        rows=data['records']
        self.assertEqual(1870,len(rows))
        self.assertEqual(1870,len({r['asl_id'] for r in rows}))
        self.assertEqual(list(range(1,95)),[p['page'] for p in data['source_pages']])
        self.assertEqual(402,sum(r['location'].lower()=='unknown' for r in rows))
        for r in rows:
            self.assertEqual(f'SMI-{r["asl_id"]:04}',r['id'])
            self.assertEqual(f'https://adamsmithslibrary.gla.ac.uk/book/{r["asl_id"]}',r['source_url'])
            self.assertEqual(f'ASL {r["asl_id"]}',r['source_reference'])
            self.assertTrue(r['title'] and r['author'])
        with (ROOT/'static/pensadores/catalogo-adam-smith.csv').open(encoding='utf-8-sig') as f:
            self.assertEqual([r['id'] for r in rows],[r['id'] for r in csv.DictReader(f)])
        page=(self.output/'pensadores/adam-smith/index.html').read_text()
        self.assertIn('ASL 323',page)
        script=(ROOT/'static/pensadores/adam-smith.js').read_text()
        self.assertIn('if(!response.ok)',script)
        self.assertIn("r.location.toLowerCase()==='unknown'",script)

    def test_borges_selection_preserves_volumes_and_links_to_exact_source_pages(self):
        import csv
        data=json.loads((ROOT/'static/pensadores/catalogo-borges.json').read_text())
        rows=data['records']
        self.assertEqual(153,len(rows))
        self.assertEqual(153,len({r['id'] for r in rows}))
        self.assertEqual(153,sum(s['count'] for s in data['subjects']))
        self.assertEqual(19,len(data['subjects']))
        for r in rows:
            self.assertFalse(r['author_source'].startswith('Borges,'))
            self.assertGreaterEqual(r['printed_page'],18)
            self.assertLessEqual(r['printed_page'],59)
            self.assertEqual(r['printed_page']+2,r['pdf_page'])
            self.assertEqual(data['source_pdf']+f'#page={r["pdf_page"]}',r['source_url'])
            self.assertEqual(data['source'],r['catalog_source'])
            self.assertGreater(len(r['citation']),80)
        self.assertEqual(3,sum(len(r.get('additional_source_pages',[])) for r in rows))
        lucretius=next(r for r in rows if r['id']=='BOR-040-03')
        self.assertEqual(('Lucrecio','On the Nature of Things',42),(lucretius['author'],lucretius['title'],lucretius['pdf_page']))
        self.assertIn('1973',lucretius['ownership_evidence'])
        self.assertEqual(2,len([r for r in rows if r['author']=='John Donne']))
        with (ROOT/'static/pensadores/catalogo-borges.csv').open(encoding='utf-8-sig') as f:
            self.assertEqual([r['id'] for r in rows],[r['id'] for r in csv.DictReader(f)])
        page=(self.output/'pensadores/borges/index.html').read_text()
        self.assertIn('Mercedes Dip',page)
        self.assertIn('Biblioteca personal',page)

if __name__=='__main__':unittest.main()
