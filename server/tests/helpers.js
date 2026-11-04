'use strict';

// Shared harness for the check()-style suites in tests/unit and tests/db.
// Each suite file is still a plain script; `node --test` runs it as one test
// and fails it when the script exits non-zero.

process.env.LOG_LEVEL ??= 'error';

function createChecker() {
  let passed = 0;
  const failures = [];

  function check(condition, description) {
    if (condition) {
      passed++;
      console.log('  PASS', description);
    } else {
      failures.push(description);
      console.log('  FAIL', description);
    }
  }

  function eq(actual, expected, description) {
    const ok = JSON.stringify(actual) === JSON.stringify(expected);
    check(ok, ok ? description : `${description} (expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)})`);
  }

  return { check, eq, summary: () => ({ passed, failures }) };
}

// Runs a suite body, prints the totals and sets the exit code. Suites that touch
// the database pass { db: true } so the pool is closed afterwards.
async function runSuite(name, checker, body, { db = false } = {}) {
  try {
    await body();
  } catch (err) {
    console.error(`${name}: unexpected error`, err);
    process.exitCode = 1;
  } finally {
    if (db) await require('#config/db').closePool();
  }
  const { passed, failures } = checker.summary();
  console.log(`\n${name}: ${passed} passed, ${failures.length} failed`);
  if (failures.length) {
    failures.forEach((failure) => console.log('  -', failure));
    process.exitCode = 1;
  }
}

module.exports = { createChecker, runSuite };
