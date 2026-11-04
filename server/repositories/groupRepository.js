'use strict';

async function fetchGroups(client) {
  const result = await client.query(
    `SELECT g.id, g.group_name, g.description, g.created_at,
            coalesce(
              json_agg(json_build_object('word_id', w.id, 'word_text', w.word_text)
                       ORDER BY w.word_text)
              FILTER (WHERE w.id IS NOT NULL),
              '[]'
            ) AS words
       FROM word_groups g
       LEFT JOIN group_members gm ON gm.group_id = g.id
       LEFT JOIN words w ON w.id = gm.word_id
      GROUP BY g.id
      ORDER BY g.group_name`
  );
  return result.rows;
}

async function createGroup(client, { groupName, description }) {
  const result = await client.query(
    `INSERT INTO word_groups (group_name, description)
     VALUES ($1, $2)
     RETURNING id, group_name, description, created_at`,
    [groupName, description ?? null]
  );
  return result.rows[0];
}

async function deleteGroup(client, { groupId }) {
  const result = await client.query(
    'DELETE FROM word_groups WHERE id = $1 RETURNING id',
    [groupId]
  );
  return result.rowCount > 0;
}

async function groupExists(client, { groupId }) {
  const result = await client.query('SELECT 1 FROM word_groups WHERE id = $1', [groupId]);
  return result.rowCount > 0;
}

async function addWordToGroup(client, { groupId, wordText }) {
  const wordResult = await client.query(
    'SELECT id FROM words WHERE word_text = $1',
    [wordText]
  );
  if (wordResult.rowCount === 0) return null;
  const wordId = wordResult.rows[0].id;

  await client.query(
    'INSERT INTO group_members (group_id, word_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
    [groupId, wordId]
  );
  return { word_id: wordId, word_text: wordText };
}

async function removeWordFromGroup(client, { groupId, wordId }) {
  const result = await client.query(
    'DELETE FROM group_members WHERE group_id = $1 AND word_id = $2 RETURNING word_id',
    [groupId, wordId]
  );
  return result.rowCount > 0;
}

module.exports = { fetchGroups, createGroup, deleteGroup, groupExists, addWordToGroup, removeWordFromGroup };
