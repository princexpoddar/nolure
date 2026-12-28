#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { checkMessage, draftNotice, erasureDates, forgeCopy, isApproved, lintNotice } from './src/index.js';

const HELP = `nolure: check a data-erasure notice for anything a scammer could swap out

  nolure draft --company X --date YYYY-MM-DD [--lang en|hi] [--data "..."]
        write a notice from the approved wording
  nolure lint --company X [--data "..."] [--template FILE] <file...>
        pass only that wording, unchanged. FILE is your own approved text,
        with {date} and, if you like, {company} and {data}
  nolure lint --loose <file...>
        only look for known lures. Handy while drafting, not safe as a gate
  nolure forge <file>
        show a scammer's version, with [[ ]] around what they changed
  nolure check <file> [--on YYYY-MM-DD]
        check a message you received
  nolure dates <last-active YYYY-MM-DD>
        when the 3-year clock runs out

  --json   machine-readable output. "-" reads from stdin

lint exits 1 if any notice fails, 2 if it couldn't run.`;

function read(file) {
  const text = readFileSync(file === '-' ? 0 : file, 'utf8');
  if (text.includes('\0') || text.includes('\ufffd')) throw new TypeError(`${file} isn't UTF-8 text`);
  return text;
}

// GitHub Actions treats a line starting with "::" as a command, so keep each lure on one line.
const oneLine = (text) => text.replace(/\s+/g, ' ');

const commands = {
  lint(files, { json, loose, company, data, template }) {
    if (!files.length) throw new TypeError('lint needs at least one file');
    if (!loose && !company) throw new TypeError('lint needs --company, or --loose to only look for known lures');
    const approved = { company, data, template: template && read(template) };
    const results = files.map((file) => {
      const message = read(file);
      const result = { file, ...lintNotice(message) };
      if (!loose) result.approved = isApproved(message, approved);
      return { ...result, ok: loose ? result.lures.length === 0 : result.approved };
    });
    if (json) console.log(JSON.stringify(results, null, 2));
    else for (const { file, ok, lures, missing, approved: isExact } of results) {
      console.log(`${!ok ? 'FAIL' : loose ? 'no known lures in' : 'ok  '} ${file}`);
      for (const { type, match, fix } of lures) console.log(`  ${type.padEnd(10)} "${oneLine(match)}"\n             ${fix}`);
      if (isExact === false) console.log('  wording    Not the approved wording. Start from "nolure draft".');
      if (!ok || loose) for (const note of missing) console.log(`  missing    ${note}`);
    }
    if (results.some((r) => !r.ok)) process.exitCode = 1;
  },
  forge([file], { json }) {
    if (!file) throw new TypeError('forge needs a file');
    const result = forgeCopy(read(file).trim());
    if (json) return console.log(JSON.stringify(result, null, 2));
    console.log(result.parts.map(({ text, changed }) => (changed ? text.replace(/^(\s*)([\s\S]*)$/, '$1[[$2]]') : text)).join('').trim().replace(/^::/gm, ' ::'));
    console.log(result.hidden ? "\nNobody can see where that part goes, so the scammer's copy can look exactly the same."
      : result.added ? '\nThere was nothing to swap, so the scammer had to add a link.'
        : '\nThe scammer only had to change the marked part.');
  },
  check([file], { json, on }) {
    if (!file) throw new TypeError('check needs a file');
    const result = checkMessage(read(file), on);
    if (json) return console.log(JSON.stringify(result, null, 2));
    for (const { type, match } of result.lures) console.log(`  don't use  "${oneLine(match)}" (${type})`);
    for (const warning of result.warnings) console.log(`  ${warning}`);
    console.log(result.advice);
  },
  dates([lastActive], { json }) {
    if (!lastActive) throw new TypeError('dates needs a last-active date');
    const rows = erasureDates(lastActive);
    if (json) return console.log(JSON.stringify(rows, null, 2));
    for (const { label, erase, noticeBefore } of rows) console.log(`erase on ${erase}, notify before ${noticeBefore}  (${label})`);
  },
  draft(_, { company, date, lang, data }) {
    console.log(draftNotice({ company, date, lang, data }));
  },
};

try {
  const { values, positionals: [command, ...rest] } = parseArgs({
    allowPositionals: true,
    options: {
      json: { type: 'boolean' }, loose: { type: 'boolean' }, help: { type: 'boolean', short: 'h' }, on: { type: 'string' },
      company: { type: 'string' }, date: { type: 'string' }, lang: { type: 'string' }, data: { type: 'string' }, template: { type: 'string' },
    },
  });
  if (values.help || !command) console.log(HELP);
  else if (!Object.hasOwn(commands, command)) throw new TypeError(`Unknown command: ${command}`);
  else commands[command](rest, values);
} catch (error) {
  console.error(`nolure: ${error.message}`);
  process.exitCode = 2;
}
