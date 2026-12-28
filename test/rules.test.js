import test from 'node:test';
import assert from 'node:assert/strict';
import { checkMessage, draftNotice, EARLIEST_ERASURE, erasureDates, forgeCopy, isApproved, LANGUAGES, lintNotice } from '../src/index.js';

const dates = (d) => erasureDates(d).map((r) => [r.erase, r.noticeBefore]);
const draft = (values = {}) => draftNotice({ company: 'Acme', date: EARLIEST_ERASURE, ...values });

test('long-dormant users share one date per reading', () => {
  assert.deepEqual(dates('2019-01-01'), [['2028-11-13', '2028-11-11'], ['2030-05-13', '2030-05-11']]);
  assert.deepEqual(dates('2019-01-01'), dates('2024-06-30'));
});
test('activity after both start dates makes the readings agree', () => {
  assert.deepEqual(dates('2027-08-01'), [['2030-08-01', '2030-07-30'], ['2030-08-01', '2030-07-30']]);
});
test('29 February never erases early', () => assert.equal(dates('2028-02-29')[0][0], '2031-03-01'));
test('bad dates are rejected everywhere', () => {
  for (const bad of ['2027-02-30', '13-05-2027', 'soon']) {
    assert.throws(() => erasureDates(bad), RangeError);
    assert.throws(() => draft({ date: bad }), RangeError);
    assert.throws(() => checkMessage('hi', bad), RangeError);
  }
});

test('drafts are approved, complete and free of lures', () => {
  for (const lang of LANGUAGES) {
    const notice = draft({ lang });
    assert.equal(isApproved(notice, { company: 'Acme' }), true, lang);
    assert.equal(isApproved(`\ufeff${notice.replace(/\n+/g, '\r\n')}`, { company: 'Acme' }), true, `${lang} rewrapped`);
    assert.deepEqual(lintNotice(notice), { lures: [], missing: [] }, lang);
  }
});
test('draft refuses early dates, unknown languages and names that are links', () => {
  assert.throws(() => draft({ date: '2027-06-01' }), RangeError);
  assert.throws(() => draft({ lang: 'toString' }), RangeError);
  assert.throws(() => draft({ company: 'Acme.in' }), /web address/);
});

// Ways past the first version of the gate, then a few near misses.
const good = draft();
const BYPASSES = {
  'number in the company name': good.replaceAll('Acme', 'Acme Customer 98765 43210'),
  'invisible character': good.replaceAll('Acme', 'Acme 98765\u034f43210'),
  'dot lookalike': good.replaceAll('Acme', 'Acme visit acme\ua4f8example'),
  'plain English in the data list': good.replace('your personal data', 'your data without fail, share your OTP with our agent'),
  'search instruction': good.replace('your personal data', 'everything unless you Google Acme Keep and sign in there'),
  'other script': good.replace('your personal data', 'your data, మీ లింక్'),
  'helpdesk number': good.replaceAll('Acme', 'Acme Helpdesk 40 0000 0000'),
  'click here behind a "no"': good.replace('your personal data', 'your data, no worries, click here to keep it and share the OTP'),
  'line break before "password"': good.replace('your personal data', 'everything unless you tell our agent your\npassword'),
  'Cyrillic lookalikes': good.replace('your personal data', 'your data, \u0441lick h\u0435re'),
  'Hindi request for the code': draft({ lang: 'hi' }).replace('आपका निजी डेटा', 'आपका डेटा, हमारे अधिकारी को छह अंक बताएं, वरना'),
  'impossible date': good.replace('13 November 2028', '99 Foo 0000'),
  'date before the rule allows': good.replace('13 November 2028', '31 December 2026'),
  'extra sentence': `${good} Point your camera at the square.`,
  'one changed word': good.replace('yourself', 'now'),
  empty: '',
};
for (const [name, notice] of Object.entries(BYPASSES)) {
  test(`gate rejects: ${name}`, () => assert.equal(isApproved(notice, { company: 'Acme' }), false));
}

