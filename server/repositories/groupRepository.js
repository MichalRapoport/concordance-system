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

async function renameGroup(client, { groupId, groupName }) {
  const result = await client.query(
    `UPDATE word_groups SET group_name = $1 WHERE id = $2 RETURNING id, group_name`,
    [groupName, groupId]
  );
  return result.rows[0] ?? null;
}

async function deleteGroup(client, { groupId }) {
  const result = await client.query(
    'DELETE FROM word_groups WHERE id = $1 RETURNING id',
    [groupId]
  );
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

// The sub-index of one group: its words, alphabetically, each with every place
// it occurs (text, page, line, paragraph or stanza). A word that never occurs
// is still listed, with no occurrences. Returns null when the group does not exist.
async function fetchGroupIndex(client, { groupId }) {
  const groupResult = await client.query(
    'SELECT id, group_name, description FROM word_groups WHERE id = $1',
    [groupId]
  );
  if (groupResult.rowCount === 0) return null;

  const wordsResult = await client.query(
    `SELECT word.word_text,
            coalesce(
              json_agg(json_build_object(
                'doc_id', occ.doc_id,
                'file_name', doc.file_name,
                'title', doc.title,
                'page_num', line.page_num,
                'line_num', line.line_num,
                'paragraph_num', line.paragraph_num,
                'stanza_num', line.stanza_num,
                'line_in_stanza', line.line_in_stanza
              ) ORDER BY occ.doc_id, occ.token_order)
              FILTER (WHERE occ.id IS NOT NULL),
              '[]'
            ) AS occurrences
       FROM group_members member
       JOIN words word ON word.id = member.word_id
       LEFT JOIN occurrences occ ON occ.word_id = word.id
       LEFT JOIN document_lines line ON line.doc_id = occ.doc_id AND line.line_num = occ.line_num
       LEFT JOIN documents doc ON doc.id = occ.doc_id
      WHERE member.group_id = $1
      GROUP BY word.id, word.word_text
      ORDER BY word.word_text`,
    [groupId]
  );

  return { group: groupResult.rows[0], words: wordsResult.rows };
}

module.exports = { fetchGroups, createGroup, renameGroup, deleteGroup, addWordToGroup, removeWordFromGroup, fetchGroupIndex };
