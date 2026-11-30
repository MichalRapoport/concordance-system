'use strict';

const db = require('../config/db');
const repo = require('../repositories/groupRepository');

async function listGroups() {
  return repo.fetchGroups(db);
}

async function createGroup({ groupName, description }, injectedClient = null) {
  return db.withTransaction((client) => repo.createGroup(client, { groupName, description }), injectedClient);
}

// The renamed group, or null when there is no such group.
async function renameGroup({ groupId, groupName }, injectedClient = null) {
  return db.withTransaction((client) => repo.renameGroup(client, { groupId, groupName }), injectedClient);
}

// True when the group existed and was deleted.
async function deleteGroup(groupId, injectedClient = null) {
  return db.withTransaction((client) => repo.deleteGroup(client, { groupId }), injectedClient);
}

// { word } on success, or { notFound: 'group' | 'word' }.
async function addWordToGroup({ groupId, wordText }, injectedClient = null) {
  return db.withTransaction(async (client) => {
    const group = await client.query('SELECT id FROM word_groups WHERE id = $1 FOR UPDATE', [groupId]);
    if (group.rowCount === 0) return { notFound: 'group' };
    const word = await repo.addWordToGroup(client, { groupId, wordText });
    if (!word) return { notFound: 'word' };
    return { word };
  }, injectedClient);
}

// True when the word was in the group and was removed.
async function removeWordFromGroup({ groupId, wordId }, injectedClient = null) {
  return db.withTransaction((client) => repo.removeWordFromGroup(client, { groupId, wordId }), injectedClient);
}

async function getGroupIndex(groupId) {
  return repo.fetchGroupIndex(db, { groupId });
}

module.exports = { listGroups, createGroup, renameGroup, deleteGroup, addWordToGroup, removeWordFromGroup, getGroupIndex };
