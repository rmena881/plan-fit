// ===== Feedback inmediato: toasts, animación level-up, vibración =====

export function vibrate(pattern) {
  try { navigator.vibrate && navigator.vibrate(pattern); } catch (e) { /* no-op */ }
}

export function toast(msg, cls = '') {
  const box = document.getElementById('toasts');
  const el = document.createElement('div');
  el.className = `toast ${cls}`;
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => el.remove(), 350);
  }, 2200);
}

export function showLevelUp(level) {
  const overlay = document.getElementById('levelup');
  document.getElementById('levelupNum').textContent = level;
  overlay.classList.remove('hidden');
  vibrate([60, 60, 120]);
  const close = () => overlay.classList.add('hidden');
  overlay.addEventListener('click', close, { once: true });
  setTimeout(close, 2600);
}
