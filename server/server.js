const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3001;

// Health check — minimal starting point.
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'concordance-system' });
});

app.listen(PORT, () => {
  console.log(`Concordance server listening on http://localhost:${PORT}`);
});
