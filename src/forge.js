import { findTargets } from './detect.js';

const FAKES = {
  phone: () => '90000 00000',
  email: () => 'help@account-keep.example',
  handle: () => '@account_keep',
  payment: () => 'keep@exampleupi',
  install: () => 'keep.apk',
  link: (real) => {
    const name = real.replace(/^[a-z]+:\/\/|^www\./gi, '').match(/^[\p{L}\d-]+/u)?.[0] ?? 'account';
    return `${name}-keep.example`;
  },
};

/**
 * What a scammer's version of a notice would look like, using only reserved
 * .example addresses. `added` means there was nothing to swap, so the scammer
 * had to add a link, which is what gives the fake away.
 */
export function forgeCopy(message) {
  const { text, found } = findTargets(message);
  // findTargets blanks out what it finds, so put the original words back.
  const source = [...text];
  for (const { match, index } of found) for (let i = 0; i < match.length; i += 1) source[index + i] = match[i];
  const original = source.join('');

  const parts = [];
  let from = 0;
  for (const { type, match, index, length = match.length } of [...found].sort((a, b) => a.index - b.index)) {
    if (index < from) continue;
    parts.push({ text: original.slice(from, index) }, { text: FAKES[type](match), changed: true });
    from = index + length;
  }
  parts.push({ text: original.slice(from) });
  const added = found.length === 0;
  if (added) parts.push({ text: ' Log in here: account-keep.example', changed: true });
  return { added, parts: parts.filter((part) => part.text) };
}
