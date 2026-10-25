-- ============================================================================
-- Concordance & Text Retrieval System — Database Schema (M1)
-- PostgreSQL 16, normalized to 3NF.
--
-- Design principles (from the course spec):
--   * Raw text is NEVER stored. Only per-document metadata + word positions.
--   * Each document has a unique identifier.
--   * Every word occurrence is tracked with at least two position types:
--       (a) page + line           — physical layout position
--       (b) paragraph + sentence  — logical/structural position
--     For the chosen document type (song lyrics) we also keep an optional
--     structural position: stanza (בית) + line-within-stanza, per the spec's
--     lyrics example. Columns are nullable so non-structured text still works.
--   * Supports: document search, word list/index, KWIC, find-by-position,
--     named word groups, multi-word linguistic expressions, group sub-index,
--     and statistics (char/word counts, frequency lists).
-- ============================================================================

-- Clean slate (safe to re-run during development).
DROP TABLE IF EXISTS expression_words CASCADE;
DROP TABLE IF EXISTS expressions      CASCADE;
DROP TABLE IF EXISTS group_members    CASCADE;
DROP TABLE IF EXISTS word_groups      CASCADE;
DROP TABLE IF EXISTS occurrences      CASCADE;
DROP TABLE IF EXISTS words            CASCADE;
DROP TABLE IF EXISTS documents        CASCADE;

-- ----------------------------------------------------------------------------
-- documents: one row per loaded .txt file + its structured metadata.
-- Metadata fields chosen for the "song lyrics" document type.
-- ----------------------------------------------------------------------------
CREATE TABLE documents (
    id               INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    file_name        VARCHAR(255) NOT NULL,
    file_path        VARCHAR(1024) NOT NULL,
    title            VARCHAR(500),
    author           VARCHAR(255),          -- lyricist / writer
    composer         VARCHAR(255),          -- composer(s)
    performer        VARCHAR(255),          -- performer(s)
    album            VARCHAR(255),
    publication_year INTEGER,
    genre            VARCHAR(100),
    source           VARCHAR(1024),         -- website / publisher
    upload_date      TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT uq_documents_file_path UNIQUE (file_path),
    CONSTRAINT ck_documents_year CHECK (
        publication_year IS NULL
        OR publication_year BETWEEN 0 AND 2100
    )
);

-- ----------------------------------------------------------------------------
-- words: the distinct lexicon across the whole corpus.
-- word_text is the normalized (lowercased, punctuation-stripped) form.
-- frequency_count is a denormalized corpus-wide total maintained by the loader
-- (an intentional, documented denormalization for fast word-list/stat reads;
--  it is always derivable from occurrences).
-- ----------------------------------------------------------------------------
CREATE TABLE words (
    id              INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    word_text       VARCHAR(255) NOT NULL,
    -- Always equals the length of word_text (derived, cannot drift).
    -- Kept as a stored column so character-count statistics read directly.
    char_length     INTEGER GENERATED ALWAYS AS (length(word_text)) STORED,
    stem_text       VARCHAR(255),            -- = word_text for now (no stemming)
    frequency_count INTEGER      NOT NULL DEFAULT 0,

    CONSTRAINT uq_words_word_text UNIQUE (word_text),
    CONSTRAINT ck_words_word_text_nonempty CHECK (btrim(word_text) <> ''),
    CONSTRAINT ck_words_frequency CHECK (frequency_count >= 0)
);

-- ----------------------------------------------------------------------------
-- occurrences: every appearance of a word in a document, with its positions.
-- This is the heart of the concordance. Two mandatory position systems:
--   physical : page_num + line_num
--   logical  : paragraph_num + sentence_num
-- Optional structural (song lyrics): stanza_num + line_in_stanza.
-- token_order gives a global 1-based sequence within the document, which lets
-- us reconstruct context (KWIC) and detect ordered multi-word expressions.
-- ----------------------------------------------------------------------------
CREATE TABLE occurrences (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    doc_id         INTEGER NOT NULL,
    word_id        INTEGER NOT NULL,
    token_order    INTEGER NOT NULL,         -- 1-based position in the document

    -- physical position
    page_num       INTEGER NOT NULL,
    line_num       INTEGER NOT NULL,
    -- logical position
    paragraph_num  INTEGER NOT NULL,
    sentence_num   INTEGER NOT NULL,
    -- optional structural position (song lyrics)
    stanza_num     INTEGER,
    line_in_stanza INTEGER,

    CONSTRAINT fk_occ_doc  FOREIGN KEY (doc_id)  REFERENCES documents (id) ON DELETE CASCADE,
    CONSTRAINT fk_occ_word FOREIGN KEY (word_id) REFERENCES words (id)     ON DELETE CASCADE,
    CONSTRAINT uq_occ_doc_token UNIQUE (doc_id, token_order),
    CONSTRAINT ck_occ_positions CHECK (
        token_order  > 0 AND page_num > 0 AND line_num > 0
        AND paragraph_num > 0 AND sentence_num > 0
    ),
    CONSTRAINT ck_occ_stanza CHECK (
        (stanza_num IS NULL OR stanza_num > 0)
        AND (line_in_stanza IS NULL OR line_in_stanza > 0)
        -- line_in_stanza is meaningless without a stanza
        AND (line_in_stanza IS NULL OR stanza_num IS NOT NULL)
    )
);

