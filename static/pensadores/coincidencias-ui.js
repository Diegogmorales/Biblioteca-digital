(function(root){
  'use strict';
  const dataNode=document.getElementById('coincidences-data');
  if(!dataNode)return;
  const data=JSON.parse(dataNode.textContent),slug=dataNode.dataset.library;
  const libraries=new Map(data.collections.map(c=>[c.id,c]));
  function works(id){return data.works.filter(w=>w.members.some(r=>r.collection===slug&&r.id===id));}
  function names(id){return [...new Set(works(id).flatMap(w=>w.libraries).filter(s=>s!==slug))].map(s=>libraries.get(s).name+(works(id).some(w=>w.members.some(r=>r.collection===s&&r.scope_note))?' (presencia provisional)':''));}
  function scope(id){return works(id).some(w=>w.members.some(r=>r.collection===slug&&r.scope_note))?' · Presencia provisional de Russell':'';}
  function markBook(node,id){
    const others=names(id);if(!others.length)return;
    const marker=document.createElement('span');marker.className='shared-marker';marker.textContent='∩';marker.title='También en '+others.join(', ')+scope(id);marker.setAttribute('aria-hidden','true');node.append(marker);
    node.setAttribute('aria-label',(node.getAttribute('aria-label')||node.textContent)+'. Obra compartida con '+others.join(', ')+scope(id));
  }
  function markCard(node,id){
    const others=names(id);if(!others.length)return;
    const badge=document.createElement('span');badge.className='coincidence-badge';badge.textContent='También en '+others.join(', ')+scope(id);node.append(badge);
  }
  function appendRelated(body,id){
    const related=works(id);if(!related.length)return;
    const section=document.createElement('aside');section.className='record-coincidences';
    const h=document.createElement('h3');h.textContent='Esta obra en otras bibliotecas';section.append(h);
    for(const w of related){
      for(const member of w.members.filter(r=>r.collection!==slug)){
        const a=document.createElement('a');a.href=member.url;a.textContent=libraries.get(member.collection).name+(member.scope_note?' (presencia provisional)':'')+' · '+w.title;section.append(a);
      }
      const map=document.createElement('a');map.className='coincidence-badge';map.href='/pensadores/coincidencias/?obra='+encodeURIComponent(w.id);map.textContent='Ver coincidencia en el mapa';section.append(map);
    }
    body.append(section);
  }
  root.PensadoresCruces={markBook,markCard,appendRelated};
})(window);
