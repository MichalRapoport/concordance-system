# Sample SQL Queries

One representative parameterized query per feature. All queries target PostgreSQL and use `$N` positional parameters. Each section shows both the corpus-wide and song-scoped variant where the two differ.

---

## Song search

Search songs by any combination of metadata fields (title, author, composer, performer, album), genre, year range, and optionally a word that must appear in the song. Every filter is optional - pass `NULL` (or omit the condition in code) to skip it. Songs that contain the requested word are ranked by match count descending; songs without a word filter are returned in title order.

All filters are optional - pass `NULL` for any parameter to skip that filter. When `$1` (word) is `NULL` the subquery is not joined and all songs are eligible.

```sql
-- $1 = word text (NULL = no word filter)
-- $2–$6 = title, author, composer, performer, album
--         (NULL = skip; caller supplies % wildcards, e.g. '%Beatles%')
-- $7 = genre array (NULL = skip), $8/$9 = year from/to (NULL = skip)
SELECT document.id, document.file_name, document.title, document.author, document.composer,
       document.performer, document.album, document.publication_year, document.genre, document.upload_date,
       coalesce(matches.match_count, 0) AS match_count
  FROM documents document
  LEFT JOIN (
        SELECT o.doc_id, count(*)::int AS match_count
          FROM occurrences o
          JOIN words w ON w.id = o.word_id
         WHERE w.word_text = $1
         GROUP BY o.doc_id
       ) matches ON matches.doc_id = document.id
 WHERE ($1 IS NULL OR matches.doc_id IS NOT NULL)
   AND ($2 IS NULL OR document.title      ILIKE $2)
   AND ($3 IS NULL OR document.author     ILIKE $3)
   AND ($4 IS NULL OR document.composer   ILIKE $4)
   AND ($5 IS NULL OR document.performer  ILIKE $5)
   AND ($6 IS NULL OR document.album      ILIKE $6)
   AND ($7 IS NULL OR document.genre = ANY($7::varchar[]))
   AND ($8 IS NULL OR document.publication_year >= $8)
   AND ($9 IS NULL OR document.publication_year <= $9)
 ORDER BY matches.match_count DESC NULLS LAST, document.title NULLS LAST, document.id
```

---

## Word index

List every distinct word in the corpus with its total frequency, ordered alphabetically. When scoped to one song (`$1`), counts are computed live from occurrences; otherwise the pre-aggregated `word_frequencies` view is used.

```sql
-- Corpus-wide (no parameters)
SELECT freq.word_id, freq.word_text, word.char_length, freq.frequency_count
  FROM word_frequencies freq
  JOIN words word ON word.id = freq.word_id
 WHERE freq.frequency_count > 0
 ORDER BY freq.word_text

-- Scoped to one song ($1 = doc_id)
SELECT word.id AS word_id, word.word_text, word.char_length,
       count(occ.id)::int AS frequency_count
  FROM words word
  JOIN occurrences occ ON occ.word_id = word.id
 WHERE occ.doc_id = $1
 GROUP BY word.id, word.word_text, word.char_length
 ORDER BY word.word_text
```

---

## Word occurrences

Return every occurrence of a word across all songs (or one song), joined with its line and document metadata, ordered by document and position. The song-scoped variant removes the `AND occ.doc_id = $2` clause in code - passing `NULL` for `$2` will not work, as `col = NULL` is always false in SQL.

