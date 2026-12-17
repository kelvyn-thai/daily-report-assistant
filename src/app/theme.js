export const resolveTheme = (pref, prefersDark) => (pref === 'light' || pref === 'dark' ? pref : prefersDark ? 'dark' : 'light');

export function applyTheme(pref) {
  const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
  document.documentElement.dataset.theme = resolveTheme(pref, Boolean(mq?.matches));
  if (!applyTheme.bound && mq?.addEventListener) {
    applyTheme.bound = true;
    mq.addEventListener('change', () => applyTheme(applyTheme.pref));
  }
  applyTheme.pref = pref;
}
