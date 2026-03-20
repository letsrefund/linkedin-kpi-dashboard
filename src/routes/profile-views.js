const router = require('express').Router();
const cache = require('../cache');
const { getSheetRange } = require('../sheets/client');
const { parseProfileViews } = require('../sheets/parser');

router.get('/', async (req, res) => {
  try {
    const cached = req.query.nocache !== '1' && cache.get('profile-views');
    if (cached) return res.json(cached);
    const rows = await getSheetRange('Profile Views', 'A1:R20');
    const data = parseProfileViews(rows);
    cache.set('profile-views', data);
    res.json(data);
  } catch (err) {
    console.error('profile-views route:', err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
