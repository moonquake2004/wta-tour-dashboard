/**
 * Custom Zero-Dependency SVG Charting Library for WTA Data Center
 */

const PALETTE = ['#d8f236', '#3b8ee8', '#e5b84b', '#28b473', '#df6430'];

/**
 * Multi-player Ranking Trajectory SVG Chart
 * series: [{ id, name, color?, points: [[dateStr, rank, pts], ...] }]
 */
export function renderRankingChart(container, seriesList, mode = 'rank', lang = 'both') {
  if (!container) return;
  const valid = seriesList.filter((s) => s.points && s.points.length > 1);
  if (!valid.length) {
    container.innerHTML = `<div class="section-sub" style="padding:32px;text-align:center;">暂无足够的排名历史数据 · Not enough ranking history</div>`;
    return;
  }

  const W = 860;
  const H = 310;
  const pad = { top: 20, right: 24, bottom: 34, left: 48 };
  const innerW = W - pad.left - pad.right;
  const innerH = H - pad.top - pad.bottom;

  // Compute global date bounds
  const allDates = valid.flatMap((s) => s.points.map((p) => new Date(p[0]).getTime()));
  const minT = Math.min(...allDates);
  const maxT = Math.max(...allDates);
  const spanT = Math.max(1, maxT - minT);

  let minY, maxY;
  if (mode === 'rank') {
    const allRanks = valid.flatMap((s) => s.points.map((p) => Number(p[1])));
    minY = 1;
    maxY = Math.min(300, Math.max(20, Math.max(...allRanks)));
  } else {
    const allPts = valid.flatMap((s) => s.points.map((p) => Number(p[2] || 0)));
    minY = 0;
    maxY = Math.max(1000, Math.ceil(Math.max(...allPts) / 1000) * 1000);
  }

  const xOf = (t) => pad.left + ((t - minT) / spanT) * innerW;
  const yOf = (val) => {
    if (mode === 'rank') {
      // Rank 1 at top
      const ratio = (val - minY) / Math.max(1, maxY - minY);
      return pad.top + ratio * innerH;
    }
    const ratio = (val - minY) / Math.max(1, maxY - minY);
    return pad.top + innerH - ratio * innerH;
  };

  // Grid lines
  const yTicks = mode === 'rank'
    ? [1, 10, 25, 50, 100, 150, 200, 300].filter((r) => r <= maxY + 5)
    : [0, 0.25, 0.5, 0.75, 1].map((r) => Math.round(minY + r * (maxY - minY)));

  const gridSvg = yTicks.map((v) => {
    const y = yOf(v);
    const label = mode === 'rank' ? `#${v}` : (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v);
    return `
      <line x1="${pad.left}" y1="${y}" x2="${W - pad.right}" y2="${y}" stroke="rgba(255,255,255,0.07)" stroke-dasharray="3 4" />
      <text x="${pad.left - 8}" y="${y + 4}" text-anchor="end" fill="#6d8677" font-family="JetBrains Mono, monospace" font-size="11">${label}</text>
    `;
  }).join('');

  // X-axis year ticks
  const minYear = new Date(minT).getFullYear();
  const maxYear = new Date(maxT).getFullYear();
  let xTicksSvg = '';
  for (let yr = minYear; yr <= maxYear; yr++) {
    const t = new Date(`${yr}-01-01`).getTime();
    if (t >= minT && t <= maxT) {
      const x = xOf(t);
      xTicksSvg += `
        <line x1="${x}" y1="${pad.top}" x2="${x}" y2="${H - pad.bottom}" stroke="rgba(255,255,255,0.05)" />
        <text x="${x}" y="${H - 10}" text-anchor="middle" fill="#6d8677" font-family="JetBrains Mono, monospace" font-size="11">${yr}</text>
      `;
    }
  }

  // Lines
  const linesSvg = valid.map((s, idx) => {
    const color = s.color || PALETTE[idx % PALETTE.length];
    const pts = s.points.map((p) => {
      const x = xOf(new Date(p[0]).getTime());
      const y = yOf(mode === 'rank' ? Number(p[1]) : Number(p[2] || 0));
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');
    const last = s.points[s.points.length - 1];
    const lx = xOf(new Date(last[0]).getTime());
    const ly = yOf(mode === 'rank' ? Number(last[1]) : Number(last[2] || 0));
    return `
      <polyline class="chart-line-anim" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" points="${pts}" />
      <circle class="chart-dot-anim" cx="${lx}" cy="${ly}" r="4.5" fill="${color}" stroke="#06110d" stroke-width="1.5" />
    `;
  }).join('');

  const isEn = (document.documentElement.getAttribute('data-lang') || 'both') === 'en';
  const legendHtml = valid.map((s, idx) => {
    const color = s.color || PALETTE[idx % PALETTE.length];
    const last = s.points[s.points.length - 1];
    const rankLabel = s.currentRank ?? last[1];
    const ptsLabel = s.currentPoints !== undefined ? `${Number(s.currentPoints).toLocaleString()} pts` : '';
    const dispName = isEn ? (s.enName || s.name) : s.name;
    return `
      <span style="display:inline-flex;align-items:center;gap:6px;font-size:12px;margin-right:14px;">
        <span style="width:10px;height:10px;border-radius:50%;background:${color};"></span>
        <strong style="color:var(--text-hi)">${dispName}</strong>
        <span class="mono" style="color:var(--text-dim)">#${rankLabel}${ptsLabel ? ' · ' + ptsLabel : ''}</span>
      </span>
    `;
  }).join('');

  container.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px;">${legendHtml}</div>
    <div class="chart-box">
      <svg class="chart-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">
        ${gridSvg}
        ${xTicksSvg}
        ${linesSvg}
        <line class="crosshair-line" x1="0" y1="${pad.top}" x2="0" y2="${H - pad.bottom}" stroke="rgba(216,242,54,0.45)" stroke-width="1" stroke-dasharray="3 3" visibility="hidden" />
        <rect class="hover-capture" x="${pad.left}" y="${pad.top}" width="${innerW}" height="${innerH}" fill="transparent" style="cursor:crosshair" />
      </svg>
      <div class="chart-tooltip" hidden></div>
    </div>
  `;

  // Interactive hover crosshair & stroke draw-in length
  const svg = container.querySelector('svg');
  svg.querySelectorAll('.chart-line-anim').forEach((poly, i) => {
    const len = typeof poly.getTotalLength === 'function' ? Math.ceil(poly.getTotalLength()) : 2000;
    poly.style.strokeDasharray = `${len}`;
    poly.style.strokeDashoffset = `${len}`;
    poly.style.animationDelay = `${i * 0.12}s`;
  });
  const rect = svg.querySelector('.hover-capture');
  const line = svg.querySelector('.crosshair-line');
  const tip = container.querySelector('.chart-tooltip');

  rect.addEventListener('mousemove', (e) => {
    const box = svg.getBoundingClientRect();
    const relX = ((e.clientX - box.left) / box.width) * W;
    const clampedX = Math.max(pad.left, Math.min(W - pad.right, relX));
    const targetT = minT + ((clampedX - pad.left) / innerW) * spanT;

    line.setAttribute('x1', clampedX);
    line.setAttribute('x2', clampedX);
    line.setAttribute('visibility', 'visible');

    const rows = valid.map((s, idx) => {
      const color = s.color || PALETTE[idx % PALETTE.length];
      let best = s.points[0];
      let bestDiff = Infinity;
      for (const p of s.points) {
        const diff = Math.abs(new Date(p[0]).getTime() - targetT);
        if (diff < bestDiff) { bestDiff = diff; best = p; }
      }
      return `<div style="display:flex;align-items:center;justify-content:space-between;gap:14px;margin-top:3px;">
        <span style="display:inline-flex;align-items:center;gap:5px;"><span style="width:7px;height:7px;border-radius:50%;background:${color}"></span>${s.name}</span>
        <span class="mono" style="color:var(--text-hi)">#${best[1]} (${Number(best[2] || 0).toLocaleString()})</span>
      </div>`;
    }).join('');

    const dateLabel = new Date(targetT).toISOString().slice(0, 10);
    tip.innerHTML = `<div class="mono" style="color:var(--optic);font-size:11px;margin-bottom:4px;">${dateLabel}</div>${rows}`;
    tip.hidden = false;

    const pxX = e.clientX - box.left;
    const tipLeft = pxX > box.width * 0.65 ? pxX - tip.offsetWidth - 14 : pxX + 14;
    tip.style.left = Math.max(8, tipLeft) + 'px';
    tip.style.top = '12px';
  });

  rect.addEventListener('mouseleave', () => {
    line.setAttribute('visibility', 'hidden');
    tip.hidden = true;
  });
}

/**
 * 5-Axis SVG Style Radar Chart
 * axes: [{ key, zh, en, val (0..100) }]
 */
export function renderRadarChart(axes, color = '#d8f236', compareAxes = null, compareColor = '#3b8ee8') {
  const W = 380;
  const H = 300;
  const cx = W / 2;
  const cy = H / 2;
  const r = 84;
  const n = axes.length;

  const pt = (i, pct) => {
    const ang = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    const dist = (pct / 100) * r;
    return [cx + dist * Math.cos(ang), cy + dist * Math.sin(ang)];
  };

  const rings = [25, 50, 75, 100].map((lvl) => {
    const coords = axes.map((_, i) => pt(i, lvl).map((v) => v.toFixed(1)).join(',')).join(' ');
    return `<polygon points="${coords}" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="1" />`;
  }).join('');

  const spokes = axes.map((_, i) => {
    const [x, y] = pt(i, 100);
    return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="rgba(255,255,255,0.08)" />`;
  }).join('');

  const poly = (arr, stroke, fillAlpha) => {
    const coords = arr.map((a, i) => pt(i, a.val).map((v) => v.toFixed(1)).join(',')).join(' ');
    const dots = arr.map((a, i) => {
      const [x, y] = pt(i, a.val);
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.5" fill="${stroke}" />`;
    }).join('');
    return `
      <polygon points="${coords}" fill="${stroke}" fill-opacity="${fillAlpha}" stroke="${stroke}" stroke-width="2" />
      ${dots}
    `;
  };

  const isEnRadar = (document.documentElement.getAttribute('data-lang') || 'both') === 'en';
  const labels = axes.map((a, i) => {
    const [x, y] = pt(i, 122);
    const anchor = Math.abs(x - cx) < 16 ? 'middle' : x > cx ? 'start' : 'end';
    return `
      <text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}" fill="#dce6de" font-size="11.5" font-weight="600">
        ${isEnRadar ? a.en : a.zh}
        <tspan x="${x.toFixed(1)}" dy="14" fill="#9db4a6" font-family="JetBrains Mono, monospace" font-size="10">${a.val}</tspan>
      </text>
    `;
  }).join('');

  return `
    <svg viewBox="0 0 ${W} ${H}" style="width:100%;max-width:380px;margin:0 auto;display:block;overflow:visible;">
      ${rings}
      ${spokes}
      ${poly(axes, color, 0.22)}
      ${compareAxes ? poly(compareAxes, compareColor, 0.16) : ''}
      ${labels}
    </svg>
  `;
}
