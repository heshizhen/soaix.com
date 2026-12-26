// Run before paint. Storage can be unavailable in privacy mode.
(() => {
  const root = document.documentElement;
  const system = window.matchMedia('(prefers-color-scheme: dark)');
  const key = 'soaix-theme';
  let choice;
  try { choice = localStorage.getItem(key); } catch {}
  function apply() {
    const dark = choice === 'dark' || (choice !== 'light' && system.matches);
    root.dataset.theme = dark ? 'dark' : 'light';
    document.querySelectorAll('[data-theme-toggle]').forEach(button => {
      button.title = dark ? '切换到浅色' : '切换到深色';
      button.setAttribute('aria-label', button.title);
    });
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = dark ? '#10131a' : '#ffffff';
  }
  apply();
  system.addEventListener?.('change', apply);
  window.addEventListener('storage', e => {
    if (e.key === key) { choice = e.newValue; apply(); }
  });
  document.addEventListener('DOMContentLoaded', () => {
    apply();
    document.querySelectorAll('[data-theme-toggle]').forEach(button => {
      button.addEventListener('click', () => {
        choice = root.dataset.theme === 'light' ? 'dark' : 'light';
        try { localStorage.setItem(key, choice); } catch {}
        apply();
      });
    });
  });
  root.classList.add('enhanced');
})();
