const router = require('express').Router();
const cache = require('../cache');
const { getSheetRange } = require('../sheets/client');
const { parseDashboard } = require('../sheets/parser');

router.get('/', async (req, res) => {
  try {
    const cached = req.query.nocache !== '1' && cache.get('dashboard');
    if (cached) return res.json({ ...cached, _cached: true });

    const dashRows = await getSheetRange('Dashboard', 'A1:Q20');
    const data     = parseDashboard(dashRows);

    cache.set('dashboard', data);
    res.json(data);
  } catch (err) {
    console.error('dashboard route:', err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
