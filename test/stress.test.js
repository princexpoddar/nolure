import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkMessage, draftNotice, findLures, forgeCopy, isApproved, lintNotice, scanText } from '../src/index.js';
import { handleMessage } from '../src/mcp.js';

// A fixed seed, so a failure can be repeated.
let seed = 20261229;
const random = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n); };
const PIECES = [' ', '\n', '.', '/', ':', '@', '{date}', '{company}', '\u200b', '\u202e', '\u0000', '\ud800', '😀', 'www.', '.in', 'http://', '98765 43210', '+91', 'OTP', 'log in', 'erase', 'your data', '13 November 2028', '31/02/2029', '48 hours', 'कल', 'डेटा', 'மிட்', 'ShopKaro', '%0A', '::error::', '$&', '__proto__', '<b>', '"', '`', '\\'];
const junk = () => Array.from({ length: random(40) }, () => PIECES[random(PIECES.length)]).join('');

test('no message makes it crash, and junk is never approved', () => {
  for (let i = 0; i < 2000; i += 1) {
    const text = junk();
    findLures(text); lintNotice(text); checkMessage(text, '2026-12-29'); scanText(text, 'a.js');
    assert.equal(isApproved(text, { company: 'ShopKaro' }), false, JSON.stringify(text));
    assert.ok(forgeCopy(text).parts.some((part) => part.changed), JSON.stringify(text));
    assert.ok(handleMessage({ jsonrpc: '2.0', id: i, method: 'tools/call', params: { name: 'check_notice', arguments: { notice: text } } }, { company: 'ShopKaro' }).result);
  }
});

test('changing any one character of an approved notice loses approval', () => {
  const notice = draftNotice({ company: 'ShopKaro', date: '2029-01-05' });
  for (let i = 0; i < notice.length; i += 1) {
    const changed = `${notice.slice(0, i)}#${notice.slice(i + 1)}`;
    assert.equal(isApproved(changed, { company: 'ShopKaro' }), false, changed.slice(Math.max(0, i - 10), i + 10));
  }
});

test('long messages stay fast', () => {
  for (const piece of ['a', ' ', '1', 'www.', 'log in ', 'your data will be ', '{{', 'आ', '.in/', '98765 ']) {
    const text = piece.repeat(Math.ceil(10_000 / piece.length));
    const start = performance.now();
    lintNotice(text); forgeCopy(text); isApproved(text, { company: 'A' }); checkMessage(text, '2026-12-29');
    const ms = performance.now() - start;
    assert.ok(ms < 5000, `${JSON.stringify(piece)} took ${Math.round(ms)} ms`);
  }
});
