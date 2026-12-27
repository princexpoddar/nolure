import { readFileSync } from 'node:fs';
import { findLures } from '../src/index.js';

const args = process.argv.slice(2);
const showMisses = args.includes('--misses');
const file = args.find((a) => !a.startsWith('--')) ?? new URL('./messages.json', import.meta.url);
const messages = JSON.parse(readFileSync(file, 'utf8'));

const tally = {};
const misses = [];
for (const { id, label, lang, text } of messages) {
  const lures = findLures(text);
  const right = (lures.length > 0) === (label === 'unsafe');
  for (const key of ['all', lang]) {
    const t = (tally[key] ??= { unsafe: 0, caught: 0, safe: 0, passed: 0 });
    t[label] += 1;
    if (right) t[label === 'unsafe' ? 'caught' : 'passed'] += 1;
  }
  if (!right) misses.push({ id, label, lang, text, lures });
}

console.table(Object.fromEntries(Object.entries(tally).map(([lang, t]) => [lang, {
  'unsafe caught': `${t.caught}/${t.unsafe}`,
  'safe passed': `${t.passed}/${t.safe}`,
}])));
if (showMisses) for (const m of misses) console.log(`${m.id} [${m.lang}] should be ${m.label}: ${m.text}\n   found: ${m.lures.map((l) => `${l.type}=${l.match}`).join(', ') || 'nothing'}\n`);
