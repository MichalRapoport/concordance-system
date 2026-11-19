# Sample SQL Queries

One representative parameterized query per feature. All queries target PostgreSQL and use `$N` positional parameters.

---

## Song search

Search songs by any combination of metadata fields (title, author, composer, performer, album), genre, year range, and optionally a word that must appear in the song. Songs that contain the requested word are ranked by match count descending.

```sql
SELECT d.id, d.file_name, d.title, d.author, d.composer,
       d.performer, d.album, d.publication_year, d.genre, d.upload_date,
       matches.match_count
  FROM documents d
  JOIN (SELECT o.doc_id, count(*)::int AS match_count
          FROM occurrences o
          JOIN words w ON w.id = o.word_id
         WHERE w.word_text = $1          -- word to search for
         GROUP BY o.doc_id) matches
    ON matches.doc_id = d.id
 WHERE d.author ILIKE $2                 -- partial author match (e.g. '%Beatles%')
   AND d.publication_year >= $3         -- year range start
   AND d.publication_year <= $4         -- year range end
   AND d.genre = ANY($5::varchar[])     -- one of the selected genres
 ORDER BY matches.match_count DESC, d.title NULLS LAST, d.id
```

---

## Word index

List every distinct word in the corpus with its total frequency, ordered alphabetically. When scoped to one song (`$1`), counts are computed live from occurrences; otherwise the pre-aggregated `word_frequencies` view is used.

```sql
-- Corpus-wide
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

Return every occurrence of a word across all songs (or one song), joined with its line and document metadata, ordered by document and position.

```sql
SELECT occ.doc_id, doc.file_name, doc.title,
       occ.token_order, occ.sentence_num,
       line.page_num, line.line_num, line.paragraph_num,
       line.stanza_num, line.line_in_stanza
  FROM words word
  JOIN occurrences occ  ON occ.word_id  = word.id
  JOIN document_lines line ON line.doc_id = occ.doc_id
                           AND line.line_num = occ.line_num
  JOIN documents doc  ON doc.id  = occ.doc_id
 WHERE word.word_text = $1   -- exact word (e.g. 'love')
   AND occ.doc_id    = $2   -- omit this clause for corpus-wide results
 ORDER BY occ.doc_id, occ.token_order
```

---

## KWIC (Key Word In Context)

Fetch the lines surrounding a single token position within one song, used to display the keyword with its surrounding context lines.

```sql
WITH target AS (
  SELECT line_num
    FROM occurrences
   WHERE doc_id = $1 AND token_order = $2   -- $1 = doc_id, $2 = token_order
)
SELECT target.line_num AS target_line,
       line.line_num, occ.token_order, word.word_text
  FROM target
  JOIN document_lines line
    ON line.doc_id = $1
   AND line.line_num BETWEEN target.line_num - $3   -- $3 = context lines on each side
                         AND target.line_num + $3
  LEFT JOIN occurrences occ  ON occ.doc_id  = line.doc_id
                             AND occ.line_num = line.line_num
  LEFT JOIN words word ON word.id = occ.word_id
 ORDER BY line.line_num, occ.token_order
```

---

## Phrase search

Find every occurrence of a consecutive multi-word phrase, optionally within one song. Starts from the rarest word in the phrase (the anchor) to minimize the number of candidate rows checked.

```sql
WITH phrase AS (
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
         (o.token_order - a.pos + 1)::int                    AS start_token,
         (o.token_order - a.pos + cardinality($1))::int      AS end_token
    FROM anchor a
    JOIN occurrences o ON o.word_id = a.word_id
   WHERE ($2::int IS NULL OR o.doc_id = $2)   -- $2 = doc_id filter (NULL = all songs)
     AND NOT EXISTS (
           SELECT 1 FROM phrase p
            WHERE p.word_id IS DISTINCT FROM (
                    SELECT x.word_id FROM occurrences x
                     WHERE x.doc_id = o.doc_id
                       AND x.token_order = o.token_order - a.pos + p.pos))
)
SELECT doc_id, start_token, end_token
  FROM matches
 ORDER BY doc_id, start_token
 LIMIT $3 OFFSET $4   -- $3 = page size, $4 = offset
