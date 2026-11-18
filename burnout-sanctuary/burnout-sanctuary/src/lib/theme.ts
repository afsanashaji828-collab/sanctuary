// Theme is a harmless UI preference, so it lives in localStorage (Burn Session clears it).
const KEY = 'sanctuary-theme';

export function applyStoredTheme() {
  try {
    const t = localStorage.getItem(KEY);
    const el = document.documentElement;
    el.classList.remove('light', 'dark');
    if (t === 'light' || t === 'dark') el.classList.add(t);
  } catch { /* storage blocked */ }
}

export function isDark(): boolean {
  const el = document.documentElement;
  if (el.classList.contains('dark')) return true;
  if (el.classList.contains('light')) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function setTheme(t: 'light' | 'dark') {
  const el = document.documentElement;
  el.classList.remove('light', 'dark');
  el.classList.add(t);
  try { localStorage.setItem(KEY, t); } catch { /* ignore */ }
}