```sql
-- Corpus-wide ($1 = word text)
SELECT occ.doc_id, document.file_name, document.title,
       occ.token_order, occ.sentence_num,
       line.page_num, line.line_num, line.paragraph_num,
       line.stanza_num, line.line_in_stanza
  FROM words word
  JOIN occurrences occ  ON occ.word_id  = word.id
  JOIN document_lines line ON line.doc_id  = occ.doc_id
                           AND line.line_num = occ.line_num
  JOIN documents document ON document.id  = occ.doc_id
 WHERE word.word_text = $1
 ORDER BY occ.doc_id, occ.token_order

-- Scoped to one song ($1 = word text, $2 = doc_id)
SELECT occ.doc_id, document.file_name, document.title,
       occ.token_order, occ.sentence_num,
       line.page_num, line.line_num, line.paragraph_num,
       line.stanza_num, line.line_in_stanza
  FROM words word
  JOIN occurrences occ  ON occ.word_id  = word.id
  JOIN document_lines line ON line.doc_id  = occ.doc_id
                           AND line.line_num = occ.line_num
  JOIN documents document ON document.id  = occ.doc_id
 WHERE word.word_text = $1
   AND occ.doc_id    = $2
 ORDER BY occ.doc_id, occ.token_order
```

---

## KWIC (Key Word In Context)

Fetch the lines surrounding a single token position within one song, used to display the keyword with its surrounding context lines.

```sql
-- $1 = doc_id, $2 = token_order, $3 = context lines on each side (>= 0)
WITH target AS (
  SELECT line_num
    FROM occurrences
   WHERE doc_id = $1 AND token_order = $2
   LIMIT 1   -- (doc_id, token_order) is unique; LIMIT 1 makes the plan explicit
)
SELECT target.line_num AS target_line,
       line.line_num, occ.token_order, word.word_text
  FROM target
  JOIN document_lines line
    ON line.doc_id = $1
   AND line.line_num BETWEEN target.line_num - $3
                         AND target.line_num + $3
  LEFT JOIN occurrences occ  ON occ.doc_id  = line.doc_id
                             AND occ.line_num = line.line_num
  LEFT JOIN words word ON word.id = occ.word_id
 ORDER BY line.line_num, occ.token_order
```

---

## Phrase search

Find every occurrence of a consecutive multi-word phrase, optionally within one song. Starts from the rarest word in the phrase (the anchor) to minimize the number of candidate rows checked. Words not yet present in the corpus produce zero matches immediately.

```sql
-- $1 = phrase words as text[] (e.g. ARRAY['in','the','rain'])
-- $2 = doc_id filter (NULL = all songs)
-- $3 = page size, $4 = offset
WITH phrase AS (
  -- When a word is absent from the corpus it has no row in word_frequencies,
  -- so f.word_id is NULL and freq is 0. It becomes the anchor, and
  -- JOIN occurrences ON o.word_id = NULL matches nothing → zero results immediately.
  SELECT p.pos::int, p.word_text, f.word_id,
         coalesce(f.frequency_count, 0) AS freq
    FROM unnest($1::text[]) WITH ORDINALITY AS p(word_text, pos)
    LEFT JOIN word_frequencies f
           ON f.word_text = p.word_text AND f.word_text = ANY($1)
),
anchor AS (
  SELECT * FROM phrase ORDER BY freq, pos LIMIT 1
),
matches AS (
  SELECT o.doc_id,
         (o.token_order - a.pos + 1)::int               AS start_token,
         (o.token_order - a.pos + cardinality($1))::int AS end_token
    FROM anchor a
    JOIN occurrences o ON o.word_id = a.word_id
   WHERE ($2::int IS NULL OR o.doc_id = $2)
     AND NOT EXISTS (
           SELECT 1 FROM phrase p
            WHERE p.word_id IS DISTINCT FROM (
                    SELECT x.word_id FROM occurrences x
                     WHERE x.doc_id = o.doc_id
                       AND x.token_order = o.token_order - a.pos + p.pos
                     LIMIT 1)  -- (doc_id, token_order) is UNIQUE; LIMIT 1 makes it explicit
                   ))
)
SELECT doc_id, start_token, end_token
  FROM matches
 ORDER BY doc_id, start_token
 LIMIT $3 OFFSET $4
```

---

## Position lookup

Retrieve every token of one line (addressed by page + line-on-page) with derived position coordinates - word in line, sentence in paragraph, word in sentence - computed on the fly using window functions.

