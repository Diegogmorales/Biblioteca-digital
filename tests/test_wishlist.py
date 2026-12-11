import importlib.util
import json
import tempfile
import unittest
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse, parse_qs

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('wishlist_build', ROOT / 'scripts/wishlist_build.py')
builder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(builder)


class Page(HTMLParser):
    def __init__(self, text):
        super().__init__()
        self.ids, self.cards, self.links, self.assets = [], [], [], []
        self.feed(text)

    def handle_starttag(self, tag, attributes):
        a = dict(attributes)
        if 'id' in a:
            self.ids.append(a['id'])
        if tag == 'article' and a.get('class') == 'book':
            self.cards.append(a)
        if tag == 'a':
            self.links.append(a)
        if tag == 'link' and a.get('rel') == 'stylesheet':
            self.assets.append(a['href'])
        if tag == 'script' and 'src' in a:
            self.assets.append(a['src'])


class WishlistTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = json.loads((ROOT / 'static/wishlist/libros.json').read_text())
        with tempfile.TemporaryDirectory() as directory:
            builder.build(ROOT, Path(directory))
            cls.html = (Path(directory) / 'wishlist/index.html').read_text()
        cls.page = Page(cls.html)

    def test_all_books_exist_in_static_html(self):
        books = self.data['books']
        self.assertEqual(len(books), 68)
        self.assertEqual(len(self.page.cards), 68)
        self.assertEqual(len(self.page.ids), len(set(self.page.ids)))
        self.assertEqual({b['id'] for b in books}, {a['id'] for a in self.page.cards})
        for book in books:
            self.assertTrue(book['search_query'])
            self.assertIn(book['title'], [a['data-title'] for a in self.page.cards])
        self.assertNotIn('<!-- WISHLIST_', self.html)
        self.assertNotIn('{{TOTAL}}', self.html)
        for asset in self.page.assets:
            self.assertTrue((ROOT / asset.lstrip('/')).is_file(), asset)

    def test_purchase_searches_have_exact_queries_and_disclosure(self):
        links = [a for a in self.page.links if a.get('class') == 'buy']
        self.assertEqual(len(links), 68)
        expected = Counter(b['search_query'] for b in self.data['books'])
        queries = []
        for a in links:
            u = urlparse(a['href'])
            self.assertEqual(u.netloc, 'www.buscalibre.com.ar')
            params = parse_qs(u.query)
            self.assertEqual(params['afiliado'], ['d121bda5246c64620456'])
            self.assertEqual(set(params), {'q', 'afiliado'})
            self.assertIn('sponsored', a['rel'])
            queries.extend(params['q'])
        self.assertEqual(Counter(queries), expected)
        self.assertIn('Los enlaces de BuscaLibre son de afiliado', self.html)

    def test_confirmed_choices_and_separate_volumes_are_preserved(self):
        by_id = {b['id']: b for b in self.data['books']}
        self.assertEqual(by_id['WIS-065']['title'], 'Anabolic Steroids: Demystified')
        self.assertIn('Katch', by_id['WIS-065']['author'])
        self.assertEqual(by_id['WIS-056']['edition_preference'], 'Última edición disponible')
        self.assertEqual([by_id[f'WIS-{i:03}']['volume'] for i in (3, 4, 5)], ['I', 'II', 'III'])
        self.assertEqual(sum(b['series'] == 'The Theoretical Minimum' for b in by_id.values()), 4)
        self.assertIn('Hermann Weyl', by_id['WIS-029']['author'])

    def test_navigation_reaches_the_sector(self):
        for name in ('index.html', 'biblioteca_3d.html', 'salas.html', 'estadisticas.html', 'pensadores/index.html'):
            self.assertIn('href="/wishlist/"', (ROOT / 'templates' / name).read_text(), name)


if __name__ == '__main__':
    unittest.main()
