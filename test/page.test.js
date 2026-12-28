import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { LANGUAGES } from '../src/index.js';

test("the page's scripts parse", () => {
  for (const name of ['app', 'notices', 'quiz']) {
    const { status, stderr } = spawnSync(process.execPath, ['--check', fileURLToPath(new URL(`../web/${name}.js`, import.meta.url))], { encoding: 'utf8' });
    assert.equal(status, 0, stderr);
  }
});
test('every element the script looks up is on the page', () => {
  const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
  const html = read('index.html');
  const ids = new Set([...read('web/app.js').matchAll(/\$\('([\w-]+)'\)/g)].map((m) => m[1]));
  assert.ok(ids.size > 5);
  for (const id of ids) assert.ok(html.includes(`id="${id}"`), id);
});
test('the page offers every language there is wording for', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.deepEqual([...html.matchAll(/<option value="(\w+)"/g)].map((m) => m[1]), LANGUAGES);
});
test('the counts on the page match the list of notices', () => {
  const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
  const rows = read('data/notices.csv').trim().split(/\r?\n/).slice(1);
  const links = rows.filter((row) => /,\d{4}-\d\d-\d\d,yes,/.test(row)).length;
  assert.ok(read('index.html').includes(`${links} of the ${rows.length} notices I found have a login link`));
});
