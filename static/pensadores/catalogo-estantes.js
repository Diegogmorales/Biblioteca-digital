(async function () {
  'use strict';

  try {
    const $ = id => document.getElementById(id);
    const holder = $('books');
    const collection = encodeURIComponent(holder.dataset.collection);
    const response = await fetch(holder.dataset.catalog || `/static/pensadores/catalogo-${collection}.json`);
    if (!response.ok) throw new Error('Catálogo no disponible.');
    const { records } = await response.json();
    const search = $('q');
    const order = $('order');
    const material = $('material-filter');
    const scope = $('scope-filter');
    const perPage = 40;
    const covers = ['#4e5840', '#604834', '#334b55', '#704f3b', '#4c3c3a'];
    const normalize = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const entries = records.map(record => ({
      ...record,
      searchText: normalize([
        record.title, record.title_source, record.author, record.subject, record.material, record.id, ...(record.contributors_source ?? []),
      ].join(' ')),
    }));
    let view = 'shelves';
    let page = 0;

    function element(tag, css, value) {
      const node = document.createElement(tag);
      if (css) node.className = css;
      if (value) node.textContent = value;
      return node;
    }

    function link(record) {
      const node = element('a', view === 'shelves' ? 'book catalog-record-link' : 'entry catalog-record-link');
      node.href = `/pensadores/${collection}/libros/${encodeURIComponent(record.id)}/`;
      node.title = record.title + ' · ' + record.author;
      if (view === 'shelves') {
        node.style.setProperty('--cover', covers[record.source_number % covers.length]);
        node.style.setProperty('--height', (166 + record.source_number * 13 % 36) + 'px');
        node.append(
          element('span', 'book-author', record.author),
          element('span', 'book-title', record.title),
          element('span', 'book-number', record.year || record.id),
        );
        window.PensadoresCruces?.markBook(node, record.id);
      } else {
        node.append(
          element('span', 'author', record.author),
          element('h3', '', record.title),
          element('small', '', [record.publication, record.status].filter(Boolean).join(' · ')),
        );
        window.PensadoresCruces?.markCard(node, record.id);
      }
      return node;
    }

    function filtered() {
      const words = normalize(search.value.trim()).split(/\s+/).filter(Boolean);
      const found = entries.filter(entry => (!material || !material.value || entry.material === material.value)
        && (!scope || !scope.value || entry.status_code === scope.value)
        && words.every(word => entry.searchText.includes(word)));
      if (order.value === 'author') {
        found.sort((a, b) => a.author.localeCompare(b.author, 'es') || a.source_number - b.source_number);
      }
      if (order.value === 'title') {
        found.sort((a, b) => a.title.localeCompare(b.title, 'es') || a.source_number - b.source_number);
      }
      if (order.value === 'year') {
        const byYear = row => row.year_sort ?? (Number.parseInt(row.year, 10) || Number.MAX_SAFE_INTEGER);
        found.sort((a, b) => byYear(a) - byYear(b) || a.source_number - b.source_number);
      }
      return found;
    }

    function render() {
      const rows = filtered();
      const pages = Math.max(1, Math.ceil(rows.length / perPage));
      page = Math.max(0, Math.min(page, pages - 1));
      const start = page * perPage;
      const visible = rows.slice(start, start + perPage);
      $('results').textContent = rows.length + ' de ' + entries.length + ' entradas'
        + (visible.length ? ' · ' + (start + 1) + '–' + (start + visible.length) : '');
      $('page').textContent = (page + 1) + ' de ' + pages;
      $('prev').disabled = page === 0;
      $('next').disabled = page + 1 >= pages;
      $('random').disabled = rows.length === 0;
      $('shelf-view').setAttribute('aria-pressed', view === 'shelves');
      $('catalog-view').setAttribute('aria-pressed', view === 'catalog');
      $('cover-caption').hidden = view !== 'shelves' || !visible.length;

      if (!visible.length) {
        holder.replaceChildren(element('p', 'empty', 'No encontramos coincidencias. Probá otro autor o título.'));
        return;
      }

      const grid = element('div', view === 'shelves' ? 'shelves' : 'catalog');
      if (view === 'shelves') {
        const columns = window.innerWidth <= 700 ? 4 : window.innerWidth <= 1050 ? 8 : 10;
        for (let i = 0; i < visible.length; i += columns) {
          const shelf = element('div', 'shelf');
          shelf.append(...visible.slice(i, i + columns).map(link));
          grid.append(shelf);
        }
      } else {
        grid.append(...visible.map(link));
      }
      holder.replaceChildren(grid);
    }

    function resetPage() {
      page = 0;
      render();
    }

    search.addEventListener('input', resetPage);
    order.addEventListener('change', resetPage);
    scope?.addEventListener('change', resetPage);
    if (material) {
      for (const value of [...new Set(entries.map(r=>r.material).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es'))) {
        const option=element('option','',value);option.value=value;material.append(option);
      }
      material.addEventListener('change', resetPage);
    }
    $('shelf-view').addEventListener('click', () => { view = 'shelves'; render(); });
    $('catalog-view').addEventListener('click', () => { view = 'catalog'; render(); });
    for (const [id, step] of [['prev', -1], ['next', 1]]) {
      $(id).addEventListener('click', () => {
        page += step;
        render();
        $('explorar').scrollIntoView({ block: 'start' });
      });
    }
    $('random').addEventListener('click', () => {
      const rows = filtered();
      if (rows.length) link(rows[Math.floor(Math.random() * rows.length)]).click();
    });
    let resize;
    window.addEventListener('resize', () => {
      clearTimeout(resize);
      if (view === 'shelves') resize = setTimeout(render, 100);
    });
    render();
    for (const control of document.querySelectorAll('[data-js-control]')) control.hidden = false;
  } catch (error) {
    console.warn('El catálogo interactivo no pudo cargarse. El listado HTML sigue disponible.', error);
  }
})();
