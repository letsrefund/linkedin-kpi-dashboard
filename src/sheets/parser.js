// Map column index to quarter: Q1=0, Q2=1, Q3=2, Q4=3
function detectCurrentQuarter() {
  const m = new Date().getMonth(); // 0-indexed
  if (m < 3) return 0;
  if (m < 6) return 1;
  if (m < 9) return 2;
  return 3;
}

// Safely get a cell value from raw 2D rows array
function cell(rows, r, c) {
  if (!rows[r]) return null;
  const v = rows[r][c];
  return v === undefined || v === '' ? null : v;
}

// Parse a number from a cell that might be a range like "2–3" or "~10.000" or "300–800"
function parseNum(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return v;
  const s = String(v).replace(/\./g, '').replace(/,/g, '.').replace(/[~≈]/g, '');
  // Range like "2–3" or "300–800" → take lower bound
  const rangeParts = s.split(/[–-]/);
  if (rangeParts.length >= 2) return parseFloat(rangeParts[0].trim()) || null;
  const n = parseFloat(s.trim());
  return isNaN(n) ? null : n;
}

// Format SOLL value for display (keep range strings as-is, format large numbers)
function formatSoll(v) {
  if (v === null || v === undefined) return '—';
  return String(v);
}

function makePct(ist, soll) {
  const i = parseNum(ist);
  const s = parseNum(soll);
  if (i === null || !s) return null;
  return Math.round((i / s) * 100);
}

// Returns all 4 quarter SOLL values so the frontend can toggle between quarters
function makeKpi(label, ist, sollAll, unit = '') {
  return {
    label,
    ist,
    soll_all:  sollAll.map(formatSoll),  // display strings ["6000","8000","10000","12000"]
    soll_raw:  sollAll.map(parseNum),    // numbers for progress calculation
    unit,
  };
}

// Parse a date string in either ISO (2026-03-05) or German (05.03.2026) format
function parseDate(v) {
  if (!v) return null;
  const s = String(v).trim();
  // ISO: YYYY-MM-DD
  if (s.match(/^\d{4}-\d{2}-\d{2}/)) return new Date(s.substring(0, 10));
  // German: DD.MM.YYYY
  const de = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/);
  if (de) return new Date(`${de[3]}-${de[2].padStart(2,'0')}-${de[1].padStart(2,'0')}`);
  // US: M/D/YYYY or MM/DD/YYYY
  const us = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (us) return new Date(`${us[3]}-${us[1].padStart(2,'0')}-${us[2].padStart(2,'0')}`);
  return null;
}

// Compute monthly/quarterly IST values from posts + profile views
function computeMonthlyIst(posts, profileViews) {
  const now = new Date();
  const cm = now.getMonth();
  const cy = now.getFullYear();

  const currentQ   = detectCurrentQuarter(); // 0-indexed
  const qStart     = currentQ * 3;           // first month of current quarter
  const qEnd       = qStart + 2;             // last month of current quarter

  const inCurrentMonth = (dateVal) => {
    const d = parseDate(dateVal);
    return d && d.getMonth() === cm && d.getFullYear() === cy;
  };

  const inCurrentQuarter = (dateVal) => {
    const d = parseDate(dateVal);
    return d && d.getFullYear() === cy && d.getMonth() >= qStart && d.getMonth() <= qEnd;
  };

  // Engagements / Monat = likes + comments for Marten posts this month
  const martenMonthPosts = posts.filter(p => inCurrentQuarter(p.date) && /marten/i.test(p.account));
  const engagements = martenMonthPosts.reduce((s, p) => s + (p.likes || 0) + (p.comments || 0), 0);

  // Impressionen per account = total impressions for all posts published in current quarter
  const qPosts = posts.filter(p => inCurrentQuarter(p.date));
  const sumImpFor = (pattern) => {
    const acc = qPosts.filter(p => new RegExp(pattern, 'i').test(p.account));
    return acc.length > 0 ? acc.reduce((s, p) => s + (p.impressions || 0), 0) : null;
  };
  const impressionen = {
    marten: sumImpFor('marten'),
    robert: sumImpFor('robert'),
    refund: sumImpFor('re.fund|refund'),
  };

  // Profilabrufe / Monat = latest profile view entry in current month (or most recent overall)
  const views = (profileViews && profileViews.marten) || [];
  const monthViews = views.filter(v => inCurrentMonth(v.date));
  const profilabrufe = monthViews.length > 0
    ? monthViews[monthViews.length - 1].views
    : views.length > 0 ? views[views.length - 1].views : null;

  return { engagements: engagements || null, impressionen, profilabrufe };
}

