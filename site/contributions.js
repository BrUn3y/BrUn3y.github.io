(() => {
  const filters = document.querySelector('#contribution-filters');
  const type = document.querySelector('#contribution-type');
  const repository = document.querySelector('#contribution-repo');
  const status = document.querySelector('#contribution-status');
  const grid = document.querySelector('#contribution-grid');
  const more = document.querySelector('#contribution-more');
  const dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' });
  const pageSize = 12;
  let entries = [];
  let matches = [];

  function cardFor(entry) {
    const card = document.createElement('article');
    card.className = 'contribution-card';
    const link = document.createElement('a');
    const path = entry.resource === 'pr' ? 'pull' : 'issues';
    link.href = `https://github.com/${entry.repo}/${path}/${entry.number}`;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';

    const badge = document.createElement('span');
    badge.className = 'contribution-badge';
    badge.dataset.state = entry.state;
    const label = entry.resource === 'pr' ? 'PR' : 'Issue';
    const state = entry.state[0].toUpperCase() + entry.state.slice(1);
    badge.textContent = entry.kind === 'participation' ? `Participated · ${label}` : `${state} · ${label}`;

    const context = document.createElement('p');
    context.textContent = `${entry.repo} #${entry.number}`;
    const title = document.createElement('h3');
    title.textContent = entry.title;
    const date = document.createElement('time');
    date.dateTime = entry.date;
    date.textContent = `${entry.kind === 'participation' ? 'Thread updated' : 'Opened'} ${dateFormat.format(new Date(entry.date))}`;

    link.append(badge, title, context, date);
    card.append(link);
    return card;
  }

  function showNextPage(focus = false) {
    const start = grid.childElementCount;
    grid.append(...matches.slice(start, start + pageSize).map(cardFor));
    const shown = grid.childElementCount;
    if (focus && shown > start) grid.children[start].firstElementChild.focus();
    more.hidden = shown >= matches.length;
    status.textContent = shown ? `Showing ${shown} of ${matches.length} contributions.` : 'No contributions match these filters.';
  }

  function applyFilters() {
    matches = entries.filter(entry =>
      (type.value === 'all' || entry.kind === type.value) &&
      (repository.value === 'all' || entry.repo === repository.value));
    grid.replaceChildren();
    showNextPage();
  }

  status.textContent = 'Loading contributions…';
  fetch('site/contributions.json')
    .then(response => {
      if (!response.ok) throw new Error('Contribution snapshot unavailable');
      return response.json();
    })
    .then(data => {
      entries = data.entries;
      const repos = [...new Set(entries.map(entry => entry.repo))].sort((left, right) => left.localeCompare(right));
      repository.append(...repos.map(name => new Option(name, name)));
      filters.hidden = false;
      type.addEventListener('change', applyFilters);
      repository.addEventListener('change', applyFilters);
      more.addEventListener('click', () => showNextPage(true));
      applyFilters();
    })
    .catch(() => {
      status.textContent = 'The contribution log is unavailable. View it on GitHub instead.';
    });
})();
