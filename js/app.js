// ===== Plan Fit — glue: navegación, render, SW, recordatorios =====

import {
  state, save, resetAll, todayKey, setWeight, lastWeight, weightsSorted,
  media7, currentMedia7, paceKgWeek,
} from './store.js';
import {
  MISSIONS, BADGES, missionsFor, missionCount, isPerfect,
  toggleMission, levelInfo, streaks, evaluateBadges,
} from './gamify.js';
import { MILESTONES, milestoneReached, milestoneStats, fmtDate } from './milestones.js';
import { drawChart } from './chart.js';
import { renderCalendar } from './calendar.js';
import { exportCsv, exportJson, importData } from './csv.js';
import { toast, vibrate, showLevelUp } from './ui.js';

const $ = id => document.getElementById(id);

// ---------- navegación por pestañas ----------
let chartRange = 'all';
let calCursor = (() => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() }; })();

document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    tab.classList.add('active');
    $(`view-${tab.dataset.view}`).classList.add('active');
    renderAll(); // la gráfica necesita el canvas visible para medirse
  });
});

// ---------- header ----------
function renderHeader() {
  const li = levelInfo();
  $('levelNum').textContent = li.level;
  $('xpText').textContent = `Nivel ${li.level} · ${state.xp} XP · ${li.next - state.xp} para subir`;
  $('xpFill').style.width = `${Math.round(li.pct * 100)}%`;
  const { cur } = streaks();
  $('streakNum').textContent = cur;
  $('streakChip').classList.toggle('on-fire', cur >= 3);
}

// ---------- Hoy ----------
function renderHoy() {
  const t = todayKey();

  // banner de pesaje
  $('reminderBanner').classList.toggle('hidden', state.weights[t] != null);

  // input peso: prefill con último registro
  const lw = lastWeight();
  const input = $('weightInput');
  if (!input.dataset.touched) input.value = state.weights[t] != null ? state.weights[t] : (lw ? lw.kg : 108);
  if (!$('weightDate').value) $('weightDate').value = t;

  const m7 = currentMedia7();
  $('ma7Line').innerHTML = m7 != null
    ? `Media 7 días: <strong>${m7.toFixed(1)} kg</strong>`
    : 'Sin datos todavía';

  // misiones del día
  const list = $('missionList');
  list.innerHTML = '';
  const m = missionsFor(t);
  for (const def of MISSIONS) {
    const li = document.createElement('li');
    li.className = 'mission' + (m[def.id] ? ' done' : '');
    li.innerHTML = `
      <span class="check">✓</span>
      <span class="m-icon">${def.icon}</span>
      <span class="m-label">${def.label}</span>
      <span class="m-xp">+${def.xp} XP</span>`;
    li.addEventListener('click', () => onToggleMission(def));
    list.appendChild(li);
  }
  $('dayScore').textContent = `${missionCount(t)}/5`;
  $('perfectDay').classList.toggle('hidden', !isPerfect(t));

  // mini hito
  const s = milestoneStats();
  const mini = $('nextMilestoneMini');
  if (s) {
    mini.innerHTML = `
      <div class="nm-head">
        <span class="nm-premio">${s.next.premio} · ${s.next.peso} kg</span>
        <span class="nm-kg">faltan ${s.kgLeft.toFixed(1)} kg</span>
      </div>
      <div class="progress"><div class="fill gold" style="width:${Math.round(s.pct * 100)}%"></div></div>
      <div class="progress-meta"><span>${s.from} kg</span><span>${s.daysLeft} días · ${fmtDate(s.next.fecha)}</span><span>${s.next.peso} kg</span></div>`;
    mini.classList.remove('hidden');
  } else {
    mini.innerHTML = `<div class="nm-premio">🏆 ¡OBJETIVO CUMPLIDO — 80 kg!</div>`;
  }
}

function onToggleMission(def) {
  const t = todayKey();
  const before = levelInfo().level;
  const nowOn = toggleMission(t, def.id);
  if (nowOn) {
    vibrate(30);
    toast(`+${def.xp} XP · ${def.label}`, 'xp');
    if (isPerfect(t)) { toast('💎 ¡DÍA PERFECTO! 5/5', 'badge-toast'); vibrate([40, 40, 40, 40, 80]); }
  }
  afterAction(before);
}

// guardar peso
$('saveWeight').addEventListener('click', () => {
  const kg = parseFloat(String($('weightInput').value).replace(',', '.'));
  const date = $('weightDate').value || todayKey();
  if (isNaN(kg) || kg < 40 || kg > 250) { toast('⚠️ Peso no válido'); return; }
  const before = levelInfo().level;
  setWeight(date, kg);
  // pesarse completa la misión del día correspondiente
  if (!missionsFor(date).p) toggleMission(date, 'p');
  $('weightInput').dataset.touched = '';
  $('weightDate').value = todayKey(); // evita guardar el siguiente pesaje en una fecha pasada
  vibrate(30);
  toast(`⚖️ ${kg.toFixed(1)} kg guardado`);
  clearAppBadge();
  afterAction(before);
});
$('weightInput').addEventListener('input', e => { e.target.dataset.touched = '1'; });
$('wMinus').addEventListener('click', () => stepWeight(-0.1));
$('wPlus').addEventListener('click', () => stepWeight(+0.1));
function stepWeight(d) {
  const input = $('weightInput');
  const v = parseFloat(String(input.value).replace(',', '.')) || 0;
  input.value = (Math.round((v + d) * 10) / 10).toFixed(1);
  input.dataset.touched = '1';
  vibrate(10);
}

