'use strict';

// Keeps each uploaded .txt file on disk, so the system knows where every text
// lives (documents.file_path) and can show the whole text. The database holds
// only the path, never the text itself.

const fs = require('fs/promises');
const path = require('path');

const SERVER_ROOT = path.join(__dirname, '..');
const STORAGE_DIR = path.join(SERVER_ROOT, 'storage', 'documents');

// Characters Windows, macOS or Linux refuse in a file name.
// eslint-disable-next-line no-control-regex
const FORBIDDEN = /[<>:"/\\|?*\u0000-\u001f]/g;

function safeFileName(fileName) {
  const base = path.basename(String(fileName)).replace(FORBIDDEN, '_').trim();
  return base === '' || base === '.' || base === '..' ? 'document.txt' : base;
}

// The path stored in documents.file_path, relative to the server folder,
// e.g. "storage/documents/yesterday.txt". One file name maps to one path, so
// the UNIQUE(file_path) constraint still rejects loading the same file twice.
function storedPathFor(fileName) {
  return path.posix.join('storage', 'documents', safeFileName(fileName));
}

// Only the base name of a stored path is trusted, so a path can never point
// outside the storage folder.
function absolutePathOf(filePath) {
  return path.join(STORAGE_DIR, safeFileName(filePath));
}

async function saveText(filePath, content) {
  await fs.mkdir(STORAGE_DIR, { recursive: true });
  await fs.writeFile(absolutePathOf(filePath), content, 'utf8');
}

// The file's text, or null when it is not on disk (e.g. a text that came from
// an XML import, or one loaded before files were kept).
async function readText(filePath) {
  try {
    return await fs.readFile(absolutePathOf(filePath), 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

async function removeText(filePath) {
  try {
    await fs.unlink(absolutePathOf(filePath));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

module.exports = { storedPathFor, saveText, readText, removeText, STORAGE_DIR };