**Parameters:** `$1` = doc_id, `$2` = page number (1-based), `$3` = line number on that page (1-based, must be >= 1; `OFFSET $3 - 1` raises an error for `$3 = 0`).

```sql
WITH scope AS (
  SELECT l.line_num, l.page_num, l.paragraph_num,
         (SELECT count(*)
            FROM document_lines p
           WHERE p.doc_id = $1
             AND p.page_num = l.page_num
             AND p.line_num <= l.line_num)::int AS line_in_page
    FROM document_lines l
   WHERE l.doc_id = $1
     AND l.paragraph_num = (
           SELECT paragraph_num FROM document_lines
            WHERE doc_id = $1 AND page_num = $2
            ORDER BY line_num OFFSET GREATEST(1, $3) - 1 LIMIT 1)
),
positioned AS (
  SELECT o.token_order, o.line_num, w.word_text,
         l.page_num, l.line_in_page, l.paragraph_num,
         ROW_NUMBER() OVER (PARTITION BY o.line_num    ORDER BY o.token_order)::int AS word_in_line,
         DENSE_RANK() OVER (                           ORDER BY o.sentence_num)::int AS sentence_in_paragraph,
         ROW_NUMBER() OVER (PARTITION BY o.sentence_num ORDER BY o.token_order)::int AS word_in_sentence
    FROM scope l
    JOIN occurrences o ON o.doc_id = $1 AND o.line_num = l.line_num
    JOIN words w ON w.id = o.word_id
)
SELECT * FROM positioned
 WHERE page_num = $2 AND line_in_page = $3
 ORDER BY token_order
```

---

## Statistics - corpus summary

Aggregate word count, unique words, character total, and stanza count. Three queries run in parallel (via `Promise.all`) to avoid sequential round-trips. The `avgWordsPerSong` and `avgStanzaLength` averages are derived in the application layer.

```sql
-- === Corpus-wide (no parameters) ===

-- Word stats
SELECT count(occ.id)::bigint                    AS total_words,
       count(DISTINCT occ.word_id)::int         AS unique_words,
       coalesce(sum(w.char_length), 0)::bigint  AS total_chars
  FROM occurrences occ
  JOIN words w ON w.id = occ.word_id

-- Stanza count
SELECT coalesce(sum(distinct_stanzas), 0)::int AS total_stanzas
  FROM (SELECT count(DISTINCT dl.stanza_num) AS distinct_stanzas
          FROM document_lines dl
         GROUP BY dl.doc_id) sub

-- Document count
SELECT count(*)::int AS document_count
  FROM documents

-- === Scoped to one song ($1 = doc_id) ===

-- Word stats
SELECT count(occ.id)::bigint                    AS total_words,
       count(DISTINCT occ.word_id)::int         AS unique_words,
       coalesce(sum(w.char_length), 0)::bigint  AS total_chars
  FROM occurrences occ
  JOIN words w ON w.id = occ.word_id
 WHERE occ.doc_id = $1

-- Stanza count
SELECT coalesce(sum(distinct_stanzas), 0)::int AS total_stanzas
  FROM (SELECT count(DISTINCT dl.stanza_num) AS distinct_stanzas
          FROM document_lines dl
         WHERE dl.doc_id = $1
         GROUP BY dl.doc_id) sub

-- Document count
SELECT count(*)::int AS document_count
  FROM documents
 WHERE id = $1
```

---

## Statistics - top words by frequency

Return the N most frequent words in the corpus or one song, ordered by descending frequency.

```sql
-- Corpus-wide ($limit = result limit, max 100)
SELECT wf.word_text, w.char_length, wf.frequency_count
  FROM word_frequencies wf
  JOIN words w ON w.id = wf.word_id
 WHERE wf.frequency_count > 0
 ORDER BY wf.frequency_count DESC
 LIMIT $1   -- $1 = limit

-- Scoped to one song ($1 = doc_id, $2 = limit)
SELECT w.word_text, w.char_length, count(occ.id)::int AS frequency_count
  FROM occurrences occ
  JOIN words w ON w.id = occ.word_id
 WHERE occ.doc_id = $1
 GROUP BY w.id, w.word_text, w.char_length
 ORDER BY frequency_count DESC
 LIMIT $2
```

