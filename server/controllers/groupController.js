'use strict';

const { logger } = require('#utils/logger');
const { getConnection } = require('#config/db');
const { parsePositiveInt } = require('#utils/queryParams');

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
    `DELETE FROM word_groups WHERE id = $1 RETURNING id`,
    [groupId]
  );

  return result.rowCount > 0;
}

async function addWordToGroup(client, { groupId, wordText }) {
  const wordResult = await client.query(
    `SELECT id FROM words WHERE word_text = $1`,
    [wordText]
  );
  if (wordResult.rowCount === 0) {
    return null;
  }
  const wordId = wordResult.rows[0].id;

  await client.query(
    `INSERT INTO group_members (group_id, word_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
    [groupId, wordId]
  );

  return { word_id: wordId, word_text: wordText };
}

async function removeWordFromGroup(client, { groupId, wordId }) {
  const result = await client.query(
    `DELETE FROM group_members WHERE group_id = $1 AND word_id = $2 RETURNING word_id`,
    [groupId, wordId]
  );

  return result.rowCount > 0;
}

async function listGroups(req, res) {
  const client = await getConnection();
  try {
    const groups = await fetchGroups(client);

    return res.json({ ok: true, groups });
  } catch (err) {
    logger.error('listGroups failed:', err.message);

    return res.status(500).json({ ok: false, error: 'failed to fetch word groups' });
  } finally {
    client.release();
  }
}

async function postGroup(req, res) {
  const { group_name, description } = req.body || {};

  if (!group_name || typeof group_name !== 'string' || group_name.trim() === '') {
    return res.status(400).json({ ok: false, error: 'group_name is required' });
  }
  if (group_name.trim().length > 255) {
    return res.status(400).json({ ok: false, error: 'group_name must not exceed 255 characters' });
  }

  const client = await getConnection();
  try {
    const group = await createGroup(client, { groupName: group_name.trim(), description });

    return res.status(201).json({ ok: true, group });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ ok: false, error: 'a group with that name already exists' });
    }
    logger.error('postGroup failed:', err.message);

    return res.status(500).json({ ok: false, error: 'failed to create word group' });
  } finally {
    client.release();
  }
}

async function removeGroup(req, res) {
  const groupId = parsePositiveInt(req.params.id);
  if (groupId === null) {
    return res.status(400).json({ ok: false, error: 'id must be a positive integer' });
  }

  const client = await getConnection();
  try {
    const deleted = await deleteGroup(client, { groupId });
    if (!deleted) {
      return res.status(404).json({ ok: false, error: 'group not found' });
    }

    return res.json({ ok: true });
  } catch (err) {
    logger.error('removeGroup failed:', err.message);

    return res.status(500).json({ ok: false, error: 'failed to delete word group' });
  } finally {
    client.release();
  }
}

async function postWordToGroup(req, res) {
  const { group_id, word_text } = req.body || {};
  const groupId = parsePositiveInt(group_id);
  if (groupId === null) {
    return res.status(400).json({ ok: false, error: 'group_id must be a positive integer' });
  }
  if (!word_text || typeof word_text !== 'string' || word_text.trim() === '') {
    return res.status(400).json({ ok: false, error: 'word_text is required' });
  }
  if (word_text.trim().length > 255) {
    return res.status(400).json({ ok: false, error: 'word_text must not exceed 255 characters' });
  }

  const client = await getConnection();
  try {
    const groupCheck = await client.query(`SELECT id FROM word_groups WHERE id = $1`, [groupId]);
    if (groupCheck.rowCount === 0) {
      return res.status(404).json({ ok: false, error: 'group not found' });
    }

    const word = await addWordToGroup(client, { groupId, wordText: word_text.trim().toLowerCase() });
    if (!word) {
      return res.status(404).json({ ok: false, error: 'word not found in corpus' });
    }

    return res.status(201).json({ ok: true, word });
  } catch (err) {
    logger.error('postWordToGroup failed:', err.message);

    return res.status(500).json({ ok: false, error: 'failed to add word to group' });
  } finally {
    client.release();
  }
}

async function removeWordFromGroupHandler(req, res) {
  const groupId = parsePositiveInt(req.params.groupId);
  const wordId  = parsePositiveInt(req.params.wordId);

  if (groupId === null || wordId === null) {
    return res.status(400).json({ ok: false, error: 'groupId and wordId must be positive integers' });
  }

  const client = await getConnection();
  try {
    const removed = await removeWordFromGroup(client, { groupId, wordId });
    if (!removed) {
      return res.status(404).json({ ok: false, error: 'word not in group' });
    }

    return res.json({ ok: true });
  } catch (err) {
    logger.error('removeWordFromGroup failed:', err.message);

    return res.status(500).json({ ok: false, error: 'failed to remove word from group' });
  } finally {
    client.release();
  }
}

module.exports = {
  listGroups,
  postGroup,
  removeGroup,
  postWordToGroup,
  removeWordFromGroupHandler,
  fetchGroups,
  createGroup,
  deleteGroup,
  addWordToGroup,
  removeWordFromGroup,
};
