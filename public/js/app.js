/* ── State ───────────────────────────────────────────────────────────────── */
const QUARTER_NAMES = ['Q1', 'Q2', 'Q3', 'Q4'];

let state = {
  activeSection: 'overview',
  activeAccount: 0,
  activeQuarter: 0,       // 0-indexed, set to current quarter once data loads
  pipelineQuarter: 0,     // independent quarter for pipeline tab
  dashboard: null,
  posts: null,
  profileViews: null,
  engagements: null,
  pipeline: null,
  loading: false,
};

const chartInstances = {};

/* ── Helpers ─────────────────────────────────────────────────────────────── */
function fmt(n) {
  if (n === null || n === undefined) return '—';
  if (typeof n === 'string') return n;
  return n >= 1000 ? (n / 1000).toFixed(1).replace('.0', '') + 'K' : String(n);
}

function fmtFull(n) {
  if (n === null || n === undefined) return '—';
  if (typeof n === 'string') return n;
  return n.toLocaleString('de-DE');
}

function pctColor(pct) {
  if (pct === null) return 'var(--muted)';
  if (pct >= 100) return 'var(--green)';
  if (pct >= 70)  return 'var(--amber)';
  return 'var(--red)';
}

function topicClass(topic) {
  const t = String(topic).toLowerCase();
  if (t.includes('meinungs'))  return 'meinungs';
  if (t.includes('experten'))  return 'experten';
  if (t.includes('teampost') || t.includes('team')) return 'teampost';
  return '';
}

function destroyChart(key) {
  if (chartInstances[key]) {
    chartInstances[key].destroy();
    delete chartInstances[key];
  }
}

/* ── Section switching ───────────────────────────────────────────────────── */
function switchSection(name) {
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-tab').forEach(t => t.classList.toggle('active', t.dataset.section === name));
  document.getElementById(`section-${name}`).classList.add('active');
  state.activeSection = name;
  if (name === 'profile-views') renderProfileViewsCharts();
  if (name === 'engagements')   renderEngagementsChart();
  if (name === 'pipeline')      renderPipelineChart();
  if (name === 'posts')         renderPostsChart();
}

/* ── Load all data ───────────────────────────────────────────────────────── */
async function loadAll(nocache = false) {
  setRefreshLoading(true);
  try {
    const [dashboard, posts, profileViews, engagements, pipeline] = await Promise.all([
      api.getDashboard(nocache).catch(() => null),
      api.getPosts(nocache).catch(() => null),
      api.getProfileViews(nocache).catch(() => null),
      api.getEngagements(nocache).catch(() => null),
      api.getPipeline(nocache).catch(() => null),
    ]);
    state.dashboard    = dashboard;
    state.posts        = posts;
    state.profileViews = profileViews;
    state.engagements  = engagements;
    state.pipeline     = pipeline;

    renderOverview();
    renderPostsTable();
    if (state.activeSection === 'profile-views') renderProfileViewsCharts();
    if (state.activeSection === 'engagements')   renderEngagementsChart();
    if (state.activeSection === 'pipeline')      renderPipelineChart();

    document.getElementById('last-updated').textContent = 'Zuletzt: ' + new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  } catch (e) {
    console.error(e);
  } finally {
    setRefreshLoading(false);
  }
}

function setRefreshLoading(on) {
  state.loading = on;
  const btn = document.getElementById('btn-refresh');
  if (!btn) return;
  btn.classList.toggle('loading', on);
  btn.disabled = on;
}

/* ── Overview ────────────────────────────────────────────────────────────── */
function renderOverview() {
  if (!state.dashboard) return;
  const { accounts, current_quarter } = state.dashboard;

  renderQuarterToggle();
  renderAccountTabs(accounts);
  renderKpiGrid();
}