// ---------- Peso (gráfica) ----------
document.querySelectorAll('.range-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.range-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    chartRange = btn.dataset.range === 'all' ? 'all' : Number(btn.dataset.range);
    renderChart();
  });
});

function renderChart() {
  const canvas = $('chart');
  if ($('view-peso').classList.contains('active')) drawChart(canvas, chartRange);

  const m7 = currentMedia7();
  const pace = paceKgWeek();
  const lw = lastWeight();
  const lost = m7 != null ? state.profile.pesoInicial - m7 : 0;
  $('weightStats').innerHTML = `
    <div class="stat-tile"><span class="v green">${m7 != null ? m7.toFixed(1) : '—'}</span><span class="k">media 7d (kg)</span></div>
    <div class="stat-tile"><span class="v">${lw ? lw.kg.toFixed(1) : '—'}</span><span class="k">último pesaje</span></div>
    <div class="stat-tile"><span class="v ${lost > 0 ? 'green' : ''}">${lost > 0 ? '−' : ''}${Math.abs(lost).toFixed(1)}</span><span class="k">kg desde el inicio</span></div>
    <div class="stat-tile"><span class="v ${pace != null && pace < 0 ? 'green' : pace != null ? 'red' : ''}">${pace != null ? (pace > 0 ? '+' : '') + pace.toFixed(2) : '—'}</span><span class="k">kg/semana (real)</span></div>`;
}
window.addEventListener('resize', () => renderChart());

// ---------- Hito ----------
function renderHito() {
  const s = milestoneStats();
  const main = $('milestoneMain');
  if (s) {
    const needed = s.neededPace != null ? s.neededPace.toFixed(2) : '—';
    const real = s.realPace != null ? (-s.realPace).toFixed(2) : '—';
    const onTrack = s.realPace != null && s.neededPace != null && -s.realPace >= s.neededPace;
    main.innerHTML = `
      <div class="hero-milestone">
        <div class="hm-premio">${s.next.premio}</div>
        <div class="hm-target">${s.next.peso} kg antes del ${fmtDate(s.next.fecha)} · ${s.next.detalle}</div>
        <div class="progress"><div class="fill gold" style="width:${Math.round(s.pct * 100)}%"></div></div>
        <div class="progress-meta"><span>${s.from} kg</span><span>${Math.round(s.pct * 100)}%</span><span>${s.next.peso} kg</span></div>
        <div class="hm-count">
          <div class="hm-stat"><span class="v gold">${s.kgLeft.toFixed(1)}</span><span class="k">kg restantes</span></div>
          <div class="hm-stat"><span class="v">${s.daysLeft}</span><span class="k">días</span></div>
          <div class="hm-stat"><span class="v">${needed}</span><span class="k">kg/sem necesario</span></div>
          <div class="hm-stat"><span class="v ${onTrack ? 'good' : 'bad'}">${real}</span><span class="k">kg/sem real</span></div>
        </div>
        <div class="hm-eta">${etaText(s)}</div>
        <div style="margin-top:14px">
          <div class="progress"><div class="fill" style="width:${Math.round(s.totalPct * 100)}%"></div></div>
          <div class="progress-meta"><span>108 kg</span><span>camino total: ${Math.round(s.totalPct * 100)}%</span><span>80 kg</span></div>
        </div>
      </div>`;
  } else {
    main.innerHTML = `<div class="hero-milestone"><div class="hm-premio">🏆 META ALCANZADA</div><div class="hm-target">80 kg — viaje por elegir. Enhorabuena, máquina.</div></div>`;
  }

  const list = $('milestoneList');
  list.innerHTML = '';
  const next = s ? s.next : null;
  for (const m of MILESTONES) {
    const reached = milestoneReached(m);
    const li = document.createElement('li');
    li.className = 'milestone-item' + (reached ? ' reached' : m === next ? ' next-up' : '');
    li.innerHTML = `
      <span class="mi-status">${reached ? '✅' : m === next ? '🎯' : '🔒'}</span>
      <div class="mi-body">
        <div class="mi-premio">${m.premio} — ${m.detalle}</div>
        <div class="mi-meta">${fmtDate(m.fecha)}</div>
      </div>
      <span class="mi-kg">${m.peso} kg</span>`;
    list.appendChild(li);
  }
}

