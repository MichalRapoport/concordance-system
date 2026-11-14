'use strict';

// The XML backup format: the whole database as one file, so it can be
// restored here or loaded into another database system.
//
//   <concordance version="1" exportedAt="…">
//     <documents>
//       <document id="1" file_name="song.txt" … />
//     </documents>
//     <words> … </words>
//     …
//   </concordance>
//
// One element per table, one empty element per row, one attribute per column.
// A NULL column is left out. Writing is done here by hand; reading uses
// fast-xml-parser.

const { XMLParser, XMLValidator } = require('fast-xml-parser');
const { ValidationError } = require('#utils/errors');

const ROOT_TAG = 'concordance';
const FORMAT_VERSION = '1';

// Every table, in an order where each one comes after the tables it
// references, so an import can insert them top to bottom. `orderBy` keeps
// exports stable. `hasIdentity` marks an `id` that is GENERATED ALWAYS AS
// IDENTITY. Generated columns (words.char_length) are left out on purpose:
// the database recomputes them.
const BACKUP_TABLES = [
  {
    table: 'documents',
    rowTag: 'document',
    hasIdentity: true,
    orderBy: ['id'],
    columns: [
      'id', 'file_name', 'file_path', 'title', 'author', 'composer', 'performer',
      'album', 'publication_year', 'genre', 'source', 'upload_date',
    ],
  },
  {
    table: 'words',
    rowTag: 'word',
    hasIdentity: true,
    orderBy: ['id'],
    columns: ['id', 'word_text', 'stem_text'],
  },
  {
    table: 'document_lines',
    rowTag: 'line',
    hasIdentity: false,
    orderBy: ['doc_id', 'line_num'],
    columns: ['doc_id', 'line_num', 'page_num', 'paragraph_num', 'stanza_num', 'line_in_stanza'],
  },
  {
    table: 'occurrences',
    rowTag: 'occurrence',
    hasIdentity: true,
    orderBy: ['id'],
    columns: ['id', 'doc_id', 'word_id', 'token_order', 'line_num', 'sentence_num'],
  },
  {
    table: 'word_groups',
    rowTag: 'group',
    hasIdentity: true,
    orderBy: ['id'],
    columns: ['id', 'group_name', 'description', 'created_at'],
  },
  {
    table: 'group_members',
    rowTag: 'member',
    hasIdentity: false,
    orderBy: ['group_id', 'word_id'],
    columns: ['group_id', 'word_id'],
  },
  {
    table: 'expressions',
    rowTag: 'expression',
    hasIdentity: true,
    orderBy: ['id'],
    columns: ['id', 'expression_text', 'created_at'],
  },
  {
    table: 'expression_words',
    rowTag: 'expression_word',
    hasIdentity: false,
    orderBy: ['expression_id', 'position'],
    columns: ['expression_id', 'position', 'word_id'],
  },
];

// Newlines and tabs are escaped too: a parser turns a raw one inside an
// attribute into a space, which would change e.g. a multi-line description.
const ESCAPES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
  '\n': '&#10;',
  '\r': '&#13;',
  '\t': '&#9;',
};

function escapeXml(value) {
  return String(value).replace(/[&<>"'\n\r\t]/g, (char) => ESCAPES[char]);
}

function toAttributes(columns, row) {
  return columns
    .filter((column) => row[column] !== null && row[column] !== undefined)
    .map((column) => {
      const value = row[column];
      return ` ${column}="${escapeXml(value instanceof Date ? value.toISOString() : value)}"`;
    })
    .join('');
}

// `tablesData` maps each table name to its rows, as objects keyed by column.
function buildBackupXml(tablesData, exportedAt = new Date()) {
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<${ROOT_TAG} version="${FORMAT_VERSION}" exportedAt="${exportedAt.toISOString()}">`,
  ];
  for (const { table, rowTag, columns } of BACKUP_TABLES) {
    const rows = tablesData[table] ?? [];
    if (rows.length === 0) {
      lines.push(`  <${table}/>`);
      continue;
    }
    lines.push(`  <${table}>`);
    for (const row of rows) lines.push(`    <${rowTag}${toAttributes(columns, row)}/>`);
    lines.push(`  </${table}>`);
  }
  lines.push(`</${ROOT_TAG}>`, '');
  return lines.join('\n');
}

const ROW_PATHS = new Set(BACKUP_TABLES.map(({ table, rowTag }) => `${ROOT_TAG}.${table}.${rowTag}`));

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '',
  ignoreDeclaration: true,
  parseAttributeValue: false, // keep "007" as "007"; Postgres casts the text
  trimValues: false, // keep spaces at the edges of a value
  htmlEntities: true, // decode numeric references such as &#10;
  isArray: (name, jpath) => ROW_PATHS.has(jpath),
});

// Reads a backup file. Returns each table's rows as arrays of values in
// `columns` order (a missing attribute is null), ready to insert. Throws a
// ValidationError when the text is not a version-1 concordance backup.
function parseBackupXml(xmlText) {
  const validation = XMLValidator.validate(xmlText);
  if (validation !== true) {
    const { msg, line } = validation.err;
    throw new ValidationError(`not a valid XML file (line ${line}: ${msg})`);
  }

  // The parser itself refuses external entities (XXE) and names such as
  // __proto__; report those as a bad file, not a server error.
  let parsed;
  try {
    parsed = parser.parse(xmlText);
  } catch (err) {
    throw new ValidationError(`not a valid backup: ${err.message}`);
  }
  const root = parsed[ROOT_TAG];
  if (!root || typeof root !== 'object') {
    throw new ValidationError(`not a concordance backup: the root element must be <${ROOT_TAG}>`);
  }
  if (root.version !== FORMAT_VERSION) {
    throw new ValidationError(
      `unsupported backup version "${root.version ?? ''}" (expected ${FORMAT_VERSION})`
    );
  }

  const tables = {};
  for (const { table, rowTag, columns } of BACKUP_TABLES) {
    const section = root[table];
    // A missing section would silently empty that table; a repeated one parses
    // as an array and would lose every row of it.
    if (section === undefined) {
      throw new ValidationError(`not a complete backup: the <${table}> section is missing`);
    }
    if (Array.isArray(section)) {
      throw new ValidationError(`not a valid backup: the <${table}> section appears more than once`);
    }
    const rows = (section && typeof section === 'object' && section[rowTag]) || [];
    // A row element with no attributes at all parses as "".
    tables[table] = rows.map((row) => columns.map((column) => row?.[column] ?? null));
  }
  return tables;
}

module.exports = { BACKUP_TABLES, escapeXml, buildBackupXml, parseBackupXml };