function renderQuarterToggle() {
  const el = document.getElementById('quarter-toggle');
  if (!el) return;
  el.innerHTML = QUARTER_NAMES.map((q, i) =>
    `<button class="quarter-btn ${i === state.activeQuarter ? 'active' : ''}" onclick="selectQuarter(${i})">${q}</button>`
  ).join('') + `<button class="quarter-btn kumuliert-btn ${state.activeQuarter === 4 ? 'active' : ''}" onclick="selectQuarter(4)">∑ Kumuliert</button>`;
}

function selectQuarter(i) {
  state.activeQuarter = i;
  renderQuarterToggle();
  renderKpiGrid();
}

function renderAccountTabs(accounts) {
  const tabsEl = document.getElementById('account-tabs');
  if (!tabsEl) return;
  tabsEl.innerHTML = accounts.map((acc, i) =>
    `<button class="account-tab ${i === state.activeAccount ? 'active' : ''}" onclick="selectAccount(${i})">${acc.name}</button>`
  ).join('');
}

function selectAccount(i) {
  state.activeAccount = i;
  document.querySelectorAll('.account-tab').forEach((t, idx) => t.classList.toggle('active', idx === i));
  renderKpiGrid();
}

function renderKpiGrid() {
  if (!state.dashboard) return;
  const acc = state.dashboard.accounts[state.activeAccount];
  const q   = state.activeQuarter;
  const grid = document.getElementById('kpi-grid');
  const meta = document.getElementById('account-meta');

  if (meta) meta.textContent = `${acc.subtitle} · ${acc.since}`;

  if (!grid) return;
  grid.innerHTML = acc.kpis.map(kpi => {
    // Follower is a running total — always show IST.
    // All other KPIs are period-specific: only show IST for Q1 (data exists)
    // and hide for future quarters so Q1 numbers don't bleed into Q2+ views.
    const isKumuliert = q === 4;
    const isFollower  = /follower/i.test(kpi.label);
    const isCurrentQ  = isKumuliert ? true : (isFollower ? q <= state.dashboard.current_quarter : q === 0);
    const hasData = isCurrentQ && kpi.ist !== null && kpi.ist !== undefined;
    const sollNum = isKumuliert
      ? (kpi.soll_raw ? kpi.soll_raw.reduce((a, b) => a + (Number(b) || 0), 0) : null)
      : (kpi.soll_raw ? kpi.soll_raw[q] : null);
    const sollDisplay = isKumuliert
      ? (sollNum ? sollNum.toLocaleString('de-DE') : '—')
      : (kpi.soll_all ? kpi.soll_all[q] : '—');
    const pct = (hasData && sollNum) ? Math.round((parseNum(kpi.ist) / sollNum) * 100) : null;
    const barWidth = pct !== null ? Math.min(pct, 100) : 0;
    const color = pctColor(pct);

    return `
      <div class="kpi-card">
        <div class="kpi-label">${kpi.label}</div>
        <div class="kpi-ist ${!hasData ? 'no-data' : ''}">${hasData ? fmtFull(kpi.ist) : '—'}</div>
        <div class="kpi-bar-wrap">
          <div class="kpi-bar-fill" style="width:${barWidth}%;background:${color}"></div>
        </div>
        <div class="kpi-footer">
          <span class="kpi-pct" style="color:${color}">${pct !== null ? pct + '%' : '—'}</span>
          <span class="kpi-soll">Ziel: ${sollDisplay}${kpi.unit ? ' ' + kpi.unit : ''}</span>
        </div>
      </div>`;
  }).join('');
}

// Parse number client-side (mirrors server parseNum)
function parseNum(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return v;
  const s = String(v).replace(/\./g, '').replace(/,/g, '.').replace(/[~≈]/g, '');
  const parts = s.split(/[–\-]/);
  if (parts.length >= 2) return parseFloat(parts[0].trim()) || null;
  const n = parseFloat(s.trim());
  return isNaN(n) ? null : n;
}

/* ── Posts ───────────────────────────────────────────────────────────────── */
function renderPostsTable() {
  if (!state.posts) return;
  applyPostFilters();
}

