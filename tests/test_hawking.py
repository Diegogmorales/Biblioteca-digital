import csv
import gzip
import json
from pathlib import Path
import unittest
from scripts.import_hawking import build_data, classify, primary
from scripts.pensadores_build import is_owner_author

ROOT=Path(__file__).resolve().parents[1]

class HawkingSourceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data=json.loads((ROOT/'static/pensadores/catalogo-hawking.json').read_text())
        cls.pool=json.loads(gzip.decompress((ROOT/'sources/hawking-office-smg-2025.json.gz').read_bytes()))
        cls.rows={r['museum_id']:r for r in cls.data['records']}

    def test_rebuild_preserves_every_selected_source_record_and_all_audit_decisions(self):
        self.assertEqual(self.data,build_data(ROOT))
        self.assertEqual(841,len(self.pool))
        self.assertEqual(349,len(self.rows))
        audit={a['museum_id']:a for a in self.data['selection_audit']}
        self.assertEqual(841,len(audit))
        self.assertEqual(492,sum(not a['included'] for a in audit.values()))
        for source in self.pool:
            uid=source['@admin']['uid']
            self.assertEqual(classify(source)[0],audit[uid]['included'])
            self.assertEqual(uid in self.rows,audit[uid]['included'])
            if uid in self.rows:
                row=self.rows[uid]
                self.assertEqual(primary(source,'description'),row['title_source'])
                self.assertEqual(primary(source,'title'),row['museum_title'])
                for key,value in row['source_fields'].items():self.assertEqual(source[key],value)
                self.assertTrue(row['title'])
        with (ROOT/'static/pensadores/catalogo-hawking.csv').open(encoding='utf-8-sig') as f:rows=list(csv.DictReader(f))
        self.assertEqual(349,len(rows))
        self.assertEqual({r['id'] for r in rows},{r['id'] for r in self.rows.values()})
        self.assertEqual((ROOT/'sources/hawking-office-smg-2025.json.gz').read_bytes(),(ROOT/'static/pensadores/fuente-hawking.json.gz').read_bytes())

    def test_sets_duplicates_and_exceptional_publications_are_not_lost_or_split(self):
        folders=[r for r in self.rows.values() if r['material']=='Carpeta de preprints']
        self.assertEqual(24,len(folders))
        self.assertTrue(all(not r['matching_eligible'] for r in folders))
        for uid in ['co8863442','co8863664','co8919663','co8863398','co8863681']:
            self.assertIn(uid,self.rows)
        for uid in ['co8796169','co8919712','co521668']:self.assertNotIn(uid,self.rows)
        self.assertEqual('Prueba de imprenta',self.rows['co8863442']['material'])
        self.assertEqual('Audiolibro',self.rows['co8863664']['material'])

    def test_authorship_conflicts_do_not_become_false_matches(self):
        self.assertFalse(self.rows['co8796001']['matching_eligible'])
        self.assertTrue(self.rows['co8796001']['source_note'])
        self.assertIn('Ferris',self.rows['co8863376']['author'])
        self.assertNotIn('Hawking',self.rows['co8863376']['author'])
        self.assertIn('Piran',self.rows['co8863812']['author'])
        self.assertIn('Weinberg',self.rows['co8863812']['author'])
        self.assertIn('DeWitt-Morette',self.rows['co8863596']['author'])
        for r in self.rows.values():
            if is_owner_author(self.data,r['author']):self.assertFalse(r['matching_eligible'])
        self.assertEqual('Isaac Newton',self.rows['co8863375']['author'])
        self.assertTrue(self.rows['co8863375']['matching_eligible'])

if __name__=='__main__':unittest.main()
