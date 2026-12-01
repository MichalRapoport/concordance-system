'use strict';

// Everything runs inside one transaction that is rolled back at the end.
// TRUNCATE is transactional in PostgreSQL, so the real data is never touched.

const { getConnection, closePool } = require('../config/db');
const { loadDocument } = require('../services/documentService');
const { createGroup, addWordToGroup } = require('../repositories/groupRepository');
const { exportDatabase, importDatabase } = require('../services/xmlService');
const { BACKUP_TABLES, escapeXml, buildBackupXml, parseBackupXml } = require('../utils/xmlBuilder');
const { ValidationError } = require('../utils/http');

let passed = 0,
  failed = 0;
const failures = [];

function check(condition, description) {
  if (condition) {
    passed++;
    console.log('  PASS', description);
  } else {
    failed++;
    console.log('  FAIL', description);
    failures.push(description);
  }
}

function rejectsWithValidationError(xmlText) {
  try {
    parseBackupXml(xmlText);
    return false;
  } catch (err) {
    return err instanceof ValidationError;
  }
}

const withoutTimestamp = (xml) => xml.replace(/exportedAt="[^"]*"/, '');

const tag = `m11${Date.now().toString(36)}`;
const TRICKY = `Rock & "Roll" <live> it's\nline two\tשלום`;

