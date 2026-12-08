/**
 * WTA Tour Data Center — Data Store & Tennis Analytics Engine
 * Progressive lazy-loading over the repository's /data/*.json files.
 */

const BASE = location.pathname.includes('/web/') ? '../data/' : './data/';

const cache = {
  core: null,
  profiles: null,
  matches: null,
  h2h: null,
  events: null,
  derivedBoards: null,
};

async function fetchJSON(file) {
  const res = await fetch(BASE + file);
  if (!res.ok) throw new Error(`Failed to load ${file}: ${res.status}`);
  return res.json();
}

export async function loadCore() {
  if (cache.core) return cache.core;
  cache.core = (async () => {
    const [rankings, tournaments, zh, leaderboards] = await Promise.all([
      fetchJSON('rankings-singles.json'),
      fetchJSON('tournaments.json'),
      fetchJSON('zh.json'),
      fetchJSON('leaderboards.json'),
    ]);
    const playerById = new Map();
    for (const p of rankings.players || []) {
      playerById.set(String(p.id), p);
    }
    const season = leaderboards.season || new Date().getFullYear();
    return { rankings, tournaments, zh, leaderboards, playerById, season };
  })();
  return cache.core;
}

export async function loadProfiles() {
  if (cache.profiles) return cache.profiles;
  cache.profiles = (async () => {
    const [bios, stats, history] = await Promise.all([
      fetchJSON('bios.json'),
      fetchJSON('season-stats.json'),
      fetchJSON('ranking-history.json'),
    ]);
    return { bios, stats, history };
  })();
  return cache.profiles;
}

export async function loadMatches() {
  if (cache.matches) return cache.matches;
  cache.matches = fetchJSON('matches.json');
  return cache.matches;
}

export async function loadH2H() {
  if (cache.h2h) return cache.h2h;
  cache.h2h = (async () => {
    const [h2h, names] = await Promise.all([
      fetchJSON('h2h.json'),
      fetchJSON('h2h-names.json'),
    ]);
    return { h2h, names };
  })();
  return cache.h2h;
}

export async function loadEvents() {
  if (cache.events) return cache.events;
  cache.events = fetchJSON('event-matches.json');
  return cache.events;
}

// ============================================================================
// Formatting & Localization Helpers
// ============================================================================

export function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function bi(zh, en) {
  if (!zh && !en) return '';
  if (!en || zh === en) return `<span class="cn">${esc(zh)}</span><span class="en">${esc(zh)}</span>`;
  return `<span class="cn">${esc(zh)}</span><span class="en">${esc(en)}</span>`;
}

export function num(n) {
  if (n === null || n === undefined || n === '') return '—';
  const v = Number(n);
  return Number.isFinite(v) ? v.toLocaleString('en-US') : '—';
}

export function pct(v, digits = 1) {
  if (v === null || v === undefined || Number.isNaN(Number(v))) return '—';
  return Number(v).toFixed(digits) + '%';
}

export function money(v) {
  if (!v && v !== 0) return '—';
  const n = Number(v);
  if (!Number.isFinite(n)) return '—';
  if (n >= 1_000_000) return '$' + (n / 1_000_000).toFixed(2) + 'M';
  if (n >= 1_000) return '$' + Math.round(n / 1_000).toLocaleString('en-US') + 'K';
  return '$' + n.toLocaleString('en-US');
}

export function avatarUrl(id) {
  return `https://wtafiles.blob.core.windows.net/images/headshots/${encodeURIComponent(id)}.jpg`;
}

export function avatarImg(id, name = '', cls = 'avatar') {
  const fallback = `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="32" fill="#122c22"/><text x="32" y="39" text-anchor="middle" fill="#9db4a6" font-family="sans-serif" font-size="22" font-weight="700">${(name || '?').slice(0, 1).toUpperCase()}</text></svg>`
  )}`;
  return `<img class="${cls}" src="${avatarUrl(id)}" alt="${esc(name)}" loading="lazy" onerror="this.onerror=null;this.src='${fallback}'" />`;
}

export function getPlayerName(core, id, fallbackName = '') {
  const sid = String(id);
  const zhName = core?.zh?.players?.[sid];
  const p = core?.playerById?.get(sid);
  const enName = p?.name || fallbackName || `#${sid}`;
  if (zhName && zhName !== enName) {
    return { zh: zhName, en: enName, html: `${bi(zhName, enName)}` };
  }
  return { zh: enName, en: enName, html: `<span>${esc(enName)}</span>` };
}

