(function(root){
  'use strict';
  const norm=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  const pairKey=ids=>[...new Set(ids)].sort().join(',');
  function libraryPairs(works){
    const pairs=new Map();
    for(const work of works){
      const ids=[...new Set(work.libraries)].sort();
      for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){
        const key=pairKey([ids[i],ids[j]]);
        if(!pairs.has(key))pairs.set(key,{key,libraries:[ids[i],ids[j]],workIds:new Set()});
        pairs.get(key).workIds.add(work.id);
      }
    }
    return [...pairs.values()].map(pair=>({...pair,count:pair.workIds.size})).sort((a,b)=>b.count-a.count||a.key.localeCompare(b.key));
  }
  function parsePair(value,collections){
    const ids=String(value||'').split(',');
    if(ids.length!==2||ids[0]===ids[1]||!ids.every(id=>collections.some(c=>c.id===id)))return [];
    return ids.sort();
  }
  function filterWorks(works,state){
    const q=norm(state.query),minimum=Number(state.minimum)||2,pair=state.pair||[];
    return works.filter(w=>(!state.work||w.id===state.work)&&(!state.library||w.libraries.includes(state.library))&&w.libraries.length>=minimum&&pair.every(id=>w.libraries.includes(id))&&(!q||norm(w.title+' '+w.author+' '+w.members.map(r=>r.title+' '+r.author).join(' ')).includes(q)))
      .sort((a,b)=>b.libraries.length-a.libraries.length||norm(a.title).localeCompare(norm(b.title),'es')||a.id.localeCompare(b.id));
  }
  function paginate(works,page,size=12){
    const pages=Math.max(1,Math.ceil(works.length/size));page=Math.max(0,Math.min(Number(page)||0,pages-1));
    return {page,pages,items:works.slice(page*size,(page+1)*size),start:works.length?page*size+1:0,end:Math.min((page+1)*size,works.length),total:works.length};
  }
  function networkLayout(collections,mobile){
    const n=collections.length;
    if(mobile){
      const rows=Math.ceil(n/2),height=Math.max(330,rows*110+40);
      return {width:360,height,nodeWidth:138,nodeHeight:58,nodes:collections.map((c,i)=>({...c,x:n===1?180:i%2?270:90,y:60+Math.floor(i/2)*110}))};
    }
    const height=n>12?Math.max(620,Math.ceil(n/4)*120+80):620;
    return {width:1000,height,nodeWidth:160,nodeHeight:60,nodes:collections.map((c,i)=>({...c,x:n>12?125+(i%4)*250:500+360*Math.cos(-Math.PI/2+2*Math.PI*i/Math.max(1,n)),y:n>12?80+Math.floor(i/4)*120:310+245*Math.sin(-Math.PI/2+2*Math.PI*i/Math.max(1,n))}))};
  }
  const api={libraryPairs,parsePair,filterWorks,paginate,networkLayout};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  if(!root.document)return;
  const doc=root.document,$=selector=>doc.querySelector(selector);
  const data=JSON.parse($('#coincidences-data').textContent),collections=data.collections;
  const names=new Map(collections.map(c=>[c.id,c.name]));
  const search=$('#match-search'),library=$('#match-library'),minimum=$('#match-minimum');
  const params=new URLSearchParams(root.location.search);
  const state={query:params.get('q')||'',library:params.get('biblioteca')||'',minimum:params.get('min')||'2',pair:parsePair(params.get('par'),collections),work:params.get('obra')||'',page:0};
  if(!collections.some(c=>c.id===state.library))state.library='';
  if(!data.works.some(w=>w.id===state.work))state.work='';
  if(![...minimum.options].some(o=>o.value===state.minimum))state.minimum='2';
  search.value=state.query;library.value=state.library;minimum.value=state.minimum;
  const cards=new Map([...doc.querySelectorAll('[data-work]')].map(card=>[card.dataset.work,card]));
  const words=n=>n===1?'obra compartida':'obras compartidas';
  const pairName=ids=>ids.map(id=>names.get(id)).join(' y ');
  function svgNode(tag,attrs,text){const node=doc.createElementNS('http://www.w3.org/2000/svg',tag);for(const [key,value]of Object.entries(attrs||{}))node.setAttribute(key,String(value));if(text!==undefined)node.textContent=text;return node;}
  function linkUrl(change){
    const url=new URL(root.location.href);
    if(change.pair!==undefined){if(change.pair.length)url.searchParams.set('par',pairKey(change.pair));else url.searchParams.delete('par');url.searchParams.delete('obra');url.hash='obras';}
    if(change.library!==undefined){if(change.library)url.searchParams.set('biblioteca',change.library);else url.searchParams.delete('biblioteca');url.searchParams.delete('par');url.searchParams.delete('obra');url.hash='';}
    return url.pathname+url.search+url.hash;
  }
  function choosePair(ids){state.pair=ids;state.work='';state.page=0;render();$('#obras').scrollIntoView({block:'start'});}
  function chooseLibrary(id){state.library=id;state.pair=[];state.work='';state.page=0;library.value=id;render();}
  function draw(baseWorks,pairs){
    const map=$('#map');map.replaceChildren();
    const layout=networkLayout(collections,map.clientWidth<=600),positions=new Map(layout.nodes.map(c=>[c.id,c]));
    const svg=svgNode('svg',{class:'coincidence-map library-network',viewBox:`0 0 ${layout.width} ${layout.height}`,role:'group','aria-labelledby':'map-title map-desc'});
    svg.append(svgNode('title',{id:'map-title'},'Conexiones entre todas las bibliotecas'),svgNode('desc',{id:'map-desc'},'Cada nodo representa una biblioteca. Elegí una línea para ver todas las obras de ese cruce. Los mismos recuentos están en el listado de cruces.'));
    const maximum=Math.max(1,...pairs.map(pair=>pair.count));
    for(const pair of pairs){
      const [a,b]=pair.libraries.map(id=>positions.get(id)),selected=pair.key===pairKey(state.pair);
      const d=`M${a.x},${a.y} Q${layout.width/2},${layout.height/2} ${b.x},${b.y}`;
      const anchor=svgNode('a',{href:linkUrl({pair:pair.libraries}),'data-pair':pair.key,'aria-label':`${pairName(pair.libraries)}: ${pair.count} ${words(pair.count)}`,class:selected?'network-connection is-selected':state.pair.length?'network-connection is-muted':'network-connection'});
      anchor.append(svgNode('title',{},`${pairName(pair.libraries)} · ${pair.count} ${words(pair.count)}`),svgNode('path',{class:'network-edge',d,'stroke-width':1.5+4.5*Math.log1p(pair.count)/Math.log1p(maximum)}),svgNode('path',{class:'network-edge-hit',d}));
      anchor.addEventListener('click',event=>{if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;event.preventDefault();choosePair(pair.libraries);});svg.append(anchor);
    }
    for(const c of layout.nodes){
      const total=baseWorks.filter(w=>w.libraries.includes(c.id)).length,active=state.library===c.id||state.pair.includes(c.id);
      const anchor=svgNode('a',{href:linkUrl({library:c.id}),'data-library':c.id,class:'network-node'+(active?' is-selected':'')+(!total?' is-empty':''),'aria-label':`${c.name}: ${total} ${words(total)}`});
      anchor.append(svgNode('title',{},c.name),svgNode('rect',{x:c.x-layout.nodeWidth/2,y:c.y-layout.nodeHeight/2,width:layout.nodeWidth,height:layout.nodeHeight,rx:12}),svgNode('text',{class:'network-label',x:c.x,y:c.y-3,'text-anchor':'middle'},c.map_label||c.name),svgNode('text',{class:'network-total',x:c.x,y:c.y+18,'text-anchor':'middle'},`${total} obras`));
      anchor.addEventListener('click',event=>{if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;event.preventDefault();chooseLibrary(c.id);});svg.append(anchor);
    }
    map.append(svg);
  }
  function renderPairs(pairs){
    const grid=$('#library-pairs');grid.replaceChildren();
    for(const pair of pairs){
      const anchor=doc.createElement('a');anchor.className='pair-card'+(pair.key===pairKey(state.pair)?' is-selected':'');anchor.href=linkUrl({pair:pair.libraries});anchor.dataset.pair=pair.key;
      const label=doc.createElement('span');label.textContent=pairName(pair.libraries);
      const count=doc.createElement('strong');count.textContent=pair.count;
      const small=doc.createElement('small');small.textContent=words(pair.count);count.append(small);anchor.append(label,count);
      anchor.addEventListener('click',event=>{if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;event.preventDefault();choosePair(pair.libraries);});grid.append(anchor);
    }
    $('#pairs-summary').textContent=pairs.length===1?'Ver el cruce y su recuento':`Ver los ${pairs.length} cruces y sus recuentos`;
    $('.pair-directory').hidden=pairs.length===0;
  }
  function render(){
    const baseWorks=filterWorks(data.works,{...state,pair:[]});
    const pairs=libraryPairs(baseWorks).filter(pair=>!state.library||pair.libraries.includes(state.library));
    const works=filterWorks(data.works,state),slice=paginate(works,state.page);state.page=slice.page;
    for(const card of cards.values())card.hidden=true;
    for(const work of slice.items){const card=cards.get(work.id);if(card){card.hidden=false;$('#shared-works').append(card);}}
    const connected=new Set(baseWorks.flatMap(w=>w.libraries)).size;
    $('#match-count').textContent=`${baseWorks.length} ${words(baseWorks.length)} · ${pairs.length} cruces · ${connected} bibliotecas conectadas`;
    $('#works-heading').textContent=state.pair.length?pairName(state.pair):state.work?(works[0]?.title||'Obra compartida'):state.library?'Obras compartidas de '+names.get(state.library):'Obras que conectan más bibliotecas';
    $('#selection-description').textContent=state.pair.length?`${works.length} ${words(works.length)} en este cruce. Cada ficha conserva su fuente.`:'Las obras presentes en más bibliotecas aparecen primero. Elegí un cruce en el mapa para ver sus libros.';
    $('#work-range').textContent=`Mostrando ${slice.start}–${slice.end} de ${slice.total} ${words(slice.total)}`;
    $('#works-page').textContent=`Página ${slice.page+1} de ${slice.pages}`;$('#works-prev').disabled=slice.page===0;$('#works-next').disabled=slice.page>=slice.pages-1;
    $('#work-pagination').hidden=slice.pages<=1;$('#no-matches').hidden=works.length>0;$('#clear-pair').hidden=!state.pair.length;
    $('#reset-map').hidden=!state.work&&!state.pair.length&&!state.library&&!state.query&&state.minimum==='2';
    const url=new URL(root.location.href);
    for(const [key,value]of [['q',state.query],['biblioteca',state.library],['min',state.minimum==='2'?'':state.minimum],['par',pairKey(state.pair)],['obra',state.work]]){if(value)url.searchParams.set(key,value);else url.searchParams.delete(key);}
    root.history.replaceState(null,'',url);
    draw(baseWorks,pairs);renderPairs(pairs);
  }
  $('#reset-map').onclick=()=>{Object.assign(state,{query:'',library:'',minimum:'2',pair:[],work:'',page:0});search.value='';library.value='';minimum.value='2';render();};
  $('#clear-pair').onclick=()=>{state.pair=[];state.page=0;render();};
  search.addEventListener('input',()=>{state.query=search.value;state.work='';state.page=0;render();});
  library.addEventListener('change',()=>{state.library=library.value;state.pair=[];state.work='';state.page=0;render();});
  minimum.addEventListener('change',()=>{state.minimum=minimum.value;state.work='';state.page=0;render();});
  function turnPage(delta){state.page+=delta;render();$('#obras').scrollIntoView({block:'start'});}
  $('#works-prev').onclick=()=>turnPage(-1);$('#works-next').onclick=()=>turnPage(1);
  let resize;root.addEventListener('resize',()=>{root.clearTimeout(resize);resize=root.setTimeout(render,100);});
  for(const control of doc.querySelectorAll('[data-js-control]'))control.hidden=false;
  render();
})(typeof window==='undefined'?globalThis:window);
