import json
from pathlib import Path
import unittest
from scripts.pensadores_build import find_matches,load_collections,normalize_records

ROOT=Path(__file__).resolve().parents[1]

def library(slug,rows):
    records=[{'id':str(i),'title':title,'author':author,'source_url':'https://example.com/source'} for i,(title,author) in enumerate(rows)]
    data={'collection':slug,'source':'https://example.com/catalogue','records':records}
    return {'id':slug,'records':normalize_records(slug,data)}

class MatchingTests(unittest.TestCase):
    def test_reviewed_cross_language_equivalences_have_real_source_records(self):
        matches=find_matches(load_collections(ROOT),json.loads((ROOT/'static/pensadores/equivalencias.json').read_text()))
        reviewed=[w for w in matches if w['kind']=='reviewed']
        expected_libraries={
            'dialogos-de-amor':['montaigne','spinoza'],
            'historia-de-alejandro-magno':['montaigne','spinoza'],
            'de-la-naturaleza':['adam-smith','borges','kant','montaigne','nietzsche'],
            'dialogos-religion-natural':['adam-smith','kant'],
            'historia-sociedad-civil':['adam-smith','hayek','kant'],
            'religion-limites-razon':['borges','kant'],
            'ensayos-bacon':['borges','hayek','spinoza'],
            'mundo-voluntad-representacion':['borges','nietzsche'],
            'riqueza-de-las-naciones':['adam-smith','hayek','mises'],
        }
        self.assertEqual(set(expected_libraries),{w['id'] for w in reviewed})
        for work in reviewed:
            self.assertEqual(expected_libraries[work['id']],work['libraries'])
            self.assertEqual('reviewed',work['kind'])
        dialogue=next(w for w in matches if w['id']=='dialogos-de-amor')
        self.assertEqual({'MON-055','SPI-048'},{r['id'] for r in dialogue['members']})
        lucretius=next(w for w in matches if w['id']=='de-la-naturaleza')
        self.assertEqual({'KAN-I-016','MON-056','SMI-1055','SMI-1056','SMI-1057','BOR-040-03','NIE-333725972'},{r['id'] for r in lucretius['members']})
        hobbes=next(w for w in matches if w['title']=='Elementa philosophica de cive')
        self.assertEqual(['adam-smith','spinoza'],hobbes['libraries'])
        self.assertEqual('exact',hobbes['kind'])

    def test_exact_matching_extends_to_three_libraries_and_deduplicates_presences(self):
        collections=[library('one',[('Filosofía natural','Pérez, María'),('Filosofía natural','Pérez, María')]),library('two',[('FILOSOFIA NATURAL','Maria Perez')]),library('future',[('Filosofía natural!','María Pérez')])]
        matches=find_matches(collections,{'works':[]})
        self.assertEqual(1,len(matches))
        self.assertEqual(3,len(matches[0]['libraries']))
        self.assertEqual(4,len(matches[0]['members']))

    def test_generic_titles_same_authors_and_different_authors_are_not_false_matches(self):
        collections=[library('one',[('Opera','Virgilio'),('Tragedias','Séneca'),('El príncipe','Maquiavelo'),('De vita solitaria','Petrarca'),('Libro singular','Varios autores')]),library('two',[('Opera','Virgilio'),('Tragedias','Sófocles'),('El príncipe','Otra persona'),('Il Petrarca','Petrarca'),('Libro singular','Varios autores')])]
        self.assertEqual([],find_matches(collections,{'works':[]}))

    def test_alternative_identifications_are_not_asserted_as_matches(self):
        one=library('one',[('Filosofía natural','María Pérez')]);one['records'][0]['ambiguous']=True
        two=library('two',[('Filosofía natural','María Pérez')])
        self.assertEqual([],find_matches([one,two],{'works':[]}))

    def test_collected_tragedies_and_german_works_need_reviewed_equivalences(self):
        rows=[('Sophoclis tragoediae','Sophocles'),('Goethes sämmtliche Werke','Goethe')]
        self.assertEqual([],find_matches([library('one',rows),library('two',rows)],{'works':[]}))

if __name__=='__main__':unittest.main()
