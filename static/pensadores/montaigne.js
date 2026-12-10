(function () {
  'use strict';
  const DATA=JSON.parse(document.getElementById('collection-data').textContent);
  const $=s=>document.querySelector(s);
  const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const colors=['#6b3c30','#3d4e42','#665031','#334b55','#704f3b','#4e433c','#454d32','#5c3541'];
  let view='shelves',page=0;const size=40;
  function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
  function external(label,url){const a=el('a','source-link',label);a.href=url;a.target='_blank';a.rel='noopener';return a;}
  function filtered(){
    const q=norm($('#q').value.trim()),digitized=$('#availability').value==='digitized';
    const rows=DATA.records.filter(r=>(!digitized||r.digitized_url)&&(!q||norm(r.title+' '+r.author+' '+r.author_source+' '+r.citation).includes(q)));
    const order=$('#order').value;
    if(order!=='inventory')rows.sort((a,b)=>(order==='author'?a.author:a.title).localeCompare(order==='author'?b.author:b.title,'es')||a.source_number-b.source_number);
    return rows;
  }
  function openRecord(r){
    $('#detail-id').textContent='Catálogo documentado · MONLOE';
    $('#detail-title').textContent=r.title;$('#detail-author').textContent=r.author;
    const body=$('#detail-body');body.replaceChildren();
    body.append(el('p','label','Fuente'),el('p','','Entrada '+r.source_number+' de la lista de libros de Montaigne conservados o documentados, elaborada por Alain Legros y publicada en MONLOE, CESR–Universidad de Tours.'));
    if(r.id==='MON-063')body.append(el('p','subtle','La fuente documenta la cubierta conservada de un libro de cuentas.'));
    if(r.id==='MON-091')body.append(el('p','subtle','La fuente documenta un fragmento de la portada con la firma de Montaigne.'));
    const links=el('div','downloads');links.append(external('Consultar ficha MONLOE',r.source_url),external('Consultar catálogo de la fuente',DATA.source));
    if(r.digitized_url)links.append(external('Ver ejemplar digitalizado',r.digitized_url));
    body.append(links);
    if(window.PensadoresCruces)PensadoresCruces.appendRelated(body,r.id);
    const permalink=el('a','record-permalink','Abrir ficha individual');permalink.href='/pensadores/montaigne/libros/'+r.id+'/';body.append(permalink);
    const url=new URL(window.location.href);url.searchParams.set('libro',r.id);history.replaceState(null,'',url);
    if(!$('#detail').open)$('#detail').showModal();
  }
  function book(r){
    const n=el('button','book');n.type='button';n.style.setProperty('--cover',colors[r.source_number%colors.length]);n.style.setProperty('--height',(166+(r.source_number*13)%36)+'px');
    n.setAttribute('aria-label',r.title+', '+r.author+'. Abrir ficha');n.title=r.title+' · '+r.author;
    n.append(el('span','book-author',r.author),el('span','book-title',r.title),el('span','book-number',r.id));if(window.PensadoresCruces)PensadoresCruces.markBook(n,r.id);n.addEventListener('click',()=>openRecord(r));return n;
  }
  function render(){
    const rows=filtered(),max=Math.max(1,Math.ceil(rows.length/size));page=Math.min(page,max-1);
    const visible=rows.slice(page*size,(page+1)*size),holder=$('#books');holder.replaceChildren();
    $('#results').textContent=rows.length+' de '+DATA.records.length+' entradas'+(rows.length?' · '+(page*size+1)+'–'+Math.min((page+1)*size,rows.length):'');
    $('#page').textContent=(page+1)+' de '+max;$('#prev').disabled=page===0;$('#next').disabled=page>=max-1;
    $('#cover-caption').hidden=view!=='shelves';$('#shelf-view').setAttribute('aria-pressed',view==='shelves');$('#catalog-view').setAttribute('aria-pressed',view==='catalog');
    if(!rows.length){const e=el('div','empty');e.append(el('h3','','No encontramos coincidencias'),el('p','','Probá otro autor, parte del título o quitá el filtro.'));const reset=el('button','random','Quitar filtros');reset.type='button';reset.onclick=()=>{$('#q').value='';$('#availability').value='';page=0;render();};e.append(reset);holder.append(e);return;}
    if(view==='shelves'){
      const shelves=el('div','shelves');const perShelf=window.innerWidth<=700?4:window.innerWidth<=1050?8:10;
      for(let i=0;i<visible.length;i+=perShelf){const row=el('div','shelf');for(const r of visible.slice(i,i+perShelf))row.append(book(r));shelves.append(row);}holder.append(shelves);
    }else{
      const grid=el('div','catalog');for(const r of visible){const n=el('button','entry');n.type='button';n.append(el('span','author',r.author),el('h3','',r.title),el('small','',r.id+' · MONLOE'));if(window.PensadoresCruces)PensadoresCruces.markCard(n,r.id);n.onclick=()=>openRecord(r);grid.append(n);}holder.append(grid);
    }
  }
  for(const s of ['#q','#availability','#order'])$(s).addEventListener(s==='#q'?'input':'change',()=>{page=0;render();});
  $('#prev').onclick=()=>{page--;render();$('#explorar').scrollIntoView({block:'start'});};$('#next').onclick=()=>{page++;render();$('#explorar').scrollIntoView({block:'start'});};
  $('#shelf-view').onclick=()=>{view='shelves';render();};$('#catalog-view').onclick=()=>{view='catalog';render();};
  $('#random').onclick=()=>{const rows=filtered();if(rows.length)openRecord(rows[Math.floor(Math.random()*rows.length)]);};
  for(const b of document.querySelectorAll('[data-method]'))b.onclick=()=>$('#method').showModal();
  for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>b.closest('dialog').close();
  for(const d of document.querySelectorAll('dialog'))d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}});
  $('#detail').addEventListener('close',()=>{const url=new URL(window.location.href);url.searchParams.delete('libro');history.replaceState(null,'',url);});
  let resize;window.addEventListener('resize',()=>{clearTimeout(resize);resize=setTimeout(render,100);});
  render();const initial=DATA.records.find(r=>r.id===new URLSearchParams(window.location.search).get('libro'));if(initial)openRecord(initial);
  for(const c of document.querySelectorAll('[data-js-control]'))c.hidden=false;
})();
