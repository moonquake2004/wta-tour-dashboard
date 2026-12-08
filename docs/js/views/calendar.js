import {
  bi,
  esc,
  estimateEventPayouts,
  formatScoreChips,
  getPlayerName,
  getTournamentName,
  levelBadge,
  loadCore,
  loadEvents,
  money,
  surfaceBadge,
} from '../data.js';

export async function renderCalendar(root) {
  const core = await loadCore();
  let activeYear = Number(core.season || 2026);
  let sfcFilter = 'ALL';
  let statusFilter = 'ALL';
  let q = '';

  root.innerHTML = `
    <div class="section-head">
      <div>
        <h1 class="section-title">${bi('巡回赛赛程与交互式签表', 'Tour Calendar & Draws')}</h1>
        <p class="section-sub">${bi('支持 2026 完整赛季与 2027 新赛季切换；点击任意已录入签表的赛事卡片，即可查看树状晋级图与爆冷提示', 'Switch between 2026 & 2027 seasons; click any event to explore the visual bracket tree & upsets')}</p>
      </div>
      <div class="season-switch" id="calSeasonSwitch">
        <button type="button" class="season-btn active" data-cal-yr="2026">${bi('2026 赛季', '2026')}</button>
        <button type="button" class="season-btn" data-cal-yr="2027">${bi('2027 新赛季', '2027')}</button>
      </div>
    </div>

    <div class="filter-bar">
      <input id="evSearch" class="input-control" type="text" placeholder="搜索赛事名称或举办城市…" style="min-width:220px;flex:1;" />
      <div class="chip-group">
        <button type="button" class="chip-btn active" data-esfc="ALL">${bi('全部场地', 'All')}</button>
        <button type="button" class="chip-btn" data-esfc="Hard">${bi('硬地', 'Hard')}</button>
        <button type="button" class="chip-btn" data-esfc="Clay">${bi('红土', 'Clay')}</button>
        <button type="button" class="chip-btn" data-esfc="Grass">${bi('草地', 'Grass')}</button>
      </div>
      <div class="chip-group">
        <button type="button" class="chip-btn active" data-est="ALL">${bi('全部状态', 'All')}</button>
        <button type="button" class="chip-btn" data-est="completed">${bi('已完赛', 'Completed')}</button>
        <button type="button" class="chip-btn" data-est="future">${bi('即将开赛', 'Upcoming')}</button>
      </div>
    </div>

    <div id="eventsGrid" class="grid-3"></div>
  `;

  function draw() {
    const events = (core.tournaments.events || []).filter((e) => Number(e.year) === activeYear);
    const query = q.trim().toLowerCase();
    const list = events.filter((e) => {
      if (sfcFilter !== 'ALL' && String(e.surface || '').toLowerCase() !== sfcFilter.toLowerCase()) return false;
      if (statusFilter === 'completed' && e.status !== 'past') return false;
      if (statusFilter === 'future' && e.status === 'past') return false;
      if (query) {
        const zh = (core.zh?.tournaments?.[e.name] || '').toLowerCase();
        if (!String(e.name || '').toLowerCase().includes(query) && !zh.includes(query) && !String(e.city || '').toLowerCase().includes(query)) return false;
      }
      return true;
    });

    const grid = document.getElementById('eventsGrid');
    if (!list.length) {
      grid.className = 'card';
      grid.innerHTML = `
        <h3 style="font-size:16px;color:var(--text-hi);margin-bottom:6px;">${bi(`${activeYear} 赛季赛程数据待官方发布或正在同步`, `${activeYear} Season Schedule`)}</h3>
        <p class="section-sub">${bi('WTA 官方接口尚未完整发布该筛选下的赛事条目，可先前往「深度榜单 → 未来四周保分压力榜」查看跨赛季卫冕积分展望。', 'No matching events published yet for this filter. Check Analytics → 4-Week Points Defense for upcoming season pressure.')}</p>
      `;
      return;
    }
    grid.className = 'grid-3';
    grid.innerHTML = list.map((ev) => {
      const champ = ev.champion?.id ? getPlayerName(core, ev.champion.id, ev.champion.name) : null;
      const payouts = estimateEventPayouts(ev);
      return `
        <div class="card card-tight" data-open-draw="${ev.id}|${ev.year}" style="cursor:pointer;display:flex;flex-direction:column;justify-content:space-between;gap:10px;">
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">
              ${levelBadge(ev.level)}
              ${surfaceBadge(ev.surface)}
            </div>
            <div style="font-weight:700;font-size:15.5px;color:var(--text-hi);margin-bottom:3px;">${getTournamentName(core, ev.name)}</div>
            <div class="mono" style="font-size:11.5px;color:var(--text-dim);">${esc(ev.start)} → ${esc(ev.end)} · ${esc(ev.city || '')}, ${esc(ev.country || '')}</div>
            ${payouts ? `
              <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;font-size:11.5px;color:var(--text-dim);">
                <span class="pill pill-gold" style="padding:2px 8px;">💰 ${bi('总奖金', 'Pool')} ${money(payouts.total)}</span>
                <span class="mono" style="align-self:center;">🥇 ~${money(payouts.champion)} · 🥈 ~${money(payouts.runnerUp)}</span>
              </div>
            ` : ''}
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;padding-top:8px;border-top:1px solid var(--border);font-size:12px;">
            <span>${champ ? `🏆 <strong style="color:var(--gold)">${champ.html}</strong>` : `<span style="color:var(--text-mute)">${ev.drawSize || 32} Draw</span>`}</span>
            <span style="color:var(--optic);font-weight:600;">${ev.status === 'future' ? bi('待抽签 / 详情 →', 'Pre-Draw →') : bi('查看签表 →', 'Draw →')}</span>
          </div>
        </div>
      `;
    }).join('');

    grid.querySelectorAll('[data-open-draw]').forEach((el) => {
      el.addEventListener('click', () => openDrawModal(core, el.dataset.openDraw));
    });
  }

  document.getElementById('evSearch').addEventListener('input', (e) => { q = e.target.value; draw(); });
  root.querySelectorAll('[data-esfc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      root.querySelectorAll('[data-esfc]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      sfcFilter = btn.dataset.esfc;
      root.querySelectorAll('[data-cal-yr]').forEach((btn) => {
    btn.addEventListener('click', () => {
      root.querySelectorAll('[data-cal-yr]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeYear = Number(btn.dataset.calYr);
      draw();
    });
  });

  draw();
    });
  });
  root.querySelectorAll('[data-est]').forEach((btn) => {
    btn.addEventListener('click', () => {
      root.querySelectorAll('[data-est]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      statusFilter = btn.dataset.est;
      root.querySelectorAll('[data-cal-yr]').forEach((btn) => {
    btn.addEventListener('click', () => {
      root.querySelectorAll('[data-cal-yr]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeYear = Number(btn.dataset.calYr);
      draw();
    });
  });

  draw();
    });
  });

  root.querySelectorAll('[data-cal-yr]').forEach((btn) => {
    btn.addEventListener('click', () => {
      root.querySelectorAll('[data-cal-yr]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeYear = Number(btn.dataset.calYr);
      draw();
    });
  });

  draw();
}

export async function openDrawModal(core, eventKey) {
  const modal = document.getElementById('drawModal');
  const head = document.getElementById('drawModalHead');
  const body = document.getElementById('drawModalBody');
  modal.hidden = false;

  head.innerHTML = `<div><strong>${bi('加载赛事签表…', 'Loading Draw…')}</strong></div><button type="button" class="modal-close" id="closeDrawBtn">✕</button>`;
  body.innerHTML = `<div class="boot-skeleton"><div class="spinner"></div></div>`;
  document.getElementById('closeDrawBtn').onclick = () => { modal.hidden = true; };

  const allEvents = await loadEvents();
  const ev = allEvents[eventKey];
  if (!ev) {
    head.innerHTML = `<div><strong>${bi('暂无签表数据', 'Draw Not Available')}</strong></div><button type="button" class="modal-close" id="closeDrawBtn">✕</button>`;
    body.innerHTML = `<p class="section-sub">${bi('该赛事尚未开赛或未收录单打签表。', 'Singles draw data has not been published for this event yet.')}</p>`;
    document.getElementById('closeDrawBtn').onclick = () => { modal.hidden = true; };
    return;
  }

  const tournMeta = (core.tournaments.events || []).find((x) => `${x.id}|${x.year}` === eventKey);
  const payouts = estimateEventPayouts(tournMeta);

  head.innerHTML = `
    <div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:4px;">
        ${levelBadge(ev.level)} ${surfaceBadge(ev.surface)}
        <span class="mono" style="font-size:12px;color:var(--text-dim)">${ev.year} · ${esc(ev.city || '')}</span>
        ${payouts ? `<span class="pill pill-gold">💰 ${bi('总奖金', 'Pool')} ${money(payouts.total)} · 🥇 ~${money(payouts.champion)} · 🥈 ~${money(payouts.runnerUp)}</span>` : ''}
      </div>
      <h2 style="font-size:20px;color:var(--text-hi);">${getTournamentName(core, ev.name)}</h2>
    </div>
    <button type="button" class="modal-close" id="closeDrawBtn">ESC / ✕</button>
  `;
  document.getElementById('closeDrawBtn').onclick = () => { modal.hidden = true; };

  const rounds = (ev.rounds || []).slice().reverse();
  if (!rounds.length) {
    body.innerHTML = `<p class="section-sub">${bi('暂无轮次对阵数据', 'No round data available')}</p>`;
    return;
  }

  // Identify Champion ID from Final or tournaments.json metadata
  const tournEv = (core.tournaments.events || []).find((x) => `${x.id}|${x.year}` === eventKey);
  const finalRound = rounds.find((r) => /^(F|FINAL)$/i.test(String(r.key || '').trim()) || /^FINAL$/i.test(String(r.label || '').trim()));
  const finalMatch = finalRound?.matches?.[0];
  const champId = tournEv?.champion?.id || (finalMatch ? (finalMatch.winnerSide === 'A' ? finalMatch.a?.id : finalMatch.b?.id) : null);

  let viewMode = 'bracket';
  let activeIdx = 0;

  function renderModalContent() {
    const modeSwitch = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
        <div class="chip-group">
          <button type="button" class="chip-btn ${viewMode === 'bracket' ? 'active' : ''}" data-dmode="bracket">${bi('🏆 树状晋级图 (QF→F)', 'Bracket Tree (QF→F)')}</button>
          <button type="button" class="chip-btn ${viewMode === 'rounds' ? 'active' : ''}" data-dmode="rounds">${bi('全部轮次明细', 'All Rounds')}</button>
        </div>
        ${champId ? `<span class="pill pill-gold">🏆 ${bi('冠军晋级路径已高亮', 'Champion Path Highlighted')}</span>` : ''}
      </div>
    `;

    if (viewMode === 'bracket') {
      // Select QF, SF, F in chronological order (ev.rounds is ordered F -> SF -> QF -> ...)
      const mainRounds = (ev.rounds || [])
        .filter((r) => !r.qualifying)
        .filter((r) => /^(QF|Q|SF|S|F)$/i.test(String(r.key || '')) || /(QUARTER|SEMI|FINAL)/i.test(String(r.label || '')))
        .slice(0, 3)
        .reverse();
      const fallbackRounds = mainRounds.length ? mainRounds : (ev.rounds || []).filter((r) => !r.qualifying).slice(0, 3).reverse();
      if (!fallbackRounds.length) {
        body.innerHTML = modeSwitch + `<p class="section-sub">${bi('暂无正赛淘汰轮次数据', 'No main draw knockout rounds available')}</p>`;
      } else {
        const colsHtml = fallbackRounds.map((rd) => `
          <div class="bracket-col">
            <div class="bracket-col-title">${esc(rd.label || rd.key)}</div>
            ${(rd.matches || []).map((m) => {
              const aWin = m.winnerSide === 'A';
              const bWin = m.winnerSide === 'B';
              const onChampPath = champId && ((aWin && String(m.a?.id) === String(champId)) || (bWin && String(m.b?.id) === String(champId)));
              return `
                <div class="bracket-node ${onChampPath ? 'champ-path' : ''}">
                  <div class="bracket-player ${aWin ? 'win' : 'lose'}">
                    <span>${m.a?.seed ? `[${esc(m.a.seed)}] ` : ''}${m.a?.id ? esc(getPlayerName(core, m.a.id, m.a.name).zh) : esc(m.a?.name || 'TBD')}</span>
                    <span class="mono" style="font-size:11px;">${aWin ? '✓' : ''}</span>
                  </div>
                  <div class="bracket-player ${bWin ? 'win' : 'lose'}">
                    <span>${m.b?.seed ? `[${esc(m.b.seed)}] ` : ''}${m.b?.id ? esc(getPlayerName(core, m.b.id, m.b.name).zh) : esc(m.b?.name || 'TBD')}</span>
                    <span class="mono" style="font-size:11px;">${bWin ? '✓' : ''}</span>
                  </div>
                  <div class="mono" style="font-size:11px;color:var(--optic);margin-top:4px;text-align:right;">${esc(m.score || '')}</div>
                </div>
              `;
            }).join('')}
          </div>
        `).join('');
        body.innerHTML = modeSwitch + `<div class="bracket-scroll"><div class="bracket-tree">${colsHtml}</div></div>`;
      }
    } else {
      const r = rounds[activeIdx];
      const tabs = rounds.map((rd, i) => `
        <button type="button" class="chip-btn ${i === activeIdx ? 'active' : ''}" data-rd-idx="${i}">
          ${esc(rd.label || rd.key)} (${(rd.matches || []).length})
        </button>
      `).join('');

      const matchesHtml = (r.matches || []).map((m) => {
        const aWin = m.winnerSide === 'A';
        const bWin = m.winnerSide === 'B';
        const sa = m.a?.seed ? Number(m.a.seed) : 99;
        const sb = m.b?.seed ? Number(m.b.seed) : 99;
        const isUpset = (aWin && sa > sb && sb <= 16) || (bWin && sb > sa && sa <= 16);
        return `
          <div class="draw-match-card ${isUpset ? 'upset' : ''}">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;font-size:11px;color:var(--text-mute);">
              <span class="mono">${esc(m.date || '')}</span>
              ${isUpset ? `<span class="pill pill-optic" style="padding:1px 7px;font-size:10px;">⚡ UPSET</span>` : ''}
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;">
              <div style="flex:1;">
                <div class="${aWin ? 'winner-highlight' : ''}" style="${aWin ? '' : 'color:var(--text-dim);padding:2px 8px;'}">
                  ${m.a?.seed ? `<span class="mono" style="color:var(--gold);font-size:11px;">[${esc(m.a.seed)}]</span> ` : ''}
                  ${m.a?.id ? `<a href="#player/${m.a.id}" onclick="document.getElementById('drawModal').hidden=true">${esc(getPlayerName(core, m.a.id, m.a.name).zh)}</a>` : esc(m.a?.name || 'TBD')}
                  ${aWin ? '<span style="color:var(--optic);font-size:11px;">✓</span>' : ''}
                </div>
                <div class="${bWin ? 'winner-highlight' : ''}" style="margin-top:4px;${bWin ? '' : 'color:var(--text-dim);padding:2px 8px;'}">
                  ${m.b?.seed ? `<span class="mono" style="color:var(--gold);font-size:11px;">[${esc(m.b.seed)}]</span> ` : ''}
                  ${m.b?.id ? `<a href="#player/${m.b.id}" onclick="document.getElementById('drawModal').hidden=true">${esc(getPlayerName(core, m.b.id, m.b.name).zh)}</a>` : esc(m.b?.name || 'TBD')}
                  ${bWin ? '<span style="color:var(--optic);font-size:11px;">✓</span>' : ''}
                </div>
              </div>
              <div>${formatScoreChips(m.score, true)}</div>
            </div>
          </div>
        `;
      }).join('');

      body.innerHTML = modeSwitch + `<div class="chip-group" style="margin-bottom:14px;">${tabs}</div><div class="grid-2">${matchesHtml}</div>`;

      body.querySelectorAll('[data-rd-idx]').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeIdx = Number(btn.dataset.rdIdx);
          renderModalContent();
        });
      });
    }

    body.querySelectorAll('[data-dmode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        viewMode = btn.dataset.dmode;
        renderModalContent();
      });
    });
  }

  renderModalContent();
}
