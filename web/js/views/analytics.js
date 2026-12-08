import {
  avatarImg,
  bi,
  computeFormLeaderboard,
  computePointsDefense,
  esc,
  getDerivedLeaderboards,
  getPlayerName,
  getSpecialLeaderboards,
  loadCore,
  loadMatches,
  loadProfiles,
  money,
  num,
} from '../data.js';

const WTA_BOARD_ZH = {
  aces: 'Ace 球总数榜',
  doubleFaults: '双误榜',
  firstServePct: '一发成功率榜',
  firstServeWonPct: '一发得分率榜',
  secondServeWonPct: '二发得分率榜',
  serviceGamesWonPct: '保发率榜',
  returnGamesWonPct: '破发率榜',
  returnPointsWonPct: '接发得分率榜',
  breakPointsSavedPct: '挽救破发点率榜',
  breakPointsConvertedPct: '破发点兑现率榜',
  totalPointsWonPct: '总得分率榜',
  servicePointsWonPct: '发球得分率榜',
};

export async function renderAnalytics(root) {
  const core = await loadCore();
  const { leaderboards } = core;

  root.innerHTML = `
    <div class="section-head">
      <div>
        <h1 class="section-title">${bi('巡回赛深度数据榜单', 'Tour Analytics & Leaderboards')}</h1>
        <p class="section-sub">${bi('包含官方赛季发接发榜单、现役生涯荣誉榜，以及基于比赛日志推导的场地之王、抢七女王与 Top 10 杀手榜', 'Official season & career leaders plus fan-derived Surface, Tiebreak, Decider & Giant-Killer leaderboards')}</p>
      </div>
    </div>

    <div class="chip-group" style="margin-bottom:18px;" id="analyticsTabs">
      <button type="button" class="chip-btn active" data-atab="derived">${bi('🔥 球迷深度榜 (场地 / 抢七 / 强敌)', 'Fan Telemetry (Surface / Clutch)')}</button>
      <button type="button" class="chip-btn" data-atab="special">${bi('💎 特色高阶榜 (逆转 / 送蛋 / 保破差)', 'Special Insights (Comeback / Bagels)')}</button>
      <button type="button" class="chip-btn" data-atab="prize">${bi('💰 奖金排行榜 (单赛季 / 生涯)', 'Prize Money (Season & Career)')}</button>
      <button type="button" class="chip-btn" data-atab="defense">${bi('🛡️ 未来四周保分压力榜', '4-Week Points Defense')}</button>
      <button type="button" class="chip-btn" data-atab="form">${bi('⚡ 近期状态与连胜榜', 'Form Index & Streaks')}</button>
      <button type="button" class="chip-btn" data-atab="season">${bi('官方赛季技术榜 (12项)', 'Official Season Leaders')}</button>
      <button type="button" class="chip-btn" data-atab="career">${bi('现役生涯成就榜', 'Career Leaders')}</button>
    </div>

    <div id="analyticsBody"></div>
  `;

  const body = document.getElementById('analyticsBody');

  async function showTab(tab) {
    if (tab === 'derived') {
      body.innerHTML = `<div class="boot-skeleton"><div class="spinner"></div><p>Computing Clutch & Surface Telemetry from 9,000+ matches…</p></div>`;
      const derived = await getDerivedLeaderboards();
      const specs = [
        ['clay', '红土之王 (胜率)', 'Clay Court Win % (min 12)', 'var(--clay)'],
        ['grass', '草地之王 (胜率)', 'Grass Court Win % (min 8)', 'var(--grass)'],
        ['hard', '硬地之王 (胜率)', 'Hard Court Win % (min 20)', 'var(--hard)'],
        ['tiebreak', '抢七女王 (Tiebreak %)', 'Tiebreak Win % (min 10)', 'var(--optic)'],
        ['decider', '决胜盘战神 (3-Set %)', 'Deciding Set Win % (min 10)', 'var(--gold)'],
        ['top10', 'Top 10 杀手榜', 'vs Top 10 Win % (min 5)', 'var(--emerald)'],
      ];

      body.innerHTML = `<div class="grid-3">${specs.map(([key, zh, en, color]) => `
        <div class="card" style="border-top:2.5px solid ${color};">
          <div class="section-head" style="margin-bottom:10px;">
            <h3 style="font-size:15.5px;color:var(--text-hi);">${bi(zh, en)}</h3>
          </div>
          ${derived[key].slice(0, 10).map((r, i) => {
            const nm = getPlayerName(core, r.id, r.name);
            return `
              <a href="#player/${r.id}" class="result-row" style="padding:7px 0;">
                <span style="display:flex;align-items:center;gap:8px;min-width:0;">
                  <span class="mono" style="width:20px;color:${i < 3 ? color : 'var(--text-mute)'};font-weight:700;">${i + 1}</span>
                  ${avatarImg(r.id, r.name)}
                  <span class="bi-stack" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;font-weight:600;">${nm.html}</span>
                </span>
                <span class="mono" style="font-size:12.5px;color:var(--text-hi);white-space:nowrap;">${r.pct.toFixed(1)}% <span style="color:var(--text-mute);font-size:11px;">(${r.w}-${r.l})</span></span>
              </a>
            `;
          }).join('')}
        </div>
      `).join('')}</div>`;
      return;
    }

    if (tab === 'special') {
      body.innerHTML = `<div class="boot-skeleton"><div class="spinner"></div><p>Mining Comebacks, Bagels, Dominance & Grand Slam Telemetry…</p></div>`;
      const sp = await getSpecialLeaderboards();
      const specs = [
        ['comeback', '⚡ 逆转女王榜 (丢首盘翻盘率)', 'Set-1 Deficit Comeback %', 'var(--optic)'],
        ['bagels', '🧹 送蛋狂魔榜 (6-0 局数)', '6-0 Bagel Sets Won', 'var(--gold)'],
        ['dominance', '⚖️ 保破差统治力 (Hold+Break-100)', 'Hold + Break Dominance', 'var(--emerald)'],
        ['aceDf', '🎯 Ace / 双误控制比', 'Ace-to-Double-Fault Ratio', 'var(--hard)'],
        ['slam', '🏆 大满贯胜率之王 (2023+)', 'Grand Slam Win %', 'var(--clay)'],
        ['vsLefty', '🐉 左撇子克星榜', 'Win % vs Left-Handed', 'var(--grass)'],
      ];
      body.innerHTML = `<div class="grid-3">${specs.map(([key, zh, en, color]) => `
        <div class="card" style="border-top:2.5px solid ${color};">
          <div class="section-head" style="margin-bottom:10px;">
            <h3 style="font-size:15.5px;color:var(--text-hi);">${bi(zh, en)}</h3>
          </div>
          ${sp[key].slice(0, 10).map((r, i) => {
            const nm = getPlayerName(core, r.id, r.name);
            return `
              <a href="#player/${r.id}" class="result-row" style="padding:7px 0;">
                <span style="display:flex;align-items:center;gap:8px;min-width:0;">
                  <span class="mono" style="width:20px;color:${i < 3 ? color : 'var(--text-mute)'};font-weight:700;">${i + 1}</span>
                  ${avatarImg(r.id, r.name)}
                  <span class="bi-stack" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;font-weight:600;">${nm.html}</span>
                </span>
                <span class="mono" style="font-size:12.5px;color:var(--text-hi);white-space:nowrap;">${key === 'bagels' ? `${r.val} ${bi('颗蛋', 'bagels')}` : esc(r.label)}</span>
              </a>
            `;
          }).join('')}
        </div>
      `).join('')}</div>`;
      return;
    }

    if (tab === 'prize') {
      body.innerHTML = `<div class="boot-skeleton"><div class="spinner"></div><p>Loading Season & Career Prize Money Leaderboards…</p></div>`;
      const profiles = await loadProfiles();
      const allBios = Object.values(profiles.bios || {});
      const topSeason = allBios.filter((b) => b.ytdPrize > 0).sort((a, b) => b.ytdPrize - a.ytdPrize).slice(0, 30);
      const topCareer = allBios.filter((b) => b.careerPrize > 0).sort((a, b) => b.careerPrize - a.careerPrize).slice(0, 30);
      const maxS = topSeason[0]?.ytdPrize || 1;
      const maxC = topCareer[0]?.careerPrize || 1;

      const renderPrizeCard = (titleZh, titleEn, rows, key, maxVal, color) => `
        <div class="card" style="border-top:2.5px solid ${color};">
          <div class="section-head" style="margin-bottom:12px;">
            <h3 style="font-size:17px;color:var(--text-hi);">${bi(titleZh, titleEn)}</h3>
          </div>
          ${rows.map((r, i) => {
            const nm = getPlayerName(core, r.id, r.name);
            const val = Number(r[key] || 0);
            const pctW = Math.max(4, Math.round((val / maxVal) * 100));
            return `
              <a href="#player/${r.id}" style="display:block;padding:8px 0;border-bottom:1px solid var(--border);">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:5px;">
                  <span style="display:flex;align-items:center;gap:8px;min-width:0;">
                    <span class="mono" style="width:22px;color:${i < 3 ? color : 'var(--text-mute)'};font-weight:700;">${i + 1}</span>
                    ${avatarImg(r.id, r.name)}
                    <span class="bi-stack" style="font-weight:600;font-size:13.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${nm.html}</span>
                  </span>
                  <span class="mono" style="font-weight:700;color:${color};font-size:13.5px;">$${val.toLocaleString('en-US')}</span>
                </div>
                <div class="stat-bar-track" style="height:5px;">
                  <div class="stat-bar-fill" style="width:${pctW}%;background:${color};"></div>
                </div>
              </a>
            `;
          }).join('')}
        </div>
      `;

      body.innerHTML = `<div class="grid-2">
        ${renderPrizeCard(`${core.season} 单赛季奖金榜 (Top 30)`, `${core.season} Season Prize Money`, topSeason, 'ytdPrize', maxS, 'var(--optic)')}
        ${renderPrizeCard('现役职业生涯总奖金榜 (Top 30)', 'Career Prize Money Leaders', topCareer, 'careerPrize', maxC, 'var(--gold)')}
      </div>`;
      return;
    }

    if (tab === 'defense') {
      body.innerHTML = `<div class="boot-skeleton"><div class="spinner"></div><p>Calculating 4-Week Points Defense…</p></div>`;
      const matches = await loadMatches();
      const def = computePointsDefense(core, matches);
      body.innerHTML = `
        <div class="card">
          <div class="section-head">
            <h3 style="font-size:16px;color:var(--text-hi);">${bi(`Top 50 未来四周保分压力榜 (${def.startStr} ~ ${def.endStr} 去年同期)`, `Top 50 4-Week Points Defense (${def.startStr} to ${def.endStr} last year)`)}</h3>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>${bi('球员', 'Player')}</th>
                  <th>${bi('当前排名', 'Rank')}</th>
                  <th>${bi('待保积分', 'Defending Pts')}</th>
                  <th>${bi('占总积分比', '% of Total')}</th>
                  <th>${bi('主要保分赛事', 'Key Defending Events')}</th>
                </tr>
              </thead>
              <tbody>
                ${def.rows.slice(0, 25).map((r, i) => {
                  const nm = getPlayerName(core, r.id, r.name);
                  return `
                    <tr>
                      <td class="mono" style="font-weight:700;color:${i < 5 ? 'var(--danger)' : 'var(--text-dim)'}">${i + 1}</td>
                      <td><a href="#player/${r.id}" class="player-link bi-stack">${avatarImg(r.id, r.name)}<span>${nm.html}</span></a></td>
                      <td class="mono">#${r.rank}</td>
                      <td class="mono" style="color:var(--gold);font-weight:700;">-${num(r.defending)}</td>
                      <td class="mono" style="color:${r.pctOfTotal >= 15 ? 'var(--danger)' : 'var(--text-dim)'}">${r.pctOfTotal.toFixed(1)}%</td>
                      <td style="font-size:12px;color:var(--text-dim);">${r.events.map((e) => `${esc(e.event)} (${esc(e.round)}: ${e.pts})`).join(' · ')}</td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
      return;
    }

    if (tab === 'form') {
      body.innerHTML = `<div class="boot-skeleton"><div class="spinner"></div><p>Computing Opponent-Weighted Form Index…</p></div>`;
      const matches = await loadMatches();
      const formRows = computeFormLeaderboard(core, matches);
      body.innerHTML = `
        <div class="card">
          <div class="section-head">
            <h3 style="font-size:16px;color:var(--text-hi);">${bi('Top 100 近期状态指数与连胜榜 (近10场对手排名加权)', 'Form Index & Active Win Streaks (Opponent-Rank Weighted L10)')}</h3>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>${bi('球员', 'Player')}</th>
                  <th>${bi('状态指数', 'Form Index')}</th>
                  <th>${bi('近10场', 'Last 10')}</th>
                  <th>${bi('当前连胜/连败', 'Streak')}</th>
                </tr>
              </thead>
              <tbody>
                ${formRows.slice(0, 25).map((r, i) => {
                  const nm = getPlayerName(core, r.id, r.name);
                  const streakBadge = r.streak >= 3
                    ? `<span class="pill pill-optic">🔥 ${r.streak} 连胜</span>`
                    : r.streak > 0
                      ? `<span class="pill pill-grass">${r.streak}W</span>`
                      : `<span class="pill pill-neutral">${Math.abs(r.streak)}L</span>`;
                  return `
                    <tr>
                      <td class="mono" style="font-weight:700;color:${i < 5 ? 'var(--optic)' : 'var(--text-dim)'}">${i + 1}</td>
                      <td><a href="#player/${r.id}" class="player-link">${avatarImg(r.id, r.name)}<span class="bi-stack">${nm.html} <span class="mono" style="font-size:11px;color:var(--text-mute)">#${r.rank}</span></span></a></td>
                      <td class="mono" style="font-size:15px;font-weight:700;color:var(--optic)">${r.formScore}</td>
                      <td>
                        <div style="display:flex;gap:3px;">
                          ${r.last10.map((x) => `<span style="width:14px;height:14px;border-radius:3px;display:inline-grid;place-items:center;font-size:9px;font-weight:700;background:${x === 'W' ? 'var(--grass-dim)' : 'rgba(255,255,255,0.06)'};color:${x === 'W' ? '#5ce0a0' : 'var(--text-mute)'}">${x}</span>`).join('')}
                        </div>
                      </td>
                      <td>${streakBadge}</td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
      return;
    }

    if (tab === 'season') {
      const boards = leaderboards.boards || [];
      body.innerHTML = `<div class="grid-3">${boards.map((b) => `
        <div class="card">
          <div class="section-head" style="margin-bottom:10px;">
            <h3 style="font-size:15.5px;color:var(--text-hi);">${bi(WTA_BOARD_ZH[b.key] || b.label, b.label)}</h3>
            <span class="mono" style="font-size:11px;color:var(--text-mute)">${esc(b.unit || '')}</span>
          </div>
          ${(b.rows || []).slice(0, 10).map((r, i) => {
            const nm = getPlayerName(core, r.id, r.name);
            const valStr = b.unit === '%' ? `${Number(r.value).toFixed(1)}%` : num(r.value);
            return `
              <a href="#player/${r.id}" class="result-row" style="padding:7px 0;">
                <span style="display:flex;align-items:center;gap:8px;min-width:0;">
                  <span class="mono" style="width:20px;color:${i < 3 ? 'var(--gold)' : 'var(--text-mute)'};font-weight:700;">${i + 1}</span>
                  ${avatarImg(r.id, r.name)}
                  <span class="bi-stack" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;font-weight:600;">${nm.html}</span>
                </span>
                <span class="mono" style="font-size:13px;color:var(--optic);font-weight:600;">${valStr}</span>
              </a>
            `;
          }).join('')}
        </div>
      `).join('')}</div>`;
      return;
    }

    if (tab === 'career') {
      const c = leaderboards.career || {};
      const cols = [
        ['titles', '生涯单打冠军榜', 'Career Singles Titles', (r) => num(r.titles)],
        ['careerWins', '生涯单打胜场榜', 'Career Singles Wins', (r) => num(r.wins)],
        ['prizeMoney', '生涯总奖金榜', 'Career Prize Money', (r) => money(r.prize)],
      ];
      body.innerHTML = `<div class="grid-3">${cols.map(([k, zh, en, fmt]) => `
        <div class="card">
          <div class="section-head" style="margin-bottom:10px;">
            <h3 style="font-size:16px;color:var(--text-hi);">${bi(zh, en)}</h3>
          </div>
          ${(c[k] || []).slice(0, 15).map((r, i) => {
            const nm = getPlayerName(core, r.id, r.name);
            return `
              <a href="#player/${r.id}" class="result-row" style="padding:7px 0;">
                <span style="display:flex;align-items:center;gap:8px;min-width:0;">
                  <span class="mono" style="width:20px;color:${i < 3 ? 'var(--gold)' : 'var(--text-mute)'};font-weight:700;">${i + 1}</span>
                  ${avatarImg(r.id, r.name)}
                  <span class="bi-stack" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;font-weight:600;">${nm.html}</span>
                </span>
                <span class="mono" style="font-size:13px;color:var(--gold);font-weight:600;">${fmt(r)}</span>
              </a>
            `;
          }).join('')}
        </div>
      `).join('')}</div>`;
    }
  }

  root.querySelectorAll('[data-atab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      root.querySelectorAll('[data-atab]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      showTab(btn.dataset.atab);
    });
  });

  showTab('derived');
}