-- ----------------------------------------------------------------------------
-- word_groups: user-defined named groups ("Animals", "Verbs", ...).
-- ----------------------------------------------------------------------------
CREATE TABLE word_groups (
    id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    group_name  VARCHAR(255) NOT NULL,
    description TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT uq_word_groups_name UNIQUE (group_name),
    CONSTRAINT ck_word_groups_name_nonempty CHECK (btrim(group_name) <> '')
);

-- ----------------------------------------------------------------------------
-- group_members: N:M junction between word_groups and words.
-- Composite PK prevents the same word being added to a group twice.
-- ----------------------------------------------------------------------------
CREATE TABLE group_members (
    group_id INTEGER NOT NULL,
    word_id  INTEGER NOT NULL,

    CONSTRAINT pk_group_members PRIMARY KEY (group_id, word_id),
    CONSTRAINT fk_gm_group FOREIGN KEY (group_id) REFERENCES word_groups (id) ON DELETE CASCADE,
    CONSTRAINT fk_gm_word  FOREIGN KEY (word_id)  REFERENCES words (id)       ON DELETE CASCADE
);

-- ----------------------------------------------------------------------------
-- expressions: user-defined multi-word linguistic expressions (feature 8).
-- An expression is an ORDERED sequence of words; the ordering lives in
-- expression_words.position.
-- ----------------------------------------------------------------------------
CREATE TABLE expressions (
    id              INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    expression_text VARCHAR(1000) NOT NULL,  -- the phrase as the user typed it
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT uq_expressions_text UNIQUE (expression_text),
    CONSTRAINT ck_expressions_text_nonempty CHECK (btrim(expression_text) <> '')
);

-- ----------------------------------------------------------------------------
-- expression_words: ordered words that make up an expression.
-- position is the 1-based index of the word within the expression.
-- Links to words.id so expressions reference the shared lexicon.
-- ----------------------------------------------------------------------------
CREATE TABLE expression_words (
    expression_id INTEGER NOT NULL,
    position      INTEGER NOT NULL,
    word_id       INTEGER NOT NULL,

    CONSTRAINT pk_expression_words PRIMARY KEY (expression_id, position),
    CONSTRAINT fk_ew_expr FOREIGN KEY (expression_id) REFERENCES expressions (id) ON DELETE CASCADE,
    CONSTRAINT fk_ew_word FOREIGN KEY (word_id)        REFERENCES words (id)       ON DELETE CASCADE,
    CONSTRAINT ck_ew_position CHECK (position > 0)
);

-- ============================================================================
-- Indexes
--   Postgres has no Oracle-style Bitmap index; B-Tree is used throughout,
--   which is the correct general-purpose choice here.
-- ============================================================================

-- Word lookups by text (word list, search-by-word, expression building).
CREATE INDEX idx_words_word_text ON words (word_text);
CREATE INDEX idx_words_stem_text ON words (stem_text);

-- Find-word-by-position and KWIC reconstruction.
CREATE INDEX idx_occ_doc_page_line ON occurrences (doc_id, page_num, line_num);
CREATE INDEX idx_occ_doc_token     ON occurrences (doc_id, token_order);

-- Search/retrieval: all occurrences of a word (joins words -> occurrences).
CREATE INDEX idx_occ_word ON occurrences (word_id);

-- Document search by metadata (genre is the low-cardinality filter from the proposal).
CREATE INDEX idx_documents_genre  ON documents (genre);
CREATE INDEX idx_documents_author ON documents (author);

-- Group sub-index / membership lookups.
CREATE INDEX idx_group_members_word ON group_members (word_id);

-- Expression word lookups (phrase search by contained word).
CREATE INDEX idx_expression_words_word ON expression_words (word_id);
