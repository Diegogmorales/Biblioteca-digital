const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const api=require('../static/pensadores/lecturas.js');
const data=JSON.parse(fs.readFileSync(path.join(root,'static/pensadores/catalogo-spinoza.json'),'utf8'));

test('Mises reading bridges exclude posthumous records and preserve traceable source editions',()=>{
  const data=JSON.parse(fs.readFileSync(path.join(root,'static/pensadores/catalogo-mises.json'),'utf8'));
  const works=api.collections.mises;
  assert.equal(works.length,5);
  for(const work of works){
    assert.ok(work.availability_source&&work.query);
    for(const id of work.records){
      const row=data.records.find(r=>r.id===id);assert.ok(row,id);
      assert.equal(row.inclusion_status,'incluido');
      assert.ok(!data.review_records.some(r=>r.id===id));
      assert.ok(row.source_url.startsWith('/pensadores/mises/fuente/'));
    }
    assert.equal(new URL(api.searchUrl(work.query)).searchParams.get('afiliado'),'d121bda5246c64620456');
  }
  const page=fs.readFileSync(path.join(root,'templates/pensadores/mises/index.html'),'utf8');
  assert.ok(page.indexOf('id="leer-hoy"')<page.indexOf('id="explorar"'));
  assert.ok(page.includes('2.261')&&page.includes('/pensadores/mises/por-revisar/'));
  const js=fs.readFileSync(path.join(root,'static/pensadores/mises.js'),'utf8');
  assert.ok(!js.includes('buscalibre'));
  assert.ok(!js.includes('Hayek')&&!js.includes('Salzburg'));
});

test('Darwin presents five historical works with BuscaLibre affiliate searches',()=>{
  const {records}=JSON.parse(fs.readFileSync(path.join(root,'static/pensadores/catalogo-darwin.json'),'utf8'));
  const selection=api.collections.darwin;
  assert.equal(selection.length,5);
  for(const work of selection){
    assert.ok(records.some(record=>record.id===work.records[0]), work.title);
    const url=new URL(api.searchUrl(work.query));
    assert.equal(url.origin,'https://www.buscalibre.com.ar');
    assert.equal(url.searchParams.get('afiliado'),'d121bda5246c64620456');
    assert.equal(url.searchParams.get('q'),work.query);
  }
  const page=fs.readFileSync(path.join(root,'templates/pensadores/darwin/index.html'),'utf8');
  assert.match(page,/href="#leer-hoy"/);
  assert.match(page,/id="leer-hoy"[\s\S]*data-reading-selection="darwin"[\s\S]*id="explorar"/);
  assert.ok(page.includes('/static/pensadores/lecturas.css')&&page.includes('/static/pensadores/lecturas.js'));
  assert.ok(page.includes('Son enlaces de afiliado'));
});

test('Newton displays affiliate searches for five works documented in his library',()=>{
  const {records}=JSON.parse(fs.readFileSync(path.join(root,'static/pensadores/catalogo-newton.json'),'utf8'));
  const page=fs.readFileSync(path.join(root,'templates/pensadores/newton/index.html'),'utf8');
  assert.match(page,/id="leer-hoy"[\s\S]*data-reading-selection="newton"[\s\S]*id="explorar"/);
  assert.match(page,/id="books" data-collection="newton"/);
  assert.match(page,/Son enlaces de afiliado/);
  assert.equal(api.collections.newton.length,5);
  for(const work of api.collections.newton){
    for(const id of work.records) assert.equal(records.find(record=>record.id===id)?.author,work.author,id);
    assert.equal(new URL(api.searchUrl(work.query)).searchParams.get('afiliado'),'d121bda5246c64620456');
  }
});

test('Hayek reading bridges use owned copies and only the curated selection offers purchase searches',()=>{
  const source=JSON.parse(fs.readFileSync(path.join(root,'static/pensadores/catalogo-hayek.json'),'utf8'));
  const excluded=JSON.parse(fs.readFileSync(path.join(root,'sources/hayek-exclusion-audit.json'),'utf8')).excluded_records;
  const works=api.collections.hayek;
  assert.equal(works.length,5);
  for(const work of works){
    assert.ok(work.query&&work.availability_source&&work.availability_checked_at);
    for(const id of work.records){
      const row=source.records.find(r=>r.id===id);
      assert.ok(row,id);
      assert.ok(!excluded.some(e=>e.barcode===row.barcode));
      assert.ok(row.source_url.startsWith('/pensadores/hayek/fuente/'));
    }
    assert.equal(new URL(api.searchUrl(work.query)).searchParams.get('afiliado'),'d121bda5246c64620456');
  }
  const page=fs.readFileSync(path.join(root,'templates/pensadores/hayek/index.html'),'utf8');
  assert.ok(page.indexOf('id="leer-hoy"')<page.indexOf('id="explorar"'));
  assert.ok(page.includes('id="material"'));
  assert.ok(page.includes('19 filas'));
  const js=fs.readFileSync(path.join(root,'static/pensadores/hayek.js'),'utf8');
  assert.ok(!js.includes('buscalibre'));
  assert.ok(!js.includes('Nietzsche'));
  assert.ok(js.includes("'#material'"));
});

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

