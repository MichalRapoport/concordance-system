'use strict';

// Reads the request, calls groupService, sends the answer.

const groupService = require('../services/groupService');
const { readId, readRequiredText, readOptionalText } = require('../utils/helpers');
const { sendError } = require('../utils/http');

// GET /api/groups   every group with its words
async function listGroups(req, res) {
  try {
    const groups = await groupService.listGroups();
    return res.json({ ok: true, groups });
  } catch (err) {
    return sendError(res, err, 'fetch the word groups');
  }
}

// POST /api/groups   body: { group_name, description }
async function createGroup(req, res) {
  try {
    const body = req.body || {};
    const groupName = readRequiredText(body, 'group_name');
    const description = readOptionalText(body, 'description');
    const group = await groupService.createGroup(groupName, description);
    return res.status(201).json({ ok: true, group });
  } catch (err) {
    return sendError(res, err, 'create the word group');
  }
}

// PATCH /api/groups/:id   body: { group_name }
async function renameGroup(req, res) {
  try {
    const groupId = readId(req.params, 'id');
    const groupName = readRequiredText(req.body || {}, 'group_name');
    const group = await groupService.renameGroup(groupId, groupName);
    return res.json({ ok: true, group });
  } catch (err) {
    return sendError(res, err, 'rename the word group');
  }
}

// DELETE /api/groups/:id
async function deleteGroup(req, res) {
  try {
    await groupService.deleteGroup(readId(req.params, 'id'));
    return res.json({ ok: true });
  } catch (err) {
    return sendError(res, err, 'delete the word group');
  }
}

// POST /api/groups/members   body: { group_id, word_text }
async function addWord(req, res) {
  try {
    const body = req.body || {};
    const groupId = readId(body, 'group_id');
    const wordText = readRequiredText(body, 'word_text').toLowerCase();
    const word = await groupService.addWord(groupId, wordText);
    return res.status(201).json({ ok: true, word });
  } catch (err) {
    return sendError(res, err, 'add the word to the group');
  }
}

// DELETE /api/groups/members/:groupId/:wordId
async function removeWord(req, res) {
  try {
    const groupId = readId(req.params, 'groupId');
    const wordId = readId(req.params, 'wordId');
    await groupService.removeWord(groupId, wordId);
    return res.json({ ok: true });
  } catch (err) {
    return sendError(res, err, 'remove the word from the group');
  }
}

// GET /api/groups/:id/index   the group's words, each with every place it occurs
async function getGroupIndex(req, res) {
  try {
    const index = await groupService.getGroupIndex(readId(req.params, 'id'));
    return res.json({ ok: true, ...index });
  } catch (err) {
    return sendError(res, err, 'build the group index');
  }
}

module.exports = { listGroups, createGroup, renameGroup, deleteGroup, addWord, removeWord, getGroupIndex };
