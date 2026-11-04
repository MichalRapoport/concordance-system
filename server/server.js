const express = require('express');
const cors = require('cors');
require('dotenv').config();

const { initPool, query, closePool } = require('#config/db');
const { uploadDocument, removeDocument } = require('#controllers/documentController');
const { searchDocuments, listSearchFacets } = require('#controllers/searchController');
const { listWords, getWordIndex } = require('#controllers/wordController');
const { getKwic } = require('#controllers/kwicController');
const { listGroups, postGroup, removeGroup } = require('#controllers/groupController');
const { postWordToGroup, removeWordFromGroupHandler } = require('#controllers/groupController');
const { logger } = require('#utils/logger');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3001;

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'concordance-system' });
});

app.get('/api/db-health', async (req, res) => {
  try {
    const result = await query('SELECT count(*)::int AS documents FROM documents');
    res.json({ db: 'ok', result: result.rows });
  } catch (dbError) {
    logger.error('DB health check failed:', dbError.message);
    res.status(503).json({ db: 'unavailable' });
  }
});

app.post('/api/documents', uploadDocument);
app.get('/api/documents/search', searchDocuments);
app.get('/api/documents/facets', listSearchFacets);
app.delete('/api/documents/:id', removeDocument);

app.get('/api/words', listWords);
app.get('/api/words/:wordText/index', getWordIndex);

app.get('/api/kwic', getKwic);

app.get('/api/groups', listGroups);
app.post('/api/groups', postGroup);
app.delete('/api/groups/:id', removeGroup);

app.post('/api/group-members', postWordToGroup);
app.delete('/api/group-members/:groupId/:wordId', removeWordFromGroupHandler);

async function start() {
  initPool();
  app.listen(PORT, () => {
    logger.info(`Concordance server listening on http://localhost:${PORT}`);
  });
}

let shuttingDown = false;
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info(`Received ${signal}, closing DB pool...`);
  try {
    await closePool();
  } catch (shutdownError) {
    logger.error('Error while closing DB pool:', shutdownError.message);
  } finally {
    process.exit(0);
  }
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

start();