---

## Statistics - word-length distribution

Count how many distinct words and total occurrences exist for each character length, used to render the word-length frequency chart.

```sql
-- Corpus-wide (no parameters)
SELECT w.char_length,
       count(DISTINCT w.id)::int         AS word_count,
       sum(wf.frequency_count)::bigint   AS total_occurrences
  FROM words w
  JOIN word_frequencies wf ON wf.word_id = w.id
 WHERE wf.frequency_count > 0
 GROUP BY w.char_length
 ORDER BY w.char_length

-- Scoped to one song ($1 = doc_id)
SELECT w.char_length,
       count(DISTINCT w.id)::int      AS word_count,
       count(occ.id)::bigint          AS total_occurrences
  FROM occurrences occ
  JOIN words w ON w.id = occ.word_id
 WHERE occ.doc_id = $1
 GROUP BY w.char_length
 ORDER BY w.char_length
```

---

## Word groups - list groups with members

Return all named word groups, each with its member words aggregated into a JSON array in one query.

```sql
-- No parameters
SELECT g.id, g.group_name, g.description, g.created_at,
       coalesce(
         json_agg(json_build_object('word_id', w.id, 'word_text', w.word_text)
                  ORDER BY w.word_text)
         FILTER (WHERE w.id IS NOT NULL),
         '[]'
       ) AS words
  FROM word_groups g
  LEFT JOIN group_members gm ON gm.group_id = g.id
  LEFT JOIN words w ON w.id = gm.word_id
 GROUP BY g.id
 ORDER BY g.group_name
```

---

## Word groups - group sub-index

For one group, return each member word with every location it appears across the corpus, ordered alphabetically by word then by document and position.

```sql
-- $1 = group_id
SELECT word.word_text,
       coalesce(
         json_agg(json_build_object(
           'doc_id',         occ.doc_id,
           'file_name',      document.file_name,
           'title',          document.title,
           'page_num',       line.page_num,
           'line_num',       line.line_num,
           'paragraph_num',  line.paragraph_num,
           'stanza_num',     line.stanza_num,
           'line_in_stanza', line.line_in_stanza
         ) ORDER BY occ.doc_id, occ.token_order)
         FILTER (WHERE occ.id IS NOT NULL),
         '[]'
       ) AS occurrences
  FROM group_members member
  JOIN words word          ON word.id  = member.word_id
  LEFT JOIN occurrences occ    ON occ.word_id  = word.id
  LEFT JOIN document_lines line ON line.doc_id  = occ.doc_id
                               AND line.line_num = occ.line_num
  LEFT JOIN documents document ON document.id   = occ.doc_id
 WHERE member.group_id = $1
 GROUP BY word.id, word.word_text
 ORDER BY word.word_text
```

## Transactions log - recent activity

Every write (upload, delete, group change, XML import) and every sign-in and
sign-out adds one row to `transactions_log`. A change and its `success` row
commit together; a rejected change leaves a `failure` row with the error.

```sql
SELECT created_at, user_email, action, entity_type, entity_id, status, details
  FROM transactions_log
 ORDER BY id DESC
 LIMIT 50
```

## Transactions log - activity per user

```sql
SELECT user_email,
       count(*)                                    AS actions,
       count(*) FILTER (WHERE status = 'failure')  AS failures,
       max(created_at)                             AS last_seen
  FROM transactions_log
 GROUP BY user_email
 ORDER BY last_seen DESC
```

## Transactions log - failures in the last day

```sql
SELECT created_at, user_email, action, entity_id, error
  FROM transactions_log
 WHERE status = 'failure'
   AND created_at > now() - interval '1 day'
 ORDER BY created_at DESC
```
