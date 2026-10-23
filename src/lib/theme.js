export function applyTheme(theme) {
  const root = document.documentElement;
  if (theme !== 'system') {
    root.classList.toggle('dark', theme === 'dark');
    return;
  }
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  root.classList.toggle('dark', media.matches);
}

export function initTheme() {
  applyTheme(localStorage.getItem('theme') || 'light');
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const onChange = () => {
    if ((localStorage.getItem('theme') || 'light') === 'system') applyTheme('system');
  };
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}