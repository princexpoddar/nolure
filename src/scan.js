import { findLures } from './detect.js';

const DATA = /\b(?:your|you)\b[^.!?]{0,80}\b(?:data|accounts?|information|profile)\b|आपका\s[^।!?]{0,30}(?:डेटा|अकाउंट|खाता)/iu;
const WILL_ERASE = /\b(?:will|shall|going\s+to|due\s+to|about\s+to)\s+(?:(?:be|then|also|soon|permanently|automatically|later|start)\s+){0,3}(?:eras|delet|remov|clos|wip)\w*|\b(?:scheduled|due|marked)\s+(?:for|to\s+be)\s+(?:permanent\s+)?(?:eras|delet|remov)\w*|(?:मिटा|हटा|डिलीट\s+कर)\s*(?:दिया|दिए|दी|देंगे|दिये)/iu;
const STAY = /\bto\s+keep\b|\b(?:log|sign)(?:ging|ing)?\s?-?in\b|\blogin\b|\bopen\s+the\s+[^.!?]{0,20}app\b|लॉग\s?इन|साइन\s?इन|ऐप\s+खोल/iu;
const AWAY = /\binactiv\w*|\bunused\b|\b(?:haven[’']t|have\s+not|not|hasn[’']t|has\s+not)\s+(?:been\s+)?(?:\w+\s+)?(?:used?|logged|signed|active|opened|visited|accessed)\b|\bno\s+longer\s+(?:need|used)|\b(?:unless|before)\b|इस्तेमाल\s+नहीं|साइन\s?इन\s+नहीं|लॉग\s?इन\s+नहीं/iu;

// A gap that gets filled in later, such as {{loginUrl}}, ${link}, [URL] or %(url)s.
const SLOT = /\$?\{\{?\s*([^{}\n]{1,60}?)\s*\}?\}|\[([^\]\n]{1,40})\](?!\()|%\((\w+)\)s|<%=?\s*([^%\n]{1,40}?)\s*%>/g;
const SLOT_TYPES = [
  ['link', /url|link|href|website|location\.origin/i],
  ['email', /(?:support|contact|help|grievance|dpo|officer|privacy|company)\w*[._ ]*e?mail|^e-?mail address$/i],
  ['phone', /phone|helpline|mobile|toll[- ]?free/i],
];
const PROSE = /\.(?:md|mdx|txt|html?|hbs|ejs|mjml|njk|liquid|po|arb|ya?ml|properties)$/i;

/** Blank out everything but the words a person would read, keeping line breaks so line numbers hold. */
function readable(text, file) {
  if (PROSE.test(file)) return text.replace(/<(?!%)[^<>]{1,2000}>/g, (tag) => (/\shref\s*=\s*["'][^"'#]/i.test(tag) ? ' [link] ' : ' ') + tag.replace(/[^\n]/g, ''));
  let out = '';
  let from = 0;
  for (const m of text.matchAll(/"""[\s\S]*?"""|`(?:\\.|[^`\\])*`|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/g)) {
    out += text.slice(from, m.index).replace(/[^\n]/g, '') + ' ' + m[0].replace(/^["'`]+|["'`]+$/g, '').replace(/\\n/g, ' ').replace(/\\(.)/g, '$1');
    from = m.index + m[0].length;
  }
  return out;
}

/**
 * Passages in a source file that read like a data-erasure notice, and what a
 * scammer could swap in each. A link added somewhere else in the code won't
 * show up, so treat this as a list of places to look.
 * @returns {{line: number, text: string, lures: {type: string, match: string}[]}[]}
 */
export function scanText(text, file = 'notice.txt') {
  // Very long lines are generated code, and slow to search.
  const plain = text.replace(/\r/g, '').split('\n').map((line) => (line.length > 5000 ? '' : line)).join('\n');
  const lines = readable(plain, file).split('\n');
  const found = [];
  let last = -1;
  for (let i = 0; i < lines.length; i += 1) {
    if (i <= last || !WILL_ERASE.test(lines[i])) continue;
    const near = lines.slice(Math.max(0, last + 1, i - 5), i + 6).join(' ');
    if (![DATA, STAY, AWAY].every((pattern) => pattern.test(near))) continue;
    const passage = lines.slice(Math.max(0, last + 1, i - 6), i + 9).join('\n');
    const lures = findLures(passage.replace(SLOT, ' '))
      .filter(({ type }) => ['link', 'phone', 'email', 'qr'].includes(type))
      .map(({ type, match }) => ({ type, match }));
    for (const m of passage.matchAll(SLOT)) {
      const name = (m[1] ?? m[2] ?? m[3] ?? m[4]).trim();
      const type = SLOT_TYPES.find(([, pattern]) => pattern.test(name))?.[0];
      if (type && !lures.some((lure) => lure.match === m[0])) lures.push({ type, match: m[0] });
    }
    found.push({ line: i + 1, text: lines[i].trim().replace(/\s+/g, ' '), lures });
    last = i + 8;
  }
  return found;
}
