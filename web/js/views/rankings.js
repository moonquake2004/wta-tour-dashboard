import { renderRankingChart } from '../charts.js?v=20261208b';
import {
  avatarImg,
  bi,
  esc,
  getCountryName,
  getPlayerName,
  loadCore,
  loadProfiles,
  money,
  moveBadge,
  num,
} from '../data.js?v=20261208b';

export async function renderRankings(root) {
  const [core, profiles] = await Promise.all([loadCore(), loadProfiles()]);
  const players = (core.rankings.players || []).map((p) => {
    const b = profiles.bios[String(p.id)] || {};
    return {
      ...p,
      ytdPrize: Number(b.ytdPrize || 0),
      careerPrize: Number(b.careerPrize || 0),
    };
  });
  const countries = [...new Set(players.map((p) => p.country).filter(Boolean))].sort();

  let search = '';
  let countryFilter = 'ALL';
  let moveFilter = 'ALL';
  let sortBy = 'rank';
  let sortDir = 1;
  let chartMode = 'rank';
  let compareIds = players.slice(0, 4).map((p) => String(p.id));

  root.innerHTML = `
    <div class="section-head">
      <div>
        <h1 class="section-title">${bi('WTA 单打世界排名与多球员走势对比', 'Singles Rankings & Multi-Player Trajectory')}</h1>
        <p class="section-sub">${bi(`排名快照日期：${(core.rankings.asOf || '').slice(0, 10)} · 点击表格右侧 + 对比按钮可叠加最多 5 位球员的 261 周排名轨迹`, `As of ${(core.rankings.asOf || '').slice(0, 10)} · Toggle up to 5 players to compare 261-week trajectories`)}</p>
      </div>
    </div>

    <div class="card" style="margin-bottom:20px;">
      <div class="section-head" style="margin-bottom:10px;">
        <h2 class="section-title" style="font-size:18px;">${bi('多球员排名 / 积分轨迹对比', 'Ranking & Points Trajectory Comparison')}</h2>
        <div class="chip-group">
          <button type="button" class="chip-btn active" data-chart-mode="rank">${bi('排名走势 (Rank)', 'Rank')}</button>
          <button type="button" class="chip-btn" data-chart-mode="points">${bi('积分走势 (Points)', 'Points')}</button>
        </div>
      </div>
      <div id="comparePills" style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px;"></div>
      <div id="rankingsTrajectoryChart"></div>
      <div id="comparePrizeStrip" style="margin-top:16px;padding-top:14px;border-top:1px solid var(--border);"></div>
    </div>

    <div class="card">
      <div class="filter-bar">
        <input id="rkSearch" class="input-control" type="text" placeholder="${'搜索姓名 / 中文名 / 国家…'}" style="min-width:220px;flex:1;" />
        <select id="rkCountry" class="select-control">
          <option value="ALL">全部国家/地区 · All Countries</option>
          ${countries.map((c) => {
            const zhC = core.zh?.countries?.[c];
            return `<option value="${esc(c)}">${esc(zhC ? `${zhC} · ${c}` : c)}</option>`;
          }).join('')}
        </select>
        <div class="chip-group">
          <button type="button" class="chip-btn active" data-move="ALL">${bi('全部', 'All')}</button>
          <button type="button" class="chip-btn" data-move="UP">${bi('上升 ▲', 'Rising ▲')}</button>
          <button type="button" class="chip-btn" data-move="DOWN">${bi('下降 ▼', 'Falling ▼')}</button>
        </div>
      </div>

      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th data-sort="rank">#</th>
              <th data-sort="name">${bi('球员', 'Player')}</th>
              <th data-sort="country">${bi('国家/地区', 'Nation')}</th>
              <th data-sort="move">${bi('周变化', 'Move')}</th>
              <th data-sort="points" style="text-align:right">${bi('积分', 'Points')}</th>
              <th data-sort="ytdPrize" style="text-align:right">${bi('本季奖金', 'YTD Prize')}</th>
              <th data-sort="careerPrize" style="text-align:right">${bi('生涯奖金', 'Career Prize')}</th>
              <th data-sort="played" style="text-align:right">${bi('计分站数', 'Played')}</th>
              <th style="text-align:right">${bi('走势对比', 'Compare')}</th>
            </tr>
          </thead>
          <tbody id="rkTableBody"></tbody>
        </table>
      </div>
    </div>
  `;

  function drawChart() {
    const series = compareIds.map((id) => {
      const p = core.playerById.get(id);
      const nm = getPlayerName(core, id, p?.name || id);
      return {
        id,
        name: nm.zh,
        currentRank: p?.rank,
        currentPoints: p?.points,
        points: profiles.history[id] || [],
      };
    });
    renderRankingChart(document.getElementById('rankingsTrajectoryChart'), series, chartMode);

    const pills = document.getElementById('comparePills');
    pills.innerHTML = compareIds.map((id) => {
      const nm = getPlayerName(core, id);
      return `<button type="button" class="chip-btn active" data-remove-compare="${id}">${esc(nm.zh)} ✕</button>`;
    }).join('');
    pills.querySelectorAll('[data-remove-compare]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rid = btn.dataset.removeCompare;
        if (compareIds.length > 1) {
          compareIds = compareIds.filter((x) => x !== rid);
          drawChart();
          drawTable();
        }
      });
    });

    const prizeStrip = document.getElementById('comparePrizeStrip');
    const compared = compareIds.map((id) => players.find((p) => String(p.id) === id)).filter(Boolean);
    const maxYtd = Math.max(1, ...compared.map((p) => p.ytdPrize || 0));
    prizeStrip.innerHTML = `
      <div style="font-size:12px;color:var(--text-dim);margin-bottom:10px;">
        ${bi('对比球员奖金一览 (本季 / 职业生涯)', 'Compared Players Prize Money (YTD / Career)')}
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px;">
        ${compared.map((p) => {
          const nm = getPlayerName(core, p.id, p.name);
          const pctW = Math.max(5, Math.round(((p.ytdPrize || 0) / maxYtd) * 100));
          return `
            <div style="background:var(--bg-2);border:1px solid var(--border);border-radius:var(--radius-sm);padding:10px 12px;">
              <div style="display:flex;justify-content:space-between;align-items:center;font-size:12.5px;margin-bottom:4px;">
                <strong style="color:var(--text-hi)">${esc(nm.zh)}</strong>
                <span class="mono" style="color:var(--optic);font-weight:700;">${money(p.ytdPrize)}</span>
              </div>
              <div class="stat-bar-track" style="height:5px;margin-bottom:5px;">
                <div class="stat-bar-fill" style="width:${pctW}%;"></div>
              </div>
              <div class="mono" style="font-size:11px;color:var(--text-dim);display:flex;justify-content:space-between;">
                <span>${bi('生涯总计', 'Career')}</span>
                <span style="color:var(--gold)">${money(p.careerPrize)}</span>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  function drawTable() {
    const q = search.trim().toLowerCase();
    let list = players.filter((p) => {
      if (countryFilter !== 'ALL' && p.country !== countryFilter) return false;
      if (moveFilter === 'UP' && !(p.move > 0)) return false;
      if (moveFilter === 'DOWN' && !(p.move < 0)) return false;
      if (q) {
        const zh = (core.zh?.players?.[String(p.id)] || '').toLowerCase();
        const zhC = (core.zh?.countries?.[p.country] || '').toLowerCase();
        if (!p.name.toLowerCase().includes(q) && !zh.includes(q) && !String(p.country || '').toLowerCase().includes(q) && !zhC.includes(q)) {
          return false;
        }
      }
      return true;
    });

    list.sort((a, b) => {
      const va = a[sortBy] ?? 0;
      const vb = b[sortBy] ?? 0;
      if (typeof va === 'string') return va.localeCompare(String(vb)) * sortDir;
      return (va - vb) * sortDir;
    });

    const tbody = document.getElementById('rkTableBody');
    tbody.innerHTML = list.slice(0, 300).map((p) => {
      const pid = String(p.id);
      const nm = getPlayerName(core, p.id, p.name);
      const inChart = compareIds.includes(pid);
      return `
        <tr>
          <td class="mono" style="font-weight:700;color:${p.rank <= 10 ? 'var(--gold)' : 'var(--text-dim)'}">${p.rank}</td>
          <td>
            <a href="#player/${p.id}" class="player-link">
              ${avatarImg(p.id, p.name)}
              <span class="bi-stack">${nm.html}</span>
            </a>
          </td>
          <td><span class="pill pill-neutral">${getCountryName(core, p.country)}</span></td>
          <td>${moveBadge(p.move)}</td>
          <td class="mono" style="text-align:right;font-weight:600;color:var(--text-hi)">${num(p.points)}</td>
          <td class="mono" style="text-align:right;color:var(--optic);font-weight:600;">${money(p.ytdPrize)}</td>
          <td class="mono" style="text-align:right;color:var(--gold);">${money(p.careerPrize)}</td>
          <td class="mono" style="text-align:right;color:var(--text-dim)">${num(p.played)}</td>
          <td style="text-align:right;">
            <button type="button" class="chip-btn ${inChart ? 'active' : ''}" data-toggle-compare="${pid}">
              ${inChart ? '✓' : '+'}
            </button>
          </td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('[data-toggle-compare]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tid = btn.dataset.toggleCompare;
        if (compareIds.includes(tid)) {
          if (compareIds.length > 1) compareIds = compareIds.filter((x) => x !== tid);
        } else {
          if (compareIds.length >= 5) compareIds.shift();
          compareIds.push(tid);
        }
        drawChart();
        drawTable();
      });
    });
  }

  document.getElementById('rkSearch').addEventListener('input', (e) => { search = e.target.value; drawTable(); });
  document.getElementById('rkCountry').addEventListener('change', (e) => { countryFilter = e.target.value; drawTable(); });

  root.querySelectorAll('[data-move]').forEach((btn) => {
    btn.addEventListener('click', () => {
      root.querySelectorAll('[data-move]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      moveFilter = btn.dataset.move;
      drawTable();
    });
  });

  root.querySelectorAll('[data-chart-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      root.querySelectorAll('[data-chart-mode]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      chartMode = btn.dataset.chartMode;
      drawChart();
    });
  });

  root.querySelectorAll('th[data-sort]').forEach((th) => {
    th.addEventListener('click', () => {
      const k = th.dataset.sort;
      if (sortBy === k) sortDir *= -1;
      else { sortBy = k; sortDir = ['points', 'move', 'ytdPrize', 'careerPrize'].includes(k) ? -1 : 1; }
      drawTable();
    });
  });

  drawChart();
  drawTable();
}
