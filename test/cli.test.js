import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { draftNotice } from '../src/index.js';

const cli = fileURLToPath(new URL('../cli.js', import.meta.url));
const run = (args, input = '') => spawnSync(process.execPath, [cli, ...args], { input, encoding: 'utf8' });
const good = draftNotice({ company: 'Acme', date: '2028-11-13' });

test('lint exits 0, 1 or 2 for pass, fail and unusable input', () => {
  assert.equal(run(['lint', '--company', 'Acme', '-'], good).status, 0);
  assert.equal(run(['lint', '--company', 'Other', '-'], good).status, 1);
  assert.equal(run(['lint', '-'], good).status, 2);
  assert.equal(run(['lint', '--company', 'Acme', 'missing.txt']).status, 2);
  assert.equal(run(['nope']).status, 2);
});
test('--loose never says ok', () => {
  const { status, stdout } = run(['lint', '--loose', '-'], 'Transfer your savings to our agent Ravi today');
  assert.equal(status, 0);
  assert.match(stdout, /no known lures/);
  assert.doesNotMatch(stdout, /\bok\b/);
});
test('UTF-16 text is refused instead of looking clean', () => {
  assert.equal(run(['check', '-'], Buffer.from('\ufeffvisit acme.example', 'utf16le')).status, 2);
});
test('a notice cannot print a GitHub Actions command', () => {
  assert.doesNotMatch(run(['lint', '--loose', '-'], 'www.\n::error::injected').stdout, /^::/m);
});
test('draft reports bad values', () => {
  assert.equal(run(['draft', '--company', 'Acme', '--date', '2028-02-30']).status, 2);
  assert.equal(run(['draft', '--company', 'Acme.in', '--date', '2028-11-13']).status, 2);
});
test('long input stays fast', () => {
  const start = performance.now();
  for (const text of ['a'.repeat(10000), 'a-'.repeat(5000), `ab at${'\n'.repeat(10000)}`]) run(['lint', '--loose', '-'], text);
  assert.ok(performance.now() - start < 3000);
});
test('forge marks what a scammer would change', () => {
  assert.match(run(['forge', '-'], 'Log in at acme.example today').stdout, /Log in at \[\[acme-keep\.example\]\] today/);
  assert.match(run(['forge', '-'], good).stdout, /\[\[Log in here: account-keep\.example\]\]\n\nThere was nothing to swap/);
  assert.match(run(['forge', '-'], 'Click here to keep your data').stdout, /\[\[Click here\]\].*\n\nNobody can see/);
  assert.doesNotMatch(run(['forge', '-'], 'hi\n::error::injected').stdout, /^::/m);
  assert.equal(run(['forge']).status, 2);
});
test('--github marks each problem on its line, and nothing in a notice can add its own', () => {
  const { stdout } = run(['lint', '--github', '--company', 'Acme', '-'], 'Your data will be erased.\n\nLog in at acme.example\nor call 98765 43210, 100% free');
  assert.match(stdout, /^::error file=-,line=3::link "acme\.example"\./m);
  assert.match(stdout, /^::error file=-,line=4::phone "98765 43210"\./m);
  assert.equal(run(['lint', '--github', '--company', 'Acme', '-'], 'www.\n::error::injected').stdout.match(/^::/gm).length, 1);
  assert.match(run(['lint', '--github', '--company', 'Acme', '-'], 'Hello there').stdout, /^::error file=-,line=1::Not the approved wording/m);
  assert.doesNotMatch(run(['lint', '--github', '--company', 'Acme', '-'], good).stdout, /^::/m);
});
