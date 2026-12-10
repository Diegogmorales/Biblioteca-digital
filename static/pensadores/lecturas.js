(function (root) {
  'use strict';
  const AFFILIATE = 'd121bda5246c64620456';
  // These are work-level reading bridges, never assertions of stock or edition identity.
  const works = [
    {id:'meditaciones',title:'Meditaciones metafísicas',author:'René Descartes',records:['SPI-044','SPI-046'],atss:['Des1654','Des1670'],query:'Descartes Meditaciones metafísicas',topic:'Filosofía',note:'Una obra, dos entradas del inventario. Podés explorar ambas fichas.',source:'https://www.alianzaeditorial.es/libro/filosofia/meditaciones-metafisicas-rene-descartes-9788420653396/'},
    {id:'principe',title:'El príncipe',author:'Nicolás Maquiavelo',records:['SPI-087'],atss:['MachPri'],query:'Maquiavelo El príncipe',topic:'Política',note:'Buscamos la obra identificada como Princeps, en ediciones o traducciones actuales.',source:'https://www.cervantesvirtual.com/obra/el-principe--1/'},
    {id:'manual',title:'Manual',author:'Epicteto',records:['SPI-089'],atss:['EpiEnc'],query:'Epicteto Manual',topic:'Estoicismo',note:'También se publica como Manual de vida o Enquiridión; algunas ediciones lo reúnen con otras obras.',source:'https://alianzaeditorial.es/libro/clasicos-de-grecia-y-roma/el-arte-de-vivir-en-tiempos-dificiles--epicteto-9788411480970/'},
    {id:'novelas',title:'Novelas ejemplares',author:'Miguel de Cervantes',records:['SPI-097'],atss:['CervNov'],query:'Cervantes Novelas ejemplares',topic:'Literatura',note:'La grafía actual del título facilita la búsqueda de ediciones de la colección.',source:'https://www.cervantesvirtual.com/obra/novelas-ejemplares--1/'},
    {id:'cartas',title:'Cartas a Lucilio',author:'Séneca',records:['SPI-105','SPI-128'],atss:['SenBri','SenEp'],query:'Séneca Cartas a Lucilio',topic:'Estoicismo',note:'El inventario incluye cartas en neerlandés y en latín. Las ediciones actuales pueden ser completas o selecciones.',source:'https://www.catedra.com/libro/letras-universales/cartas-a-lucilio-seneca-9788437638669/'},
    {id:'utopia',title:'Utopía',author:'Tomás Moro',records:['SPI-060'],atss:['MorUto'],query:'Tomás Moro Utopía',topic:'Política',note:'Usamos el nombre habitual del autor en español para buscar la obra Utopia.',source:'https://www.alianzaeditorial.es/libro/ciencias-sociales/utopia-tomas-moro-9788420608600/'},
    {id:'guia',title:'Guía de perplejos',author:'Maimónides',records:['SPI-019'],atss:['MN'],query:'Maimónides Guía de perplejos',topic:'Filosofía',note:'El título histórico Moreh nevukim corresponde a la obra conocida en español como Guía de perplejos.',source:'https://www.trotta.es/libros/guia-de-perplejos/9788498795936/'},
    {id:'decive',title:'De Cive',author:'Thomas Hobbes',records:['SPI-129'],atss:['HobEPh'],query:'Thomas Hobbes De Cive',topic:'Política',note:'También se conoce como Del ciudadano o Elementos filosóficos sobre el ciudadano.',source:'https://www.alianzaeditorial.es/libro/filosofia/de-cive-thomas-hobbes-9788491043416/'},
    {id:'criticon',title:'El Criticón',author:'Baltasar Gracián',records:['SPI-115'],atss:['GracCrit3'],query:'Baltasar Gracián El Criticón',topic:'Literatura',note:'La identificación de ATSS indica la tercera parte. La búsqueda actual puede ofrecer las tres partes reunidas.',source:'https://www.catedra.com/libro/letras-hispanicas/el-criticon-baltasar-gracian-9788437602578/'},
    {id:'tragedias',title:'Tragedias',author:'Séneca',records:['SPI-137'],atss:['SenTrag'],query:'Séneca Tragedias',topic:'Teatro',note:'La composición de las recopilaciones puede variar. Revisá qué tragedias contiene cada edición.',source:'https://www.catedra.com/libro/letras-universales/tragedias-completas-lucio-anneo-seneca-9788437630038/'}
  ];
  function searchUrl(query) {
    const url = new URL('https://www.buscalibre.com.ar/libros/search');
    url.searchParams.set('q', query);
    url.searchParams.set('afiliado', AFFILIATE);
    return url.href;
  }
  function workForRecord(recordId) { return works.find(w=>w.records.includes(recordId)) || null; }
  function searchOptions(record) {
    const work=workForRecord(record.id);
    if(work) return [{title:work.title,author:work.author,query:work.query,reviewed:true,work}];
    return record.identifications.map(c=>({title:c.title,author:c.author,query:[c.title,c.author==='Sin atribución en la fuente'?'':c.author].filter(Boolean).join(' '),reviewed:false}));
  }
  function node(tag,cls,text) {const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
  function externalLink(label,query) {const a=node('a','reading-search',label);a.href=searchUrl(query);a.target='_blank';a.rel='sponsored noopener';return a;}
  function recordLink(id,label) {const a=node('a','reading-record',label);a.href='/pensadores/spinoza/?libro='+encodeURIComponent(id);return a;}
  function appendOptions(container,record) {
    const options=searchOptions(record),work=options[0]?.work;
    const section=node('section','reading-options');section.setAttribute('aria-label','Leer esta obra hoy');
    section.append(node('h3','','Leer esta obra hoy'));
    if(work){
      section.append(node('p','reading-current',work.title+' · '+work.author),node('p','reading-note',work.note));
      const otherRecords=work.records.filter(id=>id!==record.id);
      if(otherRecords.length){const links=node('div','reading-related');for(const id of otherRecords)links.append(recordLink(id,'Ver otra entrada de esta obra en el inventario'));section.append(links);}
    }
    else section.append(node('p','reading-note','La búsqueda usa los títulos y autores de las fichas históricas; todavía no preparamos una equivalencia en español para esta entrada.'));
    for(const o of options){if(options.length>1)section.append(node('p','reading-current',o.title+' · '+o.author));section.append(externalLink(o.reviewed?'Buscar ediciones actuales en BuscaLibre':'Buscar título y autor en BuscaLibre',o.query));}
    section.append(node('p','reading-disclosure','Se abre una búsqueda; la disponibilidad, el idioma y el contenido se consultan en la tienda. Enlace de afiliado.'));
    if(work){const a=node('a','reading-reference','Referencia del título actual');a.href=work.source;a.target='_blank';a.rel='noopener';section.append(a);}
    container.append(section);
  }
  function renderSelection() {
    const grid=document.querySelector('[data-reading-selection]');if(!grid)return;
    for(const [i,w] of works.entries()){
      const card=node('article','reading-card');card.style.setProperty('--reading-cover',['#3d4e42','#665031','#334b55','#6b3c30','#5c3541'][i%5]);
      const cover=node('div','reading-cover');cover.append(node('span','reading-topic',w.topic),node('h3','',w.title),node('p','reading-author',w.author));
      card.append(cover);
      const links=node('div','reading-links');links.append(recordLink(w.records[0],'Ver ficha histórica'));
      card.append(links,externalLink('Buscar en BuscaLibre',w.query));grid.append(card);
    }
  }
  const api={works,searchUrl,workForRecord,searchOptions,appendOptions,renderSelection};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.PensadoresLecturas=api;
  if(typeof document!=='undefined'){
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',renderSelection,{once:true});else renderSelection();
  }
})(typeof window!=='undefined'?window:globalThis);
