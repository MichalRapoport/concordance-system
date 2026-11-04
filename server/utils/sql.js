'use strict';

// Escapes LIKE/ILIKE wildcards so user text matches literally (default escape char is \).
function escapeLikePattern(text) {
  return text.replace(/[\\%_]/g, '\\$&');
}

// Collects positional parameters while building a query: `WHERE x = ${param(v)}`.
function createParams() {
  const values = [];
  const param = (value) => {
    values.push(value);
    return `$${values.length}`;
  };
  return { values, param };
}

module.exports = { escapeLikePattern, createParams };
