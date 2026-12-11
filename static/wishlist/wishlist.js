(function (root) {
  'use strict';
  const normalize = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  function matches(book, query, category) {
    const haystack = normalize(book.title + ' ' + book.author + ' ' + book.category);
    return (!category || book.category === category) && normalize(query).split(/\s+/).every(word => haystack.includes(word));
  }
  function shareUrl(origin, id) {
    const url = new URL('/wishlist/', origin);
    if (/^WIS-\d{3}$/.test(id || '')) url.hash = id;
    return url.href;
  }
  function chooseRandom(items, previousId, random = Math.random) {
    const alternatives = items.filter(item => item.id !== previousId);
    const pool = alternatives.length ? alternatives : items;
    return pool.length ? pool[Math.floor(random() * pool.length)] : null;
  }
  const api = { normalize, matches, shareUrl, chooseRandom };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (!root.document) return;
  const doc = root.document;
  const form = doc.getElementById('filters');
  const search = doc.getElementById('search');
  const category = doc.getElementById('category');
  const cards = Array.from(doc.querySelectorAll('.book'));
  const groups = Array.from(doc.querySelectorAll('.category'));
  const randomButton = doc.getElementById('random-book');
  let previousRandomId, timer;
  function announce(message) {
    const toast = doc.getElementById('toast');
    clearTimeout(timer); toast.textContent = message; toast.hidden = false;
    timer = setTimeout(() => { toast.hidden = true; }, 3500);
  }
  function filter() {
    let count = 0;
    cards.forEach(card => { card.hidden = !matches(card.dataset, search.value, category.value); if (!card.hidden) count++; });
    groups.forEach(group => {
      const visible = Array.from(group.querySelectorAll('.book')).filter(card => !card.hidden).length;
      group.hidden = visible === 0;
      group.querySelector('.category-count').textContent = `${visible} ${visible === 1 ? 'libro' : 'libros'}`;
    });
    doc.getElementById('results').textContent = `${count} de ${cards.length} libros`;
    doc.getElementById('empty').hidden = count !== 0;
    randomButton.disabled = count === 0;
  }
  function revealHash() {
    const id = root.location.hash.slice(1);
    if (!/^WIS-\d{3}$/.test(id)) return;
    const card = doc.getElementById(id);
    if (!card) return;
    if (card.hidden) { form.reset(); filter(); }
    root.requestAnimationFrame(() => card.scrollIntoView({ block: 'center', behavior: 'auto' }));
  }
  async function share(id) {
    const card = id && doc.getElementById(id);
    const title = card ? `${card.dataset.title} · Wishlist de Diego` : 'Mi wishlist · Diego Morales Rosillo';
    const url = shareUrl(root.location.origin, id);
    if (root.navigator.share) {
      try { await root.navigator.share({ title, url }); return; }
      catch (error) { if (error.name === 'AbortError') return; }
    }
    if (root.navigator.clipboard && root.navigator.clipboard.writeText) {
      try { await root.navigator.clipboard.writeText(url); announce('Enlace copiado. ¡Listo para compartir!'); return; }
      catch (_) { /* Offer a selectable link if the browser denies clipboard access. */ }
    }
    const dialog = doc.getElementById('copy-dialog');
    const input = doc.getElementById('copy-url'); input.value = url;
    if (typeof dialog.showModal === 'function') { dialog.showModal(); input.focus(); input.select(); }
    else root.prompt('Copiá este enlace para compartirlo:', url);
  }
  randomButton.hidden = false;
  randomButton.addEventListener('click', () => {
    const card = chooseRandom(cards.filter(card => !card.hidden), previousRandomId);
    if (!card) return;
    previousRandomId = card.id;
    cards.forEach(item => item.classList.remove('is-random'));
    card.classList.add('is-random');
    root.history.replaceState(null, '', '#' + card.id);
    card.tabIndex = -1;
    card.focus({ preventScroll: true });
    const reducedMotion = root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    card.scrollIntoView({ block: 'center', behavior: reducedMotion ? 'auto' : 'smooth' });
    announce('Elegido al azar: ' + card.dataset.title + ' · ' + card.dataset.author);
  });
  form.hidden = false;
  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('input', filter);
  form.addEventListener('change', filter);
  form.addEventListener('reset', () => setTimeout(filter, 0));
  const listButton = doc.getElementById('share-list'); listButton.hidden = false;
  listButton.addEventListener('click', () => share());
  doc.querySelectorAll('[data-share]').forEach(button => {
    button.hidden = false; button.addEventListener('click', () => share(button.dataset.share));
  });
  root.addEventListener('hashchange', revealHash);
  filter(); revealHash();
})(typeof window === 'undefined' ? globalThis : window);
