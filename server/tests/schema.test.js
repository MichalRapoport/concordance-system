const { getConnection, closePool } = require('#config/db');
const { PG_ERRORS } = require('#utils/constants');
const fixtureTag = `zt${Date.now().toString(36)}`;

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
      check(
        err.code === expectedCode,
        err.code === expectedCode
          ? description
          : `${description} (expected ${expectedCode}, got ${err.code}: ${err.message})`
      );
    }
  }

  try {
    const fixturePath = (name) => `/${fixtureTag}/${name}`;
    const fixtureWord = (name) => `${fixtureTag}${name}`;
    const makeDocument = async (path = fixturePath('d1.txt'), over = {}) =>
      (
        await q(
          `INSERT INTO documents(file_name,file_path,title,author,publication_year,genre)
       VALUES($1,$2,$3,$4,$5,$6) RETURNING id`,
          [
            'd1.txt',
            path,
            over.title ?? 'T',
            over.author ?? 'A',
            over.year ?? 2000,
            over.genre ?? 'pop',
          ]
        )
      ).rows[0].id;
    const makeWord = async (text) =>
      (await q(`INSERT INTO words(word_text) VALUES($1) RETURNING id`, [fixtureWord(text)])).rows[0]
        .id;
    const makeLine = (docId, lineNum, pageNum = 1) =>
      q(
        `INSERT INTO document_lines(doc_id,line_num,page_num,paragraph_num) VALUES($1,$2,$3,1)
       ON CONFLICT DO NOTHING`,
        [docId, lineNum, pageNum]
      );
    const addOccurrence = async (docId, wordId, tokenOrder, lineNum = 1, pageNum = 1) => {
      await makeLine(docId, lineNum, pageNum);
      return q(
        `INSERT INTO occurrences(doc_id,word_id,token_order,line_num,sentence_num)
         VALUES($1,$2,$3,$4,1) RETURNING id`,
        [docId, wordId, tokenOrder, lineNum]
      );
    };
    let exprCounter = 0;
    const makeExpression = async (text) =>
      (
        await q(`INSERT INTO expressions(expression_text) VALUES($1) RETURNING id`, [
          text ?? `${fixtureTag} expr ${exprCounter++}`,
        ])
      ).rows[0].id;

    await expectRejected(
      () => q(`INSERT INTO documents(file_path) VALUES($1)`, [fixturePath('x.txt')]),
      PG_ERRORS.NOT_NULL_VIOLATION,
      'documents.file_name NOT NULL enforced'
    );

    await makeDocument(fixturePath('u.txt'));
    await expectRejected(
      () => q(`INSERT INTO documents(file_name,file_path) VALUES('x',$1)`, [fixturePath('u.txt')]),
      PG_ERRORS.UNIQUE_VIOLATION,
      'documents.file_path UNIQUE enforced'
    );

    await expectRejected(
      () =>
        q(`INSERT INTO documents(file_name,file_path,publication_year) VALUES('y',$1,3000)`, [
          fixturePath('y.txt'),
        ]),
      PG_ERRORS.CHECK_VIOLATION,
      'documents.publication_year CHECK rejects a future year (<= current year)'
    );
    await expectRejected(
      () =>
        q(`INSERT INTO documents(file_name,file_path,publication_year) VALUES('y',$1,-1)`, [
          fixturePath('y2.txt'),
        ]),
      PG_ERRORS.CHECK_VIOLATION,
      'documents.publication_year CHECK rejects a negative year'
    );

    await expectRejected(
      () => q(`INSERT INTO words(word_text,char_length) VALUES($1,3)`, [fixtureWord('gen')]),
      PG_ERRORS.GENERATED_COLUMN,
      'words.char_length is GENERATED (cannot insert explicitly)'
    );
    const lengthWord = fixtureWord('hello');
    const derivedLength = await q(`INSERT INTO words(word_text) VALUES($1) RETURNING char_length`, [
      lengthWord,
    ]);
    check(
      derivedLength.rows[0].char_length === lengthWord.length,
      'words.char_length auto-derives length(word_text)'
    );
    await expectRejected(
      () => q(`INSERT INTO words(word_text) VALUES('')`),
      PG_ERRORS.CHECK_VIOLATION,
      'words.word_text non-empty CHECK enforced (empty)'
    );
    await expectRejected(
      () => q(`INSERT INTO words(word_text) VALUES('   ')`),
      PG_ERRORS.CHECK_VIOLATION,
      'words.word_text non-empty CHECK enforced (whitespace-only)'
    );

    await expectRejected(
      () => q(`INSERT INTO words(stem_text) VALUES('x')`),
      PG_ERRORS.NOT_NULL_VIOLATION,
      'words.word_text NOT NULL enforced'
    );

    await expectRejected(
      () => q(`INSERT INTO word_groups(group_name) VALUES('')`),
      PG_ERRORS.CHECK_VIOLATION,
      'word_groups.group_name non-empty CHECK enforced'
    );

    const docToDelete = await makeDocument(fixturePath('cascade.txt'));
    const sharedWord = await makeWord('cascword');
    await addOccurrence(docToDelete, sharedWord, 1);
    await q(`DELETE FROM documents WHERE id=$1`, [docToDelete]);
    const occurrencesAfterDocDelete = await q(
      `SELECT count(*)::int n FROM occurrences WHERE doc_id=$1`,
      [docToDelete]
    );
    check(occurrencesAfterDocDelete.rows[0].n === 0, 'deleting document cascades to occurrences');
    const linesAfterDocDelete = await q(
      `SELECT count(*)::int n FROM document_lines WHERE doc_id=$1`,
      [docToDelete]
    );
    check(linesAfterDocDelete.rows[0].n === 0, 'deleting document cascades to document_lines');
    const wordAfterDocDelete = await q(`SELECT count(*)::int n FROM words WHERE id=$1`, [
      sharedWord,
    ]);
    check(wordAfterDocDelete.rows[0].n === 1, 'deleting document does NOT delete shared words');

    const secondDoc = await makeDocument(fixturePath('cascade2.txt'));
    await addOccurrence(secondDoc, sharedWord, 1);
    await addOccurrence(secondDoc, sharedWord, 2);
    const frequency = await q(`SELECT frequency_count FROM word_frequencies WHERE word_id=$1`, [
      sharedWord,
    ]);
    check(
      frequency.rows[0].frequency_count === 2,
      'word_frequencies view derives count from occurrences'
    );
    await expectRejected(
      () => q(`DELETE FROM words WHERE id=$1`, [sharedWord]),
      PG_ERRORS.FOREIGN_KEY_VIOLATION,
      'deleting a word still referenced by occurrences is RESTRICTed'
    );
    await q(`DELETE FROM documents WHERE id=$1`, [secondDoc]);
    const frequencyAfterDelete = await q(
      `SELECT frequency_count FROM word_frequencies WHERE word_id=$1`,
      [sharedWord]
    );
    check(
      frequencyAfterDelete.rows[0].frequency_count === 0,
      'word_frequencies drops to 0 after document delete'
    );

    const group = (
      await q(`INSERT INTO word_groups(group_name) VALUES($1) RETURNING id`, [fixtureWord('g')])
    ).rows[0].id;
    const groupWord = await makeWord('groupword');
    await q(`INSERT INTO group_members(group_id,word_id) VALUES($1,$2)`, [group, groupWord]);
    await q(`DELETE FROM word_groups WHERE id=$1`, [group]);
    const membersAfterGroupDelete = await q(
      `SELECT count(*)::int n FROM group_members WHERE group_id=$1`,
      [group]
    );
    check(membersAfterGroupDelete.rows[0].n === 0, 'deleting group cascades to group_members');

    const expression = await makeExpression();
    await q(`INSERT INTO expression_words(expression_id,position,word_id) VALUES($1,1,$2)`, [
      expression,
      groupWord,
    ]);
    await expectRejected(
      () => q(`DELETE FROM words WHERE id=$1`, [groupWord]),
      PG_ERRORS.FOREIGN_KEY_VIOLATION,
      'deleting a word used by an expression is RESTRICTed'
    );
    await q(`DELETE FROM expressions WHERE id=$1`, [expression]);
    const expressionWordsAfterDelete = await q(
      `SELECT count(*)::int n FROM expression_words WHERE expression_id=$1`,
      [expression]
    );
    check(
      expressionWordsAfterDelete.rows[0].n === 0,
      'deleting expression cascades to expression_words'
    );

    const dedupGroup = (
      await q(`INSERT INTO word_groups(group_name) VALUES($1) RETURNING id`, [fixtureWord('g2')])
    ).rows[0].id;
    const dedupWord = await makeWord('dupword');
    await q(`INSERT INTO group_members(group_id,word_id) VALUES($1,$2)`, [dedupGroup, dedupWord]);
    await expectRejected(
      () => q(`INSERT INTO group_members(group_id,word_id) VALUES($1,$2)`, [dedupGroup, dedupWord]),
      PG_ERRORS.UNIQUE_VIOLATION,
      'group_members composite PK prevents duplicate membership'
    );

    const dedupExpression = await makeExpression(`${fixtureTag} dedup anchor`);
    await q(`INSERT INTO expression_words(expression_id,position,word_id) VALUES($1,1,$2)`, [
      dedupExpression,
      dedupWord,
    ]);
    await expectRejected(
      () =>
        q(`INSERT INTO expression_words(expression_id,position,word_id) VALUES($1,1,$2)`, [
          dedupExpression,
          dedupWord,
        ]),
      PG_ERRORS.UNIQUE_VIOLATION,
      'expression_words composite PK prevents duplicate position'
    );

    await makeExpression(`${fixtureTag} unique phrase`);
    await expectRejected(
      () =>
        q(`INSERT INTO expressions(expression_text) VALUES($1)`, [`${fixtureTag} unique phrase`]),
      PG_ERRORS.UNIQUE_VIOLATION,
      'expressions.expression_text UNIQUE enforced'
    );
    await expectRejected(
      () => q(`INSERT INTO expressions(expression_text) VALUES('   ')`),
      PG_ERRORS.CHECK_VIOLATION,
      'expressions.expression_text non-empty CHECK enforced'
    );
    await expectRejected(
      () => q(`INSERT INTO expressions(expression_text) VALUES('MixedCase Phrase')`),
      PG_ERRORS.CHECK_VIOLATION,
      'expressions.expression_text must be lowercase (CHECK enforced)'
    );

    const syncExpr = await makeExpression(`${fixtureTag} placeholder text`);
    const syncW1 = await makeWord('alpha');
    const syncW2 = await makeWord('beta');
    await q(
      `INSERT INTO expression_words(expression_id,position,word_id) VALUES($1,1,$2),($1,2,$3)`,
      [syncExpr, syncW1, syncW2]
    );
    const syncedText = (await q(`SELECT expression_text FROM expressions WHERE id=$1`, [syncExpr]))
      .rows[0].expression_text;
    check(
      syncedText === `${fixtureWord('alpha')} ${fixtureWord('beta')}`,
      'expressions.expression_text auto-syncs from ordered expression_words (trigger)'
    );
    await q(`DELETE FROM expression_words WHERE expression_id=$1 AND position=2`, [syncExpr]);
    const resyncedText = (
      await q(`SELECT expression_text FROM expressions WHERE id=$1`, [syncExpr])
    ).rows[0].expression_text;
    check(
      resyncedText === fixtureWord('alpha'),
      'expression_text re-syncs after a member word is removed (trigger)'
    );

    const tokenDoc = await makeDocument(fixturePath('token.txt'));
    const tokenWord = await makeWord('tokenword');
    await addOccurrence(tokenDoc, tokenWord, 5);
    await expectRejected(
      () =>
        q(
          `INSERT INTO occurrences(doc_id,word_id,token_order,line_num,sentence_num)
             VALUES($1,$2,5,1,1)`,
          [tokenDoc, tokenWord]
        ),
      PG_ERRORS.UNIQUE_VIOLATION,
      'occurrences UNIQUE(doc_id,token_order) enforced'
    );
    const otherTokenDoc = await makeDocument(fixturePath('token2.txt'));
    await addOccurrence(otherTokenDoc, tokenWord, 5);
    check(true, 'same token_order allowed across different documents');

    await expectRejected(
      () =>
        q(
          `INSERT INTO occurrences(doc_id,word_id,token_order,line_num,sentence_num)
       VALUES($1,$2,6,99,1)`,
          [tokenDoc, tokenWord]
        ),
      PG_ERRORS.FOREIGN_KEY_VIOLATION,
      'occurrence on a line missing from document_lines rejected'
    );

    await expectRejected(
      () =>
        q(
          `INSERT INTO document_lines(doc_id,line_num,page_num,paragraph_num,line_in_stanza) VALUES($1,2,1,1,2)`,
          [tokenDoc]
        ),
      PG_ERRORS.CHECK_VIOLATION,
      'line_in_stanza without stanza_num rejected'
    );
    await expectRejected(
      () =>
        q(
          `INSERT INTO document_lines(doc_id,line_num,page_num,paragraph_num,stanza_num) VALUES($1,3,1,1,0)`,
          [tokenDoc]
        ),
      PG_ERRORS.CHECK_VIOLATION,
      'stanza_num=0 rejected'
    );
    await expectRejected(
      () =>
        q(`INSERT INTO document_lines(doc_id,line_num,page_num,paragraph_num) VALUES($1,1,1,1)`, [
          tokenDoc,
        ]),
      PG_ERRORS.UNIQUE_VIOLATION,
      'document_lines PK(doc_id,line_num) prevents duplicate line'
    );

    await q(
      `INSERT INTO document_lines(doc_id,line_num,page_num,paragraph_num) VALUES($1,40,1,1)`,
      [tokenDoc]
    );
    await q(
      `INSERT INTO document_lines(doc_id,line_num,page_num,paragraph_num) VALUES($1,41,2,1)`,
      [tokenDoc]
    );
    const pageOfLine = async (lineNum) =>
      (
        await q(`SELECT page_num FROM document_lines WHERE doc_id=$1 AND line_num=$2`, [
          tokenDoc,
          lineNum,
        ])
      ).rows[0].page_num;
    check((await pageOfLine(40)) === 1, 'document_lines.page_num stores loader-supplied page (1)');
    check((await pageOfLine(41)) === 2, 'document_lines.page_num stores loader-supplied page (2)');
    await expectRejected(
      () =>
        q(`INSERT INTO document_lines(doc_id,line_num,page_num,paragraph_num) VALUES($1,50,0,1)`, [
          tokenDoc,
        ]),
      PG_ERRORS.CHECK_VIOLATION,
      'document_lines.page_num must be positive (CHECK enforced)'
    );
    await expectRejected(
      () =>
        q(`INSERT INTO document_lines(doc_id,line_num,paragraph_num) VALUES($1,51,1)`, [tokenDoc]),
      PG_ERRORS.NOT_NULL_VIOLATION,
      'document_lines.page_num is NOT NULL (loader must supply it)'
    );

    const indexNames = (
      await q(`SELECT indexname FROM pg_indexes WHERE schemaname='public'`)
    ).rows.map((r) => r.indexname);
    const expectedIndexes = [
      'idx_words_word_text',
      'idx_words_stem_text',
      'idx_document_lines_page',
      'idx_document_lines_paragraph',
      'idx_occurrences_doc_line',
      'idx_occurrences_word',
      'idx_documents_genre',
      'idx_documents_author',
      'idx_group_members_word',
      'idx_expression_words_word',
    ];
    for (const indexName of expectedIndexes)
      check(indexNames.includes(indexName), `index present: ${indexName}`);

    await expectRejected(
      () => q(`INSERT INTO words(word_text) VALUES($1)`, [fixtureWord('CaseTest')]),
      PG_ERRORS.CHECK_VIOLATION,
      'words.word_text must be lowercase (CHECK enforced)'
    );

    console.log(`\nRESULT: ${passed} passed, ${failed} failed`);
    if (failures.length) {
      console.log('\nFAILURES:');
      failures.forEach((f) => console.log('  -', f));
    }
  } finally {
    await client.query('ROLLBACK');
    client.release();
  }
}

run()
  .then(() => closePool())
  .then(() => process.exit(failed ? 1 : 0))
  .catch(async (err) => {
    console.error('ERROR', err.message);
    await closePool();
    process.exit(1);
  });