function applyPostFilters() {
  const posts = state.posts || [];
  const account = document.getElementById('filter-account')?.value || 'all';
  const sort    = document.getElementById('sort-posts')?.value    || 'date';

  let filtered = account === 'all' ? posts : posts.filter(p =>
    String(p.account).toLowerCase() === account.toLowerCase()
  );

  if (sort === 'impressions') filtered = [...filtered].sort((a, b) => b.impressions - a.impressions);
  else if (sort === 'likes')  filtered = [...filtered].sort((a, b) => b.likes - a.likes);
  else if (sort === 'leads')  filtered = [...filtered].sort((a, b) => b.leads - a.leads);
  // else: date (already sorted by server)

  const tbody = document.getElementById('posts-tbody');
  if (!tbody) return;

  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="9" class="empty">Keine Posts gefunden</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map(p => {
    const tc = topicClass(p.topic);
    const isRefund = String(p.account).toLowerCase().includes('fund');
    const dateStr = String(p.date).substring(0, 10);
    return `
      <tr>
        <td>${dateStr}</td>
        <td class="title-cell">
          ${p.link ? `<a href="${p.link}" target="_blank" class="post-title" title="${p.title}">${p.title || '—'}</a>`
                   : `<span class="post-title" title="${p.title}">${p.title || '—'}</span>`}
        </td>
        <td><span class="topic-badge ${tc}">${p.topic || '—'}</span></td>
        <td><span class="account-badge ${isRefund ? 'refund' : ''}">${p.account}</span></td>
        <td class="num">${fmtFull(p.impressions)}</td>
        <td class="num">${fmtFull(p.reached)}</td>
        <td class="num">${p.likes}</td>
        <td class="num">${p.comments}</td>
        <td class="num">${p.reposts}</td>
      </tr>`;
  }).join('');
}

function renderPostsChart() {
  if (!state.posts) return;
  destroyChart('posts-chart');
  const ctx = document.getElementById('posts-chart')?.getContext('2d');
  if (!ctx) return;

  const posts = [...(state.posts || [])].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const labels = posts.map(p => String(p.date).substring(0, 10));

  chartInstances['posts-chart'] = charts.createBarChart(ctx, labels, [
    {
      label: 'Impressionen',
      data: posts.map(p => p.impressions),
      backgroundColor: 'rgba(10,102,194,0.7)',
      borderRadius: 4,
    },
  ]);
}

/* ── Profile Views ───────────────────────────────────────────────────────── */
function renderProfileViewsCharts() {
  if (!state.profileViews) return;
  const pv = state.profileViews;

  // Marten views chart
  destroyChart('marten-views-chart');
  const ctx1 = document.getElementById('marten-views-chart')?.getContext('2d');
  if (ctx1 && pv.marten.length) {
    chartInstances['marten-views-chart'] = charts.createLineChart(ctx1,
      pv.marten.map(d => d.date),
      [{
        label: 'Profilabrufe (Marten)',
        data: pv.marten.map(d => d.views),
        borderColor: '#0a66c2',
        backgroundColor: 'rgba(10,102,194,0.1)',
        fill: true,
        tension: 0.3,
        pointRadius: 4,
      }]
    );
  }

  // Robert views chart
  destroyChart('robert-views-chart');
  const ctx2 = document.getElementById('robert-views-chart')?.getContext('2d');
  if (ctx2) {
    const has = pv.robert && pv.robert.length > 0;
    if (has) {
      chartInstances['robert-views-chart'] = charts.createLineChart(ctx2,
        pv.robert.map(d => d.date),
        [{
          label: 'Profilabrufe (Robert)',
          data: pv.robert.map(d => d.views),
          borderColor: '#10b981',
          backgroundColor: 'rgba(16,185,129,0.1)',
          fill: true,
          tension: 0.3,
          pointRadius: 4,
        }]
      );
    } else {
      document.getElementById('robert-views-chart').parentElement.innerHTML =
        '<p class="empty">Noch keine Daten für Robert</p>';
    }
  }

  // re:fund views chart
  destroyChart('refund-views-chart');
  const ctx4 = document.getElementById('refund-views-chart')?.getContext('2d');
  if (ctx4) {
    const hasRefund = pv.refund && pv.refund.length > 0;
    if (hasRefund) {
      chartInstances['refund-views-chart'] = charts.createLineChart(ctx4,
        pv.refund.map(d => d.date),
        [{
          label: 'Profilabrufe (re:fund)',
          data: pv.refund.map(d => d.views),
          borderColor: '#8b5cf6',
          backgroundColor: 'rgba(139,92,246,0.1)',
          fill: true,
          tension: 0.3,
          pointRadius: 4,
        }]
      );
    } else {
      document.getElementById('refund-views-chart').parentElement.innerHTML =
        '<p class="empty">Noch keine Daten für re:fund</p>';
    }
  }

  // Follower growth chart
  destroyChart('follower-chart');
  const ctx3 = document.getElementById('follower-chart')?.getContext('2d');
  if (ctx3 && pv.followers.length) {
    chartInstances['follower-chart'] = charts.createLineChart(ctx3,
      pv.followers.map(d => d.date),
      [{
        label: 'Follower (Marten)',
        data: pv.followers.map(d => d.count),
        borderColor: '#f59e0b',
        backgroundColor: 'rgba(245,158,11,0.1)',
        fill: true,
        tension: 0.3,
        pointRadius: 4,
      }]
    );
  }
}

