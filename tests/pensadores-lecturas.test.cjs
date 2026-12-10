const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const api=require('../static/pensadores/lecturas.js');
const data=JSON.parse(fs.readFileSync(path.join(root,'static/pensadores/catalogo-spinoza.json'),'utf8'));

test('each curated work is traceable to actual inventory entries and identifications',()=>{
  assert.equal(api.works.length,10);
  assert.equal(new Set(api.works.map(w=>w.id)).size,10);
  const covered=[];
  for(const w of api.works){
    assert.ok(w.query&&w.title&&w.author);
    assert.equal(new URL(w.source).protocol,'https:');
    for(const id of w.records){
      const r=data.records.find(r=>r.id===id);assert.ok(r,id);
      assert.ok(r.identifications.some(c=>w.atss.includes(c.atss_id)),id);
      covered.push(id);
    }
  }
  assert.equal(new Set(covered).size,12);
  assert.equal(api.workForRecord('SPI-044'),api.workForRecord('SPI-046'));
  assert.equal(api.workForRecord('SPI-105'),api.workForRecord('SPI-128'));
});

test('every entry has explicit search options with the correct affiliate, without mutating history',()=>{
  const before=JSON.stringify(data);
  for(const r of data.records){
    const options=api.searchOptions(r);assert.ok(options.length);
    for(const o of options){
      const u=new URL(api.searchUrl(o.query));
      assert.equal(u.origin,'https://www.buscalibre.com.ar');
      assert.equal(u.pathname,'/libros/search');
      assert.equal(u.searchParams.get('afiliado'),'d121bda5246c64620456');
      assert.equal(u.searchParams.get('q'),o.query);
    }
  }
  assert.equal(JSON.stringify(data),before);
  assert.equal(data.records.length,159);
});

test('unreviewed and ambiguous entries keep separate original-title searches',()=>{
  const r=data.records.find(r=>r.id==='SPI-023');
  const options=api.searchOptions(r);
  assert.equal(options.length,3);
  assert.ok(options.every(o=>o.reviewed===false));
  assert.ok(options[0].query.includes(r.identifications[0].title));
  const anonymous=data.records.find(r=>r.identifications.some(c=>c.author==='Sin atribución en la fuente'));
  assert.ok(api.searchOptions(anonymous).every(o=>!o.query.includes('Sin atribución')));
});

test('affiliate queries survive accents and punctuation without adding URL parameters',()=>{
  const q='Séneca & Lucilio? edición #1';const u=new URL(api.searchUrl(q));
  assert.equal(u.searchParams.get('q'),q);assert.equal([...u.searchParams.keys()].length,2);
  assert.equal(u.hash,'');
});

test('initial selection offers historical records, and the collection resolves deep links',()=>{
  const portal=fs.readFileSync(path.join(root,'templates/pensadores/index.html'),'utf8');
  const collection=fs.readFileSync(path.join(root,'templates/pensadores/spinoza/index.html'),'utf8');
  assert.ok(!portal.includes('data-reading-selection'));
  assert.ok(!portal.includes('De sus estantes'));
  assert.ok(collection.includes('data-reading-selection'));
  assert.ok(collection.includes('enlaces de afiliado'));
  assert.ok(collection.indexOf('id="leer-hoy"')<collection.indexOf('id="explorar"'));
  assert.ok(collection.includes('PensadoresLecturas.appendOptions(body,r)'));
  assert.ok(collection.includes("new URLSearchParams(window.location.search).get('libro')"));
});
