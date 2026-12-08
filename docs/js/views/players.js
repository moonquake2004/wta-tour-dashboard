import { renderRadarChart, renderRankingChart } from '../charts.js';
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
  levelBadge,
  loadCore,
  loadMatches,
  loadProfiles,
  money,
  moveBadge,
  num,
  pct,
  surfaceBadge,
} from '../data.js';

export async function renderPlayers(root, playerId = null) {
  const [core, profiles] = await Promise.all([loadCore(), loadProfiles()]);
  const players = core.rankings.players || [];

  if (!playerId) {
    renderDirectory(root, core, profiles, players);
    return;
  }

  const pid = String(playerId);
  const rankObj = core.playerById.get(pid);
  const bio = profiles.bios[pid];
  const stat = profiles.stats[pid];
  const history = profiles.history[pid] || [];

  if (!rankObj && !bio) {
    root.innerHTML = `<div class="card"><p>未找到该球员档案 · Player not found (#${esc(pid)})</p></div>`;
    return;
  }

  const nm = getPlayerName(core, pid, bio?.name || rankObj?.name);

  // Render immediate shell, then hydrate match analytics when matches.json loads
  root.innerHTML = `
    <div style="margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
      <a href="#players" class="pill pill-neutral">← ${bi('返回球员名录', 'All Players')}</a>
      <a href="#h2h/${pid}/${pid === '324166' ? '320760' : '324166'}" class="pill pill-optic">${bi('进入 H2H 交手对比 →', 'Compare in H2H Lab →')}</a>
    </div>

    <section class="card" style="margin-bottom:18px;display:flex;flex-wrap:wrap;justify-content:space-between;gap:20px;align-items:center;">
      <div style="display:flex;align-items:center;gap:18px;flex-wrap:wrap;">
        ${avatarImg(pid, bio?.name || rankObj?.name, 'avatar avatar-xl')}
        <div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
            <span class="pill pill-gold">WTA #${rankObj?.rank ?? bio?.sglRank ?? '—'}</span>
            ${rankObj ? moveBadge(rankObj.move) : ''}
            <span class="pill pill-neutral">${getCountryName(core, bio?.country || rankObj?.country)}</span>
          </div>
          <h1 class="section-title" style="font-size:28px;">${nm.html}</h1>
          <div class="section-sub" style="margin-top:4px;">
            ${bio ? `${bi('年龄', 'Age')}: ${bio.age ?? '—'} · ${bi('身高', 'Height')}: ${esc(bio.height || '—')} · ${bi('持拍', 'Plays')}: ${esc(bio.hand || '—')}` : ''}
          </div>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(4,minmax(90px,1fr));gap:14px;text-align:right;">
        <div><div class="no1-stat-label">${bi('最高排名', 'Career High')}</div><div class="no1-stat-val">#${bio?.sglHighRank ?? '—'}</div></div>
        <div><div class="no1-stat-label">${bi('生涯冠军', 'Titles')}</div><div class="no1-stat-val" style="color:var(--gold)">${num(bio?.sglCareerTitles)}</div></div>
        <div><div class="no1-stat-label">${bi('生涯战绩', 'Career W-L')}</div><div class="no1-stat-val">${num(bio?.sglCareerWon)}-${num(bio?.sglCareerLost)}</div></div>
        <div><div class="no1-stat-label">${bi('生涯奖金', 'Prize Money')}</div><div class="no1-stat-val">${money(bio?.careerPrize)}</div></div>
      </div>
    </section>

    <section class="grid-2" style="margin-bottom:18px;">
      <div class="card">
        <div class="section-head">
          <h2 class="section-title" style="font-size:18px;">${bi('五维技术雷达图', '5-Axis Style Radar')}</h2>
          <span class="pill pill-optic">${bi('攻防综合评估', 'Telemetry')}</span>
        </div>
        <div id="playerRadarBox"><div class="boot-skeleton" style="padding:40px;"><div class="spinner"></div></div></div>
      </div>

      <div class="card">
        <div class="section-head">
          <h2 class="section-title" style="font-size:18px;">${bi('赛季发球与接发拆解', 'Serve & Return Splits')}</h2>
          <span class="mono" style="font-size:12px;color:var(--text-dim)">${core.season} · ${num(stat?.matches)} ${bi('场', 'matches')}</span>
        </div>
        ${stat ? renderServeReturnBars(stat) : `<p class="section-sub">${bi('暂无本赛季详细发接发统计', 'No season serve/return telemetry available')}</p>`}
      </div>
    </section>

    <section class="card" style="margin-bottom:18px;">
      <div class="section-head">
        <h2 class="section-title" style="font-size:18px;">${bi('场地胜率与大心脏指标', 'Surface Splits & Clutch Telemetry')}</h2>
      </div>
      <div id="playerClutchBox"><div class="boot-skeleton" style="padding:30px;"><div class="spinner"></div></div></div>
    </section>

    <section class="card" style="margin-bottom:18px;">
      <div class="section-head">
        <h2 class="section-title" style="font-size:18px;">${bi('世界排名历史轨迹', 'Ranking History Trajectory')}</h2>
      </div>
      <div id="playerHistoryChart"></div>
    </section>

    <section class="card" style="margin-bottom:18px;">
      <div class="section-head">
        <h2 class="section-title" style="font-size:18px;">${bi('🏆 冠军荣誉墙与大满贯战绩 (2023–2026 明细)', 'Titles & Grand Slam Honours (2023–2026)')}</h2>
        <span class="pill pill-gold">${bi(`生涯总计 ${num(bio?.sglCareerTitles)} 冠`, `${num(bio?.sglCareerTitles)} Career Titles`)}</span>
      </div>
      <div id="playerTitlesBox"><div class="boot-skeleton" style="padding:24px;"><div class="spinner"></div></div></div>
    </section>

    <section class="card">
      <div class="section-head">
        <h2 class="section-title" style="font-size:18px;">${bi('比赛日志 (2023 至今)', 'Match Log (2023–Present)')}</h2>
        <div class="chip-group" id="matchSurfaceFilter">
          <button type="button" class="chip-btn active" data-msfc="ALL">${bi('全部场地', 'All')}</button>
          <button type="button" class="chip-btn" data-msfc="HARD">${bi('硬地', 'Hard')}</button>
          <button type="button" class="chip-btn" data-msfc="CLAY">${bi('红土', 'Clay')}</button>
          <button type="button" class="chip-btn" data-msfc="GRASS">${bi('草地', 'Grass')}</button>
        </div>
      </div>
      <div id="playerMatchesBox"><div class="boot-skeleton" style="padding:30px;"><div class="spinner"></div></div></div>
    </section>
  `;

  renderRankingChart(document.getElementById('playerHistoryChart'), [{ id: pid, name: nm.zh, points: history }], 'rank');

  const allMatches = await loadMatches();
  const mlog = (allMatches[pid] || []).slice().sort((a, b) => String(b.d || '').localeCompare(String(a.d || '')));
  const analytics = analyzeMatchLog(mlog, core.season);
  const axes = computeRadarAxes(stat, analytics);

  // Render Titles & Grand Slam Honours from Final wins
  const titlesBox = document.getElementById('playerTitlesBox');
  const finalsWon = mlog.filter((m) => String(m.r || '').toUpperCase() === 'F' && m.w === 1);
  const gsMap = { 'Australian Open': [], 'French Open': [], Wimbledon: [], 'Us Open': [] };
  for (const m of finalsWon) {
    if (String(m.lvl || '').toUpperCase() === 'GS') {
      const key = Object.keys(gsMap).find((k) => k.toLowerCase() === String(m.t || '').toLowerCase());
      if (key) gsMap[key].push(String(m.d || '').slice(0, 4));
    }
  }
  const gsGrid = `
    <div class="grid-4" style="margin-bottom:14px;">
      ${[
        ['Australian Open', '澳网', 'Australian Open'],
        ['French Open', '法网', 'Roland Garros'],
        ['Wimbledon', '温网', 'Wimbledon'],
        ['Us Open', '美网', 'US Open'],
      ].map(([k, zh, en]) => {
        const yrs = gsMap[k] || [];
        return `
          <div class="kpi-card" style="--kpi-color:${yrs.length ? 'var(--gold)' : 'var(--border)'}">
            <div class="kpi-label">${bi(zh, en)} (2023+)</div>
            <div class="kpi-val" style="color:${yrs.length ? 'var(--gold)' : 'var(--text-mute)'}">${yrs.length}</div>
            <div class="kpi-sub mono">${yrs.length ? yrs.join(', ') : '—'}</div>
          </div>
        `;
      }).join('')}
    </div>
  `;
  const titleRows = finalsWon.length ? `
    <div class="grid-2">
      ${finalsWon.map((m) => {
        const isGs = String(m.lvl || '').toUpperCase() === 'GS';
        const isFinals = String(m.lvl || '').toUpperCase() === 'CH';
        const oppNm = getPlayerName(core, m.oid, m.o);
        return `
          <div class="card card-tight" style="background:var(--bg-2);border-color:${isGs ? 'rgba(229,184,75,0.45)' : 'var(--border)'};box-shadow:none;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
              <span style="font-weight:700;color:${isGs ? 'var(--gold)' : 'var(--text-hi)'};font-size:14px;">
                ${isGs ? '🏆 ' : isFinals ? '👑 ' : '🏅 '}${getTournamentName(core, m.t)}
              </span>
              <span class="mono" style="font-size:11.5px;color:var(--text-dim);">${esc(m.d)}</span>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;">
              <span style="color:var(--text-dim);">vs <a href="#player/${m.oid}" class="bi-stack" style="color:var(--text);font-weight:600;">${oppNm.html}</a></span>
              <span>${formatScoreChips(m.sc, true)}</span>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  ` : `<p class="section-sub">${bi('2023 年至今暂无巡回赛单打夺冠记录', 'No singles titles captured since 2023')}</p>`;
  if (titlesBox) titlesBox.innerHTML = gsGrid + titleRows;

  document.getElementById('playerRadarBox').innerHTML = renderRadarChart(axes);

  const tbTot = analytics.tiebreaks.w + analytics.tiebreaks.l;
  const decTot = analytics.deciders.w + analytics.deciders.l;
  const t10Tot = analytics.vsTop10.w + analytics.vsTop10.l;
  const sfcCard = (key, zh, en, cls) => {
    const s = analytics.surfaces[key];
    const tot = s.w + s.l;
    const rate = tot ? ((s.w / tot) * 100).toFixed(1) + '%' : '—';
    return `
      <div class="kpi-card" style="--kpi-color:var(--${cls})">
        <div class="kpi-label">${bi(zh, en)}</div>
        <div class="kpi-val">${rate}</div>
        <div class="kpi-sub">${s.w}W - ${s.l}L (${tot})</div>
      </div>
    `;
  };

  document.getElementById('playerClutchBox').innerHTML = `
    <div class="grid-kpi">
      ${sfcCard('HARD', '硬地胜率', 'Hard Win %', 'hard')}
      ${sfcCard('CLAY', '红土胜率', 'Clay Win %', 'clay')}
      ${sfcCard('GRASS', '草地胜率', 'Grass Win %', 'grass')}
      <div class="kpi-card" style="--kpi-color:var(--optic)">
        <div class="kpi-label">${bi('抢七胜率', 'Tiebreak Win %')}</div>
        <div class="kpi-val">${tbTot ? ((analytics.tiebreaks.w / tbTot) * 100).toFixed(1) + '%' : '—'}</div>
        <div class="kpi-sub">${analytics.tiebreaks.w}W - ${analytics.tiebreaks.l}L</div>
      </div>
      <div class="kpi-card" style="--kpi-color:var(--gold)">
        <div class="kpi-label">${bi('决胜盘胜率', '3-Set Decider %')}</div>
        <div class="kpi-val">${decTot ? ((analytics.deciders.w / decTot) * 100).toFixed(1) + '%' : '—'}</div>
        <div class="kpi-sub">${analytics.deciders.w}W - ${analytics.deciders.l}L</div>
      </div>
      <div class="kpi-card" style="--kpi-color:var(--emerald)">
        <div class="kpi-label">${bi('对阵 Top 10', 'vs Top 10')}</div>
        <div class="kpi-val">${t10Tot ? ((analytics.vsTop10.w / t10Tot) * 100).toFixed(1) + '%' : '—'}</div>
        <div class="kpi-sub">${analytics.vsTop10.w}W - ${analytics.vsTop10.l}L</div>
      </div>
    </div>
  `;

  let sfcFilter = 'ALL';
  function drawMatches() {
    const filtered = mlog.filter((m) => sfcFilter === 'ALL' || String(m.sfc || '').toUpperCase() === sfcFilter);
    const box = document.getElementById('playerMatchesBox');
    if (!filtered.length) {
      box.innerHTML = `<p class="section-sub">${bi('该筛选下暂无比赛记录', 'No matches for this filter')}</p>`;
      return;
    }
    box.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>${bi('日期', 'Date')}</th>
              <th>${bi('赛事', 'Tournament')}</th>
              <th>${bi('场地', 'Surface')}</th>
              <th>${bi('轮次', 'Round')}</th>
              <th>${bi('对手', 'Opponent')}</th>
              <th>${bi('赛果与比分', 'Result & Score')}</th>
            </tr>
          </thead>
          <tbody>
            ${filtered.slice(0, 80).map((m) => {
              const won = m.w === 1;
              const oppName = getPlayerName(core, m.oid, m.o);
              return `
                <tr>
                  <td class="mono" style="color:var(--text-dim);font-size:12px;">${esc(m.d)}</td>
                  <td>${getTournamentName(core, m.t)}</td>
                  <td>${surfaceBadge(m.sfc)}</td>
                  <td class="mono" style="font-size:12px;">${esc(m.r)}</td>
                  <td>
                    <a href="#player/${m.oid}" class="player-link bi-stack" style="font-weight:500;">
                      ${oppName.html}
                      ${m.orank && m.orank < 9999 ? `<span class="mono" style="font-size:11px;color:var(--text-mute)">(#${m.orank})</span>` : ''}
                    </a>
                  </td>
                  <td>
                    <span class="pill ${won ? 'pill-grass' : 'pill-neutral'}" style="margin-right:8px;">${won ? '✓ W' : 'L'}</span>
                    ${formatScoreChips(m.sc, won)}
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  root.querySelectorAll('[data-msfc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      root.querySelectorAll('[data-msfc]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      sfcFilter = btn.dataset.msfc;
      drawMatches();
    });
  });

  drawMatches();
}

