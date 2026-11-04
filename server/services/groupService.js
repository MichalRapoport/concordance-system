'use strict';

const { query } = require('#config/db');
const { PG_ERRORS } = require('#utils/constants');
const repo = require('#repositories/groupRepository');

const pool = { query };

async function listGroups() {
  return repo.fetchGroups(pool);
}

async function createGroup({ groupName, description }) {
  return repo.createGroup(pool, { groupName, description });
}

async function deleteGroup(groupId) {
  return repo.deleteGroup(pool, { groupId });
}

async function addWordToGroup({ groupId, wordText }) {
  if (!(await repo.groupExists(pool, { groupId }))) return { notFound: 'group' };
  try {
    const word = await repo.addWordToGroup(pool, { groupId, wordText });
    return word ? { word } : { notFound: 'word' };
  } catch (err) {
    // The group_members FK rejects the insert if the group was deleted after the check.
    if (err.code === PG_ERRORS.FOREIGN_KEY_VIOLATION) return { notFound: 'group' };
    throw err;
  }
}

async function removeWordFromGroup({ groupId, wordId }) {
  return repo.removeWordFromGroup(pool, { groupId, wordId });
}

module.exports = { listGroups, createGroup, deleteGroup, addWordToGroup, removeWordFromGroup };
