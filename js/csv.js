// ===== Export CSV/JSON + import compatible con el formato v1 =====
// CSV: fecha;peso;media7;misiones   (misiones = bits "peprAF" en orden p,e,pr,a,f)

import { state, save, media7, todayKey } from './store.js';
import { MISSIONS, recomputeXp, evaluateBadges } from './gamify.js';

const BIT_ORDER = ['p', 'e', 'pr', 'a', 'f'];

function allDates() {
  const set = new Set([...Object.keys(state.weights), ...Object.keys(state.missions)]);
  return [...set].sort();
}

export function exportCsv() {
  const lines = ['fecha;peso;media7;misiones'];
  for (const date of allDates()) {
    const peso = state.weights[date] != null ? state.weights[date].toFixed(1) : '';
    const m7v = state.weights[date] != null ? media7(date) : null;
    const m7 = m7v != null ? m7v.toFixed(2) : '';
    const m = state.missions[date] || {};
    const bits = BIT_ORDER.map(id => (m[id] ? '1' : '0')).join('');
    lines.push(`${date};${peso};${m7};${bits}`);
  }
  download(lines.join('\n'), `plan-fit-${todayKey()}.csv`, 'text/csv');
}

export function exportJson() {
  download(JSON.stringify(state, null, 2), `plan-fit-${todayKey()}.json`, 'application/json');
}

function download(content, filename, type) {
  const blob = new Blob(['﻿' + content], { type: `${type};charset=utf-8` });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

/** Importa CSV v1 (fecha;peso;media7;misiones) o JSON completo. Devuelve nº de registros. */
export function importData(text, filename) {
  if (filename.toLowerCase().endsWith('.json') || text.trim().startsWith('{')) {
    const data = JSON.parse(text);
    if (!data.weights) throw new Error('JSON sin campo weights');
    Object.assign(state, data);
    save();
    recomputeXp();
    evaluateBadges();
    return Object.keys(data.weights).length;
  }

  const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter(l => l.trim());
  let n = 0;
  for (const line of lines) {
    const cols = line.split(';').map(c => c.trim());
    if (!cols[0] || /^fecha/i.test(cols[0])) continue;
    const fecha = normDate(cols[0]);
    if (!fecha) continue;
    const peso = cols[1] ? parseFloat(cols[1].replace(',', '.')) : NaN;
    if (!isNaN(peso) && peso > 30 && peso < 300) state.weights[fecha] = Math.round(peso * 10) / 10;
    // misiones: bits "10110" o número 0-5 (formatos v1 tolerados)
    const mis = cols[3] || '';
    if (/^[01]{5}$/.test(mis)) {
      const m = state.missions[fecha] || (state.missions[fecha] = {});
      BIT_ORDER.forEach((id, i) => { if (mis[i] === '1') m[id] = true; });
    }
    n++;
  }
  save();
  recomputeXp();
  evaluateBadges();
  return n;
}

function normDate(s) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); // DD/MM/YYYY
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return null;
}
