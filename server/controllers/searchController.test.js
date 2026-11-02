'use strict';

// Integration test for document search against a live Postgres.
// Runs inside a single transaction that is always rolled back, so it leaves
// no rows behind (mirrors documentController.test.js).
const { getConnection, closePool } = require('#config/db');
const { loadDocument } = require('#controllers/documentController');
const {
  parseSearchFilters,
  buildSearchQuery,
  findDocuments,
  getSearchFacets,
} = require('#controllers/searchController');
const { ValidationError } = require('#utils/errors');

let passed = 0,
  failed = 0;
const failures = [];
function check(condition, description) {
  if (condition) {
    passed++;
    console.log('  PASS', description);
  } else {
    failed++;
    console.log('  FAIL', description);
    failures.push(description);
  }
}

function expectValidationError(runParse, description) {
  let error = null;
  try {
    runParse();
  } catch (err) {
    error = err;
  }
  check(error instanceof ValidationError, description);
}

// A per-run tag keeps fixture metadata and words unique, so assertions are
// not affected by documents already in the database.
const tag = `sr${Date.now().toString(36)}`;
const tagWord = `${tag}word`;
const rockGenre = `${tag}-rock`;
const popGenre = `${tag}-pop`;

const sameIds = (actual, expected) => JSON.stringify(actual) === JSON.stringify(expected);

function testFilterParsing() {
  const blank = parseSearchFilters({ title: '   ', genre: ['', ' '], word: '' });
  check(
    blank.title === null && blank.genres.length === 0 && blank.word === null,
    'blank filters are ignored'
  );

  const parsed = parseSearchFilters({ word: 'Hello,', yearFrom: '1990', genre: 'pop' });
  check(parsed.word === 'hello', 'word is normalized like the tokenizer');
  check(parsed.yearFrom === 1990, 'yearFrom is coerced to an integer');
  check(sameIds(parsed.genres, ['pop']), 'a single genre becomes a one-item list');

  expectValidationError(() => parseSearchFilters({ yearFrom: 'abc' }), 'non-integer yearFrom');
  expectValidationError(
    () => parseSearchFilters({ yearFrom: '2010', yearTo: '2000' }),
    'yearFrom greater than yearTo'
  );
  expectValidationError(() => parseSearchFilters({ word: 'two words' }), 'multi-word search');
  expectValidationError(() => parseSearchFilters({ word: '!!!' }), 'word without letters');
  expectValidationError(() => parseSearchFilters({ title: ['a', 'b'] }), 'repeated scalar filter');

  const { text, values } = buildSearchQuery(parseSearchFilters({ title: "x'; DROP TABLE words" }));
  check(
    !text.includes('DROP') && values[0] === "%x'; DROP TABLE words%",
    'user input is passed as a parameter, never inlined into SQL'
  );
}

async function run() {
  testFilterParsing();

  const client = await getConnection();
  await client.query('BEGIN');
  try {
    const load = async (name, content, metadata) =>
      (
        await loadDocument(client, {
          fileName: `${tag}-${name}.txt`,
          filePath: `/corpus/${tag}-${name}.txt`,
          content,
          metadata,
        })
      ).doc_id;

    const morning = await load('morning', `${tagWord} rises\n${tagWord} again, sun`, {
      title: `${tag} Morning Song`,
      author: `${tag}-alice`,
      genre: rockGenre,
      publication_year: 1990,
    });
    const night = await load('night', `the ${tagWord} sleeps`, {
      title: `${tag} Night Song`,
      author: `${tag}-bob`,
      genre: popGenre,
      publication_year: 2005,
    });
    const silent = await load('silent', 'nothing to see here', {
      title: `${tag} Silent_Track 100%`,
      author: `${tag}-alice`,
      genre: popGenre,
      publication_year: 2015,
    });

    const search = async (params) => findDocuments(parseSearchFilters(params), client);
    const searchIds = async (params) => (await search(params)).map((row) => row.id);

    // Metadata filters.
    check(
      sameIds(await searchIds({ title: tag.toUpperCase() }), [morning, night, silent]),
      'title filter is a case-insensitive substring match, ordered by title'
    );
    check(
      sameIds(await searchIds({ author: `${tag}-ALICE` }), [morning, silent]),
      'author filter matches only that author'
    );
    check(
      sameIds(await searchIds({ genre: popGenre }), [night, silent]),
      'single genre filter is an exact match'
    );
    check(
      sameIds(await searchIds({ genre: [rockGenre, popGenre] }), [morning, night, silent]),
      'multiple genres are OR-ed together'
    );
    check(
      sameIds(await searchIds({ title: tag, yearFrom: '2000' }), [night, silent]),
      'yearFrom is an inclusive lower bound'
    );
    check(
      sameIds(await searchIds({ title: tag, yearFrom: '2005', yearTo: '2005' }), [night]),
      'yearFrom/yearTo range is inclusive on both ends'
    );
    check(
      sameIds(await searchIds({ title: `${tag} Morning_Song` }), []),
      'LIKE wildcard "_" in input is matched literally'
    );
    check(
      sameIds(await searchIds({ title: '100%', author: tag }), [silent]),
      'LIKE wildcard "%" in input is matched literally'
    );

    // Word filter.
    const wordResults = await search({ word: `${tagWord.toUpperCase()},` });
    check(
      sameIds(
        wordResults.map((row) => row.id),
        [morning, night]
      ),
      'word filter returns only documents containing the word, most matches first'
    );
    check(
      sameIds(
        wordResults.map((row) => row.match_count),
        [2, 1]
      ),
      'word filter reports per-document match_count'
    );
    check(
      sameIds(await searchIds({ word: tagWord, author: `${tag}-alice` }), [morning]),
      'word and metadata filters combine with AND'
    );
    check(
      sameIds(await searchIds({ word: `${tag}absent` }), []),
      'unknown word returns no documents'
    );

    const unfiltered = await search({});
    const unfilteredIds = new Set(unfiltered.map((row) => row.id));
    check(
      [morning, night, silent].every((id) => unfilteredIds.has(id)),
      'no filters returns every document'
    );
    check(
      unfiltered.every((row) => row.match_count === null),
      'match_count is null when no word is searched'
    );

    // Facets.
    const facets = await getSearchFacets(client);
    check(
      facets.genres.includes(rockGenre) && facets.genres.includes(popGenre),
      'facets list every distinct genre'
    );
    check(
      [`${tag} Morning Song`, `${tag} Night Song`].every((title) => facets.title.includes(title)),
      'facets list every distinct title'
    );
    check(
      facets.author.filter((author) => author === `${tag}-alice`).length === 1,
      'facets list each author once'
    );
    check(
      facets.years.min <= 1990 && facets.years.max >= 2015,
      `facets year range covers fixtures (got ${facets.years.min}..${facets.years.max})`
    );

    console.log(`\nRESULT: ${passed} passed, ${failed} failed`);
    if (failures.length) {
      console.log('\nFAILURES:');
      failures.forEach((f) => console.log('  -', f));
    }
  } finally {
    await client.query('ROLLBACK');
    client.release();
  }
}

run()
  .then(() => closePool())
  .then(() => process.exit(failed ? 1 : 0))
  .catch(async (err) => {
    console.error('ERROR', err.message);
    await closePool();
    process.exit(1);
  });
