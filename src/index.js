import { findLures } from './detect.js';
import { normalize } from './normalize.js';
import { findDates } from './dates.js';

export { findLures };
export { erasureDates, longDate, EARLIEST_ERASURE, RULE_8_STARTS } from './dates.js';
export { draftNotice, isApproved, LANGUAGES } from './draft.js';

const ERASE = /eras|delet|remov|wipe|मिट|हटा|डिलीट|মুছে|அழிக்க|நீக்க/iu;
const LOG_IN = /log\s?-?in|sign\s?-?in|लॉग\s?इन|लॉगिन|লগ\s?ইন|உள்நுழை/iu;

/** For the team writing a notice: known lures, and what the notice leaves out. */
export function lintNotice(message) {
  const text = normalize(message);
  const missing = [];
  if (!ERASE.test(text)) missing.push('Say that personal data will be erased.');
  if (!findDates(text).length) missing.push('Give the date it will be erased.');
  if (!LOG_IN.test(text)) missing.push('Say that logging in stops the erasure.');
  return { lures: findLures(message), missing };
}
