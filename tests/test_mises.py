from collections import Counter
import csv
from hashlib import sha256
import json
from pathlib import Path
import re
import tempfile
import unittest
from scripts.import_mises import parse_ris, display_title
from scripts.pensadores_build import mises_source_pages, normalize_records, find_matches, load_collections

ROOT = Path(__file__).resolve().parents[1]


class MisesTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = json.loads((ROOT / 'static/pensadores/catalogo-mises.json').read_text())
        cls.original = (ROOT / 'static/pensadores/fuente-mises.ris').read_bytes()
        cls.raw = parse_ris(cls.original.decode('utf-8-sig'))

    def test_complete_export_is_preserved_and_reconciles_with_review(self):
        self.assertEqual('36a0c55b9e6f401cf0f430a186299056b5d34eb5b6aa02eca7a38c15dab3dc99', sha256(self.original).hexdigest())
        self.assertEqual(2268, len(self.raw))
        included = self.data['records']; review = self.data['review_records']
        self.assertEqual(2261, len(included)); self.assertEqual(7, len(review))
        self.assertEqual({r['ID'][0] for r in self.raw}, {r['alma_id'] for r in included+review})
        self.assertFalse({r['alma_id'] for r in included} & {r['alma_id'] for r in review})
        lookup = {r['ID'][0]: r for r in self.raw}
        for r in included+review:
            self.assertEqual(lookup[r['alma_id']], r['source_fields'])
            self.assertEqual(lookup[r['alma_id']]['AU'] if 'AU' in lookup[r['alma_id']] else [], r['contributors_source'])
        self.assertEqual({'Libro': 2225, 'Publicación periódica': 17, 'Tesis': 17, 'Mapa': 2}, dict(Counter(r['material'] for r in included)))
        self.assertEqual(17, sum('Ludwig von Mises Library' not in r['source_fields']['KW'] for r in included))

    def test_posthumous_dates_do_not_become_claimed_personal_possessions(self):
        expected = {'alma991001920019707081','alma991001900989707081','alma991002294779707081',
                    'alma991002076939707081','alma991002026219707081','alma991002294799707081','alma991001721569707081'}
        self.assertEqual(expected, {r['alma_id'] for r in self.data['review_records']})
        for r in self.data['review_records']:
            self.assertEqual('por_revisar', r['inclusion_status'])
            self.assertTrue(r['review_reason'])
            self.assertTrue(int(r['year']) > 1973)
        self.assertNotIn('MIS-991002076939707081', {r['id'] for r in self.data['records']})

    def test_roles_are_not_invented_and_ambiguous_names_do_not_auto_match(self):
        rows = {r['alma_id']:r for r in self.data['records']}
        tribute = rows['alma991002294649707081']
        self.assertFalse(tribute['matching_eligible'])
        self.assertEqual('Responsabilidad según el catálogo', tribute['author_label'])
        self.assertIn('Streissler', tribute['author'])
        novel = rows['alma991002299179707081']
        self.assertEqual('Gustave Flaubert', novel['author'])
        self.assertIn('Aveling, Eleanor Marx', novel['contributors_source'])
        other = {'id':'other','records':normalize_records('other',{'source':'https://example.com','records':[{'id':'one','title':tribute['title'],'author':tribute['author'],'source_url':'https://example.com'}]})}
        collection = {'id':'mises','records':normalize_records('mises',{'source':'https://example.com','records':[tribute]})}
        self.assertEqual([],find_matches([collection,other], {'works':[]}))

    def test_source_pages_include_all_original_records_but_review_is_separate(self):
        with tempfile.TemporaryDirectory() as directory:
            out = Path(directory); (out / 'static/pensadores').mkdir(parents=True)
            mises_source_pages(ROOT, out)
            pages = list((out / 'pensadores/mises/fuente').glob('*/index.html'))
            self.assertEqual(23,len(pages))
            html_by_path = {'/'+str(p.parent.relative_to(out))+'/':p.read_text() for p in pages}
            found = set()
            for html in html_by_path.values():
                found.update(re.findall(r'id="registro-(alma\d+)"', html))
                self.assertIn('no es una página institucional', html)
            self.assertEqual({r['ID'][0] for r in self.raw}, found)
            for r in self.data['records']+self.data['review_records']:
                path, fragment = r['source_url'].split('#')
                self.assertIn('id="'+fragment+'"', html_by_path[path])
            appendix = (out / 'pensadores/mises/por-revisar/index.html').read_text()
            self.assertEqual(7, appendix.count('class="source-record"'))
            ui = json.loads((out / 'static/pensadores/mises-ui.json').read_text())
            self.assertEqual(2261, len(ui['records']))
            self.assertNotIn('MIS-991002076939707081', {r['id'] for r in ui['records']})
        with (ROOT / 'static/pensadores/catalogo-mises.csv').open(encoding='utf-8-sig') as stream:
            exported = list(csv.DictReader(stream))
        self.assertEqual(2261,len(exported))
        for expected, actual in zip(self.data['records'],exported):
            self.assertEqual(expected['source_fields'],json.loads(actual['ris_fields_json']))

    def test_ris_continuations_and_malformed_records(self):
        parsed=parse_ris('TY  - BOOK\nT1  - Title\n  continued\nAU  - One\nAU  - Two\nER  -\n')
        self.assertEqual(['Title continued'],parsed[0]['T1'])
        self.assertEqual(['One','Two'],parsed[0]['AU'])
        with self.assertRaises(ValueError):parse_ris('TY  - BOOK\nT1  - Unclosed\n')
        self.assertEqual('Madame Bovary',display_title('Madame Bovary / Gustave Flaubert ; translated by X.'))

    def test_cross_library_links_exclude_review_appendix(self):
        matches=find_matches(load_collections(ROOT),json.loads((ROOT / 'static/pensadores/equivalencias.json').read_text()))
        wealth=next(w for w in matches if w['id']=='riqueza-de-las-naciones')
        self.assertEqual(['adam-smith','hayek','mises'],wealth['libraries'])
        review_ids={r['id'] for r in self.data['review_records']}
        for work in matches:
            self.assertFalse(review_ids & {r['id'] for r in work['members']})
        self.assertTrue(any('mises' in w['libraries'] and 'nietzsche' in w['libraries'] for w in matches))


if __name__ == '__main__':unittest.main()