export function getTournamentName(core, name) {
  const zhName = core?.zh?.tournaments?.[name];
  if (zhName && zhName !== name) return bi(zhName, name);
  return `<span>${esc(name)}</span>`;
}

export function getCountryName(core, code) {
  const c = String(code || '').trim();
  if (!c) return '—';
  const zhC = core?.zh?.countries?.[c];
  if (zhC && zhC !== c) return bi(zhC, c);
  return `<span>${esc(c)}</span>`;
}

export function surfaceBadge(sfc) {
  const s = String(sfc || '').toUpperCase();
  if (s.includes('CLAY')) return `<span class="pill pill-clay">${bi('红土', 'Clay')}</span>`;
  if (s.includes('GRASS')) return `<span class="pill pill-grass">${bi('草地', 'Grass')}</span>`;
  if (s.includes('HARD')) return `<span class="pill pill-hard">${bi('硬地', 'Hard')}</span>`;
  return `<span class="pill pill-neutral">${esc(sfc || '—')}</span>`;
}

export function levelBadge(lvl) {
  const s = String(lvl || '').toUpperCase();
  if (s.includes('GRAND SLAM') || s === 'G') return `<span class="pill pill-gold">${bi('大满贯', 'Grand Slam')}</span>`;
  if (s.includes('1000') || s === 'PM') return `<span class="pill pill-optic">WTA 1000</span>`;
  if (s.includes('500') || s === 'P') return `<span class="pill pill-neutral">WTA 500</span>`;
  if (s.includes('250') || s === 'I') return `<span class="pill pill-neutral">WTA 250</span>`;
  if (s.includes('FINALS') || s === 'WTA FINALS') return `<span class="pill pill-gold">${bi('年终总决赛', 'Finals')}</span>`;
  return `<span class="pill pill-neutral">${esc(lvl || 'Tour')}</span>`;
}

export function moveBadge(move) {
  if (move === null || move === undefined || move === '') return `<span class="move-flat">—</span>`;
  const m = Number(move);
  if (!Number.isFinite(m)) return `<span class="move-flat">—</span>`;
  if (m > 0) return `<span class="move-up">▲${m}</span>`;
  if (m < 0) return `<span class="move-down">▼${Math.abs(m)}</span>`;
  return `<span class="move-flat" title="本周排名无变化 / No change this week">0</span>`;
}

// ============================================================================
// Tennis Analytics Engine (Derived from matches.json & season-stats.json)
// ============================================================================

