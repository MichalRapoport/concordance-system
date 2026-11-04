# Open University Project — Concordance & Text Retrieval System

**Due:** 1 January 2027  
**Partners:** (pair project)  
**Submission email (planning phase):** hilak@openu.ac.il

---

## What We're Building

A full **concordance and text retrieval system** backed by a relational database.

A concordance is an indexed map of every word in a body of text — showing where each word appears, in what context, and with statistics about its usage. Think of it like a search engine for a private library of documents.

---

## Grading Breakdown

| Area | Weight |
|---|---|
| Schema + general impression | 45% |
| UI | 15% |
| All system functions (groups, relations, context, etc.) | 15% |
| Advanced topic | 15% |
| Presentation | 10% |

---

## Definition of Done (DOD)

### Phase A — Planning (submit before implementation)

- [ ] Written system description
- [ ] Entity-Relationship (ER) diagram
- [ ] Full table definitions with SQL constraints
- [ ] UI mockups / wireframes
- [ ] Sample SQL queries the system will use
- [ ] Submit planning doc to hilak@openu.ac.il and wait for approval

### Phase B — Implementation

- [ ] Oracle DB schema created (or alternative approved with instructor)
- [ ] Text file parser — scans `.txt` files, tokenizes words, extracts positions
- [ ] Document loader with metadata entry
- [ ] All features listed below implemented
- [ ] One advanced topic implemented

### Phase C — Submission

- [ ] Written report: schema, workflow, tools used, advanced topic, problems & solutions
- [ ] Demo presentation prepared (slides covering schema, workflow, tools, advanced topic, problems)
- [ ] Demo scheduled with course team

---

## Required Features

### 1. Document Loading
- Load `.txt` files into the system
- Enter structured metadata per document (see Document Types below)
- Full text is **NOT stored** in the DB — only word positions and metadata

### 2. Document Search & Retrieval
- Search documents by structured metadata fields
- Search documents by words appearing in the text

### 3. Word List
- Display all words found in the text
- Filter by specific file(s) or show across entire corpus

### 4. Word Context (KWIC — Key Word in Context)
- Select a word → show surrounding lines (before + after)
- If a word appears multiple times → navigate between occurrences
- Preferably shown in a scrollable window; fallback: link to full text

### 5. Word Index with Positions
- Full index: every word → its position(s) in the text
- **At least 2 position types**, e.g.:
  - Line + Page
  - Sentence + Paragraph
  - (If structured text: Sentence + Paragraph + Chapter / Line + Stanza / etc.)

### 6. Find Word by Position
- Given a position (e.g., line 20, page 12) → return the word at that location

### 7. Word Groups
- User can define named groups (e.g., "Animals", "Verbs", "Place Names")
- Add words to a group by:
  - Direct text entry
  - Selecting words from the word list in the DB
- Multiple groups, each with a name; words can be added at any time

### 8. Linguistic Expressions
- User can define and store multi-word expressions (ordered word sequences)
- Search: find if expression exists in text
- Or: highlight/mark an expression in text → find all other occurrences

### 9. Group Sub-Index
- For a defined word group → generate an index containing only those words
- Export as printable report or file with a user-chosen name
- Example: "Index of place names"

### 10. Statistics
- Character count: per word / sentence / page / chapter / file
- Word count: per sentence / chapter / file
- Word frequency lists (most common words, etc.)

---

## Document Type Choice

We need to choose one document type. The metadata we store depends on this choice.

| Type | Metadata fields |
|---|---|
| Song lyrics | Title, artist, composer(s), performers, album, year |
| Newspaper articles | Newspaper name, date, page, author(s), headline, topic |
| Computer code | Update date, author, version number, language |
| Court rulings | Parties, date, court, judge |
| Medical records | Patient info, date, attending physician |

> **Recommended:** Song lyrics or newspaper articles — easiest to find `.txt` sources online.

---

## Advanced Topic Choice (pick one)

| Option | Description |
|---|---|
| **Performance tuning** | Large dataset, benchmark with/without indexes/optimizations |
| **XML export/import** | Export DB to XML → rebuild DB from XML (backup / migration) |
| **Data mining** | Apriori algorithm — find word pairs that frequently co-occur in same sentence/paragraph |
| **NLP / Morphology** | Root-based search — find inflected forms of a word |

---

## Tech Stack (TBD)

- **DB:** Oracle (default) — or alternative with instructor approval
- **Backend/Parser:** Language of our choice (Python recommended for text processing)
- **UI:** TBD (web app / desktop app)

---

## Resources

- Concordance software reference: http://www.concordancesoftware.co.uk
- Free similar tool: http://www.textworld.com/index.html
- Text sources:
  - http://etext.lib.virginia.edu
  - http://www.ipl.org/
