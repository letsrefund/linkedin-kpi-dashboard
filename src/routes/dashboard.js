const router = require('express').Router();
const cache = require('../cache');
const { getSheetRange } = require('../sheets/client');
const { parseDashboard, parsePosts, parseProfileViews, computeMonthlyIst } = require('../sheets/parser');

router.get('/', async (req, res) => {
  try {
    const cached = req.query.nocache !== '1' && cache.get('dashboard');
    if (cached) return res.json({ ...cached, _cached: true });

    // Fetch all 3 sheets needed to compute monthly IST values
    const [dashRows, postRows, pvRows] = await Promise.all([
      getSheetRange('Dashboard', 'A1:Q20'),
      getSheetRange('Post_Überblick', 'A1:L60'),
      getSheetRange('Profile Views', 'A1:M20'),
    ]);

    const posts        = parsePosts(postRows);
    const profileViews = parseProfileViews(pvRows);
    const monthlyIst   = computeMonthlyIst(posts, profileViews);
    const data         = parseDashboard(dashRows, monthlyIst);

    cache.set('dashboard', data);
    res.json(data);
  } catch (err) {
    console.error('dashboard route:', err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
