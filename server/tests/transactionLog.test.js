'use strict';

// Every write logs one row in transactions_log, inside the same transaction;
// a failed write logs a 'failure' row instead. Runs in one transaction that
// is rolled back, so the database is left as it was.

const { getConnection, closePool } = require('#config/db');
const { loadDocument, deleteDocument } = require('#services/documentService');
const { exportDatabase, importDatabase } = require('#services/xmlService');
const { runLogged } = require('#services/transactionLogService');
const groupService = require('#services/groupService');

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

const tag = `tlog${Date.now().toString(36)}`;
const actor = { id: `google-${tag}`, email: `${tag}@example.com` };

async function run() {
  const client = await getConnection();
  await client.query('BEGIN');

  // Only this run's rows, newest last.
  const rowsFor = async (action) =>
    (
      await client.query(
        `SELECT * FROM transactions_log WHERE user_id = $1 AND action = $2 ORDER BY id`,
        [actor.id, action]
      )
    ).rows;

  try {
    console.log('Documents');
    const document = {
      fileName: `${tag}.txt`,
      filePath: `/corpus/${tag}.txt`,
      content: 'Hello world\n\nSunny days ahead',
      metadata: { title: 'Log Test Song' },
      actor,
    };
    const summary = await loadDocument(document, client);
    let rows = await rowsFor('document.upload');
    check(rows.length === 1, 'an upload logs one row');
    check(rows[0]?.status === 'success', 'the upload row is a success');
    check(rows[0]?.entity_id === summary.doc_id, 'the upload row names the new document');
    check(rows[0]?.user_email === actor.email, 'the upload row records who did it');
    check(rows[0]?.details.title === 'Log Test Song', 'the upload row keeps the title');

    let duplicateError = null;
    try {
      await loadDocument(document, client);
    } catch (err) {
      duplicateError = err;
    }
    rows = await rowsFor('document.upload');
    check(duplicateError !== null, 'a duplicate upload is rejected');
    check(rows.length === 2, 'the rejected upload logs one more row');
    check(rows[1]?.status === 'failure' && rows[1]?.error, 'that row is a failure with the error message');
    const documents = await client.query('SELECT count(*)::int AS n FROM documents WHERE file_path = $1', [
      document.filePath,
    ]);
    check(documents.rows[0].n === 1, 'the failed upload changed nothing');

    console.log('Rollback');
    await runLogged(
      { actor, action: 'test.rollback', entityType: 'test', describe: () => ({ entityId: 1, details: {} }) },
      async () => {
        throw new Error('boom');
      },
      client
    ).catch(() => {});
    rows = await rowsFor('test.rollback');
    check(rows.length === 1 && rows[0].status === 'failure', 'work that throws logs only a failure row');

    console.log('Word groups');
    const created = await groupService.createGroup({ groupName: `g_${tag}`, actor }, client);
    rows = await rowsFor('group.create');
    check(rows.length === 1 && rows[0].entity_id === created.id, 'creating a group logs one row');

    await groupService.renameGroup({ groupId: created.id, groupName: `h_${tag}`, actor }, client);
    rows = await rowsFor('group.rename');
    check(
      rows.length === 1 && rows[0].details.from === `g_${tag}` && rows[0].details.to === `h_${tag}`,
      'renaming logs the old and new name'
    );

    const added = await groupService.addWordToGroup({ groupId: created.id, wordText: 'sunny', actor }, client);
    rows = await rowsFor('group.word_add');
    check(added.word && rows.length === 1 && rows[0].details.word_text === 'sunny', 'adding a word logs it');

    const notInCorpus = await groupService.addWordToGroup(
      { groupId: created.id, wordText: `zz${tag}`, actor },
      client
    );
    rows = await rowsFor('group.word_add');
    check(notInCorpus.notFound === 'word' && rows.length === 1, 'adding an unknown word logs nothing');

    await groupService.removeWordFromGroup({ groupId: created.id, wordId: added.word.word_id, actor }, client);
    rows = await rowsFor('group.word_remove');
    check(rows.length === 1 && rows[0].details.word_id === added.word.word_id, 'removing a word logs it');

    await groupService.deleteGroup(created.id, actor, client);
    rows = await rowsFor('group.delete');
    check(rows.length === 1 && rows[0].details.group_name === `h_${tag}`, 'deleting a group logs its name');

    console.log('Deleting');
    const deleted = await deleteDocument(summary.doc_id, client, actor);
    rows = await rowsFor('document.delete');
    check(deleted === true, 'the document is deleted');
    check(rows.length === 1 && rows[0].entity_id === summary.doc_id, 'the delete logs one row for that document');

    const missing = await deleteDocument(summary.doc_id, client, actor);
    rows = await rowsFor('document.delete');
    check(missing === false && rows.length === 1, 'deleting a missing document logs nothing');

    console.log('XML import');
    const before = (await client.query('SELECT count(*)::int AS n FROM transactions_log')).rows[0].n;
    const backup = await exportDatabase(client);
    await importDatabase(backup, client, actor);
    const after = (await client.query('SELECT count(*)::int AS n FROM transactions_log')).rows[0].n;
    rows = await rowsFor('database.import');
    check(after === before + 1, 'an import keeps the log and adds one row');
    check(rows.length === 1 && rows[0].details.counts?.documents >= 0, 'the import row records the row counts');
    check(!backup.includes('transactions_log'), 'the XML backup leaves the log out');

  } finally {
    await client.query('ROLLBACK');
    client.release();
  }
}

run()
  .catch((err) => {
    failed++;
    failures.push(err.message);
    console.error('ERROR', err);
  })
  .finally(async () => {
    await closePool();
    console.log(`\ntransactions log: ${passed} passed, ${failed} failed`);
    if (failed) {
      failures.forEach((f) => console.log('  -', f));
      process.exit(1);
    }
  });
