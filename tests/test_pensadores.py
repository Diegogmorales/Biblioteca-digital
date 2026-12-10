import json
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
    def test_personal_library_entry_points(self):
        for name in ('index.html','salas.html','biblioteca_3d.html','estadisticas.html'):
            self.assertIn('/pensadores/',Links((ROOT/'templates'/name).read_text()).hrefs,name)

    def test_collection_return_and_download_links_resolve(self):
        for page in (ROOT/'templates/pensadores/index.html',ROOT/'templates/pensadores/spinoza/index.html',ROOT/'templates/pensadores/montaigne/index.html'):
            for href in Links(page.read_text()).hrefs:
                u=urlsplit(href)
                if u.scheme or not u.path.startswith('/pensadores/') and not u.path.startswith('/static/pensadores/'):
                    continue
                target=ROOT/('static' if u.path.startswith('/static/') else 'templates')/u.path.lstrip('/').removeprefix('static/')
                if target.is_dir():target=target/'index.html'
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

if __name__=='__main__':unittest.main()
