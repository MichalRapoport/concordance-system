'use strict';

// Word groups: named sets of words chosen by the user (e.g. "animals").
// Every change runs in a transaction; a missing group or word is a NotFoundError.

const db = require('../config/db');
const repo = require('../repositories/groupRepository');
const { NotFoundError, ConflictError, PG_ERRORS } = require('../utils/http');

// Group names are UNIQUE: a duplicate becomes a ConflictError (409).
function duplicateNameToConflict(err) {
  if (err.code === PG_ERRORS.UNIQUE_VIOLATION) throw new ConflictError('a group with that name already exists');
  throw err;
}

async function listGroups() {
  return repo.fetchGroups(db);
}

async function createGroup(groupName, description) {
  return db
    .withTransaction((client) => repo.createGroup(client, { groupName, description }))
    .catch(duplicateNameToConflict);
}

async function renameGroup(groupId, groupName) {
  const group = await db
    .withTransaction((client) => repo.renameGroup(client, { groupId, groupName }))
    .catch(duplicateNameToConflict);
  if (!group) throw new NotFoundError('group not found', 'id');
  return group;
}

async function deleteGroup(groupId) {
  const deleted = await db.withTransaction((client) => repo.deleteGroup(client, { groupId }));
  if (!deleted) throw new NotFoundError('group not found', 'id');
}

// Adds a word that occurs in the texts. The group row is locked (FOR UPDATE)
// so it cannot be deleted while the word is being added.
async function addWord(groupId, wordText) {
  return db.withTransaction(async (client) => {
    const group = await client.query('SELECT id FROM word_groups WHERE id = $1 FOR UPDATE', [groupId]);
    if (group.rowCount === 0) throw new NotFoundError('group not found', 'group_id');

    const word = await repo.addWordToGroup(client, { groupId, wordText });
    if (!word) throw new NotFoundError('word not found in corpus', 'word_text');
    return word;
  });
}

async function removeWord(groupId, wordId) {
  const removed = await db.withTransaction((client) => repo.removeWordFromGroup(client, { groupId, wordId }));
  if (!removed) throw new NotFoundError('word not in group', 'wordId');
}

async function getGroupIndex(groupId) {
  const index = await repo.fetchGroupIndex(db, { groupId });
  if (!index) throw new NotFoundError('group not found', 'id');
  return index;
}

module.exports = { listGroups, createGroup, renameGroup, deleteGroup, addWord, removeWord, getGroupIndex };
