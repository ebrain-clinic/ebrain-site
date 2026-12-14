const normalize = (value) => value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR').trim();

for (const search of document.querySelectorAll('[data-search]')) {
  const controls = search.querySelector('[data-search-controls]');
  const input = controls.querySelector('input[type="search"]');
  const status = controls.querySelector('[data-search-status]');
  const items = [...search.querySelectorAll('[data-search-item]')].map(element => ({
    element,
    text: normalize(`${element.textContent} ${element.dataset.searchItem}`),
  }));
  const groups = [...search.querySelectorAll('.faq-group')];

  function filter() {
    const query = normalize(input.value);
    const terms = query ? query.split(/\s+/) : [];
    let count = 0;
    for (const { element, text } of items) {
      const matches = terms.every(term => text.includes(term));
      element.hidden = !matches;
      if (matches) count++;
    }
    for (const group of groups) group.hidden = !group.querySelector('[data-search-item]:not([hidden])');

    status.textContent = !query ? '' : count === 0 ? 'Nenhum resultado encontrado.'
      : count === 1 ? '1 resultado encontrado.' : `${count} resultados encontrados.`;
  }

  input.addEventListener('input', filter);
  // Reapply filtering if the browser restores a previous search after going back.
  window.addEventListener('pageshow', filter);
  filter();
  controls.hidden = false;
}
