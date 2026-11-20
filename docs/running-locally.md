# Running locally

## One-time setup

```bash
# 1. Install dependencies
cd server && npm install && cd ..
cd client && npm install && cd ..

# 2. Create server/.env (copy from example)
cp server/.env.example server/.env
# Edit server/.env if you need non-default credentials (default: concordance/concordance)

# 3. Start the DB and init the schema
docker compose --env-file server/.env up -d
cd server && node db/init.js && cd ..
```

## Every time you start work

```bash
# 1. Make sure Docker Desktop is open (or start it)
open -a Docker

# 2. Start the database container
cd /path/to/sadna-proj
docker compose --env-file server/.env up -d

# 3. Start the server (port 3001)
cd server && npm run dev

# 4. In a second terminal — start the client (port 5173)
cd client && npm run dev
```

Then open **http://localhost:5173**.

## Stopping

```bash
# Stop dev servers: Ctrl+C in each terminal

# Stop the DB container (data is preserved in the Docker volume)
docker compose down
```

## Resetting the database

```bash
# Wipes all data and reapplies schema + migrations
cd server && node db/init.js --reset
```

## End-to-end smoke test

A Playwright test (`e2e/smoke.spec.js`) drives the real app through the whole flow:
load lyrics → word index → KWIC → word group → export XML → re-import. It also opens every
section from the sidebar.

```bash
# One-time: install the root dev tools and the test browser
npm install
npm run e2e:install
# Linux / WSL only, once: the libraries Chromium needs
sudo npx playwright install-deps chromium

# Every run (the database container must be up and initialised)
npm run e2e
```

Playwright starts the server (3001) and the client (5173) itself, or reuses them if they are
already running. On failure, open the report with `npx playwright show-report`.

> **Note:** the test imports a backup, and an import replaces the whole database. It imports
> the full export it took a moment earlier, so your existing data comes back exactly as it was.
> The test's own text and word group are deleted when it finishes.

## Troubleshooting

| Symptom | Fix |
|---|---|
| `Cannot connect to Docker daemon` | Open Docker Desktop and wait for it to start |
| `role "concordance" does not exist` | Run `docker compose --env-file server/.env up -d` first, then `node db/init.js` |
| Vite Babel error / blank page | `node_modules` got evicted to iCloud — run `npm install` in `client/` (and `server/` if the server crashes too) |
| Port 5432 already in use | Local Postgres is running: `brew services stop postgresql@17` (or whichever version) |
