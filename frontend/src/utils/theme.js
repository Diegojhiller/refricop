// Tema claro/oscuro: se recuerda entre visitas
export const THEME_KEY = 'ref_theme';

export const applyStoredTheme = () => {
  let stored = null;
  try { stored = localStorage.getItem(THEME_KEY); } catch { /* sin storage */ }
  document.documentElement.classList.toggle('light-theme', stored === 'light');
};

export const saveTheme = (isLight) => {
  try { localStorage.setItem(THEME_KEY, isLight ? 'light' : 'dark'); } catch { /* sin storage */ }
};