test('only curated works offer affiliate searches, without mutating history',()=>{
  const before=JSON.stringify(data);
  for(const w of api.works){
    const u=new URL(api.searchUrl(w.query));
    assert.equal(u.origin,'https://www.buscalibre.com.ar');
    assert.equal(u.pathname,'/libros/search');
    assert.equal(u.searchParams.get('afiliado'),'d121bda5246c64620456');
    assert.equal(u.searchParams.get('q'),w.query);
  }
  assert.equal(api.workForRecord('SPI-013'),null);
  assert.equal(JSON.stringify(data),before);
  assert.equal(data.records.length,159);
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
  assert.ok(!collection.includes('PensadoresLecturas.appendOptions'));
  assert.ok(collection.includes("sourceLink('Consultar inventario',r.inventory_source)"));
  assert.ok(collection.includes("new URLSearchParams(window.location.search).get('libro')"));
});


test('Montaigne selection maps each current work to its documented historical record',()=>{
  const records=JSON.parse(fs.readFileSync(path.join(root,'static/pensadores/catalogo-montaigne.json'),'utf8')).records;
  assert.equal(api.collections.montaigne.length,5);
  const expected={'naturaleza':'MON-056','filosofos':'MON-027','tragedias':'MON-087','eneida':'MON-103','vidas':'MON-106'};
  for(const w of api.collections.montaigne){
    assert.deepEqual(w.records,[expected[w.id]]);
    const record=records.find(r=>r.id===w.records[0]);
    assert.equal(record.author,w.author);
    assert.ok(w.query.includes(w.author));
    assert.ok(new URL(w.availability_source).hostname.includes('buscalibre'));
    assert.equal(new URL(api.searchUrl(w.query)).searchParams.get('afiliado'),'d121bda5246c64620456');
  }
  assert.match(records.find(r=>r.id==='MON-103').title,/Æneis/);
});

test('Kant reading selection links documented works and keeps commercial links out of historical fichas',()=>{
  const data=JSON.parse(fs.readFileSync(path.join(root,'static/pensadores/catalogo-kant.json'),'utf8'));
  const expected={naturaleza:'KAN-I-016',religion:'KAN-X-057',nathan:'KAN-I-014',gusto:'KAN-X-086',fabulas:'KAN-I-001'};
  assert.equal(api.collections.kant.length,5);
  for(const w of api.collections.kant){
    assert.deepEqual(w.records,[expected[w.id]]);
    const r=data.records.find(r=>r.id===w.records[0]);
    assert.ok(r);assert.equal(r.author,w.author);
    assert.ok(new URL(w.availability_source).hostname.includes('buscalibre'));
    assert.equal(new URL(api.searchUrl(w.query)).searchParams.get('afiliado'),'d121bda5246c64620456');
  }
  const script=fs.readFileSync(path.join(root,'static/pensadores/kant.js'),'utf8');
  assert.ok(!script.toLowerCase().includes('buscalibre'));
  assert.ok(script.includes('r.source_reference'));
});

test('Adam Smith selection offers five sourced works and preserves duplicate historical records',()=>{
  const records=JSON.parse(fs.readFileSync(path.join(root,'static/pensadores/catalogo-adam-smith.json'),'utf8')).records;
  const selection=api.collections['adam-smith'];
  assert.equal(selection.length,5);
  const expected={comercio:['SMI-0323'],'naturaleza-humana':['SMI-0860','SMI-0859'],leyes:['SMI-1200'],'sociedad-civil':['SMI-0624'],delitos:['SMI-0156']};
  for(const work of selection){
    assert.deepEqual(work.records,expected[work.id]);
    for(const id of work.records)assert.equal(records.find(r=>r.id===id).author,work.author);
    assert.ok(new URL(work.availability_source).hostname.includes('buscalibre'));
    assert.equal(new URL(api.searchUrl(work.query)).searchParams.get('afiliado'),'d121bda5246c64620456');
  }
  assert.equal(records.length,1870);
  const script=fs.readFileSync(path.join(root,'static/pensadores/adam-smith.js'),'utf8');
  assert.ok(!script.toLowerCase().includes('buscalibre'));
});

