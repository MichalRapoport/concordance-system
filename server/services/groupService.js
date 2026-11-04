'use strict';

const db = require('#config/db');
const { PG_ERRORS } = require('#utils/constants');
const { NotFoundError, ConflictError } = require('#utils/errors');
const repo = require('#repositories/groupRepository');

async function listGroups() {
  return repo.fetchGroups(db);
}

async function createGroup({ groupName, description }) {
  try {
    return await repo.createGroup(db, { groupName, description });
  } catch (err) {
    if (err.code === PG_ERRORS.UNIQUE_VIOLATION) throw new ConflictError('a group with that name already exists');
    throw err;
  }
}

async function deleteGroup(groupId) {
  if (!(await repo.deleteGroup(db, { groupId }))) throw new NotFoundError('group not found');
}

async function addWordToGroup({ groupId, wordText }) {
  let word;
  try {
    word = await repo.addWordToGroup(db, { groupId, wordText });
  } catch (err) {
    // The group_members FK rejects the insert when the group does not exist.
    if (err.code === PG_ERRORS.FOREIGN_KEY_VIOLATION) throw new NotFoundError('group not found');
    throw err;
  }
  if (!word) throw new NotFoundError('word not found in corpus');
  return word;
}

async function removeWordFromGroup({ groupId, wordId }) {
  if (!(await repo.removeWordFromGroup(db, { groupId, wordId }))) throw new NotFoundError('word not in group');
}

module.exports = { listGroups, createGroup, deleteGroup, addWordToGroup, removeWordFromGroup };
