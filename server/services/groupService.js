'use strict';

const db = require('#config/db');
const { PG_ERRORS } = require('#utils/constants');
const repo = require('#repositories/groupRepository');

async function listGroups() {
  return repo.fetchGroups(db);
}

async function createGroup({ groupName, description }) {
  return repo.createGroup(db, { groupName, description });
}

async function deleteGroup(groupId) {
  return repo.deleteGroup(db, { groupId });
}

async function addWordToGroup({ groupId, wordText }) {
  try {
    const word = await repo.addWordToGroup(db, { groupId, wordText });
    return word ? { word } : { notFound: 'word' };
  } catch (err) {
    // The group_members FK rejects the insert when the group does not exist.
    if (err.code === PG_ERRORS.FOREIGN_KEY_VIOLATION) return { notFound: 'group' };
    throw err;
  }
}

async function removeWordFromGroup({ groupId, wordId }) {
  return repo.removeWordFromGroup(db, { groupId, wordId });
}

module.exports = { listGroups, createGroup, deleteGroup, addWordToGroup, removeWordFromGroup };