/* ── Engagements ─────────────────────────────────────────────────────────── */
function getWeekMonday(dateStr) {
  const d = new Date(dateStr);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  const mon = new Date(d);
  mon.setDate(d.getDate() + diff);
  return mon;
}

function fmtWeekLabel(mon) {
  const sun = new Date(mon);
  sun.setDate(mon.getDate() + 6);
  const fmt = (d) => `${String(d.getDate()).padStart(2,'0')}.${String(d.getMonth()+1).padStart(2,'0')}`;
  return `${fmt(mon)} – ${fmt(sun)}`;
}

function renderEngagementsChart() {
  const eng = state.engagements || [];

  // Build week map seeded with every week from first data date through end of June
  const weekMap = new Map();
  const endOfJune = new Date('2026-06-30');
  const firstMon = eng.length ? getWeekMonday(eng[0].date) : new Date();
  for (let cur = new Date(firstMon); cur <= endOfJune; cur.setDate(cur.getDate() + 7)) {
    const key = cur.toISOString().substring(0, 10);
    if (!weekMap.has(key)) weekMap.set(key, { likes: 0, comments: 0, mon: new Date(cur) });
  }

  // Aggregate daily entries into their week bucket
  for (const e of eng) {
    const monKey = getWeekMonday(e.date).toISOString().substring(0, 10);
    if (weekMap.has(monKey)) {
      weekMap.get(monKey).likes    += e.likes    || 0;
      weekMap.get(monKey).comments += e.comments || 0;
    }
  }

  const weeks = [...weekMap.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  const today = new Date();

  // Table
  const tbody = document.getElementById('eng-tbody');
  if (tbody) {
    tbody.innerHTML = weeks.map(([, w]) => {
      const isFuture = w.mon > today;
      const total = w.likes + w.comments;
      return `<tr${isFuture ? ' class="future-week"' : ''}>
        <td>${fmtWeekLabel(w.mon)}</td>
        <td class="num">${isFuture ? '—' : w.likes}</td>
        <td class="num">${isFuture ? '—' : w.comments}</td>
        <td class="num">${isFuture ? '—' : total}</td>
      </tr>`;
    }).join('');
  }

  // Chart (past weeks only)
  const pastWeeks = weeks.filter(([, w]) => w.mon <= today);
  if (!pastWeeks.length) return;

  destroyChart('eng-chart');
  const ctx = document.getElementById('eng-chart')?.getContext('2d');
  if (!ctx) return;

  chartInstances['eng-chart'] = charts.createBarChart(ctx,
    pastWeeks.map(([, w]) => fmtWeekLabel(w.mon)),
    [
      { label: 'Post Likes', data: pastWeeks.map(([, w]) => w.likes), backgroundColor: 'rgba(10,102,194,0.85)', borderRadius: 4, barPercentage: 0.35, categoryPercentage: 0.7 },
      { label: 'Kommentare', data: pastWeeks.map(([, w]) => w.comments), backgroundColor: 'rgba(16,185,129,0.85)', borderRadius: 4, barPercentage: 0.35, categoryPercentage: 0.7 },
    ],
    false
  );
}

/* ── Pipeline ────────────────────────────────────────────────────────────── */
function renderPipelineQuarterToggle() {
  const el = document.getElementById('pipeline-quarter-toggle');
  if (!el) return;
  el.innerHTML = QUARTER_NAMES.map((q, i) =>
    `<button class="quarter-btn ${i === state.pipelineQuarter ? 'active' : ''}" onclick="selectPipelineQuarter(${i})">${q}</button>`
  ).join('');
}

function selectPipelineQuarter(i) {
  state.pipelineQuarter = i;
  renderPipelineQuarterToggle();
  renderPipelineChart();
}

function renderPipelineChart() {
  if (!state.pipeline) return;
  const p = state.pipeline;
  const q = state.pipelineQuarter;

  // Helper: get value for selected quarter
  const v = (arr) => Array.isArray(arr) ? (arr[q] || 0) : (arr || 0);

  // Stat cards
  document.getElementById('stat-gesamt').textContent = v(p.gesamt) || '—';
  document.getElementById('stat-icp').textContent    = v(p.a_top_icp) || '—';

  // Kategorie chart (A / B / C)
  destroyChart('pipeline-kategorie-chart');
  const ctxK = document.getElementById('pipeline-kategorie-chart')?.getContext('2d');
  if (ctxK) {
    chartInstances['pipeline-kategorie-chart'] = charts.createHorizontalBar(
      ctxK,
      ['A — Top ICP', 'B — Mittel (follow-up)', 'C — Kein Fit'],
      [v(p.a_top_icp), v(p.b_mittel), v(p.c_kein_fit)],
      ['#0a66c2', '#3b82f6', '#6b7280']
    );
  }

  // Typ chart
  destroyChart('pipeline-typ-chart');
  const ctxT = document.getElementById('pipeline-typ-chart')?.getContext('2d');
  if (ctxT) {
    chartInstances['pipeline-typ-chart'] = charts.createHorizontalBar(
      ctxT,
      ['Partner', 'Potenzieller Kunde', 'Beides'],
      [v(p.partner), v(p.potenzieller_kunde), v(p.beides)],
      ['#8b5cf6', '#0a66c2', '#10b981']
    );
  }

  // Antwort Erhalten? chart
  destroyChart('pipeline-antwort-chart');
  const ctxA = document.getElementById('pipeline-antwort-chart')?.getContext('2d');
  if (ctxA) {
    chartInstances['pipeline-antwort-chart'] = charts.createHorizontalBar(
      ctxA,
      ['Erste Nachricht', 'Ja', 'Nein', 'Über Lemlist', 'Kein ICP', 'Absage'],
      [v(p.erste_nachricht), v(p.antwort_ja), v(p.antwort_nein), v(p.lemlist), v(p.kein_icp), v(p.absage)],
      ['#0a66c2', '#10b981', '#ef4444', '#3b82f6', '#f59e0b', '#6b7280']
    );
  }

  renderPipelineQuarterToggle();
}

/* ── Init ────────────────────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  // Nav tabs
  document.querySelectorAll('.nav-tab').forEach(t => {
    t.addEventListener('click', () => switchSection(t.dataset.section));
  });

  // Refresh button
  document.getElementById('btn-refresh')?.addEventListener('click', () => {
    if (!state.loading) loadAll(true);
  });

  // Post filters
  document.getElementById('filter-account')?.addEventListener('change', applyPostFilters);
  document.getElementById('sort-posts')?.addEventListener('change', applyPostFilters);

  loadAll();
});
