'use strict';

const { logger } = require('#utils/logger');
const { parsePositiveInt } = require('#utils/queryParams');
const { PG_ERRORS } = require('#utils/constants');
const { normalizeWord } = require('#utils/textTokenizer');
const groupService = require('#services/groupService');

const MAX_NAME_LENGTH = 255;

// Returns the trimmed string, or null when it is missing, blank or too long.
function readRequiredString(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed !== '' && trimmed.length <= MAX_NAME_LENGTH ? trimmed : null;
}

async function listGroups(req, res) {
  try {
    const groups = await groupService.listGroups();
    return res.json({ ok: true, groups });
  } catch (err) {
    logger.error('listGroups failed:', err.message);
    return res.status(500).json({ ok: false, error: 'failed to fetch word groups' });
  }
}

async function postGroup(req, res) {
  const { group_name, description } = req.body || {};
  const groupName = readRequiredString(group_name);
  if (groupName === null) {
    return res
      .status(400)
      .json({ ok: false, error: `group_name is required (at most ${MAX_NAME_LENGTH} characters)` });
  }

  try {
    const trimmedDescription = typeof description === 'string' ? description.trim() || null : null;
    const group = await groupService.createGroup({ groupName, description: trimmedDescription });
    return res.status(201).json({ ok: true, group });
  } catch (err) {
    if (err.code === PG_ERRORS.UNIQUE_VIOLATION) {
      return res.status(409).json({ ok: false, error: 'a group with that name already exists' });
    }
    logger.error('postGroup failed:', err.message);
    return res.status(500).json({ ok: false, error: 'failed to create word group' });
  }
}

async function removeGroup(req, res) {
  const groupId = parsePositiveInt(req.params.id);
  if (groupId === null) {
    return res.status(400).json({ ok: false, error: 'id must be a positive integer' });
  }

  try {
    const deleted = await groupService.deleteGroup(groupId);
    if (!deleted) {
      return res.status(404).json({ ok: false, error: 'group not found' });
    }
    return res.json({ ok: true });
  } catch (err) {
    logger.error('removeGroup failed:', err.message);
    return res.status(500).json({ ok: false, error: 'failed to delete word group' });
  }
}

async function postWordToGroup(req, res) {
  const { group_id, word_text } = req.body || {};
  const groupId = parsePositiveInt(group_id);
  if (groupId === null) {
    return res.status(400).json({ ok: false, error: 'group_id must be a positive integer' });
  }
  const rawWord = readRequiredString(word_text);
  // Normalize the same way the tokenizer stored the corpus words.
  const wordText = rawWord === null ? '' : normalizeWord(rawWord);
  if (wordText === '') {
    return res
      .status(400)
      .json({ ok: false, error: `word_text is required (at most ${MAX_NAME_LENGTH} characters)` });
  }

  try {
    const result = await groupService.addWordToGroup({ groupId, wordText });
    if (result?.notFound === 'group') {
      return res.status(404).json({ ok: false, error: 'group not found' });
    }
    if (result?.notFound === 'word') {
      return res.status(404).json({ ok: false, error: 'word not found in corpus' });
    }
    return res.status(201).json({ ok: true, word: result.word });
  } catch (err) {
    logger.error('postWordToGroup failed:', err.message);
    return res.status(500).json({ ok: false, error: 'failed to add word to group' });
  }
}

async function removeWordFromGroupHandler(req, res) {
  const groupId = parsePositiveInt(req.params.groupId);
  const wordId = parsePositiveInt(req.params.wordId);

  if (groupId === null || wordId === null) {
    return res.status(400).json({ ok: false, error: 'groupId and wordId must be positive integers' });
  }

  try {
    const removed = await groupService.removeWordFromGroup({ groupId, wordId });
    if (!removed) {
      return res.status(404).json({ ok: false, error: 'word not in group' });
    }
    return res.json({ ok: true });
  } catch (err) {
    logger.error('removeWordFromGroup failed:', err.message);
    return res.status(500).json({ ok: false, error: 'failed to remove word from group' });
  }
}

module.exports = { listGroups, postGroup, removeGroup, postWordToGroup, removeWordFromGroupHandler };
