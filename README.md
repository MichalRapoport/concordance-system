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
- **Backend:** Node.js, Express.js. Document uploads send the file text as JSON.
- **Database:** PostgreSQL (normalized 3NF schema, B-Tree indexes). Chosen over Oracle as an instructor-approved alternative — the only Oracle XE Docker image is amd64-only and fails under emulation on Apple Silicon (arm64).
- **Tooling:** ESLint (flat config) + Prettier at the repo root; `.editorconfig` for consistency. Run `npm run lint` and `npm run format:check` from the root.

## Development

```bash
cp server/.env.example server/.env              # then set DB_PASSWORD etc.
docker compose --env-file server/.env up -d     # PostgreSQL
cd server && npm install && npm run db:init     # schema + pending migrations
npm run dev                                     # API on :3001
cd ../client && npm install && npm run dev      # UI on :5173, proxies /api
```

| Command (in `server/`) | What it runs |
|---|---|
| `npm test` | every server suite: `tests/unit`, `tests/db`, `tests/http` |
| `npm run test:unit` / `test:db` / `test:http` | one tier (unit needs no database) |
| `npm run db:init` | `db/schema.sql`, then any migration not yet applied |
| `npm run db:reset` | drops everything and re-creates it (dev only) |

In `client/`, `npm test` runs the vitest suites.

### Server layout and rules

```
routes/        URL → handler, each wrapped in asyncHandler
controllers/   read and validate input (utils/validation), shape the response
services/      business rules, transactions (withTransaction), throw NotFound/Conflict errors
repositories/  SQL only; every function takes (db, params)
middleware/    asyncHandler, errorHandler, requestLogger
config/        env.js (the only reader of process.env), db.js (pool, query, withTransaction)
utils/         constants, errors, validation, sql helpers, tokenizer, logger
db/            schema.sql (baseline), migrations/NNN_name.sql, init/migrate scripts
```

- Each layer imports only the one below it; `tests/unit/architecture.test.js` enforces this.
- Errors are thrown, never answered in a controller: `errorHandler` turns them into
  `{ ok: false, error }` with the right status (400/404/409/503/500).
- A schema change needs both an edit to `schema.sql` (fresh databases) and a new
  `db/migrations/NNN_name.sql` (existing databases).

### Client layout

`src/api/` is the only code that talks HTTP (through `api/http.js`); hooks in `src/hooks/`
own data fetching and state; `src/components/common/` holds the shared UI pieces.

## Project Management

Development is tracked on the project board as prioritized mission issues.

## Authors

Omer Simhi & Michal Rapaport
