/**
 * Deterministic Multi-Factor WTA Tennis Match Prediction Engine
 * Inspired by snooker-analytics aiPredictor.js, adapted for WTA surface,
 * serve/return matchups, H2H, opponent-weighted form, and clutch tiebreak/decider data.
 */

import { analyzeMatchLog, computeRadarAxes } from './data.js';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function logistic(x) {
  return 1 / (1 + Math.exp(-x));
}

export function computeFormIndex(matches) {
  if (!Array.isArray(matches) || !matches.length) {
    return { score: 50, wins: 0, count: 0, streak: 0, last10: [] };
  }
  const sorted = [...matches]
    .filter((m) => m.sc && m.sc !== 'W/O' && m.sc !== 'BYE')
    .sort((a, b) => String(b.d || '').localeCompare(String(a.d || '')));

  const last10 = sorted.slice(0, 10);
  if (!last10.length) return { score: 50, wins: 0, count: 0, streak: 0, last10: [] };

  let pts = 0;
  let maxPts = 0;
  let wins = 0;
  for (let i = 0; i < last10.length; i++) {
    const m = last10[i];
    const recencyWeight = 1.25 - i * 0.05; // newest matches weigh more
    const orank = Number(m.orank || 999);
    const oppWeight = orank <= 10 ? 1.5 : orank <= 20 ? 1.3 : orank <= 50 ? 1.1 : 0.9;
    const w = recencyWeight * oppWeight;
    maxPts += w;
    if (m.w === 1) {
      wins++;
      pts += w;
    }
  }

  let streak = 0;
  for (const m of sorted) {
    if (streak === 0) streak = m.w === 1 ? 1 : -1;
    else if (streak > 0 && m.w === 1) streak++;
    else if (streak < 0 && m.w === 0) streak--;
    else break;
  }

  const score = Math.round(clamp((pts / Math.max(0.1, maxPts)) * 100, 5, 99));
  return {
    score,
    wins,
    count: last10.length,
    streak,
    last10: last10.map((m) => (m.w === 1 ? 'W' : 'L')),
  };
}

