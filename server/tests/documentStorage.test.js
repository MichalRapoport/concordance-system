'use strict';

const fs = require('fs');
const path = require('path');
const storage = require('../utils/documentStorage');

let passed = 0,
  failed = 0;
function check(condition, description) {
  if (condition) {
    passed++;
    console.log('  PASS', description);
  } else {
    failed++;
    console.log('  FAIL', description);
  }
}

async function run() {
  const name = `storage-test-${Date.now().toString(36)}.txt`;
  const stored = storage.storedPathFor(name);

  check(stored === `storage/documents/${name}`, `the stored path is storage/documents/<name> (got ${stored})`);
  check(
    storage.storedPathFor('../../etc/passwd') === 'storage/documents/passwd',
    'a path in the file name cannot leave the storage folder'
  );
  check(storage.storedPathFor('a:b?.txt') === 'storage/documents/a_b_.txt', 'forbidden characters are replaced');

  await storage.saveText(stored, 'line one\nline two');
  check(fs.existsSync(path.join(storage.STORAGE_DIR, name)), 'saveText writes the file into the storage folder');
  check((await storage.readText(stored)) === 'line one\nline two', 'readText returns the same text');

  await storage.removeText(stored);
  check(!fs.existsSync(path.join(storage.STORAGE_DIR, name)), 'removeText deletes the file');
  check((await storage.readText(stored)) === null, 'readText returns null for a missing file');
  await storage.removeText(stored);
  check(true, 'removing a missing file does not throw');

  console.log(`document storage: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
