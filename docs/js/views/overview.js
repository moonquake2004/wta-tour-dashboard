import {
  avatarImg,
  bi,
  esc,
  getCountryName,
  getPlayerName,
  getTournamentName,
  levelBadge,
  loadCore,
  loadProfiles,
  moveBadge,
  num,
  surfaceBadge,
} from '../data.js';

export async function renderOverview(root) {
  const core = await loadCore();
  const { rankings, tournaments, leaderboards, season } = core;
  const players = rankings.players || [];
  const no1 = players[0];
  const events = (tournaments.events || []).filter((e) => Number(e.year) === Number(season));
  const completed = events.filter((e) => e.status === 'past');
  const upcoming = events.filter((e) => e.status === 'future' || e.status === 'upcoming');
  const ongoing = events.filter((e) => e.status === 'live' || e.status === 'inProgress');
  const champions = completed.filter((e) => e.champion && e.champion.id);

  // Lazy-enhance World No.1 spotlight if bios are loaded
  const profilesPromise = loadProfiles().catch(() => null);

  const no1Name = no1 ? getPlayerName(core, no1.id, no1.name) : { html: '—', en: '—' };

  root.innerHTML = `
    <section class="hero-grid">
      <div class="card hero-banner">
        <div>
          <div class="hero-eyebrow"><span class="pulse-dot"></span> ${bi(`${season} 赛季巡回赛遥测`, `${season} WTA TOUR TELEMETRY`)}</div>
          <h1 class="hero-title">${bi('女子网球巡回赛数据中心', 'Hologic WTA Tour Data Center')}</h1>
          <p class="hero-desc">
            ${bi(
              '集世界排名轨迹、五维攻防雷达、抢七与决胜盘大心脏统计、全场地胜率拆解、任意双人交手实验室与交互式赛事签表于一体。',
              'Unified analytics for world rankings trajectory, 5-axis player radar, clutch tiebreak & decider metrics, surface splits, any-vs-any H2H lab, and interactive draws.'
            )}
          </p>
        </div>
        <div class="hero-meta-row">
          <div>${bi('排名更新周', 'Rankings Week')}<strong>${esc((rankings.asOf || '').slice(0, 10))}</strong></div>
          <div>${bi('收录排名深度', 'Ranking Depth')}<strong>Top ${num(rankings.depth || players.length)}</strong></div>
          <div>${bi('进行中赛事', 'Active Events')}<strong>${num(ongoing.length)}</strong></div>
          <div>${bi('本季已决出冠军', 'Titles Decided')}<strong>${num(champions.length)}</strong></div>
        </div>
      </div>

      ${no1 ? `
      <a href="#player/${no1.id}" class="card no1-spotlight">
        <div>
          <div class="no1-label">WORLD NO.1 · ${bi('现役世界第一', 'TOP RANKED')}</div>
          <div class="no1-top" style="margin-top:14px;">
            ${avatarImg(no1.id, no1.name, 'avatar avatar-xl')}
            <div>
              <div class="no1-name">${no1Name.html}</div>
              <div style="margin-top:6px;display:flex;gap:8px;align-items:center;">
                <span class="pill pill-gold">${getCountryName(core, no1.country)}</span>
                ${moveBadge(no1.move)}
              </div>
            </div>
          </div>
        </div>
        <div class="no1-stats" id="no1BioStats">
          <div><div class="no1-stat-label">${bi('世界积分', 'Points')}</div><div class="no1-stat-val">${num(no1.points)}</div></div>
          <div><div class="no1-stat-label">${bi('计分赛事', 'Played')}</div><div class="no1-stat-val">${num(no1.played)}</div></div>
          <div><div class="no1-stat-label">${bi('档案详情', 'Profile')}</div><div class="no1-stat-val" style="color:var(--optic)">→</div></div>
        </div>
      </a>` : ''}
    </section>

    <section class="grid-kpi" style="margin-bottom:22px;">
      <div class="kpi-card" style="--kpi-color:var(--gold)">
        <div class="kpi-label">${bi('排名球员', 'Ranked Players')}</div>
        <div class="kpi-val">${num(players.length)}</div>
        <div class="kpi-sub">${bi('单打世界排名', 'WTA Singles')}</div>
      </div>
      <div class="kpi-card" style="--kpi-color:var(--emerald)">
        <div class="kpi-label">${bi('赛季总赛事', 'Season Events')}</div>
        <div class="kpi-val">${num(events.length)}</div>
        <div class="kpi-sub">${bi(`${completed.length} 站已完赛`, `${completed.length} completed`)}</div>
      </div>
      <div class="kpi-card" style="--kpi-color:var(--optic)">
        <div class="kpi-label">${bi('产生冠军', 'Champions')}</div>
        <div class="kpi-val">${num(champions.length)}</div>
        <div class="kpi-sub">${bi('单打冠军得主', 'Singles titles')}</div>
      </div>
      <div class="kpi-card" style="--kpi-color:var(--hard)">
        <div class="kpi-label">${bi('待开赛程', 'Upcoming')}</div>
        <div class="kpi-val">${num(upcoming.length)}</div>
        <div class="kpi-sub">${bi('即将开打赛事', 'Scheduled events')}</div>
      </div>
      <div class="kpi-card" style="--kpi-color:var(--clay)">
        <div class="kpi-label">${bi('Aces 领跑', 'Ace Leader')}</div>
        <div class="kpi-val">${num(leaderboards.boards?.[0]?.rows?.[0]?.value)}</div>
        <div class="kpi-sub">${esc(leaderboards.boards?.[0]?.rows?.[0]?.name || '—')}</div>
      </div>
      <div class="kpi-card" style="--kpi-color:var(--grass)">
        <div class="kpi-label">${bi('交互工具', 'Interactive Labs')}</div>
        <div class="kpi-val">6</div>
        <div class="kpi-sub">${bi('雷达 · 走势 · 签表', 'Radar · Chart · Draws')}</div>
      </div>
    </section>

    <section class="grid-2" style="margin-bottom:22px;">
      <div class="card">
        <div class="section-head">
          <h2 class="section-title">${bi('世界前十', 'WTA Top 10')}</h2>
          <a href="#rankings" class="pill pill-neutral">${bi('查看完整 Top 300 →', 'Full Top 300 →')}</a>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>#</th>
                <th>${bi('球员', 'Player')}</th>
                <th>${bi('变化', 'Move')}</th>
                <th style="text-align:right">${bi('积分', 'Points')}</th>
              </tr>
            </thead>
            <tbody>
              ${players.slice(0, 10).map((p) => {
                const nm = getPlayerName(core, p.id, p.name);
                return `
                  <tr>
                    <td class="mono" style="font-weight:700;color:${p.rank <= 3 ? 'var(--gold)' : 'var(--text-dim)'}">${p.rank}</td>
                    <td>
                      <a href="#player/${p.id}" class="player-link">
                        ${avatarImg(p.id, p.name)}
                        <span class="bi-stack">${nm.html}</span>
                      </a>
                    </td>
                    <td>${moveBadge(p.move)}</td>
                    <td class="mono" style="text-align:right;font-weight:600;color:var(--text-hi)">${num(p.points)}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="section-head">
          <h2 class="section-title">${bi('近期冠军墙', 'Recent Champions')}</h2>
          <a href="#calendar" class="pill pill-neutral">${bi('全部赛程与签表 →', 'All Events & Draws →')}</a>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px;">
          ${champions.slice(-8).reverse().map((ev) => {
            const cName = getPlayerName(core, ev.champion.id, ev.champion.name);
            return `
              <div class="card card-tight" style="background:var(--bg-2);box-shadow:none;">
                <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;">
                  ${avatarImg(ev.champion.id, ev.champion.name)}
                  <div style="min-width:0;">
                    <a href="#player/${ev.champion.id}" class="bi-stack" style="font-weight:700;color:var(--text-hi);font-size:13.5px;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">🏆 ${cName.html}</a>
                    <span class="mono" style="font-size:11px;color:var(--text-dim)">${esc(ev.start || '')}</span>
                  </div>
                </div>
                <div style="font-size:12.5px;color:var(--text);margin-bottom:6px;">${getTournamentName(core, ev.name)}</div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  ${levelBadge(ev.level)}
                  ${surfaceBadge(ev.surface)}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    </section>
  `;

  const profiles = await profilesPromise;
  if (profiles && no1) {
    const bio = profiles.bios[String(no1.id)];
    const box = document.getElementById('no1BioStats');
    if (bio && box) {
      box.innerHTML = `
        <div><div class="no1-stat-label">${bi('世界积分', 'Points')}</div><div class="no1-stat-val">${num(no1.points)}</div></div>
        <div><div class="no1-stat-label">${bi('本季战绩', 'YTD W-L')}</div><div class="no1-stat-val">${bio.sglYtdWon ?? 0}-${bio.sglYtdLost ?? 0}</div></div>
        <div><div class="no1-stat-label">${bi('生涯冠军', 'Career Titles')}</div><div class="no1-stat-val" style="color:var(--gold)">${num(bio.sglCareerTitles)}</div></div>
      `;
    }
  }
}
