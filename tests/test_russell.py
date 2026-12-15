"""Source completeness, chronological uncertainty and ownership safeguards."""
from collections import Counter
import csv
from hashlib import sha256
import json
from pathlib import Path
import unittest

from scripts.import_russell import build_data, date_status, source_rows, HEADERS
from scripts.pensadores_build import find_matches, load_collections, is_owner_author

ROOT = Path(__file__).resolve().parents[1]


class RussellTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = json.loads((ROOT/'static/pensadores/catalogo-russell.json').read_text())
        cls.rows = sorted(cls.data['records']+cls.data['review_records'], key=lambda r:r['source_row'])

    def test_rebuild_preserves_all_rows_volumes_and_original_fields(self):
        path = ROOT/'sources/russell-library.xlsx'
        self.assertEqual('3d9eeda940d7e9ebebaa0fa1432d73f24c8a483697386698b4795934134e05dd',sha256(path.read_bytes()).hexdigest())
        self.assertEqual(self.data,build_data(path))
        self.assertEqual(3885,len(self.rows))
        self.assertEqual(2767,len({r['mms_id'] for r in self.rows}))
        self.assertEqual(list(range(2,3887)),[r['source_row'] for r in self.rows])
        self.assertEqual(3885,len({r['id'] for r in self.rows}))
        self.assertEqual(3590,len(self.data['records']))
        self.assertEqual(295,len(self.data['review_records']))
        for (n,fields),row in zip(source_rows(path),self.rows):
            self.assertEqual(n,row['source_row'])
            self.assertEqual(HEADERS,list(row['source_fields']))
            self.assertEqual(fields,row['source_fields'])
        self.assertEqual({'rarl':3852,'rarlo':33},dict(Counter(r['source_fields']['Location Code'] for r in self.rows)))
        with (ROOT/'static/pensadores/catalogo-russell.csv').open(encoding='utf-8-sig') as f:
            csv_rows=list(csv.DictReader(f))
        self.assertEqual(3885,len(csv_rows))
        for r,c in zip(self.rows,csv_rows):
            self.assertEqual(r['source_fields'],{k:c[k] for k in HEADERS})
            self.assertEqual(r['inclusion_status'],c['inclusion_status'])

    def test_dates_do_not_promote_recent_open_or_indeterminate_editions(self):
        cases={'1969.':'incluido','c1967.':'incluido','[1944-46].':'incluido','[186-?]':'incluido',
               '194u':'incluido','191?':'incluido','1906-61.':'incluido','1910-[37]':'incluido',
               'Anno Christi MDCLXXV-[1675-1679]':'incluido','[between 1880-1889].':'incluido',
               '1970.':'1970','[between 1956 and 1970]':'1970','2025.':'posterior',
               '1948-1971.':'intervalo','1956(1971)':'intervalo','19uu':'intervalo',
               '1931-':'abierto','1960-9999.':'abierto','[1955]-':'abierto',
               '19112.':'sin_fecha','':'sin_fecha','[n.d.].':'sin_fecha'}
        for text,expected in cases.items():
            self.assertEqual(expected,date_status(text)[0],text)
        for r in self.data['records']:
            self.assertLess(r['date_bounds'][1],1970,r['id'])
        for r in self.rows:
            if '2025' in r['year']:
                self.assertNotEqual('incluido',r['inclusion_status'])
        by_row={r['source_row']:r for r in self.rows}
        self.assertFalse(by_row[7]['matching_eligible'])  # Russell, Bertrand, author
        self.assertFalse(by_row[57]['matching_eligible'])  # Pirie, Antoinette, editor
        self.assertFalse(by_row[115]['matching_eligible'])  # Farwell, George, editor

    def test_review_and_owner_authored_works_never_become_shared_presences(self):
        collections=load_collections(ROOT)
        russell=next(c for c in collections if c['id']=='russell')
        matches=find_matches(collections,json.loads((ROOT/'static/pensadores/equivalencias.json').read_text()))
        review_ids={r['id'] for r in self.data['review_records']}
        members=[r for w in matches for r in w['members'] if r['collection']=='russell']
        self.assertTrue(members)
        self.assertFalse(review_ids & {r['id'] for r in members})
        self.assertTrue(all(r['scope_note'] for r in members))
        for r in members:
            self.assertFalse(is_owner_author(russell,r['author']))
            self.assertFalse(r['title'].casefold().startswith('principia mathematica'))
        own=[r for r in russell['records'] if is_owner_author(russell,r['author'])]
        self.assertGreater(len(own),150)
        self.assertFalse({r['id'] for r in own} & {r['id'] for r in members})
        # Mallock's poetic adaptation is not silently equated to the full poem.
        lucretius=next(w for w in matches if w['id']=='de-la-naturaleza')
        self.assertNotIn('russell',lucretius['libraries'])


if __name__ == '__main__':
    unittest.main()
