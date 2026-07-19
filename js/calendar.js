// ===== Heatmap mensual de misiones =====

import { state, todayKey, fmtKey } from './store.js';
import { missionCount } from './gamify.js';

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const DOW = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

export function renderCalendar(gridEl, titleEl, year, month) {
  titleEl.textContent = `${MESES[month]} ${year}`;
  gridEl.innerHTML = '';

  for (const d of DOW) {
    const el = document.createElement('div');
    el.className = 'cal-dow';
    el.textContent = d;
    gridEl.appendChild(el);
  }

  const first = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7; // lunes primero
  const today = todayKey();

  for (let i = 0; i < lead; i++) {
    const el = document.createElement('div');
    el.className = 'cal-day empty';
    gridEl.appendChild(el);
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const key = fmtKey(new Date(year, month, day));
    const el = document.createElement('div');
    const n = missionCount(key);
    el.className = 'cal-day' + (n ? ` l${n}` : '');
    if (key === today) el.classList.add('today');
    if (key > today) el.classList.add('future');
    el.textContent = day;
    el.title = `${n}/5 misiones`;
    if (state.weights[key] != null) {
      const dot = document.createElement('i');
      dot.className = 'w-dot';
      el.appendChild(dot);
    }
    gridEl.appendChild(el);
  }
}
