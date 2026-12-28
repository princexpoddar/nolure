export const RULES_PUBLISHED = '2025-11-13';
export const RULE_8_STARTS = '2027-05-13';

// The Third Schedule counts from "the commencement of" the Rules, but the Rules
// commence in stages, so both readings are reported instead of picking one.
export const READINGS = {
  early: { from: RULES_PUBLISHED, label: 'counting from publication of the Rules' },
  late: { from: RULE_8_STARTS, label: 'counting from the day Rule 8 starts' },
};

export function parseDate(date) {
  const parsed = new Date(`${date}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(+parsed) || toIso(parsed) !== date) {
    throw new RangeError(`Not a valid date (YYYY-MM-DD): ${date}`);
  }
  return parsed;
}

const toIso = (date) => date.toISOString().slice(0, 10);

export function shiftDate(date, { years = 0, days = 0 }) {
  const d = parseDate(date);
  // 29 Feb rolls to 1 Mar, which errs towards erasing later rather than early.
  d.setUTCFullYear(d.getUTCFullYear() + years);
  d.setUTCDate(d.getUTCDate() + days);
  return toIso(d);
}

/** When the 3-year clock runs out for someone last active on `lastActive`. */
export function erasureDates(lastActive) {
  parseDate(lastActive);
  return Object.entries(READINGS).map(([reading, { from, label }]) => {
    const erase = shiftDate(lastActive > from ? lastActive : from, { years: 3 });
    return { reading, label, erase, noticeBefore: shiftDate(erase, { days: -2 }) };
  });
}

/** No erasure under the 3-year clock can fall due before this day. */
export const EARLIEST_ERASURE = shiftDate(RULES_PUBLISHED, { years: 3 });

const LOCALES = { en: 'en-IN', hi: 'hi-IN' };

export function longDate(date, lang = 'en') {
  return parseDate(date).toLocaleDateString(LOCALES[lang], { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

const MONTHS = new Map();
for (const lang of Object.keys(LOCALES)) {
  for (let m = 1; m <= 12; m += 1) {
    const month = String(m).padStart(2, '0');
    const name = longDate(`2028-${month}-01`, lang).split(' ')[1].toLowerCase();
    MONTHS.set(name, month);
    if (lang === 'en') MONTHS.set(name.slice(0, 3), month);
  }
}

/** Dates written like "13 November 2028", "Nov 13th, 2028", "13-11-2028", "13/11/28" or "2028-11-13". */
export function findDates(text) {
  const found = [];
  const add = (year, month, day) => {
    try {
      const date = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      parseDate(date);
      found.push(date);
    } catch { /* not a real date, such as 99-99-2028 */ }
  };
  for (const [, day, name, year] of text.matchAll(/(?<!\d)(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?([\p{L}\p{M}]+),?\s+(\d{4})(?!\d)/gu)) {
    const month = MONTHS.get(name.toLowerCase());
    if (month) add(year, month, day);
  }
  for (const [, name, day, year] of text.matchAll(/(?<![\p{L}\d])(\p{L}{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})(?!\d)/gu)) {
    const month = MONTHS.get(name.toLowerCase());
    if (month) add(year, month, day);
  }
  for (const [, day, month, year] of text.matchAll(/(?<![\d/.-])(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})(?![\d/-])/g)) add(year.padStart(4, '20'), month, day);
  for (const [, year, month, day] of text.matchAll(/(?<![\d-])(\d{4})-(\d{1,2})-(\d{1,2})(?![\d-])/g)) add(year, month, day);
  return found;
}
