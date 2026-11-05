import { pluralize } from '../../utils/format';

const EXTENSION = '.txt';
// Characters Windows, macOS or Linux refuse in a file name.
// eslint-disable-next-line no-control-regex
const FORBIDDEN = /[<>:"/\\|?*\u0000-\u001f]/g;

// Where one occurrence is: the text, then page and line, then the stanza
// (for a song or poem) or the paragraph (for prose).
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

// The sub-index as plain text: a short header, then every word of the group
// alphabetically with the number of times it occurs and where.
export function formatSubIndex({ group, words }) {
  const total = words.reduce((sum, word) => sum + word.occurrences.length, 0);
  const lines = [`Sub-index of word group: ${group.group_name}`];
  if (group.description) lines.push(group.description);
  lines.push(
    `${pluralize(words.length, 'word')}, ${pluralize(total, 'occurrence')}`,
    `Exported ${new Date().toLocaleString()}`,
    ''
  );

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
  return base ? `${base}${EXTENSION}` : '';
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
export function downloadText(text, fileName) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
