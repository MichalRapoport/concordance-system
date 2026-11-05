'use strict';

const { getConnection, closePool } = require('#config/db');
const { loadDocument } = require('#services/documentService');
const {
  fetchGroups,
  createGroup,
  deleteGroup,
  addWordToGroup,
  removeWordFromGroup,
  fetchGroupIndex,
} = require('#repositories/groupRepository');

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

const tag = `m7${Date.now().toString(36)}`;

const LYRIC = 'Hello world\n\nSunny days ahead';

async function run() {
  const client = await getConnection();
  await client.query('BEGIN');

  try {
    const summary = await loadDocument(
      {
        fileName: `${tag}.txt`,
        filePath: `/corpus/${tag}.txt`,
        content: LYRIC,
        metadata: { title: 'Group Test Song' },
      },
      client
    );
    check(summary.doc_id > 0, 'seed document loaded');

    const group = await createGroup(client, { groupName: `greetings_${tag}`, description: 'test group' });
    check(group.id > 0, 'createGroup returns a positive id');
    check(group.group_name === `greetings_${tag}`, 'createGroup returns correct group_name');
    check(group.description === 'test group', 'createGroup stores description');

    let dupError = null;
    await client.query('SAVEPOINT before_dup');
    try {
      await createGroup(client, { groupName: `greetings_${tag}` });
    } catch (err) {
      dupError = err;
      await client.query('ROLLBACK TO SAVEPOINT before_dup');
    }
    check(dupError?.code === '23505', 'duplicate group_name throws unique constraint error');

    const groups = await fetchGroups(client);
    check(Array.isArray(groups), 'fetchGroups returns an array');
    const found = groups.find((g) => g.id === group.id);
    check(found !== undefined, 'fetchGroups includes the created group');
    check(Array.isArray(found.words), 'group has a words array');
    check(found.words.length === 0, 'new group has no words');

    const added = await addWordToGroup(client, { groupId: group.id, wordText: 'hello' });
    check(added !== null, 'addWordToGroup returns a word object');
    check(added.word_text === 'hello', 'addWordToGroup returns correct word_text');
    check(added.word_id > 0, 'addWordToGroup returns a positive word_id');

    const notFound = await addWordToGroup(client, { groupId: group.id, wordText: 'xyzzy_not_a_word' });
    check(notFound === null, 'addWordToGroup returns null for unknown word');

    const duplicate = await addWordToGroup(client, { groupId: group.id, wordText: 'hello' });
    check(duplicate !== null, 'adding same word twice does not throw');

    const groupsAfterAdd = await fetchGroups(client);
    const groupWithWord = groupsAfterAdd.find((g) => g.id === group.id);
    check(groupWithWord.words.length === 1, 'fetchGroups shows 1 word after add');
    check(groupWithWord.words[0].word_text === 'hello', 'fetchGroups shows correct word_text');

    await addWordToGroup(client, { groupId: group.id, wordText: 'world' });
    const groupsAfterTwo = await fetchGroups(client);
    const twoWords = groupsAfterTwo.find((g) => g.id === group.id).words;
    check(twoWords.length === 2, 'fetchGroups shows 2 words');
    check(
      twoWords[0].word_text < twoWords[1].word_text,
      'words are ordered alphabetically in fetchGroups'
    );

    const removed = await removeWordFromGroup(client, { groupId: group.id, wordId: added.word_id });
    check(removed === true, 'removeWordFromGroup returns true when word existed');

    const groupsAfterRemove = await fetchGroups(client);
    const afterRemove = groupsAfterRemove.find((g) => g.id === group.id);
    check(afterRemove.words.length === 1, 'fetchGroups shows 1 word after removal');

    const removedAgain = await removeWordFromGroup(client, { groupId: group.id, wordId: added.word_id });
    check(removedAgain === false, 'removeWordFromGroup returns false when word not in group');

    const deleted = await deleteGroup(client, { groupId: group.id });
    check(deleted === true, 'deleteGroup returns true when group existed');

    const groupsAfterDelete = await fetchGroups(client);
    const stillExists = groupsAfterDelete.find((g) => g.id === group.id);
    check(stillExists === undefined, 'fetchGroups no longer includes deleted group');

    const deletedAgain = await deleteGroup(client, { groupId: group.id });
    check(deletedAgain === false, 'deleteGroup returns false for non-existent group');

    const indexGroup = await createGroup(client, { groupName: `index_${tag}` });
    const emptyIndex = await fetchGroupIndex(client, { groupId: indexGroup.id });
    check(emptyIndex.group.group_name === `index_${tag}`, 'fetchGroupIndex returns the group');
    check(emptyIndex.words.length === 0, 'fetchGroupIndex of an empty group has no words');

    await addWordToGroup(client, { groupId: indexGroup.id, wordText: 'world' });
    await addWordToGroup(client, { groupId: indexGroup.id, wordText: 'days' });
    const index = await fetchGroupIndex(client, { groupId: indexGroup.id });
    check(index.words.length === 2, 'fetchGroupIndex lists every word in the group');
    check(
      index.words.map((w) => w.word_text).join(',') === 'days,world',
      'fetchGroupIndex orders words alphabetically'
    );
    const ours = (word) => word.occurrences.filter((occ) => occ.doc_id === summary.doc_id);
    const worldHits = ours(index.words[1]);
    check(worldHits.length === 1, 'fetchGroupIndex finds the seed occurrence of "world"');
    check(worldHits[0].line_num === 1 && worldHits[0].page_num === 1, 'occurrence carries line and page');
    check(ours(index.words[0])[0]?.line_num === 2, '"days" is on line 2');
    check(index.words.every((w) => !w.word_text.includes('hello')), 'words outside the group are left out');

    const missingIndex = await fetchGroupIndex(client, { groupId: 2147483647 });
    check(missingIndex === null, 'fetchGroupIndex returns null for an unknown group');

    const groupA = await createGroup(client, { groupName: `aaa_${tag}` });
    const groupZ = await createGroup(client, { groupName: `zzz_${tag}` });
    const ordered = await fetchGroups(client);
    const idxA = ordered.findIndex((g) => g.id === groupA.id);
    const idxZ = ordered.findIndex((g) => g.id === groupZ.id);
    check(idxA < idxZ, 'fetchGroups results are ordered alphabetically by group_name');
  } finally {
    await client.query('ROLLBACK');
    client.release();
  }

  console.log(`\ngroup controller: ${passed} passed, ${failed} failed`);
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
