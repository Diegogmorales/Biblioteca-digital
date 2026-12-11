import csv
from collections import Counter
import json
from pathlib import Path
import re
import tempfile
import unittest
from scripts.import_hayek import HEADERS, author_and_imprint
from scripts.pensadores_build import hayek_source_pages, find_matches, load_collections

ROOT = Path(__file__).resolve().parents[1]


class HayekTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = json.loads((ROOT / 'static/pensadores/catalogo-hayek.json').read_text())
        cls.rows = cls.data['records']
        cls.audit = json.loads((ROOT / 'sources/hayek-exclusion-audit.json').read_text())

    def test_excluded_ownership_marks_are_respected(self):
        self.assertEqual(6797, len(self.rows))
        self.assertEqual(6816, self.data['provenance']['total_rows'])
        self.assertEqual(19, len(self.audit['excluded_records']))
        excluded = {r['source_row'] for r in self.audit['excluded_records']}
        self.assertEqual({37, 74, 1480, 1764, 2393, 2775, 2776, 2777, 2778, 3000,
                          3900, 4600, 4744, 4852, 4950, 4951, 4952, 4953, 5150}, excluded)
        included = {r['source_row'] for r in self.rows}
        self.assertFalse(included & excluded)
        self.assertEqual(set(range(2, 6818)), included | excluded)
        self.assertEqual(6797, len({r['id'] for r in self.rows}))
        self.assertEqual(6797, len({r['barcode'] for r in self.rows}))
        self.assertFalse({r['barcode'] for r in self.rows} & {r['barcode'] for r in self.audit['excluded_records']})

    def test_original_eleven_fields_survive_and_csv_agrees(self):
        for r in self.rows:
            self.assertEqual(HEADERS, list(r['source_fields']))
            self.assertEqual(r['source_fields']['Strichcode'], r['barcode'])
            self.assertEqual(r['source_fields']['Kurztitel'], r['title'])
            self.assertEqual(r['source_fields']['Titel'], r['title_source'])
            self.assertEqual(r['source_fields']['Autor / Impressum'], r['author_imprint_source'])
            self.assertEqual('HAY-' + r['barcode'].lstrip('+'), r['id'])
            self.assertIn(str(r['source_row']), r['source_reference'])
        with (ROOT / 'static/pensadores/catalogo-hayek.csv').open(encoding='utf-8-sig') as stream:
            rows = list(csv.DictReader(stream))
        self.assertEqual([r['id'] for r in self.rows], [r['id'] for r in rows])
        self.assertEqual({'Libro': 6557, 'Publicación periódica': 240}, dict(Counter(r['material'] for r in self.rows)))
        for expected, actual in zip(self.rows, rows):
            for header in HEADERS:
                self.assertEqual(expected['source_fields'][header], actual[header])

    def test_missing_author_is_not_replaced_by_the_publisher(self):
        author, original, imprint = author_and_imprint(' (London Routledge 1961)')
        self.assertEqual('Autor no indicado en el listado', author)
        self.assertEqual('', original)
        self.assertEqual('London Routledge 1961', imprint)
        self.assertEqual(('Brogan, Denis W.', 'Brogan, Denis W.', ''), author_and_imprint('Brogan, Denis W.'))

    def test_transcribed_source_links_resolve_to_original_rows(self):
        with tempfile.TemporaryDirectory() as directory:
            out = Path(directory)
            (out / 'static/pensadores').mkdir(parents=True)
            hayek_source_pages(ROOT, out)
            pages = list((out / 'pensadores/hayek/fuente').glob('*/index.html'))
            self.assertEqual(69, len(pages))
            ids = set()
            html_by_path = {}
            for page in pages:
                html = page.read_text()
                html_by_path['/' + str(page.parent.relative_to(out)) + '/'] = html
                ids.update(int(n) for n in re.findall(r'id="fila-(\d+)"', html))
                self.assertIn('no es una página institucional', html)
            self.assertEqual({r['source_row'] for r in self.rows}, ids)
            for r in self.rows:
                path, fragment = r['source_url'].split('#')
                html = html_by_path[path]
                self.assertIn('id="' + fragment + '"', html)
            ui = json.loads((out / 'static/pensadores/catalogo-hayek-ui.json').read_text())
            self.assertEqual([r['id'] for r in self.rows], [r['id'] for r in ui['records']])
            self.assertNotIn('source_fields', ui['records'][0])

    def test_reading_sources_and_cross_library_matches_stay_specific(self):
        by_id = {r['id']: r for r in self.rows}
        self.assertEqual('Flatland', by_id['HAY-DF78375902']['title'])
        self.assertEqual('Human action', by_id['HAY-DA6678907']['title'])
        matches = find_matches(load_collections(ROOT), json.loads((ROOT / 'static/pensadores/equivalencias.json').read_text()))
        wealth = next(w for w in matches if w['id'] == 'riqueza-de-las-naciones')
        self.assertEqual(['adam-smith', 'hayek', 'mises'], wealth['libraries'])
        self.assertEqual(8, len([r for r in wealth['members'] if r['collection'] == 'hayek']))
        self.assertNotIn('HAY-DF7980870X', {r['id'] for r in wealth['members']})
        self.assertTrue(any(w['libraries'] == ['borges', 'hayek'] for w in matches))
        self.assertTrue(any({'hayek', 'nietzsche'} <= set(w['libraries']) for w in matches))


if __name__ == '__main__':
    unittest.main()
