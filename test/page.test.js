import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { LANGUAGES } from '../src/index.js';

test("the page's script parses", () => {
  const { status, stderr } = spawnSync(process.execPath, ['--check', fileURLToPath(new URL('../web/app.js', import.meta.url))], { encoding: 'utf8' });
  assert.equal(status, 0, stderr);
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
