import { renderRadarChart } from '../charts.js';
import {
  analyzeMatchLog,
  avatarImg,
  bi,
  computeRadarAxes,
  esc,
  formatScoreChips,
  getCountryName,
  getPlayerName,
  getTournamentName,
  loadCore,
  loadH2H,
  loadMatches,
  loadProfiles,
  pct,
  surfaceBadge,
} from '../data.js';

export async function renderH2H(root, idA = '324166', idB = '320760') {
  const [core, profiles, h2hData] = await Promise.all([
    loadCore(),
    loadProfiles(),
    loadH2H(),
  ]);

  const players = core.rankings.players || [];
  let pa = String(idA || players[0]?.id || '324166');
  let pb = String(idB || players[1]?.id || '320760');
  if (pa === pb && players.length > 1) pb = String(players[1].id);

  const playerOptions = players.map((p) => {
    const nm = getPlayerName(core, p.id, p.name);
    return `<option value="${p.id}">#${p.rank} ${esc(nm.zh)} (${esc(p.name)})</option>`;
  }).join('');

  root.innerHTML = `
    <div class="section-head">
      <div>
        <h1 class="section-title">${bi('任意双人交手实验室 (H2H Lab)', 'Any-vs-Any Head-to-Head Lab')}</h1>
        <p class="section-sub">${bi('支持任意 Top 300 球员即时交手检索、双人五维雷达叠加、发接发能力对位与全部交手时间线', 'Instant matchup comparison across all Top 300 players: dual radar, serve/return splits & meeting history')}</p>
      </div>
    </div>

    <div class="card" style="margin-bottom:18px;">
      <div style="display:grid;grid-template-columns:1fr auto 1fr;gap:12px;align-items:center;">
        <select id="h2hSelectA" class="select-control" style="width:100%;">${playerOptions}</select>
        <button type="button" id="h2hSwapBtn" class="chip-btn" title="Swap Players">⇄ VS</button>
        <select id="h2hSelectB" class="select-control" style="width:100%;">${playerOptions}</select>
      </div>
    </div>

    <div id="h2hStage"></div>
  `;

  const selA = document.getElementById('h2hSelectA');
  const selB = document.getElementById('h2hSelectB');
  selA.value = pa;
  selB.value = pb;

  const updateRoute = () => {
    location.hash = `#h2h/${selA.value}/${selB.value}`;
  };
  selA.addEventListener('change', updateRoute);
  selB.addEventListener('change', updateRoute);
  document.getElementById('h2hSwapBtn').addEventListener('click', () => {
    const tmp = selA.value;
    selA.value = selB.value;
    selB.value = tmp;
    updateRoute();
  });

  await renderMatchup(document.getElementById('h2hStage'), core, profiles, h2hData, pa, pb);
}

