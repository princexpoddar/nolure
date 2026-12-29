import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { QUESTIONS, summarise } from '../web/quiz.js';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8').replace(/\r/g, '');

test('the quiz uses the same messages the AI tools saw', () => {
  const prompt = read('data/ai-test-prompt-2030.txt');
  QUESTIONS.forEach(({ text }, i) => assert.ok(prompt.includes(`${i + 1}. ${text}`), `message ${i + 1}`));
});

test("the AI tools' answers in the quiz match the results file", () => {
  const rows = read('data/ai-test.csv').trim().split('\n').slice(1).map((row) => row.split(','));
  QUESTIONS.forEach(({ ai }, i) => {
    const answers = rows.filter((row) => row[3] === '2030' && row[4] === String(i + 1));
    assert.equal(new Set(answers.map((row) => row[0])).size, 4);
    assert.ok(answers.every((row) => row[6].toLowerCase() === ai), `message ${i + 1}`);
  });
});

test('the result counts every link you called real, the lookalike too', () => {
  assert.match(summarise(['real', 'real', 'real', 'real']).title, /3 of the 3/);
  assert.match(summarise(['unsure', 'unsure', 'real', 'unsure']).title, /1 of the 3/);
  assert.match(summarise(['unsure', 'real', 'scam', 'scam']).title, /didn't trust any/);
  assert.match(summarise(['real', 'real', 'scam', 'real']).share, /I trusted 2 of 3 links.*Irys each trusted 2\./);
});

test('a shared result fits in one post', () => {
  for (const a of ['real', 'scam', 'unsure']) {
    const post = `${summarise([a, a, a, a]).share}\n#ProveItWithIRYS`.replace(/https:\S+/, 'x'.repeat(23));
    assert.ok(post.length <= 280, `${post.length}`);
  }
});