```

`$1` = phrase words as a text array (e.g. `ARRAY['in', 'the', 'rain']`), `$2` = optional doc_id, `$3`/`$4` = pagination.

---

## Position lookup

Retrieve every token of one line (addressed by page + line-on-page) with derived position coordinates — word in line, sentence in paragraph, word in sentence — computed on the fly using window functions.

```sql
WITH scope AS (
  SELECT l.line_num, l.page_num, l.paragraph_num,
         (SELECT count(*)
            FROM document_lines p
           WHERE p.doc_id = $1
             AND p.page_num = l.page_num
             AND p.line_num <= l.line_num)::int AS line_in_page
    FROM document_lines l
   WHERE l.doc_id = $1   -- $1 = doc_id
     AND l.paragraph_num = (
           SELECT paragraph_num FROM document_lines
            WHERE doc_id = $1 AND page_num = $2   -- $2 = page number
            ORDER BY line_num OFFSET $3 - 1 LIMIT 1)  -- $3 = line on that page
),
positioned AS (
  SELECT o.token_order, o.line_num, w.word_text,
         l.page_num, l.line_in_page, l.paragraph_num,
         ROW_NUMBER()   OVER (PARTITION BY o.line_num   ORDER BY o.token_order)::int AS word_in_line,
         DENSE_RANK()   OVER (                          ORDER BY o.sentence_num)::int AS sentence_in_paragraph,
         ROW_NUMBER()   OVER (PARTITION BY o.sentence_num ORDER BY o.token_order)::int AS word_in_sentence
    FROM scope l
    JOIN occurrences o ON o.doc_id = $1 AND o.line_num = l.line_num
    JOIN words w ON w.id = o.word_id
)
SELECT * FROM positioned
 WHERE page_num = $2 AND line_in_page = $3
 ORDER BY token_order
```

---

## Statistics — corpus summary

Aggregate word count, unique words, character total, and stanza count for the whole corpus or one song in a single round-trip using `Promise.all` over three parallel queries. The `avgWordsPerSong` and `avgStanzaLength` averages are derived in the application layer.

```sql
-- Word stats ($1 = doc_id; omit WHERE clause for corpus-wide)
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

## Statistics — top words by frequency

Return the N most frequent words in the corpus or one song, ordered by descending frequency.

```sql
-- Corpus-wide (uses pre-aggregated view for performance)
SELECT wf.word_text, w.char_length, wf.frequency_count
  FROM word_frequencies wf
  JOIN words w ON w.id = wf.word_id
 WHERE wf.frequency_count > 0
 ORDER BY wf.frequency_count DESC
 LIMIT $1   -- $1 = result limit (max 100)

-- Scoped to one song
SELECT w.word_text, w.char_length, count(occ.id)::int AS frequency_count
  FROM occurrences occ
  JOIN words w ON w.id = occ.word_id
 WHERE occ.doc_id = $1   -- $1 = doc_id
 GROUP BY w.id, w.word_text, w.char_length
 ORDER BY frequency_count DESC
 LIMIT $2   -- $2 = result limit
```

---

## Statistics — word-length distribution

Count how many distinct words and total occurrences exist for each character length, used to render the word-length frequency chart.

```sql
-- Corpus-wide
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

## Word groups — list groups with members

Return all named word groups, each with its member words aggregated into a JSON array in one query.

```sql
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

## Word groups — group sub-index

For one group, return each member word with every location it appears across the corpus, ordered alphabetically by word then by document and position.

```sql
SELECT word.word_text,
       coalesce(
         json_agg(json_build_object(
           'doc_id',        occ.doc_id,
           'file_name',     doc.file_name,
           'title',         doc.title,
           'page_num',      line.page_num,
           'line_num',      line.line_num,
           'paragraph_num', line.paragraph_num,
           'stanza_num',    line.stanza_num,
           'line_in_stanza',line.line_in_stanza
         ) ORDER BY occ.doc_id, occ.token_order)
         FILTER (WHERE occ.id IS NOT NULL),
         '[]'
       ) AS occurrences
  FROM group_members member
  JOIN words word        ON word.id  = member.word_id
  LEFT JOIN occurrences occ  ON occ.word_id  = word.id
  LEFT JOIN document_lines line ON line.doc_id = occ.doc_id
                                AND line.line_num = occ.line_num
  LEFT JOIN documents doc    ON doc.id   = occ.doc_id
 WHERE member.group_id = $1   -- $1 = group_id
 GROUP BY word.id, word.word_text
 ORDER BY word.word_text
```
