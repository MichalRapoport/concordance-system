DROP TABLE IF EXISTS expression_words CASCADE;
DROP TABLE IF EXISTS expressions      CASCADE;
DROP TABLE IF EXISTS group_members    CASCADE;
DROP TABLE IF EXISTS word_groups      CASCADE;
DROP TABLE IF EXISTS occurrences      CASCADE;
DROP TABLE IF EXISTS words            CASCADE;
DROP TABLE IF EXISTS documents        CASCADE;

CREATE TABLE documents (
    id               INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    file_name        VARCHAR(255) NOT NULL,
    file_path        VARCHAR(1024) NOT NULL,
    title            VARCHAR(500),
    author           VARCHAR(255),
    composer         VARCHAR(255),
    performer        VARCHAR(255),
    album            VARCHAR(255),
    publication_year INTEGER,
    genre            VARCHAR(100),
    source           VARCHAR(1024),
    upload_date      TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT uq_documents_file_path UNIQUE (file_path),
    CONSTRAINT ck_documents_year CHECK (
        publication_year IS NULL
        OR publication_year BETWEEN 0 AND 2100
    )
);

CREATE TABLE words (
    id              INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    word_text       VARCHAR(255) NOT NULL,
    char_length     INTEGER GENERATED ALWAYS AS (length(word_text)) STORED,
    stem_text       VARCHAR(255),
    frequency_count INTEGER      NOT NULL DEFAULT 0,

    CONSTRAINT uq_words_word_text UNIQUE (word_text),
    CONSTRAINT ck_words_word_text_nonempty CHECK (btrim(word_text) <> ''),
    CONSTRAINT ck_words_frequency CHECK (frequency_count >= 0)
);

CREATE TABLE occurrences (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    doc_id         INTEGER NOT NULL,
    word_id        INTEGER NOT NULL,
    token_order    INTEGER NOT NULL,

    page_num       INTEGER NOT NULL,
    line_num       INTEGER NOT NULL,
    paragraph_num  INTEGER NOT NULL,
    sentence_num   INTEGER NOT NULL,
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
        AND (line_in_stanza IS NULL OR stanza_num IS NOT NULL)
    )
);

CREATE TABLE word_groups (
    id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    group_name  VARCHAR(255) NOT NULL,
    description TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT uq_word_groups_name UNIQUE (group_name),
    CONSTRAINT ck_word_groups_name_nonempty CHECK (btrim(group_name) <> '')
);

CREATE TABLE group_members (
    group_id INTEGER NOT NULL,
    word_id  INTEGER NOT NULL,

    CONSTRAINT pk_group_members PRIMARY KEY (group_id, word_id),
    CONSTRAINT fk_gm_group FOREIGN KEY (group_id) REFERENCES word_groups (id) ON DELETE CASCADE,
    CONSTRAINT fk_gm_word  FOREIGN KEY (word_id)  REFERENCES words (id)       ON DELETE CASCADE
);

CREATE TABLE expressions (
    id              INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    expression_text VARCHAR(1000) NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT uq_expressions_text UNIQUE (expression_text),
    CONSTRAINT ck_expressions_text_nonempty CHECK (btrim(expression_text) <> '')
);

CREATE TABLE expression_words (
    expression_id INTEGER NOT NULL,
    position      INTEGER NOT NULL,
    word_id       INTEGER NOT NULL,

    CONSTRAINT pk_expression_words PRIMARY KEY (expression_id, position),
    CONSTRAINT fk_ew_expr FOREIGN KEY (expression_id) REFERENCES expressions (id) ON DELETE CASCADE,
    CONSTRAINT fk_ew_word FOREIGN KEY (word_id)        REFERENCES words (id)       ON DELETE CASCADE,
    CONSTRAINT ck_ew_position CHECK (position > 0)
);

CREATE INDEX idx_words_word_text ON words (word_text);
CREATE INDEX idx_words_stem_text ON words (stem_text);

CREATE INDEX idx_occ_doc_page_line ON occurrences (doc_id, page_num, line_num);
CREATE INDEX idx_occ_doc_token     ON occurrences (doc_id, token_order);
CREATE INDEX idx_occ_word ON occurrences (word_id);

CREATE INDEX idx_documents_genre  ON documents (genre);
CREATE INDEX idx_documents_author ON documents (author);

CREATE INDEX idx_group_members_word ON group_members (word_id);

CREATE INDEX idx_expression_words_word ON expression_words (word_id);
