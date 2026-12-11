const test=require('node:test');
const assert=require('node:assert/strict');
const {matches,shareUrl,chooseRandom}=require('../static/wishlist/wishlist.js');
const data=require('../static/wishlist/libros.json');

test('search tolerates accents, case, extra spaces and word order',()=>{
  const b=data.books.find(b=>b.id==='WIS-003');
  assert.ok(matches(b,'  FISICA feynman  ',''));
  assert.ok(matches(b,'volumen I',b.category));
  assert.equal(matches(b,'feynman','Estadística'),false);
  assert.equal(matches(b,'nietzsche',''),false);
  assert.ok(matches(data.books.find(b=>b.id==='WIS-059'),'godel',''));
});
test('topic filters cover the full wishlist without duplication',()=>{
  const counts=data.categories.map(c=>data.books.filter(b=>matches(b,'',c)).length);
  assert.deepEqual(counts,[19,13,18,9,5,3,1]);
  assert.equal(counts.reduce((a,b)=>a+b,0),68);
  assert.equal(data.books.filter(b=>matches(b,'libro inexistente','')).length,0);
});
test('shared links discard page queries and use stable anchors',()=>{
  assert.equal(shareUrl('https://example.com/?q=test','WIS-065'),'https://example.com/wishlist/#WIS-065');
  assert.equal(shareUrl('https://example.com',null),'https://example.com/wishlist/');
  assert.equal(shareUrl('https://example.com','?redirect=elsewhere'),'https://example.com/wishlist/');
});

test('random selection only uses matching books and avoids the previous pick',()=>{
  const filtered=data.books.filter(b=>matches(b,'feynman',''));
  assert.equal(filtered.length,3);
  assert.equal(chooseRandom(filtered,null,()=>0).id,filtered[0].id);
  assert.equal(chooseRandom(filtered,null,()=>0.999).id,filtered[2].id);
  const previous=filtered[0].id;
  for(const value of [0,0.5,0.999]) assert.notEqual(chooseRandom(filtered,previous,()=>value).id,previous);
});
test('random selection handles empty results and a single remaining book',()=>{
  assert.equal(chooseRandom([],null),null);
  const only=data.books[0];
  assert.equal(chooseRandom([only],only.id),only);
});
