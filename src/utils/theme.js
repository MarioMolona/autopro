const KEY = 'autopro_theme'; // 'light' | 'dark' | 'auto'

export function getThemePref() {
  try { return localStorage.getItem(KEY) || 'auto'; } catch { return 'auto'; }
}

function resolve(pref) {
  if (pref === 'light' || pref === 'dark') return pref;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function applyTheme(pref = getThemePref()) {
  const theme = resolve(pref);
  document.documentElement.setAttribute('data-theme', theme);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#11141C' : '#2563eb');
}

export function setThemePref(pref) {
  try { localStorage.setItem(KEY, pref); } catch { /* sin almacenamiento */ }
  applyTheme(pref);
}

/** Llamar una vez al iniciar: aplica el tema y sigue los cambios del sistema en modo automático. */
export function initTheme() {
  applyTheme();
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (getThemePref() === 'auto') applyTheme('auto');
  });
}