export function predictTennisMatch({
  core,
  profiles,
  matches,
  h2hData,
  idA,
  idB,
  surface = 'HARD',
  level = 'WTA 1000',
  depth = 'deep',
}) {
  const pidA = String(idA);
  const pidB = String(idB);
  if (!pidA || !pidB || pidA === pidB) return null;

  const pA = core.playerById.get(pidA) || profiles.bios[pidA] || { id: pidA, name: `#${pidA}`, rank: 150, points: 400 };
  const pB = core.playerById.get(pidB) || profiles.bios[pidB] || { id: pidB, name: `#${pidB}`, rank: 150, points: 400 };

  const zhA = core.zh?.players?.[pidA] || pA.name;
  const zhB = core.zh?.players?.[pidB] || pB.name;

  const statA = profiles.stats[pidA] || {};
  const statB = profiles.stats[pidB] || {};
  const mlogA = matches[pidA] || [];
  const mlogB = matches[pidB] || [];

  const anA = analyzeMatchLog(mlogA, core.season);
  const anB = analyzeMatchLog(mlogB, core.season);
  const formA = computeFormIndex(mlogA);
  const formB = computeFormIndex(mlogB);
  const radarA = computeRadarAxes(statA, anA);
  const radarB = computeRadarAxes(statB, anB);

  // 1. Ranking & Points Power
  const rankA = Number(pA.rank || 150);
  const rankB = Number(pB.rank || 150);
  const ptsA = Number(pA.points || 300);
  const ptsB = Number(pB.points || 300);
  const rankScore = clamp((Math.log(rankB + 2) - Math.log(rankA + 2)) * 0.72 + ((ptsA - ptsB) / 6500), -1.35, 1.35);

  // 2. Surface-Specific Win Rate
  const sfcKey = String(surface || 'HARD').toUpperCase();
  const sA = anA.surfaces[sfcKey] || { w: 0, l: 0 };
  const sB = anB.surfaces[sfcKey] || { w: 0, l: 0 };
  const totSA = sA.w + sA.l;
  const totSB = sB.w + sB.l;
  const wrA = totSA >= 4 ? (sA.w / totSA) * 100 : (anA.total.w + anA.total.l ? (anA.total.w / (anA.total.w + anA.total.l)) * 100 : 50);
  const wrB = totSB >= 4 ? (sB.w / totSB) * 100 : (anB.total.w + anB.total.l ? (anB.total.w / (anB.total.w + anB.total.l)) * 100 : 50);
  const surfaceScore = clamp((wrA - wrB) / 22, -1.25, 1.25);

  // 3. Serve vs Return Matchup
  const holdA = Number(statA.serviceGamesWonPct ?? 66);
  const holdB = Number(statB.serviceGamesWonPct ?? 66);
  const brkA = Number(statA.returnGamesWonPct ?? 33);
  const brkB = Number(statB.returnGamesWonPct ?? 33);
  const edgeA = (holdA - brkB * 0.65) + (brkA - holdB * 0.35);
  const edgeB = (holdB - brkA * 0.65) + (brkB - holdA * 0.35);
  const matchupScore = clamp((edgeA - edgeB) / 18, -1.1, 1.1);

  // 4. Direct H2H
  const pairKey = [Number(pidA), Number(pidB)].sort((x, y) => x - y).join('-');
  const rec = h2hData.h2h[pairKey];
  let winsA = 0, winsB = 0;
  if (rec) {
    const aIsFirst = String(rec.a) === pidA;
    winsA = aIsFirst ? rec.aWins : rec.bWins;
    winsB = aIsFirst ? rec.bWins : rec.aWins;
  }
  const h2hTotal = winsA + winsB;
  const h2hScore = h2hTotal > 0 ? clamp(((winsA - winsB) / Math.max(h2hTotal, 3)) * 1.15, -0.95, 0.95) : 0;

  // 5. Form Index & Clutch
  const clutchA = radarA.find((x) => x.key === 'clutch')?.val ?? 50;
  const clutchB = radarB.find((x) => x.key === 'clutch')?.val ?? 50;
  const formScore = clamp(((formA.score - formB.score) / 30) + ((clutchA - clutchB) / 60), -0.95, 0.95);

  const rawLogit = depth === 'fast'
    ? rankScore * 0.62 + surfaceScore * 0.55 + h2hScore * 0.45
    : rankScore * 0.44 + surfaceScore * 0.52 + matchupScore * 0.46 + h2hScore * 0.42 + formScore * 0.45;

  const tierMul = level === 'Grand Slam' ? 1.12 : level === 'WTA 1000' ? 1.05 : 0.96;
  const probA = clamp(Math.round(logistic(rawLogit * tierMul) * 1000) / 10, 7.5, 92.5);
  const probB = Math.round((100 - probA) * 10) / 10;

  const winnerIsA = probA >= probB;
  const favProb = Math.max(probA, probB);
  const predictedScore = favProb >= 67 ? (winnerIsA ? '2 - 0' : '0 - 2') : (winnerIsA ? '2 - 1' : '1 - 2');
  const tiebreakLikely = Math.min(78, Math.round(28 + (holdA + holdB - 125) * 1.1));
  const spread = Math.abs(probA - probB);
  const confidence = spread >= 26 ? 'high' : spread >= 10 ? 'medium' : 'tossup';

  const edgeOf = (v) => (v > 0.12 ? 'A' : v < -0.12 ? 'B' : 'even');

  const steps = [
    {
      id: 'rank',
      zhTitle: '世界排名与积分战力基准',
      enTitle: 'World Ranking & Points Power',
      zhSummary: `${zhA} (#${rankA}, ${ptsA.toLocaleString()} pts) vs ${zhB} (#${rankB}, ${ptsB.toLocaleString()} pts)`,
      enSummary: `${pA.name} (#${rankA}) vs ${pB.name} (#${rankB})`,
      edge: edgeOf(rankScore),
      weight: depth === 'fast' ? '38%' : '20%',
      score: rankScore,
    },
    {
      id: 'surface',
      zhTitle: `${sfcKey} 场地实测胜率`,
      enTitle: `${sfcKey} Surface Win Rate`,
      zhSummary: `${zhA} ${wrA.toFixed(1)}% (${sA.w}W-${sA.l}L) vs ${zhB} ${wrB.toFixed(1)}% (${sB.w}W-${sB.l}L)`,
      enSummary: `${wrA.toFixed(1)}% vs ${wrB.toFixed(1)}% on ${sfcKey}`,
      edge: edgeOf(surfaceScore),
      weight: depth === 'fast' ? '34%' : '23%',
      score: surfaceScore,
    },
    ...(depth === 'deep' ? [{
      id: 'matchup',
      zhTitle: '发球保发 vs 接发破发对位',
      enTitle: 'Serve Hold vs Return Break Matchup',
      zhSummary: `保发率 ${holdA.toFixed(1)}% vs ${holdB.toFixed(1)}% · 破发率 ${brkA.toFixed(1)}% vs ${brkB.toFixed(1)}%`,
      enSummary: `Hold ${holdA.toFixed(1)}% vs ${holdB.toFixed(1)}% · Break ${brkA.toFixed(1)}% vs ${brkB.toFixed(1)}%`,
      edge: edgeOf(matchupScore),
      weight: '20%',
      score: matchupScore,
    }] : []),
    {
      id: 'h2h',
      zhTitle: '历史交手 (H2H) 心理优势',
      enTitle: 'Career Head-to-Head Edge',
      zhSummary: h2hTotal > 0 ? `历史交手 ${winsA} : ${winsB} (共 ${h2hTotal} 场)` : '巡回赛暂无交手记录，此项均势',
      enSummary: h2hTotal > 0 ? `Career H2H ${winsA}-${winsB} (${h2hTotal} meetings)` : 'No prior tour meetings',
      edge: edgeOf(h2hScore),
      weight: depth === 'fast' ? '28%' : '18%',
      score: h2hScore,
    },
    ...(depth === 'deep' ? [{
      id: 'form',
      zhTitle: '近期状态指数与关键分大心脏',
      enTitle: 'Recent Form Index & Clutch Factor',
      zhSummary: `近10场加权状态分 ${formA.score} vs ${formB.score} · 大心脏指数 ${clutchA} vs ${clutchB}`,
      enSummary: `L10 Form Index ${formA.score} vs ${formB.score} · Clutch ${clutchA} vs ${clutchB}`,
      edge: edgeOf(formScore),
      weight: '19%',
      score: formScore,
    }] : []),
  ];

  return {
    pA, pB, zhA, zhB,
    probA, probB,
    predictedScore,
    tiebreakLikely,
    confidence,
    steps,
    radarA, radarB,
    formA, formB,
  };
}
