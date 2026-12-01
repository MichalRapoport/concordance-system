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

## Server Structure

Every API request follows the same path (`server/`):

```
index.js                     express setup, sign-in, health checks, starts the server
 └─ routes/index.js          mounts every /api route in one place
     └─ routes/<feature>.js
         └─ controllers/     read the request → call the service → send the answer
             └─ services/    rules and transactions
                 └─ repositories/   SQL only
```

- `config/db.js` — connection pool and `withTransaction` (READ COMMITTED by default; XML export and position lookup use a REPEATABLE READ snapshot).
- `utils/helpers.js` — reads and checks request input for the controllers.
- `utils/http.js` — error classes (400 / 404 / 409) and `sendError`.
- `tests/` — 10 test files covering tokenizer, document loading, words, groups, KWIC, schema constraints, search, position lookup, phrase search, and XML backup (`npm test` in `server/`).

## Local Setup

### Prerequisites

- [Node.js](https://nodejs.org/) v18+
- [Docker](https://www.docker.com/) (for the local PostgreSQL database)

### 1. Start the database

```bash
docker compose up -d
```

This starts a PostgreSQL container on port 5432 with the credentials already in `.env.example`.

### 2. Configure the server

```bash
cd server
cp .env.example .env
```

Then edit `server/.env` and fill in the Google OAuth credentials:

- Go to [console.cloud.google.com](https://console.cloud.google.com)
- Create an OAuth 2.0 Client ID (Web application)
- Add `http://localhost:3001/auth/google/callback` as an authorised redirect URI
- Copy the client ID and secret into `.env`
- Set `SESSION_SECRET` to any random string

### 3. Install dependencies & initialise the database

```bash
# From the repo root
npm install          # root dev tooling (ESLint, Prettier)

cd server && npm install
npm run db:init      # creates tables, indexes and views

cd ../client && npm install
```

### 4. Run the app

Open two terminals:

```bash
# Terminal 1 — API server (http://localhost:3001)
cd server && npm start

# Terminal 2 — Vite dev server (http://localhost:5173)
cd client && npm run dev
```

Then open **http://localhost:5173** in your browser and sign in with Google.

### 5. Run the tests

```bash
cd server && npm test
```

## Project Management

Development is tracked on the project board as prioritized mission issues.

## Authors

Omer Simhi & Michal Rapaport
