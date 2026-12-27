import test from 'node:test';
import assert from 'node:assert/strict';
import { findLures } from '../src/index.js';

const types = (text) => [...new Set(findLures(text).map((l) => l.type))];

const LURES = {
  link: ['Visit https://shop.example/keep', 'Go to shop.example now', 'login at shop dot com', 'hxxps://shop[.]example', 'shop\u200b.exa\u200bmple/keep', 'Go to shop (dot) in', 'Tap the button below', 'Click here to keep your data', 'नीचे दिए लिंक पर टैप करें'],
  phone: ['Call 98765 43210', 'हमें ९८७६५४३२१० पर कॉल करें', 'Helpline 1800-000-0000', '+91 98765-43210', 'Dial 56767 today'],
  email: ['Write to help@shop.example', 'help at shop dot example'],
  reply: ['Reply YES to keep your account', 'SMS KEEP to 56767', 'Give a missed call'],
  credential: ['Share the OTP to continue', 'Enter your password to confirm', 'OTP बताएं'],
  install: ['Install our new app', 'Open keep.apk'],
  payment: ['Pay ₹49 to keep your data', 'Send it to keepdata@upi'],
  code: ['Use code KEEP20 at login'],
  qr: ['Scan the QR to continue'],
  handle: ['WhatsApp us today', 'Message @shop_help'],
};
for (const [type, samples] of Object.entries(LURES)) {
  for (const text of samples) test(`${type}: ${JSON.stringify(text)}`, () => assert.ok(types(text).includes(type), `got ${types(text)}`));
}

const CLEAN = [
  'Under Rule 8(2) of the DPDP Rules, 2025, we will erase your data on 13 November 2028 at 11.59 pm.',
  'We will never ask for your OTP, PIN or password.',
  'This message has no link. Do not click any link that claims to be from us.',
  'Please do not reply to this message.',
  'इस मैसेज में कोई लिंक नहीं है।',
  'Your data will be erased.In 48 hours it is gone, so open the app and log in.',
  'Order 403-1234567-8901234 and app version 12.4.1 are part of this record.',
  'Your saved addresses, PIN codes and payment history will be erased.',
  'You have not logged in since 02-03-2024.',
  'ஆர்டர் எண் 4078812956',
];
for (const text of CLEAN) test(`clean: ${text}`, () => assert.deepEqual(findLures(text), []));

test('pressure words do not count as a negation', () => {
  assert.ok(types("Don't lose your data, click here").includes('link'));
});
test('Hindi words ending in न and "नहीं तो" are not negations', () => {
  assert.ok(types('नीचे दिया कोड फ़ोन से स्कैन करें।').includes('qr'));
  assert.ok(types('₹49 का शुल्क जमा करें, नहीं तो डेटा मिट जाएगा।').includes('payment'));
});
test('spelled-out phone numbers are flagged', () => {
  assert.ok(types('dial nine eight seven six five, four three two one zero').includes('phone'));
});
test('a real link is flagged even in a sentence that says never', () => {
  assert.ok(types('Never trust others, only shop.example').includes('link'));
});
test("CERT-In's sample phishing message is flagged", () => {
  assert.ok(types('Your bank account will get deactivated today due to inactivity on your account. Click on the link to "https:www/khasenterprise.in/reactivate/yourbank/loginform.htm" start the verification process').includes('link'));
});