// ── Dashboard sheet (A1:Q60) ──────────────────────────────────────────────────
// Column layout:
//   Marten: A=label, B=Q1, C=Q2, D=Q3, E=Q4 (idx 0-4)
//   Robert: G=label, H=Q1, I=Q2, J=Q3, K=Q4 (idx 6-10)
//   re:fund: M=label, N=Q1, O=Q2, P=Q3, Q=Q4 (idx 12-16)
//
// Row layout (0-indexed) — current live sheet:
//   0  - URL
//   1  - empty
//   2  - empty
//   3  - Section headers
//   4  - KPI / Quarter headers
//   5  - Follower SOLL           | Follower SOLL (Robert)  | Follower (Page) SOLL
//   6  - Follower IST            | Follower IST (Robert)   | Follower (Page) IST
//   7  - Ø Impressionen/Post SOLL| Impressionen/Post SOLL  | Impressionen/Monat SOLL
//   8  - Ø Impressionen/Post IST | Impressionen/Post IST   | Impressionen/Monat IST
//   9  - Engagements/Monat SOLL  | Engagements/Monat SOLL  | Case Studies SOLL
//  10  - Engagements/Monat IST   | Engagements/Monat IST   | Case Studies IST
//  11  - Profilabrufe/Monat SOLL | Profilabrufe/Monat SOLL | Inbound-Anfragen SOLL
//  12  - Profilabrufe/Monat IST  | Profilabrufe/Monat IST  | Inbound-Anfragen IST
//  13  - ICP SOLL                | ICP SOLL (Robert)       |
//  14  - ICP IST                 | ICP IST (Robert)        |
//  15  - Qualifizierte Leads SOLL| Leads SOLL (Robert)     |
//  16  - Qualifizierte Leads IST | Leads IST (Robert)      |

function parseDashboard(rows, monthlyIst = {}) {
  const qCols = {
    marten: [1, 2, 3, 4],    // B C D E
    robert: [7, 8, 9, 10],   // H I J K
    refund: [13, 14, 15, 16] // N O P Q
  };

  // Return all 4 quarter values as array for frontend quarter toggle
  const sollAll = (section, row) => qCols[section].map(c => cell(rows, row, c));

  // ── Marten ────────────────────────────────────────────────────────────────
  const marten = {
    name: 'Marten',
    subtitle: 'CEO & Gründer',
    since: 'seit Februar 2025',
    kpis: [
      makeKpi('Follower',              cell(rows,  6, 1),  sollAll('marten', 5)),
      makeKpi('Impressionen',          cell(rows,  8, 1),  sollAll('marten', 7)),
      makeKpi('Engagements',           cell(rows, 10, 1),  sollAll('marten', 9)),
      makeKpi('Profilabrufe',          cell(rows, 12, 1),  sollAll('marten', 11)),
      makeKpi('ICP Likes & Comments',  cell(rows, 14, 1),  sollAll('marten', 13)),
      makeKpi('Qualifizierte Leads',   cell(rows, 16, 1),  sollAll('marten', 15)),
    ],
  };

  // ── Robert ────────────────────────────────────────────────────────────────
  const robert = {
    name: 'Robert',
    subtitle: 'Head of Funding Strategy',
    since: 'seit 10. März 2026',
    kpis: [
      makeKpi('Follower',              cell(rows,  6, 7),  sollAll('robert', 5)),
      makeKpi('Impressionen',          cell(rows,  8, 7),  sollAll('robert', 7)),
      makeKpi('Engagements',           cell(rows, 10, 7),  sollAll('robert', 9)),
      makeKpi('Profilabrufe',          cell(rows, 12, 7),  sollAll('robert', 11)),
      makeKpi('ICP Likes & Comments',  cell(rows, 14, 7),  sollAll('robert', 13)),
      makeKpi('Qualifizierte Leads',   cell(rows, 16, 7),  sollAll('robert', 15)),
    ],
  };

  // ── re:fund Page ─────────────────────────────────────────────────────────
  const refundPage = {
    name: 're:fund',
    subtitle: 'Unternehmensaccount',
    since: 'seit 10. März 2026',
    kpis: [
      makeKpi('Follower (Page)',         cell(rows,  6, 13), sollAll('refund', 5)),
      makeKpi('Impressionen',            cell(rows,  8, 13), sollAll('refund', 7)),
      makeKpi('Case Studies publiziert', cell(rows, 10, 13), sollAll('refund', 9)),
      makeKpi('Inbound-Anfragen',        cell(rows, 12, 13), sollAll('refund', 11)),
    ],
  };

  return {
    accounts: [marten, robert, refundPage],
    current_quarter: detectCurrentQuarter(), // 0-indexed, for frontend default
  };
}