export function analyzeMatchLog(matches, seasonYear) {
  const out = {
    season: { w: 0, l: 0 },
    total: { w: 0, l: 0 },
    surfaces: {
      HARD: { w: 0, l: 0 },
      CLAY: { w: 0, l: 0 },
      GRASS: { w: 0, l: 0 },
    },
    tiebreaks: { w: 0, l: 0 },
    deciders: { w: 0, l: 0 },
    vsTop10: { w: 0, l: 0 },
    vsTop20: { w: 0, l: 0 },
    vsTop50: { w: 0, l: 0 },
    recent10: [],
    streak: 0,
  };

  if (!Array.isArray(matches) || matches.length === 0) return out;

  // Sort newest first by date
  const sorted = [...matches].sort((a, b) => String(b.d || '').localeCompare(String(a.d || '')));

  for (let i = 0; i < sorted.length; i++) {
    const m = sorted[i];
    const sc = String(m.sc || '').trim();
    if (!sc || sc === 'W/O' || sc === 'BYE') continue;

    const won = m.w === 1;
    if (i < 10) out.recent10.push(won ? 'W' : 'L');

    if (won) out.total.w++; else out.total.l++;
    if (Number(m.yr) === Number(seasonYear)) {
      if (won) out.season.w++; else out.season.l++;
    }

    const sfc = String(m.sfc || '').toUpperCase();
    if (out.surfaces[sfc]) {
      if (won) out.surfaces[sfc].w++; else out.surfaces[sfc].l++;
    }

    const orank = Number(m.orank);
    if (orank > 0 && orank < 9999) {
      if (orank <= 10) { if (won) out.vsTop10.w++; else out.vsTop10.l++; }
      if (orank <= 20) { if (won) out.vsTop20.w++; else out.vsTop20.l++; }
      if (orank <= 50) { if (won) out.vsTop50.w++; else out.vsTop50.l++; }
    }

    // Score is always from winner's perspective
    const sets = sc.split(/\s+/).filter(Boolean);
    if (sets.length === 3 && !sc.includes('W/O')) {
      if (won) out.deciders.w++; else out.deciders.l++;
    }
    for (const st of sets) {
      if (st.startsWith('7-6')) {
        if (won) out.tiebreaks.w++; else out.tiebreaks.l++;
      } else if (st.startsWith('6-7')) {
        if (won) out.tiebreaks.l++; else out.tiebreaks.w++;
      }
    }
  }

  // Current streak
  for (const m of sorted) {
    const sc = String(m.sc || '').trim();
    if (!sc || sc === 'W/O' || sc === 'BYE') continue;
    if (out.streak === 0) out.streak = m.w === 1 ? 1 : -1;
    else if (out.streak > 0 && m.w === 1) out.streak++;
    else if (out.streak < 0 && m.w === 0) out.streak--;
    else break;
  }

  return out;
}

export function computeRadarAxes(stat, matchAnalytics) {
  const clamp = (v) => Math.max(12, Math.min(99, Math.round(v)));
  const holdPct = Number(stat?.serviceGamesWonPct ?? 68);
  const firstWon = Number(stat?.firstServeWonPct ?? 65);
  const aceRate = stat?.serviceGamesPlayed ? (Number(stat.aces || 0) / Number(stat.serviceGamesPlayed)) : 0.3;
  const serve = clamp((holdPct - 50) * 1.8 + (firstWon - 55) * 0.9 + aceRate * 22);

  const brkPct = Number(stat?.returnGamesWonPct ?? 32);
  const bpConv = Number(stat?.breakPointsConvertedPct ?? 42);
  const ret = clamp((brkPct - 18) * 2.1 + (bpConv - 30) * 0.7);

  const bpSaved = Number(stat?.breakPointsSavedPct ?? 56);
  const tbTotal = matchAnalytics.tiebreaks.w + matchAnalytics.tiebreaks.l;
  const tbPct = tbTotal >= 4 ? (matchAnalytics.tiebreaks.w / tbTotal) * 100 : 50;
  const decTotal = matchAnalytics.deciders.w + matchAnalytics.deciders.l;
  const decPct = decTotal >= 4 ? (matchAnalytics.deciders.w / decTotal) * 100 : 50;
  const clutch = clamp((bpSaved - 42) * 1.4 + (tbPct - 35) * 0.5 + (decPct - 35) * 0.5);

  const t20Total = matchAnalytics.vsTop20.w + matchAnalytics.vsTop20.l;
  const t20Pct = t20Total >= 3 ? (matchAnalytics.vsTop20.w / t20Total) * 100 : 35;
  const bigMatch = clamp(25 + t20Pct * 0.9 + Math.min(20, matchAnalytics.vsTop10.w * 2.5));

  const sfcs = ['HARD', 'CLAY', 'GRASS'].map((k) => {
    const s = matchAnalytics.surfaces[k];
    const tot = s.w + s.l;
    return tot >= 4 ? (s.w / tot) * 100 : null;
  }).filter((v) => v !== null);
  const avgSfc = sfcs.length ? sfcs.reduce((a, b) => a + b, 0) / sfcs.length : 50;
  const versatility = clamp(avgSfc * 1.15);

  return [
    { key: 'serve', zh: '发球统治力', en: 'Serve Power', val: serve },
    { key: 'return', zh: '接发压迫力', en: 'Return Pressure', val: ret },
    { key: 'clutch', zh: '关键分大心脏', en: 'Clutch Factor', val: clutch },
    { key: 'bigMatch', zh: '硬仗 / 强敌', en: 'Big-Match', val: bigMatch },
    { key: 'versatility', zh: '全场地适应', en: 'All-Surface', val: versatility },
  ];
}

