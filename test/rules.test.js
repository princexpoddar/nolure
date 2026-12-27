import test from 'node:test';
import assert from 'node:assert/strict';
import { erasureDates } from '../src/index.js';

const dates = (d) => erasureDates(d).map((r) => [r.erase, r.noticeBefore]);

test('long-dormant users share one date per reading', () => {
  assert.deepEqual(dates('2019-01-01'), [['2028-11-13', '2028-11-11'], ['2030-05-13', '2030-05-11']]);
  assert.deepEqual(dates('2019-01-01'), dates('2024-06-30'));
});
test('activity after both start dates makes the readings agree', () => {
  assert.deepEqual(dates('2027-08-01'), [['2030-08-01', '2030-07-30'], ['2030-08-01', '2030-07-30']]);
});
test('29 February never erases early', () => assert.equal(dates('2028-02-29')[0][0], '2031-03-01'));
test('bad dates are rejected', () => {
  for (const bad of ['2027-02-30', '13-05-2027', 'soon']) {
    assert.throws(() => erasureDates(bad), RangeError);
  }
});
