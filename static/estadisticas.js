(() => {
 const $=id=>document.getElementById(id);
 const fmt=new Intl.NumberFormat('es-AR'), percent=new Intl.NumberFormat('es-AR',{style:'percent',maximumFractionDigits:1});
 const states=['leido','leyendo','pendiente','sin_registrar'],labels={leido:'Leídos',leyendo:'Leyendo',pendiente:'No leídos',sin_registrar:'Sin registrar'},colors=['#35594f','#b89455','#bdb3a4','#ddd6ce'];
 const state=b=>states.includes(b.estado)?b.estado:'sin_registrar';
 const ratio=(n,d)=>d?n/d:0;
 function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;}
 function link(text,params){const a=el('a','',text);a.href='/?'+new URLSearchParams(params);return a;}
 function counts(books){const out={total:books.length,read:0,notes:0,leido:0,leyendo:0,pendiente:0,sin_registrar:0};for(const b of books){out[state(b)]++;if(b.anotacion_url)out.notes++;}out.read=out.leido;return out;}
 function bar(parent,name,n,max,params,detail){const row=el('div','stat-row'),label=el('div','stat-label');label.append(params?link(name,params):el('span','',name),el('strong','',fmt.format(n)));const track=el('div','stat-track'),fill=el('span','stat-fill');fill.style.width=100*ratio(n,max)+'%';track.append(fill);row.append(label,track);if(detail)row.append(el('div','stat-detail',detail));parent.append(row);}
 function legend(parent){for(const [i,s] of states.entries()){const item=el('span'),swatch=el('i');swatch.style.background=colors[i];item.append(swatch,document.createTextNode(labels[s]));parent.append(item);}}
 async function init(){
 try{
 const response=await fetch('/api/catalogo',{cache:'no-store'});if(!response.ok)throw Error('HTTP '+response.status);const {libros}=await response.json();if(!Array.isArray(libros))throw Error('Catálogo inválido');
 const all=counts(libros),groups=new Map(),authors=new Map(),api=globalThis.LibraryAuthors;
 for(const book of libros){const g=book.genero||'Sin clasificar';if(!groups.has(g))groups.set(g,[]);groups.get(g).push(book);for(const name of api.authors(book.autor)){if(!authors.has(name))authors.set(name,[]);authors.get(name).push(book);}}
 const categories=[...groups].map(([name,books])=>({name,...counts(books)}));const ranking=[...authors].map(([name,books])=>({name,...counts(books)}));
 for(const [n,label] of [[fmt.format(all.total),'Libros'],[fmt.format(authors.size),'Autores identificados'],[fmt.format(groups.size),'Categorías'],[fmt.format(all.read),'Libros leídos'],[percent.format(ratio(all.read,all.total)),'Lectura registrada'],[fmt.format(all.notes),'Con anotaciones']]){const card=el('div','stats-kpi');card.append(el('strong','',n),el('span','',label));$('stats-kpis').append(card);}
 let offset=0;const segments=states.map((s,i)=>{const from=offset;offset+=100*ratio(all[s],all.total);return colors[i]+' '+from+'% '+offset+'%';});
 const ring=el('div','reading-ring');ring.style.background=all.total?'conic-gradient('+segments.join(',')+')':'#ddd6ce';const center=el('div');center.append(el('strong','',percent.format(ratio(all.read,all.total))),el('small','','Leído'));ring.append(center);
 const breakdown=el('div','reading-breakdown');for(const s of states){const row=el('div');row.append(link(labels[s],{estado:s}),el('strong','',fmt.format(all[s])));breakdown.append(row);}$('reading-chart').append(ring,breakdown);$('reading-note').textContent=fmt.format(all.read)+' de '+fmt.format(all.total)+' ejemplares marcados como leídos.';
 const readNotes=libros.filter(b=>state(b)==='leido'&&b.anotacion_url).length;
 bar($('notes-chart'),'Con anotaciones',all.notes,all.total,{notas:'1'},percent.format(ratio(all.notes,all.total))+' de la colección');
 bar($('notes-chart'),'Leídos con anotaciones',readNotes,all.read,{estado:'leido',notas:'1'},percent.format(ratio(readNotes,all.read))+' de las lecturas registradas');
 bar($('notes-chart'),'Leídos sin anotaciones',all.read-readNotes,all.read,null,percent.format(ratio(all.read-readNotes,all.read))+' de las lecturas registradas');
 const byTotal=[...categories].sort((a,b)=>b.total-a.total||a.name.localeCompare(b.name,'es'));for(const g of byTotal)bar($('category-chart'),g.name,g.total,byTotal[0].total,{genero:g.name},percent.format(ratio(g.total,all.total))+' de la colección');
 legend($('reading-legend'));
 function progress(){const mode=$('category-sort').value,ordered=[...categories].sort((a,b)=> (mode==='name'?a.name.localeCompare(b.name,'es'):mode==='ratio'?ratio(b.read,b.total)-ratio(a.read,a.total):b[mode]-a[mode])||a.name.localeCompare(b.name,'es'));const parent=$('category-progress');parent.replaceChildren();for(const g of ordered){const row=el('div','stat-row'),label=el('div','stat-label');label.append(link(g.name,{genero:g.name}),el('strong','',g.read+'/'+g.total+' · '+percent.format(ratio(g.read,g.total))));const track=el('div','stat-track');for(const s of states){const fill=el('span','state-'+s);fill.style.width=100*ratio(g[s],g.total)+'%';fill.title=labels[s]+': '+g[s];track.append(fill);}row.append(label,track,el('div','stat-detail',states.map(s=>labels[s]+': '+g[s]).join(' · ')));parent.append(row);}}
 function rank(){const metric=$('author-metric').value,ordered=ranking.filter(a=>a[metric]>0).sort((a,b)=>b[metric]-a[metric]||api.compareNames(a.name,b.name)).slice(0,15),parent=$('author-ranking');parent.replaceChildren();if(!ordered.length){parent.append(el('p','stats-note','No hay registros para este indicador.'));return;}for(const a of ordered){const params={autor:a.name};if(metric==='read')params.estado='leido';if(metric==='notes')params.notas='1';bar(parent,a.name,a[metric],ordered[0][metric],params);}}
 $('category-sort').onchange=progress;$('author-metric').onchange=rank;progress();rank();$('stats-status').hidden=true;$('dashboard').hidden=false;
 }catch(e){console.error(e);$('stats-status').textContent='No se pudieron cargar las estadísticas. Recargá la página o volvé al catálogo.';}
 }
 init();
})();
