const { getConnection, query, closePool } = require('#config/db');

const NOT_NULL = '23502', UNIQUE = '23505', CHECK = '23514', FOREIGN_KEY = '23503', GENERATED = '428C9';
const fixtureTag = `zt${Date.now().toString(36)}`;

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
  async function expectRejected(runStatement, expectedCode, description) {
    const savepointName = `test_savepoint_${savepointCounter++}`;
    await client.query(`SAVEPOINT ${savepointName}`);
    try {
      await runStatement();
      await client.query(`RELEASE SAVEPOINT ${savepointName}`);
      check(false, description + ' (expected rejection but succeeded)');
    } catch (err) {
      await client.query(`ROLLBACK TO SAVEPOINT ${savepointName}`);
      check(err.code === expectedCode,
        err.code === expectedCode ? description : `${description} (expected ${expectedCode}, got ${err.code}: ${err.message})`);
    }
  }

  try {
    const fixturePath = (name) => `/${fixtureTag}/${name}`;
    const fixtureWord = (name) => `${fixtureTag}${name}`;
    const makeDocument = async (path = fixturePath('d1.txt'), over = {}) => (await q(
      `INSERT INTO documents(file_name,file_path,title,author,publication_year,genre)
       VALUES($1,$2,$3,$4,$5,$6) RETURNING id`,
      ['d1.txt', path, over.title ?? 'T', over.author ?? 'A', over.year ?? 2000, over.genre ?? 'pop']
    )).rows[0].id;
    const makeWord = async (text) => (await q(
      `INSERT INTO words(word_text) VALUES($1) RETURNING id`, [fixtureWord(text)]
    )).rows[0].id;
    const makeLine = (docId, lineNum) => q(
      `INSERT INTO document_lines(doc_id,line_num,paragraph_num) VALUES($1,$2,1)
       ON CONFLICT DO NOTHING`, [docId, lineNum]);
    const addOccurrence = async (docId, wordId, tokenOrder, lineNum = 1, pageNum = 1) => {
      await makeLine(docId, lineNum);
      return q(
        `INSERT INTO occurrences(doc_id,word_id,token_order,page_num,line_num,sentence_num)
         VALUES($1,$2,$3,$4,$5,1) RETURNING page_num`, [docId, wordId, tokenOrder, pageNum, lineNum]);
    };
    let exprCounter = 0;
    const makeExpression = async (text) => (await q(
      `INSERT INTO expressions(expression_text) VALUES($1) RETURNING id`,
      [text ?? `${fixtureTag} expr ${exprCounter++}`]
    )).rows[0].id;


    await expectRejected(() => q(`INSERT INTO documents(file_path) VALUES($1)`, [fixturePath('x.txt')]),
      NOT_NULL, 'documents.file_name NOT NULL enforced');

    await makeDocument(fixturePath('u.txt'));
    await expectRejected(() => q(`INSERT INTO documents(file_name,file_path) VALUES('x',$1)`, [fixturePath('u.txt')]),
      UNIQUE, 'documents.file_path UNIQUE enforced');

    await expectRejected(() => q(`INSERT INTO documents(file_name,file_path,publication_year) VALUES('y',$1,3000)`, [fixturePath('y.txt')]),
      CHECK, 'documents.publication_year CHECK (<=2100) enforced');
    await expectRejected(() => q(`INSERT INTO documents(file_name,file_path,publication_year) VALUES('y',$1,-5)`, [fixturePath('y2.txt')]),
      CHECK, 'documents.publication_year CHECK (>=0) enforced');

    await expectRejected(() => q(`INSERT INTO words(word_text,char_length) VALUES($1,3)`, [fixtureWord('gen')]),
      GENERATED, 'words.char_length is GENERATED (cannot insert explicitly)');
    const lengthWord = fixtureWord('hello');
    const derivedLength = await q(`INSERT INTO words(word_text) VALUES($1) RETURNING char_length`, [lengthWord]);
    check(derivedLength.rows[0].char_length === lengthWord.length, 'words.char_length auto-derives length(word_text)');
    await expectRejected(() => q(`INSERT INTO words(word_text) VALUES('')`),
      CHECK, 'words.word_text non-empty CHECK enforced (empty)');
    await expectRejected(() => q(`INSERT INTO words(word_text) VALUES('   ')`),
      CHECK, 'words.word_text non-empty CHECK enforced (whitespace-only)');

    await expectRejected(() => q(`INSERT INTO words(stem_text) VALUES('x')`),
      NOT_NULL, 'words.word_text NOT NULL enforced');

    await expectRejected(() => q(`INSERT INTO word_groups(group_name) VALUES('')`),
      CHECK, 'word_groups.group_name non-empty CHECK enforced');

    const docToDelete = await makeDocument(fixturePath('cascade.txt'));
    const sharedWord = await makeWord('cascword');
    await addOccurrence(docToDelete, sharedWord, 1);
    await q(`DELETE FROM documents WHERE id=$1`, [docToDelete]);
    const occurrencesAfterDocDelete = await q(`SELECT count(*)::int n FROM occurrences WHERE doc_id=$1`, [docToDelete]);
    check(occurrencesAfterDocDelete.rows[0].n === 0, 'deleting document cascades to occurrences');
    const linesAfterDocDelete = await q(`SELECT count(*)::int n FROM document_lines WHERE doc_id=$1`, [docToDelete]);
    check(linesAfterDocDelete.rows[0].n === 0, 'deleting document cascades to document_lines');
    const wordAfterDocDelete = await q(`SELECT count(*)::int n FROM words WHERE id=$1`, [sharedWord]);
    check(wordAfterDocDelete.rows[0].n === 1, 'deleting document does NOT delete shared words');

    const secondDoc = await makeDocument(fixturePath('cascade2.txt'));
    await addOccurrence(secondDoc, sharedWord, 1);
    await addOccurrence(secondDoc, sharedWord, 2);
    const frequency = await q(`SELECT frequency_count FROM word_frequencies WHERE word_id=$1`, [sharedWord]);
    check(frequency.rows[0].frequency_count === 2, 'word_frequencies view derives count from occurrences');
    await expectRejected(() => q(`DELETE FROM words WHERE id=$1`, [sharedWord]),
      FOREIGN_KEY, 'deleting a word still referenced by occurrences is RESTRICTed');
    await q(`DELETE FROM documents WHERE id=$1`, [secondDoc]);
    const frequencyAfterDelete = await q(`SELECT frequency_count FROM word_frequencies WHERE word_id=$1`, [sharedWord]);
    check(frequencyAfterDelete.rows[0].frequency_count === 0, 'word_frequencies drops to 0 after document delete');

    const group = (await q(`INSERT INTO word_groups(group_name) VALUES($1) RETURNING id`, [fixtureWord('g')])).rows[0].id;
    const groupWord = await makeWord('groupword');
    await q(`INSERT INTO group_members(group_id,word_id) VALUES($1,$2)`, [group, groupWord]);
    await q(`DELETE FROM word_groups WHERE id=$1`, [group]);
    const membersAfterGroupDelete = await q(`SELECT count(*)::int n FROM group_members WHERE group_id=$1`, [group]);
    check(membersAfterGroupDelete.rows[0].n === 0, 'deleting group cascades to group_members');

    const expression = await makeExpression();
    await q(`INSERT INTO expression_words(expression_id,position,word_id) VALUES($1,1,$2)`, [expression, groupWord]);
    await expectRejected(() => q(`DELETE FROM words WHERE id=$1`, [groupWord]),
      FOREIGN_KEY, 'deleting a word used by an expression is RESTRICTed');
    await q(`DELETE FROM expressions WHERE id=$1`, [expression]);
    const expressionWordsAfterDelete = await q(`SELECT count(*)::int n FROM expression_words WHERE expression_id=$1`, [expression]);
    check(expressionWordsAfterDelete.rows[0].n === 0, 'deleting expression cascades to expression_words');

    const dedupGroup = (await q(`INSERT INTO word_groups(group_name) VALUES($1) RETURNING id`, [fixtureWord('g2')])).rows[0].id;
    const dedupWord = await makeWord('dupword');
    await q(`INSERT INTO group_members(group_id,word_id) VALUES($1,$2)`, [dedupGroup, dedupWord]);
    await expectRejected(() => q(`INSERT INTO group_members(group_id,word_id) VALUES($1,$2)`, [dedupGroup, dedupWord]),
      UNIQUE, 'group_members composite PK prevents duplicate membership');

    const dedupExpression = await makeExpression(`${fixtureTag} dup expr`);
    await q(`INSERT INTO expression_words(expression_id,position,word_id) VALUES($1,1,$2)`, [dedupExpression, dedupWord]);
    await expectRejected(() => q(`INSERT INTO expression_words(expression_id,position,word_id) VALUES($1,1,$2)`, [dedupExpression, dedupWord]),
      UNIQUE, 'expression_words composite PK prevents duplicate position');

    await expectRejected(() => q(`INSERT INTO expressions(expression_text) VALUES($1)`, [`${fixtureTag} dup expr`]),
      UNIQUE, 'expressions.expression_text UNIQUE enforced');
    await expectRejected(() => q(`INSERT INTO expressions(expression_text) VALUES('   ')`),
      CHECK, 'expressions.expression_text non-empty CHECK enforced');
    await expectRejected(() => q(`INSERT INTO expressions(expression_text) VALUES('MixedCase Phrase')`),
      CHECK, 'expressions.expression_text must be lowercase (CHECK enforced)');

    const tokenDoc = await makeDocument(fixturePath('token.txt'));
    const tokenWord = await makeWord('tokenword');
    await addOccurrence(tokenDoc, tokenWord, 5);
    await expectRejected(() => q(`INSERT INTO occurrences(doc_id,word_id,token_order,page_num,line_num,sentence_num)
             VALUES($1,$2,5,1,1,1)`, [tokenDoc, tokenWord]),
      UNIQUE, 'occurrences UNIQUE(doc_id,token_order) enforced');
    const otherTokenDoc = await makeDocument(fixturePath('token2.txt'));
    await addOccurrence(otherTokenDoc, tokenWord, 5);
    check(true, 'same token_order allowed across different documents');

    await expectRejected(() => q(
      `INSERT INTO occurrences(doc_id,word_id,token_order,page_num,line_num,sentence_num)
       VALUES($1,$2,6,1,99,1)`, [tokenDoc, tokenWord]),
      FOREIGN_KEY, 'occurrence on a line missing from document_lines rejected');

    await expectRejected(() => q(
      `INSERT INTO document_lines(doc_id,line_num,paragraph_num,line_in_stanza) VALUES($1,2,1,2)`, [tokenDoc]),
      CHECK, 'line_in_stanza without stanza_num rejected');
    await expectRejected(() => q(
      `INSERT INTO document_lines(doc_id,line_num,paragraph_num,stanza_num) VALUES($1,3,1,0)`, [tokenDoc]),
      CHECK, 'stanza_num=0 rejected');
    await expectRejected(() => q(
      `INSERT INTO document_lines(doc_id,line_num,paragraph_num) VALUES($1,1,1)`, [tokenDoc]),
      UNIQUE, 'document_lines PK(doc_id,line_num) prevents duplicate line');

    const pageAtLine = async (tokenOrder, lineNum, pageNum) =>
      (await addOccurrence(tokenDoc, tokenWord, tokenOrder, lineNum, pageNum)).rows[0].page_num;
    check(await pageAtLine(8, 40, 1) === 1, 'occurrences.page_num stores loader-supplied page (1)');
    check(await pageAtLine(9, 41, 2) === 2, 'occurrences.page_num stores loader-supplied page (2)');
    await makeLine(tokenDoc, 42);
    await expectRejected(() => q(
      `INSERT INTO occurrences(doc_id,word_id,token_order,page_num,line_num,sentence_num)
       VALUES($1,$2,11,0,42,1)`, [tokenDoc, tokenWord]),
      CHECK, 'occurrences.page_num must be positive (CHECK enforced)');
    await expectRejected(() => q(
      `INSERT INTO occurrences(doc_id,word_id,token_order,line_num,sentence_num)
       VALUES($1,$2,12,42,1)`, [tokenDoc, tokenWord]),
      NOT_NULL, 'occurrences.page_num is NOT NULL (loader must supply it)');

    const indexNames = (await q(
      `SELECT indexname FROM pg_indexes WHERE schemaname='public'`)).rows.map(r => r.indexname);
    const expectedIndexes = [
      'idx_words_word_text', 'idx_words_stem_text',
      'idx_occurrences_doc_page_line', 'idx_occurrences_word',
      'idx_documents_genre', 'idx_documents_author',
      'idx_group_members_word', 'idx_expression_words_word',
    ];
    for (const indexName of expectedIndexes) check(indexNames.includes(indexName), `index present: ${indexName}`);

    await expectRejected(() => q(`INSERT INTO words(word_text) VALUES($1)`, [fixtureWord('CaseTest')]),
      CHECK, 'words.word_text must be lowercase (CHECK enforced)');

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
