const router = require('express').Router();
const cache = require('../cache');
const { getSheetRange } = require('../sheets/client');
const { parsePipeline } = require('../sheets/parser');

router.get('/', async (req, res) => {
  try {
    const cached = req.query.nocache !== '1' && cache.get('pipeline');
    if (cached) return res.json(cached);
    const rows = await getSheetRange('📊 Pipeline', 'A1:F15');
    const data = parsePipeline(rows);
    cache.set('pipeline', data);
    res.json(data);
  } catch (err) {
    console.error('pipeline route:', err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
