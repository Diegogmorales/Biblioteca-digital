"""Coverage and fidelity of the complete supplied Darwin catalogue."""
from collections import Counter
import csv
import gzip
from hashlib import sha256
import json
from pathlib import Path
import unittest

from scripts.import_darwin import build_data, parse_snapshot

ROOT = Path(__file__).resolve().parents[1]

class DarwinCatalogueTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = json.loads((ROOT/'static/pensadores/catalogo-darwin.json').read_text())
        cls.raw = gzip.decompress((ROOT/'sources/darwin-complete-library.html.gz').read_bytes())
        cls.rebuilt,cls.audit = build_data(cls.raw,cls.data['legacy_bhl'])
        cls.records = cls.data['records']

    def test_full_source_rebuilds_the_published_data(self):
        self.assertEqual(self.rebuilt,self.data)
        self.assertEqual(10298,len(self.records))
        self.assertEqual(list(range(1,10299)),[r['source_number'] for r in self.records])
        self.assertEqual(10298,len({r['id'] for r in self.records}))
        self.assertEqual('a74b7abe0822b5937200b4e3c910c04d082fff69004565532b36fe55c88f1478',sha256(self.raw).hexdigest())
        self.assertEqual(self.audit,json.loads((ROOT/'sources/darwin-import-audit.json').read_text()))

    def test_every_source_character_and_http_link_is_preserved(self):
        self.assertTrue(self.audit['complete_text_coverage'])
        self.assertEqual(self.audit['source_text_sha256'],self.audit['imported_text_sha256'])
        self.assertEqual(19513,self.audit['source_http_link_count'])
        self.assertEqual(19513,sum(len(r['source_links']) for r in self.records))
        self.assertEqual(1,self.audit['non_http_links_not_activated'])
        for r in self.records:
            self.assertTrue(r['title'] and r['author'] and r['citation'])
            self.assertTrue(r['source_url'].endswith('#entrada-'+str(r['source_number'])))
            for link in r['source_links']:
                self.assertTrue(link['url'].startswith(('http://','https://')))
        self.assertIn('Zuckerkandl, Emil',self.records[-1]['citation'])

    def test_malformed_and_orphaned_entries_are_not_lost(self):
        self.assertEqual(5,len(self.audit['recovered_orphan_citations']))
        self.assertEqual(1,self.audit['repaired_malformed_tags'])
        for fragment in ['The cause of the paleness of tropical flowers','Commission of lunacy on Capt. Childe','Bevington, Louisa Sarah','Homeri Ilias: graece et latine','Neue Beobachtungen über die Lautäusserungen']:
            self.assertTrue(any(fragment in r['citation'] for r in self.records),fragment)
        self.assertEqual(4,self.audit['duplicate_citation_blocks'])
        # Duplicates describe the supplied catalogue, not an importer's
        # decision to discard editions or occurrences.
        self.assertEqual(10294,len({r['citation'] for r in self.records}))

    def test_recommendations_and_legacy_links_are_retained_without_double_counting(self):
        legacy = self.data['legacy_bhl']['records']
        self.assertEqual(317,len(legacy))
        by_id = {r['id']:r for r in self.records}
        for ident in ['DAR-BHL-50199','DAR-BHL-49216','DAR-BHL-49461','DAR-BHL-50194','DAR-BHL-21335']:
            self.assertIn(ident,by_id)
            self.assertTrue(by_id[ident]['copies'])
            self.assertIn('Darwin Online',by_id[ident]['source_reference'])
        self.assertEqual('Thomas Robert Malthus',by_id['DAR-BHL-49216']['author'])
        self.assertEqual(5,sum(r['id'].startswith('DAR-BHL-') for r in self.records))

    def test_csv_and_interface_cover_the_same_catalogue(self):
        with (ROOT/'static/pensadores/catalogo-darwin.csv').open(encoding='utf-8-sig') as stream:
            rows=list(csv.DictReader(stream))
        self.assertEqual([r['id'] for r in self.records],[r['id'] for r in rows])
        self.assertEqual([r['citation'] for r in self.records],[r['citation'] for r in rows])
        for path in ['templates/pensadores/darwin/index.html','templates/pensadores/index.html']:
            text=(ROOT/path).read_text()
            self.assertIn('10.298',text)
            self.assertIn('Darwin Online',text)
        self.assertEqual('Passiflora laurifolia, or Water lemon',self.records[2]['title'])
        self.assertTrue(any(r['title']=='Key-notes' and 'Bevington' in r['author'] for r in self.records))

if __name__=='__main__':unittest.main()
