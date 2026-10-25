// Comprehensive schema tests for M1.
// Run: node db/schema.test.js   (requires the DB up and schema applied)
// Exits non-zero if any test fails.
const { getConnection, query, closePool } = require('../config/db');

let pass = 0, fail = 0;
const findings = [];
function ok(cond, msg) {
  if (cond) { pass++; console.log('  PASS', msg); }
  else { fail++; console.log('  FAIL', msg); findings.push(msg); }
}

async function run() {
  // Isolated sandbox: everything in a transaction we roll back at the end,
  // so tests never pollute the real tables.
  const c = await getConnection();
  await c.query('BEGIN');
  const q = (text, params) => c.query(text, params);

  // A failed statement aborts a Postgres transaction, so wrap each
  // expect-reject in a SAVEPOINT and roll back to it on the expected error.
  let spN = 0;
  async function expectRejectTx(sqlFn, msg) {
    const sp = `sp_${spN++}`;
    await c.query(`SAVEPOINT ${sp}`);
    try {
      await sqlFn();
      await c.query(`RELEASE SAVEPOINT ${sp}`);
      ok(false, msg + ' (expected rejection but succeeded)');
    } catch {
      await c.query(`ROLLBACK TO SAVEPOINT ${sp}`);
      ok(true, msg);
    }
  }

  try {
    // ---- helpers to make rows ----
    const mkDoc = async (path = '/t/d1.txt', over = {}) => (await q(
      `INSERT INTO documents(file_name,file_path,title,author,publication_year,genre)
       VALUES($1,$2,$3,$4,$5,$6) RETURNING id`,
      ['d1.txt', path, over.title ?? 'T', over.author ?? 'A', over.year ?? 2000, over.genre ?? 'pop']
    )).rows[0].id;
    const mkWord = async (t) => (await q(
      `INSERT INTO words(word_text) VALUES($1) RETURNING id`, [t]
    )).rows[0].id;

    // ====================================================================
    // A. Constraint coverage
    // ====================================================================
    console.log('\n[A] Constraints');

    // NOT NULL on documents.file_name
    await expectRejectTx(() => q(`INSERT INTO documents(file_path) VALUES('/t/x.txt')`),
      'documents.file_name NOT NULL enforced');

    // UNIQUE file_path
    const d1 = await mkDoc('/t/u.txt');
    await expectRejectTx(() => q(`INSERT INTO documents(file_name,file_path) VALUES('x','/t/u.txt')`),
      'documents.file_path UNIQUE enforced');

    // year CHECK
    await expectRejectTx(() => q(`INSERT INTO documents(file_name,file_path,publication_year) VALUES('y','/t/y.txt',3000)`),
      'documents.publication_year CHECK (<=2100) enforced');
    // negative year rejected
    await expectRejectTx(() => q(`INSERT INTO documents(file_name,file_path,publication_year) VALUES('y','/t/y2.txt',-5)`),
      'documents.publication_year CHECK (>=0) enforced');

    // words char_length is GENERATED: can't be inserted explicitly
    await expectRejectTx(() => q(`INSERT INTO words(word_text,char_length) VALUES('gen',3)`),
      'words.char_length is GENERATED (cannot insert explicitly)');
    // char_length is derived correctly from word_text
    const wLen = await q(`INSERT INTO words(word_text) VALUES('hello') RETURNING char_length`);
    ok(wLen.rows[0].char_length === 5, 'words.char_length auto-derives length(word_text)');
    // frequency negative CHECK
    await expectRejectTx(() => q(`INSERT INTO words(word_text,frequency_count) VALUES('nf',-1)`),
      'words.frequency_count CHECK (>=0) enforced');
    // empty / whitespace word_text rejected
    await expectRejectTx(() => q(`INSERT INTO words(word_text) VALUES('')`),
      'words.word_text non-empty CHECK enforced (empty)');
    await expectRejectTx(() => q(`INSERT INTO words(word_text) VALUES('   ')`),
      'words.word_text non-empty CHECK enforced (whitespace-only)');

    // words.word_text NOT NULL
    await expectRejectTx(() => q(`INSERT INTO words(frequency_count) VALUES(1)`),
      'words.word_text NOT NULL enforced');

    // empty group_name / expression_text rejected
    await expectRejectTx(() => q(`INSERT INTO word_groups(group_name) VALUES('')`),
      'word_groups.group_name non-empty CHECK enforced');
    await expectRejectTx(() => q(`INSERT INTO expressions(expression_text) VALUES('   ')`),
      'expressions.expression_text non-empty CHECK enforced');

    // ====================================================================
    // B. Referential integrity / cascade
    // ====================================================================
    console.log('\n[B] Cascade & FK');
    const dC = await mkDoc('/t/cascade.txt');
    const wC = await mkWord('cascword');
    await q(`INSERT INTO occurrences(doc_id,word_id,token_order,page_num,line_num,paragraph_num,sentence_num)
             VALUES($1,$2,1,1,1,1,1)`, [dC, wC]);
    // deleting the document should cascade-delete its occurrences
    await q(`DELETE FROM documents WHERE id=$1`, [dC]);
    const leftover = await q(`SELECT count(*)::int n FROM occurrences WHERE doc_id=$1`, [dC]);
    ok(leftover.rows[0].n === 0, 'deleting document cascades to occurrences');
    // the word itself must remain (shared lexicon)
    const wStill = await q(`SELECT count(*)::int n FROM words WHERE id=$1`, [wC]);
    ok(wStill.rows[0].n === 1, 'deleting document does NOT delete shared words');

    // deleting a word cascades to its occurrences
    const dC2 = await mkDoc('/t/cascade2.txt');
    await q(`INSERT INTO occurrences(doc_id,word_id,token_order,page_num,line_num,paragraph_num,sentence_num)
             VALUES($1,$2,1,1,1,1,1)`, [dC2, wC]);
    await q(`DELETE FROM words WHERE id=$1`, [wC]);
    const occGone = await q(`SELECT count(*)::int n FROM occurrences WHERE word_id=$1`, [wC]);
    ok(occGone.rows[0].n === 0, 'deleting word cascades to occurrences');

    // group_members cascade when group deleted
    const g = (await q(`INSERT INTO word_groups(group_name) VALUES('G') RETURNING id`)).rows[0].id;
    const wG = await mkWord('groupword');
    await q(`INSERT INTO group_members(group_id,word_id) VALUES($1,$2)`, [g, wG]);
    await q(`DELETE FROM word_groups WHERE id=$1`, [g]);
    const gmGone = await q(`SELECT count(*)::int n FROM group_members WHERE group_id=$1`, [g]);
    ok(gmGone.rows[0].n === 0, 'deleting group cascades to group_members');

    // expression_words cascade when expression deleted
    const e = (await q(`INSERT INTO expressions(expression_text) VALUES('a b') RETURNING id`)).rows[0].id;
    await q(`INSERT INTO expression_words(expression_id,position,word_id) VALUES($1,1,$2)`, [e, wG]);
    await q(`DELETE FROM expressions WHERE id=$1`, [e]);
    const ewGone = await q(`SELECT count(*)::int n FROM expression_words WHERE expression_id=$1`, [e]);
    ok(ewGone.rows[0].n === 0, 'deleting expression cascades to expression_words');

    // ====================================================================
    // C. Composite-key dedup
    // ====================================================================
    console.log('\n[C] Composite keys');
    const g2 = (await q(`INSERT INTO word_groups(group_name) VALUES('G2') RETURNING id`)).rows[0].id;
    const wD = await mkWord('dupword');
    await q(`INSERT INTO group_members(group_id,word_id) VALUES($1,$2)`, [g2, wD]);
    await expectRejectTx(() => q(`INSERT INTO group_members(group_id,word_id) VALUES($1,$2)`, [g2, wD]),
      'group_members composite PK prevents duplicate membership');

    const e2 = (await q(`INSERT INTO expressions(expression_text) VALUES('dup expr') RETURNING id`)).rows[0].id;
    await q(`INSERT INTO expression_words(expression_id,position,word_id) VALUES($1,1,$2)`, [e2, wD]);
    await expectRejectTx(() => q(`INSERT INTO expression_words(expression_id,position,word_id) VALUES($1,1,$2)`, [e2, wD]),
      'expression_words composite PK prevents duplicate position');

    // ====================================================================
    // D. token_order uniqueness per document
    // ====================================================================
    console.log('\n[D] token_order');
    const dT = await mkDoc('/t/token.txt');
    const wT = await mkWord('tokenword');
    await q(`INSERT INTO occurrences(doc_id,word_id,token_order,page_num,line_num,paragraph_num,sentence_num)
             VALUES($1,$2,5,1,1,1,1)`, [dT, wT]);
    await expectRejectTx(() => q(`INSERT INTO occurrences(doc_id,word_id,token_order,page_num,line_num,paragraph_num,sentence_num)
             VALUES($1,$2,5,1,2,1,1)`, [dT, wT]),
      'occurrences UNIQUE(doc_id,token_order) enforced');
    // same token_order in a DIFFERENT doc is fine
    const dT2 = await mkDoc('/t/token2.txt');
    await q(`INSERT INTO occurrences(doc_id,word_id,token_order,page_num,line_num,paragraph_num,sentence_num)
             VALUES($1,$2,5,1,1,1,1)`, [dT2, wT]);
    ok(true, 'same token_order allowed across different documents');

    // stanza integrity: line_in_stanza without stanza_num must be rejected
    await expectRejectTx(() => q(
      `INSERT INTO occurrences(doc_id,word_id,token_order,page_num,line_num,paragraph_num,sentence_num,line_in_stanza)
       VALUES($1,$2,6,1,1,1,1,2)`, [dT, wT]),
      'line_in_stanza without stanza_num rejected');
    // stanza_num=0 rejected
    await expectRejectTx(() => q(
      `INSERT INTO occurrences(doc_id,word_id,token_order,page_num,line_num,paragraph_num,sentence_num,stanza_num)
       VALUES($1,$2,7,1,1,1,1,0)`, [dT, wT]),
      'stanza_num=0 rejected');

    // ====================================================================
    // E. Index existence (performance-relevant for SUPER IMPORTANT schema)
    // ====================================================================
    console.log('\n[E] Indexes');
    const idxRows = (await q(
      `SELECT indexname FROM pg_indexes WHERE schemaname='public'`)).rows.map(r => r.indexname);
    const expectIdx = [
      'idx_words_word_text', 'idx_words_stem_text',
      'idx_occ_doc_page_line', 'idx_occ_doc_token', 'idx_occ_word',
      'idx_documents_genre', 'idx_documents_author',
      'idx_group_members_word', 'idx_expression_words_word',
    ];
    for (const ix of expectIdx) ok(idxRows.includes(ix), `index present: ${ix}`);

    // ====================================================================
    // F. Case sensitivity of word_text (documents the current behavior)
    // ====================================================================
    console.log('\n[F] Word normalization expectations');
    const wLower = await mkWord('casetest');
    // Inserting 'CaseTest' (different case) currently succeeds — tokenizer is
    // responsible for lowercasing. This test DOCUMENTS that the DB treats them
    // as distinct, so the loader MUST normalize before insert.
    let caseDistinct = false;
    try { await mkWord('CaseTest'); caseDistinct = true; } catch { caseDistinct = false; }
    ok(caseDistinct, 'word_text is case-sensitive at DB level (loader must normalize) — documented');

    console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
    if (findings.length) {
      console.log('\nFAILURES:');
      findings.forEach(f => console.log('  -', f));
    }
  } finally {
    await c.query('ROLLBACK'); // undo everything
    c.release();
  }
}

run()
  .then(() => closePool())
  .then(() => process.exit(fail ? 1 : 0))
  .catch(async (err) => { console.error('ERROR', err.message); await closePool(); process.exit(1); });
