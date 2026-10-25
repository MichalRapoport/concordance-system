const { getConnection, query, closePool } = require('#config/db');

let passed = 0, failed = 0;
const failures = [];
function check(condition, description) {
  if (condition) { passed++; console.log('  PASS', description); }
  else { failed++; console.log('  FAIL', description); failures.push(description); }
}

async function run() {
  const client = await getConnection();
  await client.query('BEGIN');
  const q = (text, params) => client.query(text, params);

  let savepointCounter = 0;
  async function expectRejected(runStatement, description) {
    const savepointName = `test_savepoint_${savepointCounter++}`;
    await client.query(`SAVEPOINT ${savepointName}`);
    try {
      await runStatement();
      await client.query(`RELEASE SAVEPOINT ${savepointName}`);
      check(false, description + ' (expected rejection but succeeded)');
    } catch {
      await client.query(`ROLLBACK TO SAVEPOINT ${savepointName}`);
      check(true, description);
    }
  }

  try {
    const makeDocument = async (path = '/t/d1.txt', over = {}) => (await q(
      `INSERT INTO documents(file_name,file_path,title,author,publication_year,genre)
       VALUES($1,$2,$3,$4,$5,$6) RETURNING id`,
      ['d1.txt', path, over.title ?? 'T', over.author ?? 'A', over.year ?? 2000, over.genre ?? 'pop']
    )).rows[0].id;
    const makeWord = async (text) => (await q(
      `INSERT INTO words(word_text) VALUES($1) RETURNING id`, [text]
    )).rows[0].id;

    console.log('\nConstraints');

    await expectRejected(() => q(`INSERT INTO documents(file_path) VALUES('/t/x.txt')`),
      'documents.file_name NOT NULL enforced');

    const existingDoc = await makeDocument('/t/u.txt');
    await expectRejected(() => q(`INSERT INTO documents(file_name,file_path) VALUES('x','/t/u.txt')`),
      'documents.file_path UNIQUE enforced');

    await expectRejected(() => q(`INSERT INTO documents(file_name,file_path,publication_year) VALUES('y','/t/y.txt',3000)`),
      'documents.publication_year CHECK (<=2100) enforced');
    await expectRejected(() => q(`INSERT INTO documents(file_name,file_path,publication_year) VALUES('y','/t/y2.txt',-5)`),
      'documents.publication_year CHECK (>=0) enforced');

    await expectRejected(() => q(`INSERT INTO words(word_text,char_length) VALUES('gen',3)`),
      'words.char_length is GENERATED (cannot insert explicitly)');
    const derivedLength = await q(`INSERT INTO words(word_text) VALUES('hello') RETURNING char_length`);
    check(derivedLength.rows[0].char_length === 5, 'words.char_length auto-derives length(word_text)');
    await expectRejected(() => q(`INSERT INTO words(word_text,frequency_count) VALUES('nf',-1)`),
      'words.frequency_count CHECK (>=0) enforced');
    await expectRejected(() => q(`INSERT INTO words(word_text) VALUES('')`),
      'words.word_text non-empty CHECK enforced (empty)');
    await expectRejected(() => q(`INSERT INTO words(word_text) VALUES('   ')`),
      'words.word_text non-empty CHECK enforced (whitespace-only)');

    await expectRejected(() => q(`INSERT INTO words(frequency_count) VALUES(1)`),
      'words.word_text NOT NULL enforced');

    await expectRejected(() => q(`INSERT INTO word_groups(group_name) VALUES('')`),
      'word_groups.group_name non-empty CHECK enforced');
    await expectRejected(() => q(`INSERT INTO expressions(expression_text) VALUES('   ')`),
      'expressions.expression_text non-empty CHECK enforced');

    console.log('\nCascade deletes and foreign keys');
    const docToDelete = await makeDocument('/t/cascade.txt');
    const sharedWord = await makeWord('cascword');
    await q(`INSERT INTO occurrences(doc_id,word_id,token_order,page_num,line_num,paragraph_num,sentence_num)
             VALUES($1,$2,1,1,1,1,1)`, [docToDelete, sharedWord]);
    await q(`DELETE FROM documents WHERE id=$1`, [docToDelete]);
    const occurrencesAfterDocDelete = await q(`SELECT count(*)::int n FROM occurrences WHERE doc_id=$1`, [docToDelete]);
    check(occurrencesAfterDocDelete.rows[0].n === 0, 'deleting document cascades to occurrences');
    const wordAfterDocDelete = await q(`SELECT count(*)::int n FROM words WHERE id=$1`, [sharedWord]);
    check(wordAfterDocDelete.rows[0].n === 1, 'deleting document does NOT delete shared words');

    const secondDoc = await makeDocument('/t/cascade2.txt');
    await q(`INSERT INTO occurrences(doc_id,word_id,token_order,page_num,line_num,paragraph_num,sentence_num)
             VALUES($1,$2,1,1,1,1,1)`, [secondDoc, sharedWord]);
    await q(`DELETE FROM words WHERE id=$1`, [sharedWord]);
    const occurrencesAfterWordDelete = await q(`SELECT count(*)::int n FROM occurrences WHERE word_id=$1`, [sharedWord]);
    check(occurrencesAfterWordDelete.rows[0].n === 0, 'deleting word cascades to occurrences');

    const group = (await q(`INSERT INTO word_groups(group_name) VALUES('G') RETURNING id`)).rows[0].id;
    const groupWord = await makeWord('groupword');
    await q(`INSERT INTO group_members(group_id,word_id) VALUES($1,$2)`, [group, groupWord]);
    await q(`DELETE FROM word_groups WHERE id=$1`, [group]);
    const membersAfterGroupDelete = await q(`SELECT count(*)::int n FROM group_members WHERE group_id=$1`, [group]);
    check(membersAfterGroupDelete.rows[0].n === 0, 'deleting group cascades to group_members');

    const expression = (await q(`INSERT INTO expressions(expression_text) VALUES('a b') RETURNING id`)).rows[0].id;
    await q(`INSERT INTO expression_words(expression_id,position,word_id) VALUES($1,1,$2)`, [expression, groupWord]);
    await q(`DELETE FROM expressions WHERE id=$1`, [expression]);
    const expressionWordsAfterDelete = await q(`SELECT count(*)::int n FROM expression_words WHERE expression_id=$1`, [expression]);
    check(expressionWordsAfterDelete.rows[0].n === 0, 'deleting expression cascades to expression_words');

    console.log('\nComposite keys');
    const dedupGroup = (await q(`INSERT INTO word_groups(group_name) VALUES('G2') RETURNING id`)).rows[0].id;
    const dedupWord = await makeWord('dupword');
    await q(`INSERT INTO group_members(group_id,word_id) VALUES($1,$2)`, [dedupGroup, dedupWord]);
    await expectRejected(() => q(`INSERT INTO group_members(group_id,word_id) VALUES($1,$2)`, [dedupGroup, dedupWord]),
      'group_members composite PK prevents duplicate membership');

    const dedupExpression = (await q(`INSERT INTO expressions(expression_text) VALUES('dup expr') RETURNING id`)).rows[0].id;
    await q(`INSERT INTO expression_words(expression_id,position,word_id) VALUES($1,1,$2)`, [dedupExpression, dedupWord]);
    await expectRejected(() => q(`INSERT INTO expression_words(expression_id,position,word_id) VALUES($1,1,$2)`, [dedupExpression, dedupWord]),
      'expression_words composite PK prevents duplicate position');

    console.log('\nToken order uniqueness');
    const tokenDoc = await makeDocument('/t/token.txt');
    const tokenWord = await makeWord('tokenword');
    await q(`INSERT INTO occurrences(doc_id,word_id,token_order,page_num,line_num,paragraph_num,sentence_num)
             VALUES($1,$2,5,1,1,1,1)`, [tokenDoc, tokenWord]);
    await expectRejected(() => q(`INSERT INTO occurrences(doc_id,word_id,token_order,page_num,line_num,paragraph_num,sentence_num)
             VALUES($1,$2,5,1,2,1,1)`, [tokenDoc, tokenWord]),
      'occurrences UNIQUE(doc_id,token_order) enforced');
    const otherTokenDoc = await makeDocument('/t/token2.txt');
    await q(`INSERT INTO occurrences(doc_id,word_id,token_order,page_num,line_num,paragraph_num,sentence_num)
             VALUES($1,$2,5,1,1,1,1)`, [otherTokenDoc, tokenWord]);
    check(true, 'same token_order allowed across different documents');

    await expectRejected(() => q(
      `INSERT INTO occurrences(doc_id,word_id,token_order,page_num,line_num,paragraph_num,sentence_num,line_in_stanza)
       VALUES($1,$2,6,1,1,1,1,2)`, [tokenDoc, tokenWord]),
      'line_in_stanza without stanza_num rejected');
    await expectRejected(() => q(
      `INSERT INTO occurrences(doc_id,word_id,token_order,page_num,line_num,paragraph_num,sentence_num,stanza_num)
       VALUES($1,$2,7,1,1,1,1,0)`, [tokenDoc, tokenWord]),
      'stanza_num=0 rejected');

    console.log('\nIndexes');
    const indexNames = (await q(
      `SELECT indexname FROM pg_indexes WHERE schemaname='public'`)).rows.map(r => r.indexname);
    const expectedIndexes = [
      'idx_words_word_text', 'idx_words_stem_text',
      'idx_occ_doc_page_line', 'idx_occ_doc_token', 'idx_occ_word',
      'idx_documents_genre', 'idx_documents_author',
      'idx_group_members_word', 'idx_expression_words_word',
    ];
    for (const indexName of expectedIndexes) check(indexNames.includes(indexName), `index present: ${indexName}`);

    console.log('\nWord normalization expectations');
    await makeWord('casetest');
    let caseSensitive = false;
    try { await makeWord('CaseTest'); caseSensitive = true; } catch { caseSensitive = false; }
    check(caseSensitive, 'word_text is case-sensitive at DB level (loader must normalize) — documented');

    console.log(`\nRESULT: ${passed} passed, ${failed} failed`);
    if (failures.length) {
      console.log('\nFAILURES:');
      failures.forEach(f => console.log('  -', f));
    }
  } finally {
    await client.query('ROLLBACK');
    client.release();
  }
}

run()
  .then(() => closePool())
  .then(() => process.exit(failed ? 1 : 0))
  .catch(async (err) => { console.error('ERROR', err.message); await closePool(); process.exit(1); });