export async function getDerivedLeaderboards() {
  if (cache.derivedBoards) return cache.derivedBoards;
  const [core, matches] = await Promise.all([loadCore(), loadMatches()]);
  const season = core.season;

  const boards = {
    clay: [],
    grass: [],
    hard: [],
    tiebreak: [],
    decider: [],
    top10: [],
  };

  for (const p of core.rankings.players || []) {
    const pid = String(p.id);
    const mlog = matches[pid];
    if (!mlog) continue;
    const a = analyzeMatchLog(mlog, season);

    const pushIf = (arr, w, l, minGames) => {
      const tot = w + l;
      if (tot >= minGames) {
        arr.push({ id: p.id, name: p.name, country: p.country, rank: p.rank, w, l, total: tot, pct: (w / tot) * 100 });
      }
    };

    pushIf(boards.clay, a.surfaces.CLAY.w, a.surfaces.CLAY.l, 12);
    pushIf(boards.grass, a.surfaces.GRASS.w, a.surfaces.GRASS.l, 8);
    pushIf(boards.hard, a.surfaces.HARD.w, a.surfaces.HARD.l, 20);
    pushIf(boards.tiebreak, a.tiebreaks.w, a.tiebreaks.l, 10);
    pushIf(boards.decider, a.deciders.w, a.deciders.l, 10);
    pushIf(boards.top10, a.vsTop10.w, a.vsTop10.l, 5);
  }

  for (const k of Object.keys(boards)) {
    boards[k].sort((x, y) => y.pct - x.pct || y.w - x.w);
    boards[k] = boards[k].slice(0, 15);
  }

  cache.derivedBoards = boards;
  return boards;
}

// ============================================================================
// Points Defense (Next 4 Weeks) & Form Index Leaderboards
// ============================================================================

const ROUND_PTS = {
  GS: { W: 2000, F: 1300, SF: 780, S: 780, QF: 430, Q: 430, R16: 240, R32: 130, R64: 70, R128: 10 },
  PM: { W: 1000, F: 650, SF: 390, S: 390, QF: 215, Q: 215, R16: 120, R32: 65, R64: 35, R128: 10 },
  P: { W: 500, F: 325, SF: 195, S: 195, QF: 108, Q: 108, R16: 60, R32: 32, R64: 1 },
  I: { W: 250, F: 163, SF: 98, S: 98, QF: 54, Q: 54, R16: 30, R32: 18, R64: 1 },
};

export function computePointsDefense(core, matches) {
  const asOf = (core.rankings.asOf || '2026-12-07').slice(0, 10);
  const refDate = new Date(asOf);
  const winStart = new Date(refDate);
  winStart.setFullYear(winStart.getFullYear() - 1);
  const winEnd = new Date(winStart);
  winEnd.setDate(winEnd.getDate() + 28);

  const startStr = winStart.toISOString().slice(0, 10);
  const endStr = winEnd.toISOString().slice(0, 10);

  const rows = [];
  for (const p of (core.rankings.players || []).slice(0, 50)) {
    const pid = String(p.id);
    const mlog = matches[pid] || [];
    const byEvent = new Map();

    for (const m of mlog) {
      if (!m.d || m.d < startStr || m.d > endStr) continue;
      const lvl = String(m.lvl || 'I').toUpperCase();
      const tbl = ROUND_PTS[lvl] || ROUND_PTS.I;
      let rnd = String(m.r || 'R32').toUpperCase();
      if (rnd === 'F' && m.w === 1) rnd = 'W';
      const pts = tbl[rnd] || 15;
      const prev = byEvent.get(m.t) || { event: m.t, pts: 0, round: rnd };
      if (pts > prev.pts) byEvent.set(m.t, { event: m.t, pts, round: rnd });
    }

    const events = [...byEvent.values()];
    const defending = events.reduce((acc, e) => acc + e.pts, 0);
    if (defending > 0) {
      rows.push({
        id: p.id,
        name: p.name,
        rank: p.rank,
        points: p.points,
        defending,
        pctOfTotal: p.points ? (defending / p.points) * 100 : 0,
        events,
      });
    }
  }

  rows.sort((a, b) => b.defending - a.defending);
  return { startStr, endStr, rows };
}

