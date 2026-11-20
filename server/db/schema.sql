CREATE TABLE IF NOT EXISTS documents (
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
    CONSTRAINT chk_documents_publication_year CHECK (
        publication_year IS NULL
        OR (publication_year >= 0 AND publication_year <= EXTRACT(YEAR FROM now()))
    )
);

CREATE TABLE IF NOT EXISTS words (
    id              INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    word_text       VARCHAR(255) NOT NULL,
    char_length     INTEGER GENERATED ALWAYS AS (length(word_text)) STORED,
    stem_text       VARCHAR(255),

    CONSTRAINT uq_words_word_text UNIQUE (word_text),
    CONSTRAINT chk_words_word_text_not_empty CHECK (btrim(word_text) <> ''),
    CONSTRAINT chk_words_word_text_lowercase CHECK (word_text = lower(word_text))
);

CREATE TABLE IF NOT EXISTS document_lines (
    doc_id         INTEGER NOT NULL,
    line_num       INTEGER NOT NULL,
    page_num       INTEGER NOT NULL,
    paragraph_num  INTEGER NOT NULL,
    stanza_num     INTEGER,
    line_in_stanza INTEGER,

    CONSTRAINT pk_document_lines PRIMARY KEY (doc_id, line_num),
    CONSTRAINT fk_document_lines_document FOREIGN KEY (doc_id) REFERENCES documents (id) ON DELETE CASCADE,
    CONSTRAINT chk_document_lines_positive_numbers CHECK (line_num > 0 AND page_num > 0 AND paragraph_num > 0),
    CONSTRAINT chk_document_lines_stanza CHECK (
        (stanza_num IS NULL OR stanza_num > 0)
        AND (line_in_stanza IS NULL OR line_in_stanza > 0)
        AND (line_in_stanza IS NULL OR stanza_num IS NOT NULL)
    )
);

CREATE TABLE IF NOT EXISTS occurrences (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    doc_id       INTEGER NOT NULL,
    word_id      INTEGER NOT NULL,
    token_order  INTEGER NOT NULL,

    line_num     INTEGER NOT NULL,
    sentence_num INTEGER NOT NULL,

    CONSTRAINT fk_occurrences_line FOREIGN KEY (doc_id, line_num) REFERENCES document_lines (doc_id, line_num) ON DELETE CASCADE,
    CONSTRAINT fk_occurrences_word FOREIGN KEY (word_id) REFERENCES words (id) ON DELETE RESTRICT,
    CONSTRAINT uq_occurrences_doc_token_order UNIQUE (doc_id, token_order),
    CONSTRAINT chk_occurrences_positive_numbers CHECK (token_order > 0 AND line_num > 0 AND sentence_num > 0)
);

CREATE TABLE IF NOT EXISTS word_groups (
    id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    group_name  VARCHAR(255) NOT NULL,
    description TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT uq_word_groups_group_name UNIQUE (group_name),
    CONSTRAINT chk_word_groups_group_name_not_empty CHECK (btrim(group_name) <> '')
);

CREATE TABLE IF NOT EXISTS group_members (
    group_id INTEGER NOT NULL,
    word_id  INTEGER NOT NULL,

    CONSTRAINT pk_group_members PRIMARY KEY (group_id, word_id),
    CONSTRAINT fk_group_members_group FOREIGN KEY (group_id) REFERENCES word_groups (id) ON DELETE CASCADE,
    CONSTRAINT fk_group_members_word  FOREIGN KEY (word_id)  REFERENCES words (id)       ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS expressions (
    id              INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    expression_text VARCHAR(1000) NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT uq_expressions_text UNIQUE (expression_text),
    CONSTRAINT chk_expressions_text_not_empty CHECK (btrim(expression_text) <> ''),
    CONSTRAINT chk_expressions_text_lowercase CHECK (expression_text = lower(expression_text))
);

CREATE TABLE IF NOT EXISTS expression_words (
    expression_id INTEGER NOT NULL,
    position      INTEGER NOT NULL,
    word_id       INTEGER NOT NULL,

    CONSTRAINT pk_expression_words PRIMARY KEY (expression_id, position),
    CONSTRAINT fk_expression_words_expression FOREIGN KEY (expression_id) REFERENCES expressions (id) ON DELETE CASCADE,
    CONSTRAINT fk_expression_words_word       FOREIGN KEY (word_id)       REFERENCES words (id)       ON DELETE RESTRICT,
    CONSTRAINT chk_expression_words_position_positive CHECK (position > 0)
);

-- One row per user action (upload, delete, rename, import, sign-in, ...).
-- No foreign keys, so the history outlives the rows it mentions. Not part of
-- the XML backup, so an import never wipes it.
CREATE TABLE IF NOT EXISTS transactions_log (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id     TEXT,
    user_email  TEXT,
    action      TEXT        NOT NULL,
    entity_type TEXT,
    entity_id   INTEGER,
    details     JSONB       NOT NULL DEFAULT '{}',
    status      TEXT        NOT NULL CHECK (status IN ('success', 'failure')),
    error       TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_words_word_text ON words (word_text varchar_pattern_ops);
CREATE INDEX IF NOT EXISTS idx_words_stem_text ON words (stem_text);

CREATE INDEX IF NOT EXISTS idx_document_lines_page ON document_lines (doc_id, page_num, line_num);
CREATE INDEX IF NOT EXISTS idx_document_lines_paragraph ON document_lines (doc_id, paragraph_num, line_num);

CREATE INDEX IF NOT EXISTS idx_occurrences_doc_line ON occurrences (doc_id, line_num);
CREATE INDEX IF NOT EXISTS idx_occurrences_word ON occurrences (word_id);

CREATE INDEX IF NOT EXISTS idx_documents_genre  ON documents (genre);
CREATE INDEX IF NOT EXISTS idx_documents_author ON documents (author);

CREATE INDEX IF NOT EXISTS idx_group_members_word ON group_members (word_id);

CREATE INDEX IF NOT EXISTS idx_expression_words_word ON expression_words (word_id);

CREATE INDEX IF NOT EXISTS idx_transactions_log_created ON transactions_log (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_log_user    ON transactions_log (user_email, created_at DESC);

CREATE OR REPLACE VIEW word_frequencies AS
SELECT w.id AS word_id, w.word_text, count(o.id)::int AS frequency_count
  FROM words w
  LEFT JOIN occurrences o ON o.word_id = w.id
 GROUP BY w.id, w.word_text;

CREATE OR REPLACE FUNCTION sync_expression_text() RETURNS trigger AS $$
DECLARE
    target_id INTEGER := COALESCE(NEW.expression_id, OLD.expression_id);
    rebuilt   TEXT;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM expressions WHERE id = target_id) THEN
        RETURN NULL;
    END IF;

    SELECT string_agg(w.word_text, ' ' ORDER BY ew.position)
      INTO rebuilt
      FROM expression_words ew
      JOIN words w ON w.id = ew.word_id
     WHERE ew.expression_id = target_id;

    UPDATE expressions
       SET expression_text = COALESCE(rebuilt, expression_text)
     WHERE id = target_id;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER trg_sync_expression_text
AFTER INSERT OR UPDATE OR DELETE ON expression_words
FOR EACH ROW EXECUTE FUNCTION sync_expression_text();
