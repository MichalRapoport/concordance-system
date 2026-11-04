'use strict';

// Enforces the layer rules, so a shortcut import fails CI instead of slowly
// eroding the structure:
//   routes -> controllers -> services -> repositories
//   middleware, utils and config never import an application layer.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const LAYERS = ['routes', 'controllers', 'services', 'repositories', 'middleware', 'utils', 'config'];

// What each layer may import (besides npm packages and node built-ins).
const ALLOWED = {
  routes: ['controllers', 'middleware'],
  controllers: ['services', 'utils'],
  services: ['repositories', 'config', 'utils'],
  repositories: ['utils'],
  middleware: ['utils'],
  utils: ['utils', 'config'],
  config: ['config', 'utils'],
};

function importsOf(file) {
  const source = fs.readFileSync(file, 'utf8');
  return [...source.matchAll(/require\(\s*['"](#[a-z]+)\//g)].map((match) => match[1].slice(1));
}

for (const layer of LAYERS) {
  test(`${layer}/ only imports from ${ALLOWED[layer].join(', ')}`, () => {
    const dir = path.join(ROOT, layer);
    for (const name of fs.readdirSync(dir).filter((f) => f.endsWith('.js'))) {
      for (const imported of importsOf(path.join(dir, name))) {
        assert.ok(
          ALLOWED[layer].includes(imported),
          `${layer}/${name} imports from ${imported}/, which ${layer}/ must not depend on`
        );
      }
    }
  });
}

test('only config/env.js reads process.env', () => {
  for (const layer of LAYERS) {
    const dir = path.join(ROOT, layer);
    for (const name of fs.readdirSync(dir).filter((f) => f.endsWith('.js'))) {
      if (layer === 'config' && name === 'env.js') continue;
      const source = fs.readFileSync(path.join(dir, name), 'utf8');
      assert.ok(!/process\.env/.test(source), `${layer}/${name} reads process.env directly`);
    }
  }
});
