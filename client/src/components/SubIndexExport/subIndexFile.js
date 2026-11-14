import { pluralize } from '../../utils/format';

// Characters Windows, macOS or Linux refuse in a file name.
// eslint-disable-next-line no-control-regex
const FORBIDDEN = /[<>:"/\\|?*\u0000-\u001f]/g;

// e.g. "Song 1 — page 1, line 4, stanza 2, line 1 of stanza" (or "paragraph 3" for prose).
function describeOccurrence(occ) {
  const where = [`page ${occ.page_num}`, `line ${occ.line_num}`];
  if (occ.stanza_num) {
    where.push(`stanza ${occ.stanza_num}`);
    if (occ.line_in_stanza) where.push(`line ${occ.line_in_stanza} of stanza`);
  } else {
    where.push(`paragraph ${occ.paragraph_num}`);
  }
  return `${occ.title || occ.file_name} — ${where.join(', ')}`;
}

// How many times the group's words occur in all.
export function countOccurrences(words) {
  return words.reduce((sum, word) => sum + word.occurrences.length, 0);
}

// The sub-index as plain text: a short header, then every word of the group
// alphabetically with the number of times it occurs and where.
export function formatSubIndex({ group, words }) {
  const lines = [`Sub-index of word group: ${group.group_name}`];
  if (group.description) lines.push(group.description);
  lines.push(`${pluralize(words.length, 'word')}, ${pluralize(countOccurrences(words), 'occurrence')}`, '');

  for (const word of words) {
    lines.push(`${word.word_text} (${word.occurrences.length})`);
    if (word.occurrences.length === 0) lines.push('  not in any text');
    for (const occ of word.occurrences) lines.push(`  ${describeOccurrence(occ)}`);
    lines.push('');
  }

  return lines.join('\n');
}

// The name the user typed, made safe to save: forbidden characters become
// "-", and ".txt" is added when missing. Empty when nothing usable is left.
export function toFileName(name) {
  const base = name
    .replace(FORBIDDEN, '-')
    .trim()
    .replace(/\.txt$/i, '')
    .replace(/[. ]+$/, '');
  return base ? `${base}.txt` : '';
}

// A starting file name for a group, e.g. "Love words" -> "love-words-index".
export function defaultFileName(groupName) {
  const slug = groupName
    .toLowerCase()
    .replace(FORBIDDEN, '')
    .trim()
    .replace(/\s+/g, '-');
  return `${slug || 'group'}-index`;
}

// Hands the text to the browser as a download named `fileName`.
export function downloadText(text, fileName, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Revoking right after click() can cancel the download in some browsers.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