function renderServeReturnBars(stat) {
  const rows = [
    ['一发成功率', '1st Serve %', stat.firstServePct],
    ['一发得分率', '1st Serve Won %', stat.firstServeWonPct],
    ['二发得分率', '2nd Serve Won %', stat.secondServeWonPct],
    ['保发率', 'Service Games Won %', stat.serviceGamesWonPct],
    ['挽救破发点率', 'Break Points Saved %', stat.breakPointsSavedPct],
    ['破发率', 'Return Games Won %', stat.returnGamesWonPct],
    ['破发点兑现率', 'Break Points Converted %', stat.breakPointsConvertedPct],
  ];
  return rows.map(([zh, en, val]) => `
    <div class="stat-bar-row">
      <div class="stat-bar-head">
        <span>${bi(zh, en)}</span>
        <span class="mono" style="color:var(--text-hi);font-weight:600;">${pct(val)}</span>
      </div>
      <div class="stat-bar-track">
        <div class="stat-bar-fill" style="width:${Math.min(100, Math.max(0, Number(val || 0)))}%"></div>
      </div>
    </div>
  `).join('');
}

function renderDirectory(root, core, profiles, players) {
  let q = '';
  let handFilter = 'ALL';

  root.innerHTML = `
    <div class="section-head">
      <div>
        <h1 class="section-title">${bi('球员实验室与档案名录', 'Player Lab & Directory')}</h1>
        <p class="section-sub">${bi('点击任意球员，查看五维技术雷达、发接发数据、场地与抢七胜率、排名轨迹及比赛日志', 'Select any Top 300 player for 5-axis radar, serve/return splits, clutch metrics, and match log')}</p>
      </div>
    </div>

    <div class="filter-bar">
      <input id="plSearch" class="input-control" type="text" placeholder="${'搜索球员姓名 / 中文名 / 国家…'}" style="min-width:240px;flex:1;" />
      <div class="chip-group">
        <button type="button" class="chip-btn active" data-hand="ALL">${bi('全部持拍', 'All')}</button>
        <button type="button" class="chip-btn" data-hand="Right">${bi('右手持拍', 'Right-Handed')}</button>
        <button type="button" class="chip-btn" data-hand="Left">${bi('左手持拍', 'Left-Handed')}</button>
      </div>
    </div>

    <div id="playerCardsGrid" class="grid-4"></div>
  `;

  function draw() {
    const query = q.trim().toLowerCase();
    const list = players.filter((p) => {
      const bio = profiles.bios[String(p.id)];
      if (handFilter !== 'ALL' && !String(bio?.hand || '').includes(handFilter)) return false;
      if (query) {
        const zh = (core.zh?.players?.[String(p.id)] || '').toLowerCase();
        const zhC = (core.zh?.countries?.[p.country] || '').toLowerCase();
        if (!p.name.toLowerCase().includes(query) && !zh.includes(query) && !String(p.country || '').toLowerCase().includes(query) && !zhC.includes(query)) return false;
      }
      return true;
    }).slice(0, 80);

    document.getElementById('playerCardsGrid').innerHTML = list.map((p) => {
      const bio = profiles.bios[String(p.id)];
      const nm = getPlayerName(core, p.id, p.name);
      return `
        <a href="#player/${p.id}" class="card card-tight" style="display:flex;align-items:center;gap:12px;transition:transform 0.15s,border-color 0.15s;">
          ${avatarImg(p.id, p.name)}
          <div style="min-width:0;flex:1;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
              <span class="mono" style="font-size:12px;font-weight:700;color:var(--gold)">#${p.rank}</span>
              <span class="mono" style="font-size:11px;color:var(--text-mute)">${getCountryName(core, p.country)}</span>
            </div>
            <div class="bi-stack" style="font-weight:700;color:var(--text-hi);font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${nm.html}</div>
            <div style="font-size:11.5px;color:var(--text-dim);">${num(p.points)} pts · ${bio?.sglCareerTitles ?? 0} ${bi('冠', 'titles')}</div>
          </div>
        </a>
      `;
    }).join('');
  }

  document.getElementById('plSearch').addEventListener('input', (e) => { q = e.target.value; draw(); });
  root.querySelectorAll('[data-hand]').forEach((btn) => {
    btn.addEventListener('click', () => {
      root.querySelectorAll('[data-hand]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      handFilter = btn.dataset.hand;
      draw();
    });
  });

  draw();
}
