import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scanText } from '../src/index.js';

const types = (text, file) => scanText(text, file).map(({ line, lures }) => [line, lures.map((lure) => lure.type)]);

test('finds a notice in code, with its line and the link slot', () => {
  const code = 'import { mail } from "./mail";\n\nconst body = `You have not used your account in 3 years.\nYour data will be erased in 48 hours. Log in at ${loginUrl} to keep it.`;\n';
  assert.deepEqual(types(code, 'notice.ts'), [[4, ['link']]]);
  assert.deepEqual(types(code.replace(' at ${loginUrl}', ''), 'notice.ts'), [[4, []]]);
});
test('finds a notice in an HTML email, through its tags', () => {
  const html = '<p>Your account has been <b>inactive</b>.</p>\n<p>Your data will be <strong>erased</strong> soon.</p>\n<p><a href="{{loginUrl}}">Log in to keep it</a></p>';
  assert.deepEqual(types(html, 'notice.html'), [[2, ['link']]]);
});
test('finds contact slots and Hindi notices', () => {
  assert.deepEqual(types('Your data will be deleted unless you log in. Help: [Support Email] or {helpline}', 'a.md'), [[1, ['email', 'phone']]]);
  assert.deepEqual(types('आपने अपना अकाउंट इस्तेमाल नहीं किया। आपका डेटा मिटा दिया जाएगा। लॉग इन करें।', 'a.txt'), [[1, []]]);
});
test('ignores comments, plain code and other messages', () => {
  assert.deepEqual(scanText('// your data will be deleted unless you log in at x.example\ndeleteAccount(user);', 'a.js'), []);
  assert.deepEqual(scanText('const m = "Your order will be removed from the cart.";', 'a.js'), []);
  assert.deepEqual(scanText('We delete accounts when you ask us to.', 'privacy.md'), []);
});
test('scan walks a folder, skips node_modules and sets the exit code', () => {
  const dir = mkdtempSync(join(tmpdir(), 'nolure-'));
  try {
    const notice = 'You have been inactive. Your data will be erased soon. Log in at acme.example to keep it.';
    mkdirSync(join(dir, 'node_modules'));
    writeFileSync(join(dir, 'node_modules', 'a.txt'), notice);
    writeFileSync(join(dir, 'b.txt'), notice);
    const run = (...args) => spawnSync(process.execPath, [fileURLToPath(new URL('../cli.js', import.meta.url)), 'scan', ...args], { encoding: 'utf8' });
    const { status, stdout } = run(dir);
    assert.equal(status, 1);
    assert.match(stdout, /b\.txt:1[\s\S]*link +acme\.example[\s\S]*1 possible erasure notice in 1 file/);
    assert.equal(run(join(dir, 'missing')).status, 2);
    writeFileSync(join(dir, 'b.txt'), 'Nothing here.');
    assert.equal(run(dir).status, 0);
  } finally {
    rmSync(dir, { recursive: true });
  }
});
test('long input stays fast', () => {
  const start = performance.now();
  for (const text of ['"'.repeat(100000), '<'.repeat(100000), '{{'.repeat(50000), '`${'.repeat(30000), 'your '.repeat(20000), 'will '.repeat(20000), '['.repeat(100000), '<%'.repeat(50000)]) {
    for (const file of ['a.js', 'a.html']) scanText(text, file);
  }
  assert.ok(performance.now() - start < 3000, `${performance.now() - start}`);
});
