import { EARLIEST_ERASURE, findDates, longDate, parseDate } from './dates.js';
import { findLures } from './detect.js';

const TEMPLATES = {
  en: "{company}: You haven't used your account in a long time. Under India's data protection rules, we will erase {data} on {date}, except records the law requires us to keep.\n\nTo stop this, open the {company} app yourself before then and log in, contact us about using the service, or use your data rights.\n\nThis message has no link. Never share an OTP with anyone who contacts you about it.",
  hi: '{company}: आपने लंबे समय से अपना अकाउंट इस्तेमाल नहीं किया है। भारत के डिजिटल वैयक्तिक डेटा संरक्षण नियमों के तहत हम {date} को {data} मिटा देंगे, सिवाय उन रिकॉर्ड के जिन्हें रखना कानूनन ज़रूरी है।\n\nइसे रोकने के लिए, उससे पहले खुद {company} ऐप खोलें और लॉग इन करें, सेवा के इस्तेमाल के बारे में हमसे संपर्क करें, या अपने डेटा अधिकारों का इस्तेमाल करें।\n\nइस मैसेज में कोई लिंक नहीं है। इसके बारे में संपर्क करने वाले किसी भी व्यक्ति को OTP न बताएं।',
};
const DEFAULT_DATA = { en: 'your personal data', hi: 'आपका निजी डेटा' };

export const LANGUAGES = Object.keys(TEMPLATES);

const LIMITS = { company: 60, data: 200 };

/** Why a company name or data list isn't safe to put in a notice, if it isn't. */
function problemWith(name, value) {
  if (!value.trim()) return 'is blank';
  if (value.length > LIMITS[name]) return `is longer than ${LIMITS[name]} characters`;
  // Zero-width joiners stay, because Indian scripts need them.
  if (/[\p{Cc}\u034f\ufe00-\ufe0f\u{e0000}-\u{e01ef}]|(?![\u200c\u200d])\p{Cf}/u.test(value)) return 'has hidden characters in it';
  const plain = value.normalize('NFKC');
  if (/[^\s.]{2}[.。।·․•‧∙⋅۔˙ꓸ⸳։][\p{L}\p{N}]|[^\s.]\.\p{L}{2}|\s\.\p{L}|\S\s+dot\s+\p{L}{2}|[([{]\s*dot\b|\p{N}[.。।·․•‧∙⋅]\p{N}/u.test(plain)) return 'looks like it has a web address in it';
  // Years are fine, as in "your orders from 2021 to 2023".
  const digits = plain.replace(/(?<!\p{N})(?:19|20)\d\d(?:-\d\d)?(?!\p{N})/gu, '').match(/\p{N}/gu) ?? [];
  if (digits.length > 4) return 'looks like it has a phone number or code in it';
  return undefined;
}

function fill(template, values) {
  return template.replace(/\{(\w+)\}/g, (slot, name) => {
    if (!values[name]) throw new TypeError(`${slot} is not filled in`);
    return values[name];
  });
}

/** Problems that would make a filled-in notice unsafe to send. */
function rejectLures(notice) {
  const [lure] = findLures(notice);
  if (lure) throw new RangeError(`The notice would contain a ${lure.type}: "${lure.match}"`);
  return notice;
}

export function draftNotice({ company, date, data, lang = 'en' }) {
  if (!company || !date) throw new TypeError('company and date are required');
  if (!Object.hasOwn(TEMPLATES, lang)) throw new RangeError(`No template for "${lang}". Use ${LANGUAGES.join(' or ')}.`);
  parseDate(date);
  for (const [name, value] of Object.entries({ company, ...(data && { data }) })) {
    const problem = problemWith(name, value);
    if (problem) throw new RangeError(`The ${name} ${problem}`);
  }
  if (date < EARLIEST_ERASURE) throw new RangeError(`Under the 3-year rule nothing can be erased before ${EARLIEST_ERASURE}`);
  return rejectLures(fill(TEMPLATES[lang], { company, date: longDate(date, lang), data: data || DEFAULT_DATA[lang] }));
}

// Only blank lines are flexible. Any other change in spacing can push words apart,
// such as "Never" and "share an OTP".
const squash = (text) => text.replace(/^\ufeff/, '').trim().replace(/(?:\r?\n)+/g, '\n');

/**
 * True only if the message is exactly the approved wording. The company, data
 * and template come from the team, never from the message, so nothing can hide
 * in them. Only the date is read from the message, and it has to be a real one.
 */
export function isApproved(message, { company, data, template } = {}) {
  if (template !== undefined && !template.includes('{date}')) throw new TypeError('A template needs a {date}');
  if (company && problemWith('company', company)) return false;
  if (data && problemWith('data', data)) return false;
  if (findLures(message).length) return false;
  const dates = [...new Set(findDates(message))];
  return LANGUAGES.some((lang) => dates.some((date) => {
    if (date < EARLIEST_ERASURE) return false;
    const expected = fill(template ?? TEMPLATES[lang], { company, date: longDate(date, lang), data: data || DEFAULT_DATA[lang] });
    return squash(expected) === squash(message) && findLures(expected).length === 0;
  }));
}