async function renderMatchup(stage, core, profiles, h2hData, idA, idB) {
  const pA = core.playerById.get(idA) || profiles.bios[idA] || { id: idA, name: `#${idA}` };
  const pB = core.playerById.get(idB) || profiles.bios[idB] || { id: idB, name: `#${idB}` };
  const nmA = getPlayerName(core, idA, pA.name);
  const nmB = getPlayerName(core, idB, pB.name);

  const pairKey = [Number(idA), Number(idB)].sort((x, y) => x - y).join('-');
  const rec = h2hData.h2h[pairKey];
  let winsA = 0, winsB = 0, totalMeetings = 0, meetings = [];
  if (rec) {
    const aIsFirst = String(rec.a) === String(idA);
    winsA = aIsFirst ? rec.aWins : rec.bWins;
    winsB = aIsFirst ? rec.bWins : rec.aWins;
    totalMeetings = rec.n || (winsA + winsB);
    const seen = new Set();
    const raw = (rec.meetings || []).slice().sort((x, y) => String(y.d || '').localeCompare(String(x.d || '')));
    for (const m of raw) {
      const sig = `${m.d}|${m.t}|${m.r}|${m.sc}`;
      if (!seen.has(sig)) {
        seen.add(sig);
        meetings.push(m);
      }
    }
  }

  const statA = profiles.stats[idA] || {};
  const statB = profiles.stats[idB] || {};

  const dualBar = (zh, en, va, vb) => {
    const a = Number(va || 0);
    const b = Number(vb || 0);
    const sum = a + b || 1;
    return `
      <div class="h2h-bar-row">
        <div class="h2h-bar-labels">
          <span class="val-a">${pct(va)}</span>
          <span class="metric">${bi(zh, en)}</span>
          <span class="val-b">${pct(vb)}</span>
        </div>
        <div class="h2h-bar-track">
          <div class="h2h-bar-a" style="width:${(a / sum) * 100}%"></div>
          <div class="h2h-bar-b" style="width:${(b / sum) * 100}%"></div>
        </div>
      </div>
    `;
  };

  stage.innerHTML = `
    <div class="card" style="margin-bottom:18px;">
      <div style="display:grid;grid-template-columns:1fr auto 1fr;gap:16px;align-items:center;text-align:center;">
        <a href="#player/${idA}" style="display:flex;flex-direction:column;align-items:center;gap:8px;">
          ${avatarImg(idA, pA.name, 'avatar avatar-lg')}
          <div class="bi-stack" style="font-weight:700;font-size:17px;color:var(--optic);">${nmA.html}</div>
          <div class="mono" style="font-size:12px;color:var(--text-dim);">#${pA.rank ?? '—'} · ${getCountryName(core, pA.country)}</div>
        </a>

        <div>
          <div class="mono" style="font-size:11px;letter-spacing:0.12em;color:var(--text-mute);margin-bottom:4px;">CAREER H2H</div>
          <div class="mono" style="font-size:38px;font-weight:700;color:var(--text-hi);line-height:1;">
            <span style="color:var(--optic)">${winsA}</span>
            <span style="color:var(--text-mute);margin:0 6px;">:</span>
            <span style="color:#67b8ff">${winsB}</span>
          </div>
          <div style="font-size:12px;color:var(--text-dim);margin-top:6px;">${totalMeetings} ${bi('次生涯交手', 'career meetings')}</div>
        </div>

        <a href="#player/${idB}" style="display:flex;flex-direction:column;align-items:center;gap:8px;">
          ${avatarImg(idB, pB.name, 'avatar avatar-lg')}
          <div class="bi-stack" style="font-weight:700;font-size:17px;color:#67b8ff;">${nmB.html}</div>
          <div class="mono" style="font-size:12px;color:var(--text-dim);">#${pB.rank ?? '—'} · ${getCountryName(core, pB.country)}</div>
        </a>
      </div>
    </div>

    <div class="grid-2" style="margin-bottom:18px;">
      <div class="card">
        <div class="section-head">
          <h2 class="section-title" style="font-size:18px;">${bi('双人五维能力叠加雷达', 'Dual 5-Axis Radar Overlay')}</h2>
          <div style="font-size:12px;">
            <span style="color:var(--optic)">● ${esc(nmA.zh)}</span>
            <span style="color:#67b8ff;margin-left:10px;">● ${esc(nmB.zh)}</span>
          </div>
        </div>
        <div id="h2hDualRadar"><div class="boot-skeleton" style="padding:36px;"><div class="spinner"></div></div></div>
      </div>

      <div class="card">
        <div class="section-head">
          <h2 class="section-title" style="font-size:18px;">${bi('赛季发接发能力对位', 'Serve & Return Comparison')}</h2>
        </div>
        ${dualBar('一发成功率', '1st Serve %', statA.firstServePct, statB.firstServePct)}
        ${dualBar('一发得分率', '1st Serve Won %', statA.firstServeWonPct, statB.firstServeWonPct)}
        ${dualBar('二发得分率', '2nd Serve Won %', statA.secondServeWonPct, statB.secondServeWonPct)}
        ${dualBar('保发率', 'Hold %', statA.serviceGamesWonPct, statB.serviceGamesWonPct)}
        ${dualBar('破发率', 'Break %', statA.returnGamesWonPct, statB.returnGamesWonPct)}
        ${dualBar('挽救破发点', 'BP Saved %', statA.breakPointsSavedPct, statB.breakPointsSavedPct)}
      </div>
    </div>

    <div class="card">
      <div class="section-head">
        <h2 class="section-title" style="font-size:18px;">${bi('历史交手时间线', 'Meeting Timeline')}</h2>
      </div>
      ${meetings.length ? `
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>${bi('日期', 'Date')}</th>
                <th>${bi('赛事', 'Tournament')}</th>
                <th>${bi('场地', 'Surface')}</th>
                <th>${bi('轮次', 'Round')}</th>
                <th>${bi('胜者', 'Winner')}</th>
                <th>${bi('比分', 'Score')}</th>
              </tr>
            </thead>
            <tbody>
              ${meetings.map((m) => {
                const winnerId = String(m.w) === String(idA) ? idA : String(m.w) === String(idB) ? idB : (String(m.w) === 'a' ? rec.a : rec.b);
                const wNameHtml = String(winnerId) === String(idA) ? nmA.html : nmB.html;
                const wColor = String(winnerId) === String(idA) ? 'var(--optic)' : '#67b8ff';
                return `
                  <tr>
                    <td class="mono" style="font-size:12px;color:var(--text-dim)">${esc(m.d)}</td>
                    <td>${getTournamentName(core, m.t)}</td>
                    <td>${surfaceBadge(m.s || m.sfc)}</td>
                    <td class="mono" style="font-size:12px;">${esc(m.r)}</td>
                    <td><span class="winner-highlight" style="border-left-color:${wColor};">✓ ${wNameHtml}</span></td>
                    <td>${formatScoreChips(m.sc, true)}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      ` : `<p class="section-sub">${bi('两位球员在职业巡回赛暂无交手记录。', 'No previous WTA main-tour meetings recorded.')}</p>`}
    </div>
  `;

  // Hydrate dual radar from matches.json
  const matches = await loadMatches();
  const axA = computeRadarAxes(statA, analyzeMatchLog(matches[idA] || [], core.season));
  const axB = computeRadarAxes(statB, analyzeMatchLog(matches[idB] || [], core.season));
  const radarBox = document.getElementById('h2hDualRadar');
  if (radarBox) radarBox.innerHTML = renderRadarChart(axA, '#d8f236', axB, '#3b8ee8');
}
