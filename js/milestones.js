// ===== Hitos con premio: progreso, ritmo necesario vs real, ETA =====

import { state, currentMedia7, paceKgWeek, todayKey, dayDiff, parseKey } from './store.js';

export const MILESTONES = [
  { peso: 104, fecha: '2026-08-13', premio: '🚢 Crucero', detalle: '1 Guinness diaria ganada' },
  { peso: 99,  fecha: '2026-10-12', premio: '🏖️ Escapada de finde', detalle: 'Fin de semana fuera' },
  { peso: 94,  fecha: '2026-12-14', premio: '🏔️ Trekking en nieve', detalle: 'Montaña invernal' },
  { peso: 89,  fecha: '2027-03-08', premio: '🗽 Nueva York', detalle: '7 días' },
  { peso: 84,  fecha: '2027-05-10', premio: '🎓 Club o formación', detalle: 'Inversión personal' },
  { peso: 80,  fecha: '2027-08-02', premio: '🏆 META', detalle: 'Viaje por elegir' },
];

export const fmtDate = k => {
  const d = parseKey(k);
  const m = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  return `${d.getDate()} ${m[d.getMonth()]} ${d.getFullYear() !== new Date().getFullYear() ? d.getFullYear() : ''}`.trim();
};

export function milestoneReached(m) {
  const m7 = currentMedia7();
  return m7 != null && m7 <= m.peso;
}

export function nextMilestone() {
  return MILESTONES.find(m => !milestoneReached(m)) || null;
}

/** Datos calculados del próximo hito. */
export function milestoneStats() {
  const next = nextMilestone();
  const m7 = currentMedia7();
  if (!next || m7 == null) return null;

  const today = todayKey();
  const daysLeft = dayDiff(today, next.fecha);
  const kgLeft = m7 - next.peso;
  const neededPace = daysLeft > 0 ? (kgLeft / daysLeft) * 7 : null; // kg/semana a perder
  const realPace = paceKgWeek(); // negativo = perdiendo

  // ETA al ritmo actual
  let eta = null;
  if (realPace != null && realPace < -0.01) {
    const days = Math.ceil((kgLeft / -realPace) * 7);
    const d = new Date();
    d.setDate(d.getDate() + days);
    eta = d;
  }

  const prevIdx = MILESTONES.indexOf(next) - 1;
  const from = prevIdx >= 0 ? MILESTONES[prevIdx].peso : state.profile.pesoInicial;
  const pct = Math.max(0, Math.min(1, (from - m7) / (from - next.peso)));

  const totalPct = Math.max(0, Math.min(1,
    (state.profile.pesoInicial - m7) / (state.profile.pesoInicial - state.profile.objetivo)));

  return { next, m7, daysLeft, kgLeft, neededPace, realPace, eta, pct, totalPct, from };
}
