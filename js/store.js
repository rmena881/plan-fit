// ===== Capa de datos: localStorage, pesos, media móvil 7d, ritmo =====

export const MS_DAY = 86400000;

const z = n => String(n).padStart(2, '0');
export const fmtKey = d => `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
export const todayKey = () => fmtKey(new Date());
export const parseKey = k => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const addDays = (dateKey, n) => {
  const d = parseKey(dateKey);
  d.setDate(d.getDate() + n);
  return fmtKey(d);
};
export const dayDiff = (a, b) => Math.round((parseKey(b) - parseKey(a)) / MS_DAY);

const STORAGE_KEY = 'planfit_v1';

const DEFAULT = {
  profile: { nombre: 'Raúl', altura: 1.80, inicio: '2026-07-06', pesoInicial: 108, objetivo: 80 },
  weights: { '2026-07-06': 108 },   // arranque oficial
  missions: {},                      // 'YYYY-MM-DD': { p, e, pr, a, f }
  xp: 0,
  badges: {},                        // id -> fecha de obtención
  maxStreak: 0,
  settings: { reminders: false },
};

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      return { ...structuredClone(DEFAULT), ...saved };
    }
  } catch (e) { console.warn('Estado corrupto, arrancando de cero', e); }
  return structuredClone(DEFAULT);
}

export const state = load();

export function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function resetAll() {
  localStorage.removeItem(STORAGE_KEY);
  location.reload();
}

// ===== Pesos =====

export function setWeight(dateKey, kg) {
  state.weights[dateKey] = Math.round(kg * 10) / 10;
  save();
}

export function weightsSorted() {
  return Object.entries(state.weights)
    .map(([date, kg]) => ({ date, kg }))
    .sort((a, b) => (a.date < b.date ? -1 : 1));
}

export function lastWeight() {
  const ws = weightsSorted();
  return ws.length ? ws[ws.length - 1] : null;
}

/** Media de los pesos registrados en la ventana [date−6, date]. null si no hay datos. */
export function media7(dateKey) {
  const end = parseKey(dateKey).getTime();
  const start = end - 6 * MS_DAY;
  let sum = 0, n = 0;
  for (const [k, v] of Object.entries(state.weights)) {
    const t = parseKey(k).getTime();
    if (t >= start && t <= end) { sum += v; n++; }
  }
  return n ? sum / n : null;
}

/** Media 7d en la fecha del último pesaje. */
export function currentMedia7() {
  const lw = lastWeight();
  return lw ? media7(lw.date) : null;
}

/**
 * Ritmo real en kg/semana (negativo = perdiendo) comparando la media7 actual
 * con la media7 de hace ~14 días (o el registro más antiguo disponible).
 */
export function paceKgWeek() {
  const ws = weightsSorted();
  if (ws.length < 2) return null;
  const last = ws[ws.length - 1].date;
  const target = addDays(last, -14);
  let refDate = ws[0].date;
  for (const w of ws) {
    if (w.date <= target) refDate = w.date;
    else break;
  }
  const days = dayDiff(refDate, last);
  if (days < 3) return null; // muy pocos datos para estimar ritmo
  const cur = media7(last);
  const ref = media7(refDate);
  if (cur == null || ref == null) return null;
  return ((cur - ref) / days) * 7;
}
