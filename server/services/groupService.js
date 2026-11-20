'use strict';

const { withConnection } = require('#config/db');
const repo = require('#repositories/groupRepository');
const { runLogged } = require('./transactionLogService');

const GROUP = 'group';

async function listGroups() {
  return withConnection((client) => repo.fetchGroups(client));
}

async function createGroup({ groupName, description, actor = null }, injectedClient = null) {
  return runLogged(
    {
      actor,
      action: 'group.create',
      entityType: GROUP,
      describe: (group) => ({ entityId: group.id, details: { group_name: group.group_name } }),
    },
    (client) => repo.createGroup(client, { groupName, description }),
    injectedClient
  );
}

async function renameGroup({ groupId, groupName, actor = null }, injectedClient = null) {
  return runLogged(
    {
      actor,
      action: 'group.rename',
      entityType: GROUP,
      describe: (result) =>
        result && { entityId: groupId, details: { from: result.previousName, to: result.group.group_name } },
    },
    async (client) => {
      const previous = await client.query(
        'SELECT group_name FROM word_groups WHERE id = $1 FOR UPDATE',
        [groupId]
      );
      if (previous.rowCount === 0) return null;
      const group = await repo.renameGroup(client, { groupId, groupName });
      return { group, previousName: previous.rows[0].group_name };
    },
    injectedClient
  ).then((result) => result?.group ?? null);
}

async function deleteGroup(groupId, actor = null, injectedClient = null) {
  return runLogged(
    {
      actor,
      action: 'group.delete',
      entityType: GROUP,
      describe: (result) => result && { entityId: groupId, details: { group_name: result.groupName } },
    },
    async (client) => {
      const existing = await client.query(
        'SELECT group_name FROM word_groups WHERE id = $1 FOR UPDATE',
        [groupId]
      );
      if (existing.rowCount === 0) return null;
      await repo.deleteGroup(client, { groupId });
      return { groupName: existing.rows[0].group_name };
    },
    injectedClient
  ).then(Boolean);
}

async function addWordToGroup({ groupId, wordText, actor = null }, injectedClient = null) {
  return runLogged(
    {
      actor,
      action: 'group.word_add',
      entityType: GROUP,
      describe: (result) => result.word && { entityId: groupId, details: result.word },
    },
    async (client) => {
      const groupCheck = await client.query(
        'SELECT id FROM word_groups WHERE id = $1 FOR UPDATE',
        [groupId]
      );
      if (groupCheck.rowCount === 0) return { notFound: 'group' };
      const word = await repo.addWordToGroup(client, { groupId, wordText });
      if (!word) return { notFound: 'word' };
      return { word };
    },
    injectedClient
  );
}

async function removeWordFromGroup({ groupId, wordId, actor = null }, injectedClient = null) {
  return runLogged(
    {
      actor,
      action: 'group.word_remove',
      entityType: GROUP,
      describe: (removed) => removed && { entityId: groupId, details: { word_id: wordId } },
    },
    (client) => repo.removeWordFromGroup(client, { groupId, wordId }),
    injectedClient
  );
}

async function getGroupIndex(groupId) {
  return withConnection((client) => repo.fetchGroupIndex(client, { groupId }));
}

module.exports = { listGroups, createGroup, renameGroup, deleteGroup, addWordToGroup, removeWordFromGroup, getGroupIndex };
