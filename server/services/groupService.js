'use strict';

const { getConnection } = require('#config/db');
const repo = require('#repositories/groupRepository');

async function listGroups() {
  const client = await getConnection();
  try {
    return await repo.fetchGroups(client);
  } finally {
    client.release();
  }
}

async function createGroup({ groupName, description }) {
  const client = await getConnection();
  try {
    return await repo.createGroup(client, { groupName, description });
  } finally {
    client.release();
  }
}

async function renameGroup({ groupId, groupName }) {
  const client = await getConnection();
  try {
    return await repo.renameGroup(client, { groupId, groupName });
  } finally {
    client.release();
  }
}

async function deleteGroup(groupId) {
  const client = await getConnection();
  try {
    return await repo.deleteGroup(client, { groupId });
  } finally {
    client.release();
  }
}

async function addWordToGroup({ groupId, wordText }) {
  const client = await getConnection();
  try {
    await client.query('BEGIN');
    const groupCheck = await client.query(
      'SELECT id FROM word_groups WHERE id = $1 FOR UPDATE',
      [groupId]
    );
    if (groupCheck.rowCount === 0) {
      await client.query('ROLLBACK');
      return { notFound: 'group' };
    }
    const word = await repo.addWordToGroup(client, { groupId, wordText });
    await client.query('COMMIT');
    if (!word) return { notFound: 'word' };
    return { word };
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch (_) { /* ignore */ }
    throw err;
  } finally {
    client.release();
  }
}

async function removeWordFromGroup({ groupId, wordId }) {
  const client = await getConnection();
  try {
    return await repo.removeWordFromGroup(client, { groupId, wordId });
  } finally {
    client.release();
  }
}

async function getGroupIndex(groupId) {
  const client = await getConnection();
  try {
    return await repo.fetchGroupIndex(client, { groupId });
  } finally {
    client.release();
  }
}

module.exports = { listGroups, createGroup, renameGroup, deleteGroup, addWordToGroup, removeWordFromGroup, getGroupIndex };
