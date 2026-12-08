import { predictTennisMatch } from '../aiPredictor.js';
import { renderRadarChart } from '../charts.js';
import {
  avatarImg,
  bi,
  esc,
  getPlayerName,
  loadCore,
  loadH2H,
  loadMatches,
  loadProfiles,
} from '../data.js';

export async function renderPredictor(root, idA = null, idB = null) {
  const [core, profiles, matches, h2hData] = await Promise.all([
    loadCore(),
    loadProfiles(),
    loadMatches(),
    loadH2H(),
  ]);

  const players = core.rankings.players || [];
  let pa = String(idA || players[0]?.id || '324166');
  let pb = String(idB || players[1]?.id || '320760');
  if (pa === pb && players.length > 1) pb = String(players[1].id);

  let surface = 'HARD';
  let level = 'WTA 1000';
  let depth = 'deep';

  const isEn = (document.documentElement.getAttribute('data-lang') || 'both') === 'en';
  const options = players.map((p) => {
    const nm = getPlayerName(core, p.id, p.name);
    const label = isEn ? `#${p.rank} ${esc(p.name)}` : `#${p.rank} ${esc(nm.zh)} (${esc(p.name)})`;
    return `<option value="${p.id}">${label}</option>`;
  }).join('');

  root.innerHTML = `
    <div class="section-head">
      <div>
        <h1 class="section-title">${bi('AI 网球赛果预测实验室', 'AI Match Predictor')}</h1>
        <p class="section-sub">${bi('参照多因子逻辑回归架构，融合世界排名、场地实测胜率、发接发对位、H2H 心理优势与近 10 场加权状态分，生成可审计推理链', 'Multi-factor tennis prediction engine combining rank power, surface win rate, serve/return matchup, H2H, and opponent-weighted form')}</p>
      </div>
    </div>

    <div class="card" style="margin-bottom:18px;">
      <div style="display:grid;grid-template-columns:1fr auto 1fr;gap:12px;align-items:center;margin-bottom:14px;">
        <select id="predA" class="select-control" style="width:100%;">${options}</select>
        <button type="button" id="predSwap" class="chip-btn">⇄ VS</button>
        <select id="predB" class="select-control" style="width:100%;">${options}</select>
      </div>

      <div class="filter-bar" style="margin-bottom:0;justify-content:space-between;">
        <div class="chip-group">
          <button type="button" class="chip-btn active" data-psfc="HARD">${bi('硬地 HARD', 'Hard')}</button>
          <button type="button" class="chip-btn" data-psfc="CLAY">${bi('红土 CLAY', 'Clay')}</button>
          <button type="button" class="chip-btn" data-psfc="GRASS">${bi('草地 GRASS', 'Grass')}</button>
        </div>
        <div class="chip-group">
          <button type="button" class="chip-btn" data-plvl="Grand Slam">${bi('大满贯', 'Grand Slam')}</button>
          <button type="button" class="chip-btn active" data-plvl="WTA 1000">WTA 1000</button>
          <button type="button" class="chip-btn" data-plvl="WTA 500">WTA 500</button>
        </div>
        <div class="chip-group">
          <button type="button" class="chip-btn active" data-pdep="deep">${bi('深度 5 因子', 'Deep 5-Factor')}</button>
          <button type="button" class="chip-btn" data-pdep="fast">${bi('快速基准', 'Fast Baseline')}</button>
        </div>
      </div>
    </div>

    <div id="predOutput"></div>
  `;

  const selA = document.getElementById('predA');
  const selB = document.getElementById('predB');
  selA.value = pa;
  selB.value = pb;

  function runPrediction() {
    pa = selA.value;
    pb = selB.value;
    const out = document.getElementById('predOutput');
    if (pa === pb) {
      out.innerHTML = `<div class="card"><p class="section-sub">${bi('请选择两位不同的球员进行预测。', 'Please select two different players.')}</p></div>`;
      return;
    }

    const res = predictTennisMatch({
      core, profiles, matches, h2hData,
      idA: pa, idB: pb, surface, level, depth,
    });

    const confLabel = res.confidence === 'high'
      ? bi('高置信度', 'High Confidence')
      : res.confidence === 'medium'
        ? bi('中等倾向', 'Moderate Edge')
        : bi('五五开焦灼战', 'Toss-up');

    out.innerHTML = `
      <div class="card" style="margin-bottom:18px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
          <div style="display:flex;align-items:center;gap:12px;">
            ${avatarImg(pa, res.pA.name, 'avatar avatar-lg')}
            <div>
              <div class="bi-stack" style="font-weight:700;font-size:18px;color:var(--optic)">${bi(res.zhA, res.pA.name)}</div>
              <div class="mono" style="font-size:12px;color:var(--text-dim)">#${res.pA.rank} · ${bi('状态分', 'Form')} ${res.formA.score}</div>
            </div>
          </div>

          <div style="text-align:center;">
            <span class="pill pill-gold" style="margin-bottom:6px;">${confLabel}</span>
            <div class="mono" style="font-size:28px;font-weight:700;color:var(--text-hi);">
              ${bi('预测比分', 'Projected')}: <span style="color:var(--optic)">${res.predictedScore}</span>
            </div>
            <div class="mono" style="font-size:12px;color:var(--text-dim);margin-top:2px;">
              ${bi('抢七出现概率', 'Tiebreak Likelihood')}: ${res.tiebreakLikely}%
            </div>
          </div>

          <div style="display:flex;align-items:center;gap:12px;flex-direction:row-reverse;text-align:right;">
            ${avatarImg(pb, res.pB.name, 'avatar avatar-lg')}
            <div>
              <div class="bi-stack" style="font-weight:700;font-size:18px;color:#67b8ff">${bi(res.zhB, res.pB.name)}</div>
              <div class="mono" style="font-size:12px;color:var(--text-dim)">#${res.pB.rank} · ${bi('状态分', 'Form')} ${res.formB.score}</div>
            </div>
          </div>
        </div>

        <div class="prob-bar-wrap">
          <div class="prob-fill-a" style="width:${res.probA}%"></div>
          <div class="prob-fill-b" style="width:${res.probB}%"></div>
        </div>
        <div style="display:flex;justify-content:space-between;font-family:var(--font-mono);font-size:15px;font-weight:700;">
          <span style="color:var(--optic)">${res.probA}%</span>
          <span style="color:#67b8ff">${res.probB}%</span>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="section-head">
            <h2 class="section-title" style="font-size:18px;">${bi('AI 推理链 (Reasoning Trail)', 'Auditable Reasoning Trail')}</h2>
          </div>
          ${res.steps.map((st, idx) => {
            const edgeBadge = st.edge === 'A'
              ? `<span class="pill pill-optic">${bi(res.zhA, res.pA.name)} ${bi('占优', 'Edge')}</span>`
              : st.edge === 'B'
                ? `<span class="pill pill-hard">${bi(res.zhB, res.pB.name)} ${bi('占优', 'Edge')}</span>`
                : `<span class="pill pill-neutral">${bi('均势', 'Even')}</span>`;
            return `
              <div class="reason-step">
                <div>
                  <div style="font-weight:700;font-size:13.5px;color:var(--text-hi);">
                    <span class="mono" style="color:var(--text-mute);margin-right:6px;">0${idx + 1}</span>
                    ${bi(st.zhTitle, st.enTitle)}
                    <span class="mono" style="font-size:11px;color:var(--text-mute);margin-left:6px;">(${st.weight})</span>
                  </div>
                  <div style="font-size:12.5px;color:var(--text-dim);margin-top:3px;">${bi(st.zhSummary, st.enSummary)}</div>
                </div>
                ${edgeBadge}
              </div>
            `;
          }).join('')}
        </div>

        <div class="card">
          <div class="section-head">
            <h2 class="section-title" style="font-size:18px;">${bi('双人五维战力对位雷达', 'Dual 5-Axis Matchup Radar')}</h2>
          </div>
          ${renderRadarChart(res.radarA, '#d8f236', res.radarB, '#3b8ee8')}
        </div>
      </div>
    `;
  }

  selA.addEventListener('change', runPrediction);
  selB.addEventListener('change', runPrediction);
  document.getElementById('predSwap').addEventListener('click', () => {
    const t = selA.value; selA.value = selB.value; selB.value = t; runPrediction();
  });

  root.querySelectorAll('[data-psfc]').forEach((b) => {
    b.addEventListener('click', () => {
      root.querySelectorAll('[data-psfc]').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      surface = b.dataset.psfc;
      runPrediction();
    });
  });
  root.querySelectorAll('[data-plvl]').forEach((b) => {
    b.addEventListener('click', () => {
      root.querySelectorAll('[data-plvl]').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      level = b.dataset.plvl;
      runPrediction();
    });
  });
  root.querySelectorAll('[data-pdep]').forEach((b) => {
    b.addEventListener('click', () => {
      root.querySelectorAll('[data-pdep]').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      depth = b.dataset.pdep;
      runPrediction();
    });
  });

  runPrediction();
}
