import json
from pathlib import Path
import unittest
from scripts.pensadores_build import find_matches,load_collections,normalize_records,is_owner_author,library_pairs,map_svg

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
            'principia-newton':['adam-smith','hawking','kant','russell'],
            'dos-nuevas-ciencias-galileo':['hawking','hayek','popper','russell'],
            'revoluciones-copernico':['adam-smith','hawking'],
            'logica-investigacion-popper':['hawking','hayek','russell'],
            'dialogos-de-amor':['montaigne','spinoza'],
            'historia-de-alejandro-magno':['montaigne','spinoza'],
            'de-la-naturaleza':['adam-smith','borges','kant','montaigne','newton','nietzsche'],
            'dialogos-religion-natural':['adam-smith','kant'],
            'historia-sociedad-civil':['adam-smith','hayek','kant'],
            'ensayos-bacon':['borges','hayek','keats','newton','spinoza'],
            'mundo-voluntad-representacion':['borges','nietzsche'],
            'riqueza-de-las-naciones':['hayek','mises'],
            'ensayo-principio-poblacion':['darwin','hayek','mises'],
            'meditaciones-metafisicas':['kant','newton','spinoza'],
            'geometria-descartes':['kant','newton','spinoza'],
            'principios-filosofia-descartes':['kant','newton','russell'],
            'ensayo-entendimiento-locke':['adam-smith','darwin','newton','popper','russell'],
            'de-officiis-ciceron':['adam-smith','newton'],
            'metamorfosis-ovidio':['borges','keats','newton'],
            'paraiso-perdido-milton':['adam-smith','darwin','keats'],
            'siglo-luis-xiv-voltaire':['adam-smith','keats'],
            'anatomia-melancolia-burton':['keats','russell'],
            'jerusalen-liberada-tasso':['darwin','keats','russell'],
            'revoluciones-romanas-vertot':['keats','newton'],
        }
        self.assertEqual(set(expected_libraries),{w['id'] for w in reviewed})
        for work in reviewed:
            self.assertEqual(expected_libraries[work['id']],work['libraries'])
            self.assertEqual('reviewed',work['kind'])
        dialogue=next(w for w in matches if w['id']=='dialogos-de-amor')
        self.assertEqual({'MON-055','SPI-048'},{r['id'] for r in dialogue['members']})
        lucretius=next(w for w in matches if w['id']=='de-la-naturaleza')
        self.assertEqual({'KAN-I-016','MON-056','SMI-1055','SMI-1056','SMI-1057','BOR-040-03','NIE-333725972','NEW-H990'},{r['id'] for r in lucretius['members']})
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

    def test_owner_is_excluded_as_a_presence_but_not_as_an_author_everywhere(self):
        owner=library('smith',[('La riqueza de las naciones','Smith, Adam'),('Otra obra','John Smith')])
        owner.update(name='Adam Smith',owner_author_names=['Adam Smith'])
        hayek=library('hayek',[('La riqueza de las naciones','Adam Smith')])
        mises=library('mises',[('La riqueza de las naciones','Adam Smith')])
        before=json.dumps(owner,sort_keys=True)
        matches=find_matches([owner,hayek,mises],{'works':[]})
        self.assertEqual(1,len(matches));self.assertEqual(['hayek','mises'],matches[0]['libraries'])
        self.assertEqual(before,json.dumps(owner,sort_keys=True))
        self.assertFalse(is_owner_author(owner,'John Smith'))
        self.assertFalse(is_owner_author(owner,'Oliver Goldsmith'))
        self.assertEqual([],find_matches([owner,hayek],{'works':[]}))

    def test_owner_aliases_initials_joint_names_and_distinct_relatives(self):
        collections={c['id']:c for c in load_collections(ROOT)}
        self.assertTrue(is_owner_author(collections['hayek'],'Hayek, Friedrich A. <<von>>'))
        self.assertTrue(is_owner_author(collections['hayek'],'Friedrich August von Hayek'))
        self.assertTrue(is_owner_author(collections['kant'],'Emanuel Kant'))
        self.assertTrue(is_owner_author(collections['mises'],'Ludwig von Mises; Ayau, Manuel F.'))
        self.assertFalse(is_owner_author(collections['mises'],'Von Mises, Richard'))
        self.assertTrue(is_owner_author(collections['montaigne'],'Étienne de La Boétie / Michel de Montaigne'))
        future={'name':'David Hume'}
        self.assertTrue(is_owner_author(future,'HUME, David'))

    def test_real_owner_books_keep_their_catalogue_records_without_shared_badges(self):
        collections=load_collections(ROOT)
        matches=find_matches(collections,json.loads((ROOT/'static/pensadores/equivalencias.json').read_text()))
        wealth=next(w for w in matches if w['id']=='riqueza-de-las-naciones')
        self.assertEqual(['hayek','mises'],wealth['libraries'])
        self.assertTrue(any(r['id']=='SMI-1561' for c in collections for r in c['records']))
        self.assertFalse(any(r['collection']=='adam-smith' for r in wealth['members']))
        self.assertNotIn('religion-limites-razon',{w['id'] for w in matches})
        for work in matches:
            for record in work['members']:
                collection=next(c for c in collections if c['id']==record['collection'])
                self.assertFalse(is_owner_author(collection,work['author']))

    def test_network_counts_all_pairs_and_never_selects_the_first_twelve_books(self):
        works=[{'id':str(i),'libraries':['hayek','mises']} for i in range(250)]
        works.append({'id':'other','libraries':['kant','spinoza','borges']})
        pairs=library_pairs(works)
        self.assertEqual(4,len(pairs))
        self.assertEqual(250,next(p['count'] for p in pairs if p['libraries']==['hayek','mises']))
        collections=[{'id':id,'name':id,'map_label':id} for id in ['hayek','mises','kant','spinoza','borges','future']]
        svg=map_svg(works,collections)
        for collection in collections:self.assertIn('data-library="'+collection['id']+'"',svg)
        self.assertEqual(4,svg.count('data-pair='))
        self.assertIn('kant,spinoza',svg)

if __name__=='__main__':unittest.main()
