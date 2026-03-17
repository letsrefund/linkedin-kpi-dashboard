require('dotenv').config();
const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3001;

// Optional basic auth
const DASHBOARD_PASSWORD = process.env.DASHBOARD_PASSWORD;
if (DASHBOARD_PASSWORD) {
  app.use((req, res, next) => {
    if (req.path === '/api/health') return next();
    const auth = req.headers.authorization || '';
    if (auth.startsWith('Basic ')) {
      const decoded = Buffer.from(auth.slice(6), 'base64').toString();
      const pass = decoded.split(':').slice(1).join(':');
      if (pass === DASHBOARD_PASSWORD) return next();
    }
    res.set('WWW-Authenticate', 'Basic realm="re:fund LinkedIn KPI"');
    return res.status(401).send('Authentication required');
  });
}

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api/dashboard',     require('./src/routes/dashboard'));
app.use('/api/posts',         require('./src/routes/posts'));
app.use('/api/profile-views', require('./src/routes/profile-views'));
app.use('/api/engagements',   require('./src/routes/engagements'));
app.use('/api/pipeline',      require('./src/routes/pipeline'));

app.get('/api/health', async (req, res) => {
  let sheets = 'not tested';
  try {
    await require('./src/sheets/client').getSheetRange('Dashboard', 'A1:A1');
    sheets = 'ok';
  } catch (e) {
    sheets = e.message;
  }
  res.json({ status: 'ok', timestamp: new Date().toISOString(), sheets });
});

app.post('/api/cache/clear', (req, res) => {
  const key = process.env.ADMIN_KEY;
  if (key && req.headers['x-api-key'] !== key) return res.status(401).json({ error: 'Unauthorized' });
  require('./src/cache').invalidateAll();
  res.json({ status: 'cache cleared' });
});

// Debug endpoint — remove after initial setup
app.get('/api/debug/sheets', async (req, res) => {
  try {
    const { getSheetRange } = require('./src/sheets/client');
    const sheet = req.query.sheet || 'Dashboard';
    const range = req.query.range || 'A1:Q20';
    const rows = await getSheetRange(sheet, range);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

app.listen(PORT, () => console.log(`re:fund LinkedIn KPI Dashboard → http://localhost:${PORT}`));
