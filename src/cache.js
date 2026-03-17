const TTL = parseInt(process.env.CACHE_TTL_MS, 10) || 600_000;

const store = new Map();

function get(key) {
  const entry = store.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) { store.delete(key); return null; }
  return entry.data;
}

function set(key, data) {
  store.set(key, { data, expiresAt: Date.now() + TTL });
}

function invalidateAll() { store.clear(); }

module.exports = { get, set, invalidateAll };
