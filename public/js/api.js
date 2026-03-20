async function fetchApi(endpoint, nocache = false) {
  const url = nocache ? `${endpoint}?nocache=1` : endpoint;
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.json();
}

window.api = {
  getDashboard:    (nc) => fetchApi('/api/dashboard', nc),
  getPosts:        (nc) => fetchApi('/api/posts', nc),
  getProfileViews: (nc) => fetchApi('/api/profile-views', nc),
  getEngagements:  (nc) => fetchApi('/api/engagements', nc),
  getPipeline:     (nc) => fetchApi('/api/pipeline', nc),
};
