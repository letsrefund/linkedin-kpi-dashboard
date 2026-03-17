async function fetchApi(endpoint) {
  const res = await fetch(endpoint, { cache: 'no-store' });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.json();
}

window.api = {
  getDashboard:    () => fetchApi('/api/dashboard'),
  getPosts:        () => fetchApi('/api/posts'),
  getProfileViews: () => fetchApi('/api/profile-views'),
  getEngagements:  () => fetchApi('/api/engagements'),
  getPipeline:     () => fetchApi('/api/pipeline'),
  clearCache:      () => fetch('/api/cache/clear', { method: 'POST', headers: { 'x-api-key': 'refund-admin-2026' } }),
};