test('Borges reading bridges use documented copies, with Lucretius and both volumes of Schopenhauer',()=>{
  const data=JSON.parse(fs.readFileSync(path.join(root,'static/pensadores/catalogo-borges.json'),'utf8'));
  const selection=api.collections.borges;
  assert.equal(selection.length,5);
  const expected={naturaleza:['BOR-040-03'],karamazov:['BOR-024-03'],hamlet:['BOR-026-04'],'moby-dick':['BOR-029-03'],voluntad:['BOR-042-03','BOR-042-04','BOR-042-05','BOR-043-01']};
  for(const work of selection){
    assert.deepEqual(work.records,expected[work.id]);
    for(const id of work.records)assert.equal(data.records.find(r=>r.id===id).author,work.author);
    assert.ok(new URL(work.availability_source).hostname.includes('buscalibre'));
    assert.equal(new URL(api.searchUrl(work.query)).searchParams.get('afiliado'),'d121bda5246c64620456');
  }
  const script=fs.readFileSync(path.join(root,'static/pensadores/borges.js'),'utf8');
  assert.ok(!script.toLowerCase().includes('buscalibre'));
});

test('Nietzsche recommendations link real historical records, with no commercial links in fichas',()=>{
  const data=JSON.parse(fs.readFileSync(path.join(root,'static/pensadores/catalogo-nietzsche.json'),'utf8'));
  const selection=api.collections.nietzsche;
  assert.equal(selection.length,5);
  for(const work of selection){
    assert.ok(work.availability_source.startsWith('https://www.buscalibre.com.ar/'));
    for(const id of work.records)assert.ok(data.records.some(r=>r.id===id));
    const url=new URL(api.searchUrl(work.query));
    assert.equal(url.searchParams.get('afiliado'),'d121bda5246c64620456');
  }
  const script=fs.readFileSync(path.join(root,'static/pensadores/nietzsche.js'),'utf8');
  assert.ok(!script.toLowerCase().includes('buscalibre'));
  assert.ok(!script.includes('Borges lector'));
});

test('Russell reading bridges use only chronologically included source rows',()=>{
  const data=JSON.parse(fs.readFileSync(path.join(root,'static/pensadores/catalogo-russell.json'),'utf8'));
  const selection=api.collections.russell;
  assert.equal(selection.length,5);
  const expectedRows=[1143,1222,1181,1647,1747];
  selection.forEach((work,i)=>{
    assert.ok(work.records.length);
    assert.equal(data.records.find(r=>r.id===work.records[0]).source_row,expectedRows[i]);
    for(const id of work.records){
      const record=data.records.find(r=>r.id===id);
      assert.ok(record);
      assert.equal(record.inclusion_status,'incluido');
      assert.ok(record.date_bounds[1]<1970);
    }
    assert.ok(new URL(work.availability_source).hostname.includes('buscalibre'));
    assert.equal(new URL(api.searchUrl(work.query)).searchParams.get('afiliado'),'d121bda5246c64620456');
  });
});

test('Hawking reading selection links six documented copies of five works without altering source titles',()=>{
  const {records}=JSON.parse(fs.readFileSync(path.join(root,'static/pensadores/catalogo-hawking.json'),'utf8'));
  const works=api.collections.hawking;
  assert.equal(works.length,5);
  assert.equal(works.flatMap(w=>w.records).length,6);
  for(const work of works){
    assert.ok(work.availability_source&&work.availability_checked_at);
    for(const id of work.records)assert.ok(records.some(r=>r.id===id),id);
    const url=new URL(api.searchUrl(work.query));
    assert.equal(url.searchParams.get('afiliado'),'d121bda5246c64620456');
    assert.equal(url.searchParams.get('q'),work.query);
  }
  const endless=works.find(w=>w.id==='universo');
  assert.equal(endless.title,'Endless Universe');
  assert.deepEqual(endless.records,['HAW-co8863398','HAW-co8863681']);
  const page=fs.readFileSync(path.join(root,'templates/pensadores/hawking/index.html'),'utf8');
  assert.ok(page.indexOf('id="leer-hoy"')<page.indexOf('id="explorar"'));
});
