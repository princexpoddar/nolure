#!/usr/bin/env node
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { parseArgs } from 'node:util';
import { checkMessage, draftNotice, erasureDates, forgeCopy, isApproved, lintNotice, scanText } from './src/index.js';
import { serve } from './src/mcp.js';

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
  nolure scan [folder or file...]
        find erasure notices in a codebase, and what could be swapped in them
  nolure check <file> [--on YYYY-MM-DD]
        check a message you received
  nolure dates <last-active YYYY-MM-DD>
        when the 3-year clock runs out
  nolure mcp --company X [--data "..."]
        let an AI assistant use these checks (Model Context Protocol, over stdio)

  --github mark each problem on its line in a pull request (lint only)
  --json   machine-readable output. "-" reads from stdin

lint and scan exit 1 if they find a problem, 2 if they couldn't run.`;

function read(file) {
  const text = readFileSync(file === '-' ? 0 : file, 'utf8');
  if (text.includes('\0') || text.includes('\ufffd')) throw new TypeError(`${file} isn't UTF-8 text`);
  return text;
}

// GitHub Actions treats a line starting with "::" as a command, so keep each lure on one line.
const oneLine = (text) => text.replace(/\s+/g, ' ');

const SKIP = /^(?:node_modules|vendor|dist|build|out|coverage|target|venv|__pycache__|\..+)$/;
const SOURCE = /^\.(?:[cm]?[jt]sx?|vue|svelte|py|rb|php|java|kt|kts|swift|dart|go|rs|cs|scala|ex|exs|html?|hbs|ejs|erb|mjml|njk|liquid|twig|mdx?|txt|json|ya?ml|po|pot|arb|properties|xml|strings|resx|sql)$/i;

function* sourceFiles(path) {
  if (!statSync(path).isDirectory()) return yield path;
  for (const entry of readdirSync(path, { withFileTypes: true })) {
    if (SKIP.test(entry.name)) continue;
    const full = join(path, entry.name);
    if (entry.isDirectory()) yield* sourceFiles(full);
    // Bigger files are bundles or data dumps, not something a person wrote.
    else if (entry.isFile() && SOURCE.test(extname(entry.name)) && statSync(full).size < 500_000) yield full;
  }
}

// Shows up on the line itself in a pull request. GitHub needs these characters escaped.
function annotate(file, line, message) {
  const escape = (value) => String(value).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
  const property = escape(file.replaceAll('\\', '/')).replace(/:/g, '%3A').replace(/,/g, '%2C');
  console.log(`::error file=${property},line=${line}::${escape(message)}`);
}

const lineOf = (message, match) => message.slice(0, Math.max(0, message.indexOf(match))).split('\n').length;

const commands = {
  lint(files, { json, loose, github, company, data, template }) {
    if (!files.length) throw new TypeError('lint needs at least one file');
    if (!loose && !company) throw new TypeError('lint needs --company, or --loose to only look for known lures');
    const approved = { company, data, template: template && read(template) };
    const results = files.map((file) => {
      const message = read(file);
      const result = { file, ...lintNotice(message) };
      if (github) result.lines = result.lures.map(({ match }) => lineOf(message, match));
      if (!loose) result.approved = isApproved(message, approved);
      return { ...result, ok: loose ? result.lures.length === 0 : result.approved };
    });
    if (json) console.log(JSON.stringify(results, null, 2));
    else for (const { file, ok, lures, lines, missing, approved: isExact } of results) {
      console.log(`${!ok ? 'FAIL' : loose ? 'no known lures in' : 'ok  '} ${file}`);
      for (const { type, match, fix } of lures) console.log(`  ${type.padEnd(10)} "${oneLine(match)}"\n             ${fix}`);
      if (isExact === false) console.log('  wording    Not the approved wording. Start from "nolure draft".');
      if (!ok || loose) for (const note of missing) console.log(`  missing    ${note}`);
      if (!github || ok) continue;
      lures.forEach(({ type, match, fix }, i) => annotate(file, lines[i], `${type} "${oneLine(match)}". ${fix}`));
      if (!lures.length) annotate(file, 1, 'Not the approved wording. Start from "nolure draft".');
    }
    if (results.some((r) => !r.ok)) process.exitCode = 1;
  },
  scan(paths, { json }) {
    const results = [];
    let files = 0;
    for (const path of paths.length ? paths : ['.']) {
      for (const file of sourceFiles(path)) {
        files += 1;
        for (const hit of scanText(readFileSync(file, 'utf8'), file)) results.push({ file, ...hit });
      }
    }
    if (results.some((r) => r.lures.length)) process.exitCode = 1;
    if (json) return console.log(JSON.stringify(results, null, 2));
    for (const { file, line, text, lures } of results) {
      console.log(`${file}:${line}\n  "${text.length > 110 ? `${text.slice(0, 110)}...` : text}"`);
      for (const { type, match } of lures) console.log(`  ${type.padEnd(6)} ${oneLine(match)}`);
      if (!lures.length) console.log('  Nothing to swap in view. Check whether a link is added elsewhere.');
    }
    console.log(`${results.length} possible erasure notice${results.length === 1 ? '' : 's'} in ${files} file${files === 1 ? '' : 's'}.`);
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
  mcp(_, { company, data }) {
    if (!company) throw new TypeError('mcp needs --company');
    return serve(createInterface({ input: process.stdin }), process.stdout, { company, data });
  },
};

try {
  const { values, positionals: [command, ...rest] } = parseArgs({
    allowPositionals: true,
    options: {
      json: { type: 'boolean' }, github: { type: 'boolean' }, loose: { type: 'boolean' }, help: { type: 'boolean', short: 'h' }, on: { type: 'string' },
      company: { type: 'string' }, date: { type: 'string' }, lang: { type: 'string' }, data: { type: 'string' }, template: { type: 'string' },
    },
  });
  if (values.help || !command) console.log(HELP);
  else if (!Object.hasOwn(commands, command)) throw new TypeError(`Unknown command: ${command}`);
  else await commands[command](rest, values);
} catch (error) {
  console.error(`nolure: ${error.message}`);
  process.exitCode = 2;
}