function etaText(s) {
  if (s.eta) {
    const ok = s.eta <= new Date(s.next.fecha);
    return `Al ritmo actual llegarías el <strong>${s.eta.getDate()} ${['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'][s.eta.getMonth()]} ${s.eta.getFullYear()}</strong> ${ok ? '— ✅ vas por delante del plan' : '— ⚠️ por detrás del plan, aprieta un poco'}`;
  }
  return 'Aún no hay ritmo de bajada medible — registra peso unos días más';
}

// ---------- Mes ----------
$('calPrev').addEventListener('click', () => { calCursor.m--; if (calCursor.m < 0) { calCursor.m = 11; calCursor.y--; } renderMes(); });
$('calNext').addEventListener('click', () => { calCursor.m++; if (calCursor.m > 11) { calCursor.m = 0; calCursor.y++; } renderMes(); });
function renderMes() {
  renderCalendar($('calGrid'), $('calTitle'), calCursor.y, calCursor.m);
}

// ---------- Más ----------
function renderMas() {
  const { cur, max } = streaks();
  const li = levelInfo();
  const perfectDays = Object.keys(state.missions).filter(isPerfect).length;
  $('gamifyStats').innerHTML = `
    <div class="stat-tile"><span class="v purple">${li.level}</span><span class="k">nivel</span></div>
    <div class="stat-tile"><span class="v purple">${state.xp}</span><span class="k">XP total</span></div>
    <div class="stat-tile"><span class="v gold">🔥 ${cur}</span><span class="k">racha actual</span></div>
    <div class="stat-tile"><span class="v gold">${max}</span><span class="k">racha máxima</span></div>
    <div class="stat-tile"><span class="v">${perfectDays}</span><span class="k">días perfectos</span></div>
    <div class="stat-tile"><span class="v">${weightsSorted().length}</span><span class="k">pesajes</span></div>`;

  const grid = $('badgeGrid');
  grid.innerHTML = '';
  for (const b of BADGES) {
    const earned = state.badges[b.id];
    const el = document.createElement('div');
    el.className = 'badge' + (earned ? ' earned' : '');
    el.innerHTML = `<span class="b-icon">${b.icon}</span><span class="b-name">${b.name}</span>${earned ? `<div class="b-date">${earned}</div>` : ''}`;
    grid.appendChild(el);
  }

  $('notifToggle').checked = !!state.settings.reminders;
}

$('exportCsv').addEventListener('click', exportCsv);
$('exportJson').addEventListener('click', exportJson);
$('importBtn').addEventListener('click', () => $('importFile').click());
$('importFile').addEventListener('change', async e => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const n = importData(await file.text(), file.name);
    toast(`⬆️ Importados ${n} registros`);
    renderAll();
  } catch (err) {
    toast('⚠️ No se pudo importar: ' + err.message);
  }
  e.target.value = '';
});

$('notifToggle').addEventListener('change', async e => {
  state.settings.reminders = e.target.checked;
  save();
  if (e.target.checked && 'Notification' in window && Notification.permission === 'default') {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') toast('Notificaciones bloqueadas — queda el aviso en la app');
  }
});

$('resetBtn').addEventListener('click', () => {
  if (confirm('¿Borrar TODOS los datos de Plan Fit? Esta acción no se puede deshacer.')
    && confirm('Última confirmación: se pierde todo el historial. ¿Seguro?')) {
    resetAll();
  }
});

// ---------- ciclo común tras cada acción ----------
function afterAction(levelBefore) {
  const after = levelInfo().level;
  if (after > levelBefore) showLevelUp(after);
  for (const b of evaluateBadges()) {
    toast(`🏅 Logro: ${b.icon} ${b.name}`, 'badge-toast');
    vibrate([40, 60, 40]);
  }
  renderAll();
}

function renderAll() {
  renderHeader();
  renderHoy();
  renderChart();
  renderHito();
  renderMes();
  renderMas();
}

// ---------- recordatorios ----------
async function checkReminder() {
  const t = todayKey();
  const pending = state.weights[t] == null;
  $('reminderBanner').classList.toggle('hidden', !pending);
  if (pending) {
    try { navigator.setAppBadge && navigator.setAppBadge(1); } catch (e) { /* no-op */ }
    if (state.settings.reminders && 'Notification' in window && Notification.permission === 'granted') {
      try {
        const reg = await navigator.serviceWorker.ready;
        reg.showNotification('Plan Fit', {
          body: '⚖️ Aún no te has pesado hoy — 5 segundos y listo',
          icon: 'icons/icon-192.png',
          badge: 'icons/icon-192.png',
          tag: 'pesaje-diario',
        });
      } catch (e) { /* sin SW o sin permiso real */ }
    }
  } else {
    clearAppBadge();
  }
}
function clearAppBadge() {
  try { navigator.clearAppBadge && navigator.clearAppBadge(); } catch (e) { /* no-op */ }
}

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) { renderAll(); checkReminder(); }
});

// ---------- service worker ----------
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js'));
}

// ---------- arranque ----------
evaluateBadges();
renderAll();
checkReminder();
