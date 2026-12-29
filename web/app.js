import { checkMessage, draftNotice, EARLIEST_ERASURE, erasureDates, forgeCopy, isApproved, lintNotice, longDate, RULE_8_STARTS } from '../src/index.js';

const $ = (id) => document.getElementById(id);
const NAMES = { link: 'Link', phone: 'Phone number', email: 'Email address', handle: 'Social or chat account', payment: 'Payment', code: 'Code', credential: 'Asks for a secret', reply: 'Asks for a reply', install: 'File or app install', qr: 'QR code' };
let mode = 'lint';

function el(tag, text, ...children) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  node.append(...children);
  return node;
}

function lureList(lures, detail) {
  return el('ul', '', ...lures.map((lure) => el('li', '', el('strong', `${NAMES[lure.type]}: `), lure.match, el('span', detail(lure)))));
}

function copies(message, parts) {
  const fake = el('p', '', ...parts.map(({ text, changed }) => (changed ? el('mark', text) : text)));
  const theirs = el('div', '', el('h3', "The scammer's"), fake);
  theirs.className = 'theirs';
  const box = el('div', '', el('div', '', el('h3', 'Yours'), el('p', message.trim())), theirs);
  box.className = 'copies';
  return box;
}

function renderCheck(box, message) {
  const { lures, warnings, advice } = checkMessage(message);
  const bad = lures.length + warnings.length > 0;
  box.className = bad ? 'bad' : '';
  box.append(el('h2', bad ? 'Be careful with this message' : "No known tricks found, but that doesn't make it real"));
  box.append(el('p', '', el('strong', advice)));
  if (lures.length) box.append(lureList(lures, () => "Don't use this. It could lead to a scammer."));
  for (const warning of warnings) box.append(el('p', warning));
}

function renderLint(box, message) {
  const { lures, missing } = lintNotice(message);
  const { added, hidden, parts } = forgeCopy(message);
  const company = $('company').value.trim();
  const approved = Boolean(company) && isApproved(message, { company });

  box.className = approved ? 'good' : lures.length ? 'bad' : '';
  box.append(el('h2', !added ? 'Easy to fake' : approved ? 'Harder to fake' : lures.length ? 'Still asks for something risky' : 'Nothing obvious to swap out'));
  box.append(el('p', hidden
    ? "Nobody can see where the highlighted part goes. The scammer can point it somewhere else and the message looks exactly the same."
    : added
    ? 'There was no link or number to swap, so the scammer had to add one. If your real notices never have links, that gives the fake away.'
    : "The scammer only had to change the highlighted part. Someone who doesn't know your exact address or number can't be sure which one is real."));
  box.append(copies(message, parts));
  if (lures.length) box.append(lureList(lures, (lure) => lure.fix));
  if (approved) box.append(el('p', 'This is the approved wording, unchanged.'));
  else if (!lures.length) box.append(el('p', "This isn't the approved wording. Unusual tricks can get past this check, so have a person read it."));
  for (const note of missing) box.append(el('p', note));
}

function render() {
  const box = $('result');
  const message = $('message').value;
  box.replaceChildren();
  box.className = '';
  if (message.trim()) (mode === 'check' ? renderCheck : renderLint)(box, message);
}

// To scale, from the day Rule 8 starts to three months after the later erasure date.
function drawTimeline(early, late) {
  const day = (date) => new Date(date) / 864e5;
  const short = (date) => longDate(date).replace(/^\d+ /, '').replace(/^(\p{L}{3})\p{L}*/u, '$1');
  const start = day(RULE_8_STARTS);
  const end = day(late) + 90;
  const part = (from, to, name, text) => {
    const node = el('div', text);
    node.className = name;
    node.style.left = `${((from - start) / (end - start)) * 100}%`;
    node.style.width = `${((to - from) / (end - start)) * 100}%`;
    return node;
  };
  $('timeline').replaceChildren(
    part(start, day(early), 'no', `Can't be due before ${short(early)}`),
    ...(early === late ? [] : [part(day(early), day(late), 'maybe', `Unclear until ${short(late)}`)]),
    part(day(late), end, 'yes', ''),
  );
}

function renderDates() {
  const box = $('date-result');
  box.replaceChildren();
  $('timeline').replaceChildren();
  // The browser lets people type years far outside what a date can hold.
  if (!$('last-active').value || !$('last-active').validity.valid) return;
  const rows = erasureDates($('last-active').value);
  const same = rows[0].erase === rows[1].erase;
  drawTimeline(rows[0].erase, rows[1].erase);
  for (const row of same ? rows.slice(0, 1) : rows) {
    box.append(el('p', '', el('strong', longDate(row.erase)), `, with notice sent before ${longDate(row.noticeBefore)}${same ? '' : `, ${row.label}`}.`));
  }
  if (!same) box.append(el('p', "The Rules don't say which start date applies, so both are shown. Get legal advice before picking one."));
}

function setMode(next) {
  mode = next;
  $('mode-check').setAttribute('aria-pressed', String(mode === 'check'));
  $('mode-lint').setAttribute('aria-pressed', String(mode === 'lint'));
  $('message-label').textContent = mode === 'check' ? 'The message' : 'Your notice';
  for (const id of ['dates', 'company-field', 'draft-field']) $(id).hidden = mode === 'check';
  render();
}

function linkedExample() {
  const company = $('company').value.trim() || 'ShopKaro';
  const site = company.toLowerCase().replace(/[^a-z\d]/g, '') || 'shopkaro';
  return `${company}: You haven't used your account in 3 years. Your data will be erased on ${longDate(EARLIEST_ERASURE)}. To keep it, log in at ${site}.example`;
}

$('mode-check').addEventListener('click', () => setMode('check'));
$('mode-lint').addEventListener('click', () => setMode('lint'));
$('message').addEventListener('input', render);
$('company').addEventListener('input', render);
$('last-active').addEventListener('input', renderDates);
$('example').addEventListener('click', () => { $('message').value = linkedExample(); render(); });
$('draft').addEventListener('click', () => {
  try {
    $('message').value = draftNotice({ company: $('company').value.trim() || 'ShopKaro', date: $('erase-on').value || EARLIEST_ERASURE, lang: $('lang').value });
    render();
  } catch (error) {
    $('result').className = 'bad';
    $('result').replaceChildren(el('h2', "Can't write that one"), el('p', `${error.message}.`));
  }
});
$('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText($('message').value);
    $('copy').textContent = 'Copied';
  } catch {
    $('message').select();
    $('copy').textContent = 'Press Ctrl+C';
  }
  setTimeout(() => { $('copy').textContent = 'Copy'; }, 2000);
});
$('erase-on').min = $('erase-on').value = EARLIEST_ERASURE;
$('message').value = linkedExample();
render();
renderDates();
