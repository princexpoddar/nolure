import { test } from 'node:test';
import assert from 'node:assert/strict';
import { draftNotice, isApproved } from '../src/index.js';

const date = '2029-01-05';

test('a link or number hidden in the company name or data is refused', () => {
  const companies = ['Acme acme.money', 'Acme acme。in', 'Acme acme.भारत', 'Acme 203.0.113.9', 'Acme acme\u2066.\u2069in', 'Acme acme.\ufe0fin', 'Acme \u202egro.emca\u202c', 'Acme 9 8 7 6 5', 'Acme x.money', 'Acme g.gle', 'Acme acme .money', 'Acme acme dot money', 'Acme acme[dot]money', 'Acme acme۔in', 'Acme 98 -- 76 -- 54', 'Acme 987 and 654', '  ', 'A\nB', 'x'.repeat(61)];
  const lists = ['your data. Ring ۹۸۷۶۵۴۳۲۱۰', 'your data 9️⃣8️⃣7️⃣6️⃣5️⃣', 'your data ➒➑➐➏➎', 'your data at acme․money', 'x'.repeat(201)];
  for (const company of companies) {
    assert.throws(() => draftNotice({ company, date }), RangeError, JSON.stringify(company));
    const notice = draftNotice({ company: 'Acme', date }).replaceAll('Acme', () => company);
    assert.equal(isApproved(notice, { company }), false, JSON.stringify(company));
  }
  for (const data of lists) {
    assert.throws(() => draftNotice({ company: 'Acme', data, date }), RangeError, JSON.stringify(data));
    const notice = draftNotice({ company: 'Acme', date }).replace('your personal data', () => data);
    assert.equal(isApproved(notice, { company: 'Acme', data }), false, JSON.stringify(data));
  }
});

test('ordinary names and lists still work', () => {
  for (const company of ['1mg', 'J.P. Books', 'Shop & Co.', 'क्‍लिक दुकान', 'Yahoo!', 'Dream11', "Reddy's", '24x7 Store', 'Dot & Key', 'Acme Co., Ltd.', 'Acme (Example Technologies Pvt. Ltd.)']) {
    assert.equal(isApproved(draftNotice({ company, date }), { company }), true, company);
  }
  for (const data of ['your order history, saved addresses and orders from 2019 to 2024', 'your orders from 2021, 2022 and 2023', 'your order history for 2023-24', 'your photos, reels etc., and chats']) {
    assert.equal(isApproved(draftNotice({ company: 'Acme', data, date }), { company: 'Acme', data }), true, data);
  }
});

test('changing any gap between words loses approval', () => {
  for (const lang of ['en', 'hi']) {
    const notice = draftNotice({ company: 'Acme', date, lang });
    assert.equal(isApproved(notice.replaceAll('\n', '\r\n'), { company: 'Acme' }), true);
    for (let i = 0; i < notice.length; i += 1) {
      if (notice[i] !== ' ') continue;
      for (const gap of ['\n', '\t', '\r', '\v', '\f', '\u00a0', '\u2028', '\u2029', '\u3000', '  ', '\u2028'.repeat(300)]) {
        assert.equal(isApproved(notice.slice(0, i) + gap + notice.slice(i + 1), { company: 'Acme' }), false, `${lang} ${i} ${JSON.stringify(gap.slice(0, 2))}`);
      }
    }
  }
});

test('repeating a date many times stays fast', () => {
  const start = performance.now();
  isApproved('5 January 2029 '.repeat(10_000), { company: 'Acme' });
  assert.ok(performance.now() - start < 5000);
});
