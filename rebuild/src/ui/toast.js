let timer = null;

/** Brief message at the bottom of the screen. `bad` styles it as an error. `action` {label, run} adds one button (Undo). */
export function toast(message, { bad = false, ms = 2600, action = null } = {}) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message;
  el.classList.toggle('is-bad', bad);
  el.classList.toggle('has-action', !!action);
  if (action) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'toast__action'; b.textContent = action.label;
    b.addEventListener('click', () => { el.hidden = true; action.run(); }, { once: true });
    el.append(' ', b);
  }
  el.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => { el.hidden = true; }, ms);
}
