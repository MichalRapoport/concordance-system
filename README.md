# Concordance & Text Retrieval System

A full-stack web application for indexing, analyzing, and querying large text corpora, built for the Open University Database Workshop course (20563).

## Main Goals

- Load `.txt` documents with structured metadata (full text is **not** stored — only word positions and metadata).
- Tokenize text and track word occurrences with dual positioning: **Page/Line** and **Paragraph/Sentence**.
- Provide search and retrieval by metadata and by words appearing in the text.
- Display a full word index with frequencies and Key-Word-In-Context (KWIC) viewing.
- Let users define named word groups and multi-word linguistic expressions.
- Generate exportable group sub-indexes and corpus statistics.
- Advanced topic: **XML export/import** for full database backup and restore.

## Tech Stack

- **Frontend:** React.js (Vite), Axios, Lucide Icons
- **Backend:** Node.js, Express.js. M2 uploads send the file text as JSON (no Multer); Fast-XML-Parser is planned for M11 XML export/import.
- **Database:** PostgreSQL (normalized 3NF schema, B-Tree indexes). Chosen over Oracle as an instructor-approved alternative — the only Oracle XE Docker image is amd64-only and fails under emulation on Apple Silicon (arm64).
- **Tooling:** ESLint (flat config) + Prettier at the repo root; `.editorconfig` and `.nvmrc` (Node 24) for consistency. Run `npm run lint` and `npm run format:check` from the root.

## Project Management

Development is tracked on the project board as prioritized mission issues.

## Authors

Omer Simhi & Michal Rapaport
