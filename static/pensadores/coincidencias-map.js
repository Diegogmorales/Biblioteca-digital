(function(){
  'use strict';
  const data=JSON.parse(document.getElementById('coincidences-data').textContent);
  const search=document.getElementById('match-search'),library=document.getElementById('match-library'),minimum=document.getElementById('match-minimum');
  const params=new URLSearchParams(location.search);let selectedWork=params.get('obra')||'';
  if([...library.options].some(o=>o.value===params.get('biblioteca')))library.value=params.get('biblioteca')||'';
  const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  function svgNode(tag,attrs,text){const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs||{}))n.setAttribute(k,String(v));if(text!==undefined)n.textContent=text;return n;}
  function draw(works){
    const map=document.getElementById('map');map.replaceChildren();const shown=works.slice(0,12);
    if(!shown.length)return;
    const ids=new Set(shown.flatMap(w=>w.libraries)),libs=data.collections.filter(c=>ids.has(c.id));
    const height=Math.max(260,90+Math.max(shown.length,libs.length)*76),pos=(i,n)=>60+(height-120)*(n>1?i/(n-1):.5);
    const ys=new Map(libs.map((c,i)=>[c.id,pos(i,libs.length)]));
    const svg=svgNode('svg',{class:'coincidence-map',viewBox:'0 0 960 '+height,role:'img','aria-labelledby':'map-title map-desc'});
    svg.append(svgNode('title',{id:'map-title'},'Bibliotecas conectadas por obras compartidas'),svgNode('desc',{id:'map-desc'},'Cada línea une una biblioteca con una obra registrada en ella. El listado debajo ofrece los mismos vínculos y sus fuentes.'));
    shown.forEach((w,i)=>{const y=pos(i,shown.length);for(const slug of w.libraries)svg.append(svgNode('path',{class:'map-edge',d:'M 248 '+ys.get(slug)+' C 400 '+ys.get(slug)+', 400 '+y+', 548 '+y}));});
    for(const c of libs){const y=ys.get(c.id),a=svgNode('a',{href:'?biblioteca='+encodeURIComponent(c.id)});a.append(svgNode('rect',{class:'map-library',x:18,y:y-28,width:230,height:56,rx:28}),svgNode('text',{class:'map-library-label',x:133,y:y+6,'text-anchor':'middle'},c.name.length>24?c.name.slice(0,21)+'…':c.name));svg.append(a);}
    shown.forEach((w,i)=>{const y=pos(i,shown.length),a=svgNode('a',{href:'#obra-'+w.id});a.append(svgNode('title',{},w.title+' · '+w.author),svgNode('rect',{class:'map-work',x:548,y:y-29,width:394,height:58,rx:8}),svgNode('text',{class:'map-work-label',x:566,y:y-2},w.title.length>36?w.title.slice(0,33)+'…':w.title),svgNode('text',{class:'map-work-author',x:566,y:y+18},w.author.length>45?w.author.slice(0,42)+'…':w.author));svg.append(a);});
    map.append(svg);
  }
  function render(){
    const q=norm(search.value.trim()),min=Number(minimum.value);
    const works=data.works.filter(w=>(!selectedWork||w.id===selectedWork)&&(!library.value||w.libraries.includes(library.value))&&w.libraries.length>=min&&(!q||norm(w.title+' '+w.author+' '+w.members.map(r=>r.title+' '+r.author).join(' ')).includes(q)));
    const visible=new Set(works.map(w=>w.id));for(const card of document.querySelectorAll('[data-work]'))card.hidden=!visible.has(card.dataset.work);
    const connected=new Set(works.flatMap(w=>w.libraries)).size;
    document.getElementById('match-count').textContent=works.length+' '+(works.length===1?'obra compartida':'obras compartidas')+' · '+connected+' bibliotecas conectadas';
    document.getElementById('no-matches').hidden=works.length>0;document.getElementById('map').hidden=works.length===0;
    document.getElementById('map-caption').textContent=(works.length>12?'El mapa muestra las primeras 12 obras; el listado incluye todas las coincidencias filtradas. ':'')+'Cada línea conecta una biblioteca con una obra. Las ediciones, traducciones y ejemplares pueden ser distintos.';
    document.getElementById('reset-map').hidden=!selectedWork&&!library.value&&!q&&min===2;
    const url=new URL(location.href);if(library.value)url.searchParams.set('biblioteca',library.value);else url.searchParams.delete('biblioteca');if(selectedWork)url.searchParams.set('obra',selectedWork);else url.searchParams.delete('obra');history.replaceState(null,'',url);
    draw(works);
  }
  const reset=document.createElement('button');reset.type='button';reset.className='random';reset.id='reset-map';reset.textContent='Ver todas las coincidencias';document.getElementById('match-count').after(reset);
  reset.onclick=()=>{selectedWork='';search.value='';library.value='';minimum.value='2';render();};
  search.addEventListener('input',()=>{selectedWork='';render();});library.addEventListener('change',()=>{selectedWork='';render();});minimum.addEventListener('change',()=>{selectedWork='';render();});
  render();for(const c of document.querySelectorAll('[data-js-control]'))c.hidden=false;
})();