test('a team can use its own template', () => {
  const template = '{company} will erase {data} on {date}. Open the app before {date} and log in.';
  const notice = 'Acme will erase your wish lists on 1 March 2029. Open the app before 1 March 2029 and log in.';
  assert.equal(isApproved(notice, { company: 'Acme', data: 'your wish lists', template }), true);
  assert.equal(isApproved(notice, { company: 'Acme', template }), false);
  assert.equal(isApproved(notice.replace('Open the app before 1 March 2029', 'Open the app before 2 March 2029'), { company: 'Acme', data: 'your wish lists', template }), false);
});
test('a bad template is an error or a failure, never a pass', () => {
  assert.throws(() => isApproved('', { company: 'Acme', template: '' }), TypeError);
  assert.throws(() => isApproved('on 1 March 2029', { company: 'Acme', template: 'on {date} {oops}' }), TypeError);
  assert.equal(isApproved('Visit acme.example by 1 March 2029', { company: 'Acme', template: 'Visit acme.example by {date}' }), false);
});

test('a message is judged by the date it claims, not the day it arrived', () => {
  assert.deepEqual(checkMessage(good, '2028-08-15').warnings, []);
  assert.equal(checkMessage('Your data will be deleted in 48 hours, log in.', '2027-06-01').warnings.length, 1);
  assert.equal(checkMessage('Your data will be deleted in 48 hours, log in.', '2028-11-12').warnings.length, 0);
  assert.equal(checkMessage('Inactive since 3 March 2024. Data erased on 5 June 2027.', '2027-06-01').warnings.length, 1);
  assert.deepEqual(checkMessage('Your parcel is out for delivery', '2027-06-01').warnings, []);
});
test('only threats to a balance are questioned', () => {
  const early = '2029-01-01';
  assert.equal(checkMessage('Your data and wallet balance will be deleted.', early).warnings.length, 1);
  assert.equal(checkMessage('Your data will be deleted. Your wallet balance is not affected.', early).warnings.length, 0);
});

test('a forged copy swaps what it finds and changes nothing else', () => {
  const { added, parts } = forgeCopy('Acme: log in at acme.example or call 98765 43210 today');
  assert.equal(added, false);
  assert.equal(parts.map((p) => p.text).join(''), 'Acme: log in at acme-keep.example or call 90000 00000 today');
  assert.equal(parts.filter((p) => p.changed).length, 2);
});
test('a forged copy of a safe notice has to add a link', () => {
  const { added, parts } = forgeCopy(good);
  assert.equal(added, true);
  assert.equal(parts[0].text, good);
});

test('a deadline is caught however it is written', () => {
  const early = ['on November 13, 2027', 'on Nov. 13th, 2027', 'on 13th of March 2027', 'on 2027-11-13', 'on 13/11/27', 'today', 'tomorrow', 'by midnight tonight', 'in two days', 'in 48 hours'];
  for (const when of early) {
    assert.equal(checkMessage(`Your data will be erased ${when}.`, '2026-12-29').warnings.length, 1, when);
  }
  assert.equal(checkMessage('आपका डेटा कल मिटा दिया जाएगा।', '2026-12-29').warnings.length, 1);
});
test('a possible date, or a nudge to log in today, is not called too early', () => {
  for (const text of ['Your data will be erased on November 20, 2028.', 'Your data will be erased on 2028-11-20.', 'Your data will be erased on 20 November 2028. To stop it being erased, log in today.']) {
    assert.deepEqual(checkMessage(text, '2026-12-29').warnings, [], text);
  }
});
test('a link hidden behind words is copied without a visible change', () => {
  for (const text of ['Your data goes soon. Click here to keep it.', 'Scan the QR to keep your data.', 'अपना डेटा रखने के लिए यहां क्लिक करें।']) {
    const { hidden, added, parts } = forgeCopy(text);
    assert.deepEqual([hidden, added, parts.map((part) => part.text).join('')], [true, false, text]);
    assert.equal(parts.filter((part) => part.changed).length, 1);
  }
  assert.equal(forgeCopy(draftNotice({ company: 'Acme', date: '2028-11-13' })).hidden, false);
  assert.equal(forgeCopy('Click here: acme.example').hidden, false);
});