export function computeFormLeaderboard(core, matches) {
  const rows = [];
  for (const p of (core.rankings.players || []).slice(0, 100)) {
    const mlog = matches[String(p.id)] || [];
    const sorted = mlog
      .filter((m) => m.sc && m.sc !== 'W/O' && m.sc !== 'BYE')
      .sort((a, b) => String(b.d || '').localeCompare(String(a.d || '')));
    const last10 = sorted.slice(0, 10);
    if (last10.length < 5) continue;

    let pts = 0;
    let maxPts = 0;
    let wins = 0;
    for (let i = 0; i < last10.length; i++) {
      const m = last10[i];
      const rw = 1.25 - i * 0.05;
      const orank = Number(m.orank || 999);
      const ow = orank <= 10 ? 1.5 : orank <= 20 ? 1.3 : orank <= 50 ? 1.1 : 0.9;
      maxPts += rw * ow;
      if (m.w === 1) { wins++; pts += rw * ow; }
    }
    let streak = 0;
    for (const m of sorted) {
      if (streak === 0) streak = m.w === 1 ? 1 : -1;
      else if (streak > 0 && m.w === 1) streak++;
      else if (streak < 0 && m.w === 0) streak--;
      else break;
    }

    rows.push({
      id: p.id,
      name: p.name,
      rank: p.rank,
      formScore: Math.round((pts / Math.max(0.1, maxPts)) * 100),
      wins,
      total: last10.length,
      streak,
      last10: last10.map((m) => (m.w === 1 ? 'W' : 'L')),
    });
  }
  rows.sort((a, b) => b.formScore - a.formScore || b.streak - a.streak);
  return rows;
}

export function formatScoreChips(scoreStr, highlightWin = true) {
  const s = String(scoreStr || '').trim();
  if (!s) return '<span class="mono" style="color:var(--text-mute)">—</span>';
  const tokens = s.split(/\s+/).filter(Boolean);
  return `<span class="score-sets">${tokens.map((tok) => {
    const m = tok.match(/^(\d+-\d+)\((\d+)\)$/);
    const cls = highlightWin ? 'set-chip win-set' : 'set-chip';
    if (m) return `<span class="${cls}">${esc(m[1])}<sup>${esc(m[2])}</sup></span>`;
    return `<span class="${cls}">${esc(tok)}</span>`;
  }).join('')}</span>`;
}

// ============================================================================
// Special Tennis-Expert Leaderboards (Comebacks, Bagels, Dominance, Slams, Lefties)
// ============================================================================

