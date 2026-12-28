import { findLures, findTargets } from './detect.js';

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
 * had to add a link, which is what gives the fake away. `hidden` means the
 * reader can't see where a "tap here" or QR code goes, so the copy can look the
 * same as the original.
 */
export function forgeCopy(message) {
  const { text, found } = findTargets(message);
  // findTargets blanks out what it finds, so put the original words back.
  const source = [...text];
  for (const { match, index } of found) for (let i = 0; i < match.length; i += 1) source[index + i] = match[i];
  const original = source.join('');

  if (!found.length) {
    const cover = findLures(message).find(({ type, match }) => (type === 'link' || type === 'qr') && original.includes(match));
    if (cover) {
      const at = original.indexOf(cover.match);
      const parts = [{ text: original.slice(0, at) }, { text: cover.match, changed: true }, { text: original.slice(at + cover.match.length) }];
      return { added: false, hidden: true, parts: parts.filter((part) => part.text) };
    }
  }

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
  return { added, hidden: false, parts: parts.filter((part) => part.text) };
}
