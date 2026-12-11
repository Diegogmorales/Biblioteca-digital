const test=require('node:test');
const assert=require('node:assert/strict');
const api=require('../static/pensadores/coincidencias-map.js');
const work=(id,libraries,title=id)=>({id,libraries,title,author:'Autor',members:[]});
const collections=['hayek','mises','kant','spinoza','borges','future'].map(id=>({id,name:id,map_label:id}));
const works=Array.from({length:250},(_,i)=>work('hm-'+i,['hayek','mises']));
works.push(work('other',['kant','spinoza','borges'],'Ética natural'));

test('hundreds of works in one pair never hide other library connections',()=>{
  const pairs=api.libraryPairs(works);
  assert.equal(pairs.length,4);
  assert.equal(pairs.find(p=>p.key==='hayek,mises').count,250);
  assert.equal(pairs.find(p=>p.key==='kant,spinoza').count,1);
  assert.equal(api.networkLayout(collections,false).nodes.length,6);
  assert.equal(api.networkLayout(collections,true).nodes.length,6);
});
test('each work counts once per pair, including works in three libraries',()=>{
  const one=work('same',['a','a','b','c']);
  const pairs=api.libraryPairs([one,one]);
  assert.equal(pairs.length,3);assert.ok(pairs.every(p=>p.count===1));
});
test('pair, library, minimum and accent-insensitive search combine',()=>{
  assert.equal(api.filterWorks(works,{pair:['hayek','mises']}).length,250);
  assert.equal(api.filterWorks(works,{minimum:3}).length,1);
  assert.equal(api.filterWorks(works,{library:'kant',query:'ETICA'}).length,1);
  assert.equal(api.filterWorks(works,{pair:['hayek','mises'],minimum:3}).length,0);
  assert.equal(api.filterWorks(works,{work:'other'})[0].id,'other');
  assert.equal(api.filterWorks(works,{})[0].id,'other');
});
test('all works remain reachable through pagination, with correct boundaries',()=>{
  const filtered=api.filterWorks(works,{pair:['hayek','mises']});
  const first=api.paginate(filtered,0);assert.equal(first.items.length,12);assert.equal(first.pages,21);
  const last=api.paginate(filtered,99);assert.equal(last.page,20);assert.equal(last.start,241);assert.equal(last.end,250);assert.equal(last.items.length,10);
  const seen=new Set();for(let i=0;i<first.pages;i++)for(const w of api.paginate(filtered,i).items)seen.add(w.id);
  assert.equal(seen.size,250);
  assert.deepEqual(api.paginate([],8),{page:0,pages:1,items:[],start:0,end:0,total:0});
});
test('shared pair URLs accept known distinct libraries and canonicalize order',()=>{
  assert.deepEqual(api.parsePair('mises,hayek',collections),['hayek','mises']);
  for(const value of ['hayek,hayek','hayek,unknown','hayek','hayek,mises,kant',''])assert.deepEqual(api.parsePair(value,collections),[]);
});
test('mobile and future layouts retain every library within the drawing',()=>{
  for(const n of [1,8,20])for(const mobile of [true,false]){
    const items=Array.from({length:n},(_,i)=>({id:String(i),name:String(i)}));
    const layout=api.networkLayout(items,mobile);
    assert.equal(layout.nodes.length,n);
    for(const node of layout.nodes){assert.ok(node.x-layout.nodeWidth/2>=0);assert.ok(node.x+layout.nodeWidth/2<=layout.width);assert.ok(node.y-layout.nodeHeight/2>=0);assert.ok(node.y+layout.nodeHeight/2<=layout.height);}
  }
});