function testFormat() {
  console.log('XML format');
  check(
    escapeXml(`a&b<c>"d"'e'\n`) === 'a&amp;b&lt;c&gt;&quot;d&quot;&apos;e&apos;&#10;',
    'escapeXml escapes markup characters and newlines'
  );

  const xml = buildBackupXml({
    word_groups: [{ id: 7, group_name: TRICKY, description: null, created_at: new Date(0) }],
  });
  check(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'), 'built file has an XML declaration');
  check(xml.includes('<documents/>'), 'an empty table is written as an empty element');
  check(!xml.includes('description='), 'a NULL column is left out');

  const parsed = parseBackupXml(xml);
  const [id, groupName, description, createdAt] = parsed.word_groups[0];
  check(id === '7', 'parsed id is kept as text');
  check(groupName === TRICKY, 'special characters, newlines, tabs and Hebrew survive a round trip');
  check(description === null, 'a missing attribute parses as null');
  check(createdAt === '1970-01-01T00:00:00.000Z', 'timestamps are written as ISO-8601');
  check(parsed.documents.length === 0, 'an empty table parses as no rows');

  check(rejectsWithValidationError('<concordance version="1"><words>'), 'rejects malformed XML');
  check(rejectsWithValidationError('<library version="1"/>'), 'rejects a wrong root element');
  check(rejectsWithValidationError('<concordance version="2"/>'), 'rejects an unsupported version');
  check(
    rejectsWithValidationError(
      `<!DOCTYPE c [<!ENTITY x SYSTEM "file:///etc/passwd">]>${xml.replace('<?xml version="1.0" encoding="UTF-8"?>', '')}`
    ),
    'rejects external entities (XXE)'
  );
  check(
    rejectsWithValidationError(xml.replace('<group id=', '<group __proto__="x" id=')),
    'rejects __proto__ attributes (prototype pollution)'
  );
  const injected = `x'); DROP TABLE words;--`;
  check(
    parseBackupXml(xml.replace(/group_name="[^"]*"/, `group_name="${escapeXml(injected)}"`)).word_groups[0][1] === injected,
    'SQL in a value is kept as plain data'
  );
  check(
    rejectsWithValidationError(xml.replace('  <word_groups>', '').replace('  </word_groups>', '')),
    'rejects a backup with a missing table section'
  );
  check(
    rejectsWithValidationError(xml.replace('  <words/>', '  <words/>\n  <words/>')),
    'rejects a backup with a repeated table section'
  );
}

// A column added to schema.sql but not to BACKUP_TABLES would silently be
// left out of every backup.
async function testTablesMatchSchema(client) {
  console.log('Backup tables match the schema');
  for (const { table, columns, hasIdentity } of BACKUP_TABLES) {
    const { rows } = await client.query(
      `SELECT column_name, is_identity
         FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = $1 AND is_generated = 'NEVER'`,
      [table]
    );
    const schemaColumns = rows.map((row) => row.column_name).sort();
    check(
      JSON.stringify(schemaColumns) === JSON.stringify([...columns].sort()),
      `${table}: the backup lists every stored column`
    );
    check(rows.some((row) => row.is_identity === 'YES') === hasIdentity, `${table}: hasIdentity is right`);
  }
}

async function testRoundTrip(client) {
  console.log('Export / import round trip');

  const summary = await loadDocument(
    {
      fileName: `${tag}.txt`,
      filePath: `/corpus/${tag}.txt`,
      content: 'Hello world\nHello again\n\nSunny days ahead',
      metadata: { title: TRICKY, author: 'XML Tester', publication_year: 1999 },
    },
    client
  );
  const group = await createGroup(client, { groupName: `xml_${tag}`, description: TRICKY });
  await addWordToGroup(client, { groupId: group.id, wordText: 'hello' });
  const { rows: [expression] } = await client.query(
    'INSERT INTO expressions (expression_text) VALUES ($1) RETURNING id',
    [`hello world ${tag}`]
  );
  await client.query(
    `INSERT INTO expression_words (expression_id, position, word_id)
     SELECT $1, v.position, w.id
       FROM (VALUES (1, 'hello'), (2, 'world')) AS v(position, word_text)
       JOIN words w ON w.word_text = v.word_text`,
    [expression.id]
  );
  // Its words are the start of the first one's: restoring must never leave
  // "hello world" half built as "hello", which would clash (UNIQUE).
  const { rows: [prefixExpression] } = await client.query(
    'INSERT INTO expressions (expression_text) VALUES ($1) RETURNING id',
    [`hello ${tag}`]
  );
  await client.query(
    `INSERT INTO expression_words (expression_id, position, word_id)
     SELECT $1, 1, id FROM words WHERE word_text = 'hello'`,
    [prefixExpression.id]
  );

  const firstExport = await exportDatabase(client);
  check(firstExport.includes(`file_name="${tag}.txt"`), 'export contains the seeded document');
  check(firstExport.includes(escapeXml(TRICKY)), 'export contains the escaped metadata');

  const counts = await importDatabase(firstExport, client);
  const { rows: [dbCounts] } = await client.query(
    `SELECT (SELECT count(*)::int FROM documents)   AS documents,
            (SELECT count(*)::int FROM occurrences) AS occurrences,
            (SELECT count(*)::int FROM group_members) AS group_members`
  );
  check(counts.documents === dbCounts.documents, 'import reports the restored document count');
  check(counts.occurrences === dbCounts.occurrences, 'import reports the restored occurrence count');
  check(counts.group_members === dbCounts.group_members, 'import reports the restored member count');

  const secondExport = await exportDatabase(client);
  check(
    withoutTimestamp(secondExport) === withoutTimestamp(firstExport),
    'export → import → export gives an identical file'
  );

  const { rows: [restored] } = await client.query(
    'SELECT title, publication_year FROM documents WHERE id = $1',
    [summary.doc_id]
  );
  check(restored?.title === TRICKY && restored.publication_year === 1999, 'document keeps its id and metadata');
  const { rows: [restoredExpression] } = await client.query(
    'SELECT expression_text FROM expressions WHERE id = $1',
    [expression.id]
  );
  check(restoredExpression?.expression_text === 'hello world', 'expression text matches its words');
  check(counts.expressions >= 2, 'expressions that share leading words both restore');

  const { rows: [{ max_id: maxGroupId }] } = await client.query('SELECT max(id) AS max_id FROM word_groups');
  const newGroup = await createGroup(client, { groupName: `after_import_${tag}` });
  check(newGroup.id > maxGroupId, 'a new row after the import gets a fresh id (identity was reset)');

  return { docId: summary.doc_id, before: withoutTimestamp(await exportDatabase(client)) };
}

async function testBadBackupRollsBack(client, { docId, before }) {
  console.log('A bad backup changes nothing');

  const xml = await exportDatabase(client);
  // A valid row in every way except that word 999999999 does not exist.
  const broken = xml.replace(
    '</occurrences>',
    `    <occurrence id="999999999" doc_id="${docId}" word_id="999999999" token_order="999999" line_num="1" sentence_num="1"/>\n  </occurrences>`
  );

  let error = null;
  await client.query('SAVEPOINT before_bad_import');
  try {
    await importDatabase(broken, client);
  } catch (err) {
    error = err;
  }
  await client.query('ROLLBACK TO SAVEPOINT before_bad_import');

  check(
    error instanceof ValidationError && error.message.startsWith('invalid backup:'),
    'an occurrence of a missing word is rejected'
  );
  check(withoutTimestamp(await exportDatabase(client)) === before, 'the data is unchanged after the failed import');
}

async function run() {
  testFormat();

  const client = await getConnection();
  await client.query('BEGIN');
  try {
    await testTablesMatchSchema(client);
    const seeded = await testRoundTrip(client);
    await testBadBackupRollsBack(client, seeded);
  } finally {
    await client.query('ROLLBACK');
    client.release();
  }

  console.log(`\nxml export/import: ${passed} passed, ${failed} failed`);
  if (failures.length) {
    console.log('Failures:', failures);
    process.exitCode = 1;
  }

  await closePool();
}

run().catch((err) => {
  console.error('Unexpected error:', err);
  process.exit(1);
});
