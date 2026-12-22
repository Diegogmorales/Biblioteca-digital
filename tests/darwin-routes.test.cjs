const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=fs.readFileSync(new URL('../worker/index.js',`file://${__filename}`),'utf8');
const loaded=import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const origin='https://example.com';
function assets(pages){
  const requests=[];
  return {requests,fetch:async request=>{
    const path=new URL(request.url).pathname; requests.push(path);
    if(/^\/static\/pensadores\/hawking-fichas\/[0-9a-f]\.json$/.test(path))return Response.json(pages);
    if(/^\/static\/pensadores\/popper-fichas\/[0-9a-f]{2}\.json$/.test(path))return Response.json(pages);
    if(path==='/static/pensadores/darwin-fichas/ab.json')return Response.json(pages);
    if(path==='/static/pensadores/darwin-fichas/bhl.json')return Response.json(pages);
    if(path==='/static/pensadores/russell-fichas/0001.json')return Response.json(pages);
    if(path==='/static/pensadores/russell-fichas/0039.json')return Response.json(pages);
    return new Response('Not found',{status:404});
  }};
}
test('Darwin standalone pages return the pre-rendered HTML without JavaScript or a database',async()=>{
  const worker=(await loaded).default;
  const id='DAR-DO-abcdef0123456789',html='<html><h1>Key-notes</h1><a href="/pensadores/darwin/fuente/0018/#entrada-1711">Fuente</a></html>';
  const ASSETS=assets({[id]:html});
  const response=await worker.fetch(new Request(`${origin}/pensadores/darwin/libros/${id}/`),{ASSETS});
  assert.equal(response.status,200);assert.match(response.headers.get('content-type'),/text\/html/);
  assert.equal(await response.text(),html);
  assert.deepEqual(ASSETS.requests,['/static/pensadores/darwin-fichas/ab.json']);
});

test('Popper detail resolves through its identifier bucket',async()=>{
  const worker=(await loaded).default,id='POP-AC07674686';
  const html='<h1>Tito Livio</h1><p>PO II 556925</p>';
  const ASSETS=assets({[id]:html});
  const url=`${origin}/pensadores/popper/libros/${id}/`;
  const response=await worker.fetch(new Request(url),{ASSETS});
  assert.equal(response.status,200);
  assert.equal(await response.text(),html);
  assert.deepEqual(ASSETS.requests,['/static/pensadores/popper-fichas/3e.json']);
  const head=await worker.fetch(new Request(url,{method:'HEAD'}),{ASSETS});
  assert.equal(head.status,200);
  assert.equal(await head.text(),'');
});
test('legacy BHL links and duplicate source entries remain routable',async()=>{
  const worker=(await loaded).default;
  for(const id of ['DAR-BHL-50858','DAR-DO-abcdef0123456789-2']){
    const response=await worker.fetch(new Request(`${origin}/pensadores/darwin/libros/${id}/`),{ASSETS:assets({[id]:'<h1>Conservado</h1>'})});
    assert.equal(response.status,200);
  }
});
test('Darwin canonical URLs, HEAD and missing IDs behave correctly',async()=>{
  const worker=(await loaded).default,id='DAR-DO-abcdef0123456789';
  const env={ASSETS:assets({[id]:'<h1>Registro</h1>'})};
  const redirect=await worker.fetch(new Request(`${origin}/pensadores/darwin/libros/${id}`),env);
  assert.equal(redirect.status,301);assert.equal(redirect.headers.get('location'),`${origin}/pensadores/darwin/libros/${id}/`);
  const head=await worker.fetch(new Request(`${origin}/pensadores/darwin/libros/${id}/`,{method:'HEAD'}),env);
  assert.equal(head.status,200);assert.equal(await head.text(),'');
  const missing=await worker.fetch(new Request(`${origin}/pensadores/darwin/libros/DAR-DO-abcdef0123456788/`),env);
  assert.equal(missing.status,404);
});

test('Russell main and review pages preserve their HTML and source-row buckets',async()=>{
  const worker=(await loaded).default;
  for(const [id,bucket] of [['RUS-991021849359707371-R0002','0001'],['RUS-991021810929707371-R3886','0039']]){
    const html='<h1>Entrada conservada</h1><p>Propiedad sin verificar</p>';
    const ASSETS=assets({[id]:html});
    const response=await worker.fetch(new Request(`${origin}/pensadores/russell/libros/${id}/`),{ASSETS});
    assert.equal(response.status,200);
    assert.equal(await response.text(),html);
    assert.deepEqual(ASSETS.requests,[`/static/pensadores/russell-fichas/${bucket}.json`]);
  }
});
test('Russell canonical URLs, HEAD and absent records keep their expected behavior',async()=>{
  const worker=(await loaded).default,id='RUS-991021849359707371-R0002';
  const env={ASSETS:assets({[id]:'<h1>Registro</h1>'})};
  const redirect=await worker.fetch(new Request(`${origin}/pensadores/russell/libros/${id}/index.html`),env);
  assert.equal(redirect.status,301);
  assert.equal(redirect.headers.get('location'),`${origin}/pensadores/russell/libros/${id}/`);
  const head=await worker.fetch(new Request(`${origin}/pensadores/russell/libros/${id}/`,{method:'HEAD'}),env);
  assert.equal(head.status,200);assert.equal(await head.text(),'');
  const missing=await worker.fetch(new Request(`${origin}/pensadores/russell/libros/RUS-999-R0002/`),env);
  assert.equal(missing.status,404);
});

test('Hawking individual HTML pages support every bucket, canonical URLs, HEAD and absent IDs',async()=>{
  const worker=(await loaded).default;
  for(let n=0;n<16;n++){
    const uid=8863376+n,id=`HAW-co${uid}`,html='<h1>Fuente histórica</h1>';
    const ASSETS=assets({[id]:html}),env={ASSETS};
    const url=`${origin}/pensadores/hawking/libros/${id}/`;
    const response=await worker.fetch(new Request(url),env);
    assert.equal(response.status,200);assert.equal(await response.text(),html);
    assert.equal(ASSETS.requests[0],`/static/pensadores/hawking-fichas/${(uid%16).toString(16)}.json`);
    const head=await worker.fetch(new Request(url,{method:'HEAD'}),env);
    assert.equal(head.status,200);assert.equal(await head.text(),'');
    const canonical=await worker.fetch(new Request(url+'index.html'),env);
    assert.equal(canonical.status,301);assert.equal(canonical.headers.get('location'),url);
  }
  const missing=await worker.fetch(new Request(`${origin}/pensadores/hawking/libros/HAW-co999999/`),{ASSETS:assets({})});
  assert.equal(missing.status,404);
});
