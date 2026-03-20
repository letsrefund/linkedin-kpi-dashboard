const router = require('express').Router();
const cache = require('../cache');
const { getSheetRange } = require('../sheets/client');
const { parsePosts } = require('../sheets/parser');

router.get('/', async (req, res) => {
  try {
    const cached = req.query.nocache !== '1' && cache.get('posts');
    if (cached) return res.json(cached);
    const rows = await getSheetRange('Post_Überblick', 'A1:L60');
    const data = parsePosts(rows);
    cache.set('posts', data);
    res.json(data);
  } catch (err) {
    console.error('posts route:', err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