// ── Post_Überblick ────────────────────────────────────────────────────────────
function parsePosts(rows) {
  if (!rows.length) return [];
  const headers = (rows[0] || []).map(h => String(h).trim().toLowerCase());
  const idx = (name) => {
    const i = headers.findIndex(h => h.includes(name));
    return i >= 0 ? i : null;
  };

  const dateIdx    = idx('date') ?? 0;
  const nameIdx    = idx('name') ?? 1;
  const topicIdx   = idx('thema') ?? 2;
  const accountIdx = idx('account') ?? 3;
  const impIdx     = idx('impression') ?? 4;
  const reachedIdx = idx('members') ?? 5;
  const likesIdx   = idx('like') ?? 6;
  const commIdx    = idx('comment') ?? 7;
  const repostIdx  = idx('repost') ?? 8;
  const leadsIdx   = idx('lead') ?? 9;
  const linkIdx    = idx('link') ?? 11;

  return rows.slice(1)
    .map(row => ({
      date:        row[dateIdx] || '',
      title:       row[nameIdx] || '',
      topic:       row[topicIdx] || '',
      account:     row[accountIdx] || '',
      impressions: Number(row[impIdx]) || 0,
      reached:     Number(row[reachedIdx]) || 0,
      likes:       Number(row[likesIdx]) || 0,
      comments:    Number(row[commIdx]) || 0,
      reposts:     Number(row[repostIdx]) || 0,
      leads:       Number(row[leadsIdx]) || 0,
      link:        row[linkIdx] || '',
    }))
    .filter(p => p.date && (p.impressions || p.likes || p.title))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

// ── Profile Views ─────────────────────────────────────────────────────────────
// Col layout (0-indexed):
//   A(0)/B(1)   = Marten profile views / date
//   I(8)/J(9)   = re:fund profile views / date
//   L(11)/M(12) = Marten follower count / date
//   P(15)/Q(16) = Robert profile views / date
function parseProfileViews(rows) {
  const result = { marten: [], robert: [], refund: [], followers: [] };

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row) continue;

    // Marten views (col A=0, B=1)
    if (row[0] && row[1]) {
      result.marten.push({ date: String(row[1]), views: Number(row[0]) || 0 });
    }
    // re:fund views (col I=8, J=9)
    if (row[8] && row[9]) {
      result.refund.push({ date: String(row[9]), views: Number(row[8]) || 0 });
    }
    // Marten follower count (col L=11, M=12)
    if (row[11] && row[12]) {
      result.followers.push({ date: String(row[12]), count: Number(row[11]) || 0 });
    }
    // Robert views (col P=15, Q=16)
    if (row[15] && row[16]) {
      result.robert.push({ date: String(row[16]), views: Number(row[15]) || 0 });
    }
  }

  return result;
}

// ── Engagements-Tracker ───────────────────────────────────────────────────────
function parseEngagements(rows) {
  return rows.slice(1)
    .map(row => ({
      date:     (() => { const d = parseDate(row[0]); return d ? d.toISOString().substring(0,10) : ''; })(),
      likes:    Number(row[1]) || 0,
      comments: Number(row[2]) || 0,
      notes:    row[3] || '',
    }))
    .filter(r => r.date);
}

// ── Pipeline ──────────────────────────────────────────────────────────────────
function parsePipeline(rows) {
  // Returns [q1, q2, q3, q4] for each field (cols B–E = indices 1–4)
  const find = (label) => {
    const row = rows.find(r => r && String(r[0] || '').includes(label));
    if (!row) return [0, 0, 0, 0];
    return [1, 2, 3, 4].map(i => Number(row[i]) || 0);
  };
  return {
    a_top_icp:          find('A —'),
    b_mittel:           find('B —'),
    c_kein_fit:         find('C —'),
    gesamt:             find('Gesamt'),
    partner:            find('Partner'),
    potenzieller_kunde: find('Potenzieller Kunde'),
    beides:             find('Beides'),
    erste_nachricht:    find('Erste Nachricht'),
    antwort_ja:         find('Ja'),
    antwort_nein:       find('Nein'),
    lemlist:            find('Lemlist'),
    kein_icp:           find('Kein ICP'),
    absage:             find('Absage'),
  };
}

module.exports = { parseDashboard, parsePosts, parseProfileViews, parseEngagements, parsePipeline, computeMonthlyIst };
