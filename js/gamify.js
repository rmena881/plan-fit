// ===== Gamificación: misiones, XP, niveles, rachas, badges =====

import { state, save, todayKey, fmtKey, parseKey, dayDiff, currentMedia7 } from './store.js';

export const MISSIONS = [
  { id: 'p',  icon: '⚖️', label: 'Pesarme',                      xp: 10 },
  { id: 'e',  icon: '💪', label: 'Entreno hecho (≥20 min)',      xp: 20 },
  { id: 'pr', icon: '🍗', label: 'Proteína ~160 g',              xp: 15 },
  { id: 'a',  icon: '🍺', label: 'Alcohol controlado (0,0 o nada)', xp: 15 },
  { id: 'f',  icon: '🍽️', label: '< 2.000 kcal día',             xp: 5 },
];

export function missionsFor(dateKey) {
  return state.missions[dateKey] || {};
}

export function missionCount(dateKey) {
  const m = state.missions[dateKey];
  if (!m) return 0;
  return MISSIONS.filter(x => m[x.id]).length;
}

export function isPerfect(dateKey) {
  return missionCount(dateKey) === MISSIONS.length;
}

/** Marca/desmarca una misión y ajusta XP. Devuelve el nuevo estado del check. */
export function toggleMission(dateKey, id) {
  const m = state.missions[dateKey] || (state.missions[dateKey] = {});
  m[id] = !m[id];
  const def = MISSIONS.find(x => x.id === id);
  state.xp = Math.max(0, state.xp + (m[id] ? def.xp : -def.xp));
  save();
  return m[id];
}

/** Recalcula el XP total desde cero a partir de las misiones (tras un import). */
export function recomputeXp() {
  let xp = 0;
  for (const k of Object.keys(state.missions)) {
    for (const def of MISSIONS) if (state.missions[k][def.id]) xp += def.xp;
  }
  state.xp = xp;
  save();
}

// ===== Niveles: umbrales 100, 250, 450, 700, 1000, … (salto +50 creciente) =====

export function levelInfo(xp = state.xp) {
  let level = 1, prev = 0, next = 100, i = 1;
  while (xp >= next) {
    level++; i++;
    prev = next;
    next = prev + 50 + 50 * i;
  }
  return { level, prev, next, into: xp - prev, span: next - prev, pct: (xp - prev) / (next - prev) };
}

// ===== Rachas: el día cuenta con ≥1 misión (regla anti-todo-o-nada, deliberada) =====

export function streaks() {
  // racha actual: hacia atrás desde hoy; si hoy aún está a 0, no rompe — cuenta desde ayer
  let cur = 0;
  const d = parseKey(todayKey());
  if (missionCount(fmtKey(d)) === 0) d.setDate(d.getDate() - 1);
  while (missionCount(fmtKey(d)) > 0) {
    cur++;
    d.setDate(d.getDate() - 1);
  }
  // racha máxima histórica
  const days = Object.keys(state.missions).filter(k => missionCount(k) > 0).sort();
  let max = 0, run = 0, prev = null;
  for (const k of days) {
    run = (prev !== null && dayDiff(prev, k) === 1) ? run + 1 : 1;
    prev = k;
    if (run > max) max = run;
  }
  max = Math.max(max, cur);
  if (max > state.maxStreak) { state.maxStreak = max; save(); }
  return { cur, max: state.maxStreak };
}

// ===== Badges =====

export const BADGES = [
  { id: 'r3',        icon: '🔥', name: 'Racha 3' },
  { id: 'r7',        icon: '🔥', name: 'Racha 7' },
  { id: 'r14',       icon: '🔥', name: 'Racha 14' },
  { id: 'r30',       icon: '🌋', name: 'Racha 30' },
  { id: 'kg2',       icon: '📉', name: '−2 kg' },
  { id: 'kg4',       icon: '⬇️', name: '−4 kg' },
  { id: 'h104',      icon: '🚢', name: '104 kg' },
  { id: 'h99',       icon: '🏖️', name: '99 kg' },
  { id: 'h94',       icon: '🏔️', name: '94 kg' },
  { id: 'h89',       icon: '🗽', name: '89 kg' },
  { id: 'h84',       icon: '🎓', name: '84 kg' },
  { id: 'h80',       icon: '🏆', name: '¡META 80!' },
  { id: 'perfect10', icon: '💎', name: '10 días perfectos' },
];

/** Evalúa condiciones y devuelve los badges recién ganados. */
export function evaluateBadges() {
  const { max } = streaks();
  const m7 = currentMedia7();
  const perfectDays = Object.keys(state.missions).filter(isPerfect).length;
  const p0 = state.profile.pesoInicial;

  const checks = {
    r3: max >= 3, r7: max >= 7, r14: max >= 14, r30: max >= 30,
    kg2: m7 != null && m7 <= p0 - 2,
    kg4: m7 != null && m7 <= p0 - 4,
    h104: m7 != null && m7 <= 104,
    h99:  m7 != null && m7 <= 99,
    h94:  m7 != null && m7 <= 94,
    h89:  m7 != null && m7 <= 89,
    h84:  m7 != null && m7 <= 84,
    h80:  m7 != null && m7 <= 80,
    perfect10: perfectDays >= 10,
  };

  const earned = [];
  for (const [id, ok] of Object.entries(checks)) {
    if (ok && !state.badges[id]) {
      state.badges[id] = todayKey();
      earned.push(BADGES.find(b => b.id === id));
    }
  }
  if (earned.length) save();
  return earned;
}
