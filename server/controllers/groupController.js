'use strict';

const { ValidationError } = require('#utils/errors');
const { LIMITS } = require('#utils/constants');
const { requirePositiveInt, requireString } = require('#utils/validation');
const { normalizeWord } = require('#utils/textTokenizer');
const groupService = require('#services/groupService');

async function listGroups(req, res) {
  res.json({ ok: true, groups: await groupService.listGroups() });
}

async function createGroup(req, res) {
  const { group_name, description } = req.body || {};
  const groupName = requireString(group_name, 'group_name', LIMITS.NAME_MAX_LENGTH);
  const trimmedDescription = typeof description === 'string' ? description.trim() || null : null;
  const group = await groupService.createGroup({ groupName, description: trimmedDescription });
  res.status(201).json({ ok: true, group });
}

async function deleteGroup(req, res) {
  await groupService.deleteGroup(requirePositiveInt(req.params.id, 'id'));
  res.json({ ok: true });
}

async function addGroupMember(req, res) {
  const { group_id, word_text } = req.body || {};
  const groupId = requirePositiveInt(group_id, 'group_id');
  // Normalize the same way the tokenizer stored the corpus words.
  const wordText = normalizeWord(requireString(word_text, 'word_text', LIMITS.NAME_MAX_LENGTH));
  if (wordText === '') throw new ValidationError('word_text must contain a letter or digit');

  const word = await groupService.addWordToGroup({ groupId, wordText });
  res.status(201).json({ ok: true, word });
}

async function removeGroupMember(req, res) {
  const groupId = requirePositiveInt(req.params.groupId, 'groupId');
  const wordId = requirePositiveInt(req.params.wordId, 'wordId');
  await groupService.removeWordFromGroup({ groupId, wordId });
  res.json({ ok: true });
}

module.exports = { listGroups, createGroup, deleteGroup, addGroupMember, removeGroupMember };
