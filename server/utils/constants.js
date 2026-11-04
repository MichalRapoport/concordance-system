'use strict';

const PG_ERRORS = {
  UNIQUE_VIOLATION: '23505',
  NOT_NULL_VIOLATION: '23502',
  FOREIGN_KEY_VIOLATION: '23503',
  CHECK_VIOLATION: '23514',
  STRING_TOO_LONG: '22001',
  GENERATED_COLUMN: '428C9',
};

// Must match the VARCHAR sizes and CHECKs in db/schema.sql.
const LIMITS = Object.freeze({
  NAME_MAX_LENGTH: 255, // word_groups.group_name, words.word_text
  WORD_QUERY_MAX_LENGTH: 200,
  PUBLICATION_YEAR_MIN: 0, // chk_documents_publication_year; the max is the current year
});

const PAGINATION = Object.freeze({
  MAX_LIMIT: 500,
});

const KWIC = Object.freeze({
  DEFAULT_CONTEXT: 2,
  MAX_CONTEXT: 10,
});

// Document columns the search filters match with a case-insensitive substring.
const TEXT_FILTER_COLUMNS = Object.freeze(['title', 'author', 'composer', 'performer', 'album']);

module.exports = { PG_ERRORS, LIMITS, PAGINATION, KWIC, TEXT_FILTER_COLUMNS };
