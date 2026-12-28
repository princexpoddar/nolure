import { findLures } from './detect.js';
import { normalize } from './normalize.js';
import { EARLIEST_ERASURE, findDates, longDate, parseDate, shiftDate } from './dates.js';

export { findLures };
export { erasureDates, longDate, EARLIEST_ERASURE, RULE_8_STARTS } from './dates.js';
export { draftNotice, isApproved, LANGUAGES } from './draft.js';
export { forgeCopy } from './forge.js';
export { scanText } from './scan.js';

const ERASE = /eras|delet|remov|wipe|मिट|हटा|डिलीट|মুছে|அழிக்க|நீக்க/iu;
const LOG_IN = /log\s?-?in|sign\s?-?in|लॉग\s?इन|लॉगिन|লগ\s?ইন|உள்நுழை/iu;
const BALANCE = /wallet|balance|coins?\b|reward points|वॉलेट|बैलेंस/iu;
const SPARED = /\bnot\b|\bnever\b|n't\b|\bsafe\b|नहीं/iu;

/** For the team writing a notice: known lures, and what the notice leaves out. */
export function lintNotice(message) {
  const text = normalize(message);
  const missing = [];
  if (!ERASE.test(text)) missing.push('Say that personal data will be erased.');
  if (!findDates(text).length) missing.push('Give the date it will be erased.');
  if (!LOG_IN.test(text)) missing.push('Say that logging in stops the erasure.');
  return { lures: findLures(message), missing };
}

const COUNTS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, ten: 10 };
const COUNT_WORDS = /\b(?:one|two|three|four|five|six|seven|ten)(?=\s+(?:hours?|days?)\b)/gi;

/** The erasure date a message claims, if it gives one. "In 48 hours" counts from the day it arrived. */
function claimedErasure(text, receivedOn) {
  const soon = text.match(/\b(?:eras|delet|remov|wip)\w*(?:(?!\b(?:log|sign|open|tap)\b)[^.!?\n]){0,30}?\b(today|tonight|tomorrow)\b/i)?.[1]
    ?? text.match(/(?<!\p{L})(आज|कल)(?![\p{L}\p{M}])[^.!?।\n]{0,20}(?:मिट|हटा|डिलीट)/u)?.[1];
  if (soon) return shiftDate(receivedOn, { days: /tomorrow|कल/iu.test(soon) ? 1 : 0 });
  const relative = text.replace(COUNT_WORDS, (word) => COUNTS[word.toLowerCase()])
    .match(/(?<=\b(?:in|within|after|next|only|just)\s+)(\d{1,3})\s*(hours?|hrs?|days?)\b/i)
    ?? text.match(/(?<!\d)(\d{1,3})\s*(घंट\S+|दिन\S*)\s+(?:में|बाद|के\s)/u);
  if (relative) {
    const days = /^h|घं/iu.test(relative[2]) ? Math.ceil(relative[1] / 24) : Number(relative[1]);
    return shiftDate(receivedOn, { days });
  }
  // The latest date, so "inactive since 3 March 2024" isn't taken as the deadline.
  return findDates(text).sort().at(-1);
}

/**
 * For someone who received a message. It never says "genuine": a message with
 * no known lures can still be fake.
 */
export function checkMessage(message, receivedOn = new Date().toISOString().slice(0, 10)) {
  parseDate(receivedOn);
  const text = normalize(message);
  const warnings = [];
  if (ERASE.test(text)) {
    const claimed = claimedErasure(text, receivedOn);
    if (claimed && claimed < EARLIEST_ERASURE) {
      warnings.push(`It says your data goes by ${longDate(claimed)}. India's 3-year inactivity rule can't require that before ${longDate(EARLIEST_ERASURE)}. The company may have its own policy, so check in the app.`);
    }
    if (text.split(/[.!?।\n]/).some((s) => BALANCE.test(s) && !SPARED.test(s))) {
      warnings.push("It mentions a wallet or balance. India's 3-year rule doesn't cover money or points you can spend.");
    }
  }
  return { lures: findLures(message), warnings, advice: "Don't use any link, number or code in it. Open the app yourself and check there." };
}
