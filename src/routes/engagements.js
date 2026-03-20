const router = require('express').Router();
const cache = require('../cache');
const { getSheetRange } = require('../sheets/client');
const { parseEngagements } = require('../sheets/parser');

router.get('/', async (req, res) => {
  try {
    const cached = req.query.nocache !== '1' && cache.get('engagements');
    if (cached) return res.json(cached);
    const rows = await getSheetRange('Enagements-Tracker', 'A1:D120');
    const data = parseEngagements(rows);
    cache.set('engagements', data);
    res.json(data);
  } catch (err) {
    console.error('engagements route:', err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
