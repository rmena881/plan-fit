// ===== Gráfica canvas: puntos diarios + media 7d gruesa + líneas de hito =====

import { weightsSorted, media7, parseKey, fmtKey, addDays, MS_DAY, state } from './store.js';
import { MILESTONES } from './milestones.js';

const C = {
  grid: '#21262d',
  axis: '#30363d',
  ink2: '#9198a1',
  ink3: '#6e7681',
  point: '#8b949e',
  ma: '#3fb950',
  maGlow: 'rgba(63, 185, 80, .25)',
  hito: '#d29922',
  bg: '#161b22',
};

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export function drawChart(canvas, range) {
  const ws = weightsSorted();
  const dpr = window.devicePixelRatio || 1;
  const W = canvas.clientWidth, H = canvas.clientHeight;
  if (!W || !H) return;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, W, H);
  if (!ws.length) return;

  // --- dominio X ---
  const lastT = parseKey(ws[ws.length - 1].date).getTime();
  const firstDataT = parseKey(ws[0].date).getTime();
  let x0 = range === 'all' ? firstDataT : Math.max(firstDataT, lastT - (range - 1) * MS_DAY);
  let x1 = lastT + 2 * MS_DAY;
  if (x1 - x0 < 7 * MS_DAY) x0 = x1 - 7 * MS_DAY; // mínimo una semana de ancho

  // --- serie visible + media7 ---
  const visible = ws.filter(w => parseKey(w.date).getTime() >= x0);
  const maSeries = [];
  for (let t = Math.max(x0, firstDataT); t <= lastT; t += MS_DAY) {
    const k = fmtKey(new Date(t));
    const m = media7(k);
    if (m != null) maSeries.push({ t, v: m });
  }

  // --- dominio Y ---
  const vals = visible.map(w => w.kg).concat(maSeries.map(p => p.v));
  let yMin = Math.min(...vals) - 1.2;
  let yMax = Math.max(...vals) + 1.2;
  // incluye el hito inmediatamente inferior para que se vea la línea a batir
  const below = MILESTONES.map(m => m.peso).filter(p => p < yMin + 1.2).sort((a, b) => b - a)[0];
  if (below != null && yMin - below < 4) yMin = below - 0.8;
  const ySpan = yMax - yMin;

  const PAD = { l: 34, r: 12, t: 10, b: 24 };
  const px = t => PAD.l + ((t - x0) / (x1 - x0)) * (W - PAD.l - PAD.r);
  const py = v => PAD.t + ((yMax - v) / ySpan) * (H - PAD.t - PAD.b);

  // --- grid horizontal ---
  const step = ySpan > 14 ? 4 : ySpan > 7 ? 2 : 1;
  ctx.font = '10px system-ui';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let v = Math.ceil(yMin / step) * step; v <= yMax; v += step) {
    ctx.strokeStyle = C.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(PAD.l, py(v));
    ctx.lineTo(W - PAD.r, py(v));
    ctx.stroke();
    ctx.fillStyle = C.ink3;
    ctx.fillText(String(v), PAD.l - 6, py(v));
  }

  // --- ticks X (~4) ---
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const nTicks = 4;
  for (let i = 0; i <= nTicks; i++) {
    const t = x0 + ((x1 - x0) * i) / nTicks;
    const d = new Date(t);
    ctx.fillStyle = C.ink3;
    ctx.fillText(`${d.getDate()} ${MESES[d.getMonth()]}`, px(t), H - PAD.b + 8);
  }

  // --- líneas de hito (doradas, discontinuas) ---
  for (const m of MILESTONES) {
    if (m.peso < yMin || m.peso > yMax) continue;
    ctx.strokeStyle = C.hito;
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(PAD.l, py(m.peso));
    ctx.lineTo(W - PAD.r, py(m.peso));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = C.hito;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.font = 'bold 10px system-ui';
    ctx.fillText(`${m.premio.split(' ')[0]} ${m.peso}`, W - PAD.r - 2, py(m.peso) - 2);
    ctx.font = '10px system-ui';
  }

  // --- media 7d: línea gruesa verde con halo ---
  if (maSeries.length > 1) {
    for (const [width, color] of [[7, C.maGlow], [3, C.ma]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      maSeries.forEach((p, i) => (i ? ctx.lineTo(px(p.t), py(p.v)) : ctx.moveTo(px(p.t), py(p.v))));
      ctx.stroke();
    }
  }

  // --- puntos diarios ---
  for (const w of visible) {
    const t = parseKey(w.date).getTime();
    ctx.fillStyle = C.point;
    ctx.beginPath();
    ctx.arc(px(t), py(w.kg), 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // --- último valor de la media, etiquetado directo ---
  if (maSeries.length) {
    const last = maSeries[maSeries.length - 1];
    ctx.fillStyle = C.ma;
    ctx.beginPath();
    ctx.arc(px(last.t), py(last.v), 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = C.bg;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 12px system-ui';
    const lx = Math.min(px(last.t) + 8, W - PAD.r - 34);
    ctx.fillText(last.v.toFixed(1), lx, py(last.v) - 12);
  }
}
