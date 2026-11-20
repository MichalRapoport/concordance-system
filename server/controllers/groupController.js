'use strict';

const { logger } = require('#utils/logger');
const { parsePositiveInt } = require('#utils/queryParams');
const { PG_ERRORS } = require('#utils/constants');
const { badRequest, sendError } = require('#utils/http');
const { NotFoundError } = require('#utils/errors');
const groupService = require('#services/groupService');
const { actorFrom } = require('#middleware/auth');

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

  if (!group_name || typeof group_name !== 'string' || group_name.trim() === '') {
    return res.status(400).json({ ok: false, error: 'group_name is required' });
  }
  if (group_name.trim().length > 255) {
    return res.status(400).json({ ok: false, error: 'group_name must not exceed 255 characters' });
  }

  try {
    const trimmedDescription = typeof description === 'string' ? description.trim() || null : null;
    const group = await groupService.createGroup({
      groupName: group_name.trim(),
      description: trimmedDescription,
      actor: actorFrom(req),
    });
    return res.status(201).json({ ok: true, group });
  } catch (err) {
    if (err.code === PG_ERRORS.UNIQUE_VIOLATION) {
      return res.status(409).json({ ok: false, error: 'a group with that name already exists' });
    }
    logger.error('postGroup failed:', err.message);
    return res.status(500).json({ ok: false, error: 'failed to create word group' });
  }
}

async function patchGroup(req, res) {
  const groupId = parsePositiveInt(req.params.id);
  if (groupId === null) {
    return res.status(400).json({ ok: false, error: 'id must be a positive integer' });
  }

  const { group_name } = req.body || {};
  if (!group_name || typeof group_name !== 'string' || group_name.trim() === '') {
    return res.status(400).json({ ok: false, error: 'group_name is required' });
  }
  if (group_name.trim().length > 255) {
    return res.status(400).json({ ok: false, error: 'group_name must not exceed 255 characters' });
  }

  try {
    const group = await groupService.renameGroup({ groupId, groupName: group_name.trim(), actor: actorFrom(req) });
    if (!group) {
      return res.status(404).json({ ok: false, error: 'group not found' });
    }
    return res.json({ ok: true, group });
  } catch (err) {
    if (err.code === PG_ERRORS.UNIQUE_VIOLATION) {
      return res.status(409).json({ ok: false, error: 'a group with that name already exists' });
    }
    logger.error('patchGroup failed:', err.message);
    return res.status(500).json({ ok: false, error: 'failed to rename word group' });
  }
}

async function removeGroup(req, res) {
  const groupId = parsePositiveInt(req.params.id);
  if (groupId === null) {
    return res.status(400).json({ ok: false, error: 'id must be a positive integer' });
  }

  try {
    const deleted = await groupService.deleteGroup(groupId, actorFrom(req));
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
  if (!word_text || typeof word_text !== 'string' || word_text.trim() === '') {
    return res.status(400).json({ ok: false, error: 'word_text is required' });
  }
  if (word_text.trim().length > 255) {
    return res.status(400).json({ ok: false, error: 'word_text must not exceed 255 characters' });
  }

  try {
    const result = await groupService.addWordToGroup({
      groupId,
      wordText: word_text.trim().toLowerCase(),
      actor: actorFrom(req),
    });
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
    const removed = await groupService.removeWordFromGroup({ groupId, wordId, actor: actorFrom(req) });
    if (!removed) {
      return res.status(404).json({ ok: false, error: 'word not in group' });
    }
    return res.json({ ok: true });
  } catch (err) {
    logger.error('removeWordFromGroup failed:', err.message);
    return res.status(500).json({ ok: false, error: 'failed to remove word from group' });
  }
}

// GET /api/groups/:id/index
async function getGroupIndex(req, res) {
  const groupId = parsePositiveInt(req.params.id);
  if (groupId === null) return badRequest(res, 'id must be a positive integer', 'id');

  try {
    const index = await groupService.getGroupIndex(groupId);
    if (!index) throw new NotFoundError('group not found', 'id');
    return res.json({ ok: true, ...index });
  } catch (err) {
    return sendError(res, err, 'build group index');
  }
}

module.exports = {
  listGroups,
  postGroup,
  patchGroup,
  removeGroup,
  postWordToGroup,
  removeWordFromGroupHandler,
  getGroupIndex,
};
