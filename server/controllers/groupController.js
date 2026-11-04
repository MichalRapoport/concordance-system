'use strict';

const { ValidationError } = require('#utils/errors');
const { parsePositiveInt } = require('#utils/queryParams');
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
  res.json({ ok: true, groups: await groupService.listGroups() });
}

async function createGroup(req, res) {
  const { group_name, description } = req.body || {};
  const groupName = readRequiredString(group_name);
  if (groupName === null) {
    throw new ValidationError(`group_name is required (at most ${MAX_NAME_LENGTH} characters)`);
  }
  const trimmedDescription = typeof description === 'string' ? description.trim() || null : null;
  const group = await groupService.createGroup({ groupName, description: trimmedDescription });
  res.status(201).json({ ok: true, group });
}

async function deleteGroup(req, res) {
  const groupId = parsePositiveInt(req.params.id);
  if (groupId === null) throw new ValidationError('id must be a positive integer');
  await groupService.deleteGroup(groupId);
  res.json({ ok: true });
}

async function addGroupMember(req, res) {
  const { group_id, word_text } = req.body || {};
  const groupId = parsePositiveInt(group_id);
  if (groupId === null) throw new ValidationError('group_id must be a positive integer');

  const rawWord = readRequiredString(word_text);
  // Normalize the same way the tokenizer stored the corpus words.
  const wordText = rawWord === null ? '' : normalizeWord(rawWord);
  if (wordText === '') {
    throw new ValidationError(`word_text is required (at most ${MAX_NAME_LENGTH} characters)`);
  }

  const word = await groupService.addWordToGroup({ groupId, wordText });
  res.status(201).json({ ok: true, word });
}

async function removeGroupMember(req, res) {
  const groupId = parsePositiveInt(req.params.groupId);
  const wordId = parsePositiveInt(req.params.wordId);
  if (groupId === null || wordId === null) {
    throw new ValidationError('groupId and wordId must be positive integers');
  }
  await groupService.removeWordFromGroup({ groupId, wordId });
  res.json({ ok: true });
}

module.exports = { listGroups, createGroup, deleteGroup, addGroupMember, removeGroupMember };
