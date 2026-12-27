import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

test("the page's script parses", () => {
  const { status, stderr } = spawnSync(process.execPath, ['--check', fileURLToPath(new URL('../web/app.js', import.meta.url))], { encoding: 'utf8' });
  assert.equal(status, 0, stderr);
});