export async function getSpecialLeaderboards() {
  if (cache.specialBoards) return cache.specialBoards;
  const [core, profiles, matches] = await Promise.all([loadCore(), loadProfiles(), loadMatches()]);

  const leftyIds = new Set(
    Object.entries(profiles.bios || {})
      .filter(([, b]) => String(b.hand || '').toLowerCase().includes('left'))
      .map(([id]) => id)
  );

  const boards = {
    comeback: [],
    bagels: [],
    dominance: [],
    aceDf: [],
    slam: [],
    vsLefty: [],
  };

  for (const p of core.rankings.players || []) {
    const pid = String(p.id);
    const mlog = matches[pid] || [];
    const st = profiles.stats[pid];

    let lostS1 = 0, cbWins = 0, bagels = 0;
    let slamW = 0, slamL = 0;
    let leftW = 0, leftL = 0;

    for (const m of mlog) {
      const sc = String(m.sc || '').trim();
      if (!sc || sc === 'W/O' || sc === 'BYE') continue;
      const won = m.w === 1;
      const sets = sc.split(/\s+/).filter(Boolean);

      // Set 1 comeback check
      const s1 = sets[0]?.match(/^(\d+)-(\d+)/);
      if (s1 && !sc.includes('RET')) {
        const a = Number(s1[1]);
        const b = Number(s1[2]);
        if (won && a < b) { lostS1++; cbWins++; }
        else if (!won && a > b) { lostS1++; }
      }

      // 6-0 Bagels won
      for (const tok of sets) {
        if (won && tok.startsWith('6-0')) bagels++;
        if (!won && tok.startsWith('0-6')) bagels++;
      }

      // Grand Slams
      if (String(m.lvl || '').toUpperCase() === 'GS') {
        if (won) slamW++; else slamL++;
      }

      // vs Left-Handed
      if (m.oid && leftyIds.has(String(m.oid))) {
        if (won) leftW++; else leftL++;
      }
    }

    if (lostS1 >= 15) {
      boards.comeback.push({ id: p.id, name: p.name, w: cbWins, l: lostS1 - cbWins, val: (cbWins / lostS1) * 100, label: `${((cbWins / lostS1) * 100).toFixed(1)}% (${cbWins}/${lostS1})` });
    }
    if (bagels >= 5) {
      boards.bagels.push({ id: p.id, name: p.name, val: bagels, label: `${bagels} 颗蛋` });
    }
    if (slamW + slamL >= 12) {
      const tot = slamW + slamL;
      boards.slam.push({ id: p.id, name: p.name, val: (slamW / tot) * 100, label: `${((slamW / tot) * 100).toFixed(1)}% (${slamW}-${slamL})` });
    }
    if (leftW + leftL >= 8) {
      const tot = leftW + leftL;
      boards.vsLefty.push({ id: p.id, name: p.name, val: (leftW / tot) * 100, label: `${((leftW / tot) * 100).toFixed(1)}% (${leftW}-${leftL})` });
    }

    if (st && Number(st.matches || 0) >= 20) {
      const hold = Number(st.serviceGamesWonPct || 0);
      const brk = Number(st.returnGamesWonPct || 0);
      const dom = hold + brk - 100;
      boards.dominance.push({ id: p.id, name: p.name, val: dom, label: `${dom >= 0 ? '+' : ''}${dom.toFixed(1)}%` });

      const df = Number(st.doubleFaults || 0);
      const aces = Number(st.aces || 0);
      if (df >= 10) {
        const ratio = aces / df;
        boards.aceDf.push({ id: p.id, name: p.name, val: ratio, label: `${ratio.toFixed(2)} (${aces}/${df})` });
      }
    }
  }

  for (const k of Object.keys(boards)) {
    boards[k].sort((a, b) => b.val - a.val);
    boards[k] = boards[k].slice(0, 12);
  }
  cache.specialBoards = boards;
  return boards;
}

/**
 * Estimate Singles Champion & Runner-Up payout from official total event purse.
 * Official WTA feed provides total prize pool only; ratios reflect standard tour distributions.
 */
export function estimateEventPayouts(ev) {
  const total = Number(ev?.prize || 0);
  if (!total) return null;
  const lvl = String(ev.level || '').toUpperCase();
  let champRatio = 0.132;
  let runnerRatio = 0.075;
  if (lvl.includes('GRAND SLAM')) {
    champRatio = 0.052; // GS total pool includes men/doubles/qualifying
    runnerRatio = 0.026;
  } else if (lvl.includes('FINALS')) {
    champRatio = 0.31;
    runnerRatio = 0.16;
  } else if (lvl.includes('1000')) {
    champRatio = 0.13;
    runnerRatio = 0.069;
  } else if (lvl.includes('500')) {
    champRatio = 0.155;
    runnerRatio = 0.095;
  } else if (lvl.includes('250')) {
    champRatio = 0.132;
    runnerRatio = 0.078;
  } else if (lvl.includes('125')) {
    champRatio = 0.13;
    runnerRatio = 0.07;
  }
  return {
    total,
    champion: Math.round(total * champRatio),
    runnerUp: Math.round(total * runnerRatio),
  };
}
