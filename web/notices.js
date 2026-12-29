// The 19 notices from data/notices.csv, one tile each.
function parseCsv(text) {
  const rows = [[]];
  for (const [, quoted, plain, end] of text.replace(/\r/g, '').matchAll(/(?:"((?:[^"]|"")*)"|([^,\n]*))(,|\n|$)/g)) {
    rows.at(-1).push(quoted?.replace(/""/g, '"') ?? plain);
    if (end !== ',') rows.push([]);
  }
  const [head, ...body] = rows.filter((row) => row.length > 1);
  return body.map((row) => Object.fromEntries(head.map((name, i) => [name, row[i]])));
}

const list = (items) => (items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items.at(-1)}` : items[0]);

function show(notice, detail) {
  const has = [['link', 'a login link'], ['phone', 'a phone number'], ['email', 'an email address']].filter(([key]) => notice[key] === 'yes').map(([, words]) => words);
  const title = document.createElement('h3');
  title.textContent = notice.publisher;
  const text = document.createElement('p');
  text.textContent = `${has.length ? `Has ${list(has)} a scammer could swap.` : 'No link, phone number or email to swap.'} Doesn't warn about scams.`;
  detail.replaceChildren(title, text);
  if (notice.url.startsWith('https://')) {
    const source = document.createElement('a');
    source.href = notice.url;
    source.textContent = 'See the original';
    detail.append(source);
  }
}

const tiles = document.getElementById('tiles');
const detail = document.getElementById('notice-detail');
try {
  const response = await fetch('data/notices.csv');
  if (!response.ok) throw new Error(response.status);
  const notices = parseCsv(await response.text());
  tiles.replaceChildren(...notices.map((notice) => {
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = notice.link === 'yes' ? 'has-link' : '';
    tile.setAttribute('aria-label', `${notice.publisher}${notice.link === 'yes' ? ', has a login link' : ''}`);
    tile.setAttribute('aria-pressed', 'false');
    tile.append(document.createElement('i'), document.createElement('i'), document.createElement('i'));
    tile.addEventListener('click', () => {
      for (const other of tiles.children) other.setAttribute('aria-pressed', String(other === tile));
      show(notice, detail);
    });
    return tile;
  }));
  tiles.querySelector('.has-link').click();
} catch {
  tiles.hidden = true;
}
