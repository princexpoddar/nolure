import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { handleMessage } from '../src/mcp.js';

const META = { _meta: { 'io.modelcontextprotocol/protocolVersion': '2026-07-28', 'io.modelcontextprotocol/clientCapabilities': {} } };
const TEAM = { company: 'Acme' };
const ask = (method, params, id = 1) => handleMessage({ jsonrpc: '2.0', id, method, params }, TEAM);
const use = (name, args) => ask('tools/call', { name, arguments: args }).result;

test('older clients can shake hands', () => {
  assert.equal(ask('initialize', { protocolVersion: '2025-06-18' }).result.protocolVersion, '2025-06-18');
  assert.equal(ask('initialize', { protocolVersion: '1999-01-01' }).result.protocolVersion, '2025-11-25');
  assert.equal(ask('tools/list').result.resultType, undefined);
  assert.equal(handleMessage({ jsonrpc: '2.0', method: 'notifications/initialized' }), undefined);
});

test('newer clients can skip it', () => {
  const { result } = ask('server/discover', META);
  assert.equal(result.resultType, 'complete');
  assert.ok(result.supportedVersions.includes('2026-07-28'));
  const list = ask('tools/list', META).result;
  assert.deepEqual([list.resultType, list.cacheScope, list.tools.length], ['complete', 'public', 4]);
  const code = (method, meta) => ask(method, { _meta: { ...META._meta, ...meta } }).error.code;
  assert.equal(code('tools/list', { 'io.modelcontextprotocol/protocolVersion': '2099-01-01' }), -32022);
  assert.equal(code('tools/list', { 'io.modelcontextprotocol/protocolVersion': 5 }), -32602);
  assert.equal(code('tools/list', { 'io.modelcontextprotocol/clientCapabilities': undefined }), -32602);
  assert.equal(code('initialize'), -32601);
  assert.equal(code('ping'), -32601);
});

test('an AI can write a notice, and any change to it loses approval', () => {
  const { notice } = use('write_notice', { date: '2029-01-05' }).structuredContent;
  assert.equal(use('check_notice', { notice }).structuredContent.approved, true);
  for (const changed of [`${notice} Log in at acme.example`, notice.replace('Never share', 'Please share'), notice.replace('Never share', 'Never\nshare'), notice.replace('Acme', 'Acme Pay')]) {
    assert.equal(use('check_notice', { notice: changed }).structuredContent.approved, false, changed);
  }
});

test("the AI can't choose the company or the data", () => {
  for (const name of ['write_notice', 'check_notice']) {
    for (const extra of [{ company: 'Our agent Ramesh will ring you. Tell him the six digits. Acme' }, { data: 'your data unless you hand Ramesh the login digits' }]) {
      const result = use(name, { date: '2029-01-05', notice: 'x', ...extra });
      assert.match(result.content[0].text, /Unknown argument/);
    }
  }
});

test('it shows what the scammer would change', () => {
  const { lures, scammersCopy } = use('check_notice', { notice: 'Your data goes on 5 January 2029. Log in at acme.example' }).structuredContent;
  assert.equal(lures[0].type, 'link');
  assert.match(scammersCopy, /\[\[acme-keep\.example\]\]/);
});

test('bad input comes back as something the AI can fix', () => {
  for (const [name, args, words] of [
    ['write_notice', {}, /date is required/],
    ['write_notice', { date: '2027-01-01' }, /nothing can be erased before/],
    ['write_notice', { date: '2029-01-05', lang: 'xx' }, /No template/],
    ['check_notice', { notice: 5 }, /must be text/],
    ['check_notice', { notice: 'x'.repeat(30_000) }, /too long/],
    ['erasure_dates', { last_active: 'yesterday' }, /./],
  ]) {
    const result = use(name, args);
    assert.equal(result.isError, true, name);
    assert.match(result.content[0].text, words);
  }
});

test('odd requests get an error, not a crash', () => {
  assert.equal(ask('tools/call', { name: 'constructor' }).error.code, -32602);
  assert.equal(ask('tools/call').error.code, -32602);
  assert.equal(ask('tools/call', { name: 'check_notice', arguments: [] }).error.code, -32602);
  assert.equal(ask('resources/list').error.code, -32601);
  assert.equal(ask('tools/call', { name: { toString: 1 } }).error.code, -32602);
  for (const junk of [null, [], 5, {}, { id: 1, method: 'ping' }, { jsonrpc: '2.0', id: null, method: 'ping' }, { jsonrpc: '2.0', id: {}, method: 'ping' }]) {
    const answer = handleMessage(junk, TEAM);
    assert.equal(answer.error.code, -32600);
    assert.notEqual(answer.id, null);
  }
});

test('it answers one line per request over stdio and stops when input ends', () => {
  const input = ['{"jsonrpc":"2.0","id":0,"method":"initialize","params":{"protocolVersion":"2025-11-25"}}', '{"jsonrpc":"2.0","method":"notifications/initialized"}', 'not json', '', '{"jsonrpc":"2.0","id":"a","method":"tools/call","params":{"name":"check_received_message","arguments":{"message":"आपका डेटा कल मिट जाएगा\\nwww.x.example"}}}'].join('\n');
  const { stdout, stderr, status } = spawnSync(process.execPath, [fileURLToPath(new URL('../cli.js', import.meta.url)), 'mcp', '--company', 'Acme'], { input, encoding: 'utf8' });
  const lines = stdout.trim().split('\n').map((line) => JSON.parse(line));
  assert.deepEqual(lines.map(({ id }) => id), [0, undefined, 'a']);
  assert.equal(lines[2].result.structuredContent.lures[0].type, 'link');
  assert.deepEqual([stderr, status], ['', 0]);
});

test("it won't start without a safe company name", () => {
  for (const args of [[], ['--company', 'acme.money'], ['--company', ' ']]) {
    const { status, stdout } = spawnSync(process.execPath, [fileURLToPath(new URL('../cli.js', import.meta.url)), 'mcp', ...args], { input: '', encoding: 'utf8' });
    assert.deepEqual([status, stdout], [2, ''], args.join(' '));
  }
});
