'use strict';

const projects = Array.from(document.querySelectorAll('.project'));
const filters = Array.from(document.querySelectorAll('[data-filter]'));
function filter(type) {
  filters.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filter === type)));
  projects.forEach(p => { p.hidden = type !== 'all' && p.dataset.type !== type; });
  document.querySelector('#count').textContent = '显示 ' + projects.filter(p => !p.hidden).length + ' 个项目';
}
for (const button of filters) button.onclick = () => filter(button.dataset.filter);
function route() {
  const fragment = location.hash.slice(1);
  if (filters.some(b => b.dataset.filter === fragment)) {
    filter(fragment);
    document.querySelector('#projects').scrollIntoView();
  }
  if (fragment === 'projects') filter('all');
  if (fragment === 'status') document.querySelector('#status').open = true;
}
route();
window.addEventListener('hashchange', route);
document.querySelectorAll('a[href="#projects"]').forEach(a => a.onclick = () => filter('all'));
document.querySelector('#shuffle').onclick = () => {
  const picks = projects.filter(p => !p.hidden);
  picks[Math.floor(Math.random() * picks.length)].click();
};

// Use real links in the switcher so opening in a new tab and keyboard focus still work.
const picker = document.querySelector('#picker');
const search = picker.querySelector('input');
const list = document.querySelector('#matches');
const quick = document.querySelector('.quick');
const shortcuts = [
  ...projects.map(p => [p.href, p.querySelector('h3').textContent, p.querySelector('img').src, p.textContent]),
  ['./game/?mode=pvp', '同屏双人对弈', './assets/game.webp', '五子棋'],
  ['./game/?mode=online', '在线匹配与好友邀请', './assets/game.webp', '五子棋'],
  ['./tools/#prompt', '提示词助手', './assets/tools.webp', '写作'],
  ['./tools/#text', '文本整理', './assets/tools.webp', '清理空格 统计 字数 去重'],
  ['#guide', '常见问题', './assets/mark.svg', '帮助'],
  ['#feedback', '意见反馈', './assets/mark.svg', '建议']
];
let cursor = 0;
function choose(i) {
  if (!list.children.length) return;
  cursor = (i + list.children.length) % list.children.length;
  Array.from(list.children).forEach((node, index) => node.classList.toggle('chosen', index === cursor));
  list.children[cursor].scrollIntoView({block:'nearest', behavior:'instant'});
}
function results() {
  const q = search.value.trim().toLowerCase();
  list.replaceChildren();
  for (const [href, title, icon, keywords] of shortcuts) {
    if (!(title + keywords).toLowerCase().includes(q)) continue;
    const a = document.createElement('a');
    a.href = href;
    const img = new Image();
    img.alt = '';
    img.src = icon;
    a.append(img, title);
    a.onfocus = () => choose(Array.from(list.children).indexOf(a));
    a.onclick = () => picker.close();
    list.append(a);
  }
  picker.querySelector('p').textContent = list.children.length ? '↑ ↓ 选择　Enter 打开　Esc 关闭' : '没有匹配结果，试试「五子棋」或「工具」。';
  choose(0);
}
quick.onclick = () => {
  search.value = '';
  picker.showModal();
  results();
  search.focus();
};
if (/Mac|iPhone|iPad/.test(navigator.platform)) quick.querySelector('kbd').dataset.shortcut = '⌘ K';
picker.querySelector('button').onclick = () => picker.close();
picker.onclick = event => {
  if (event.target !== picker) return;
  const r = picker.getBoundingClientRect();
  if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) picker.close();
};
search.oninput = results;
search.onkeydown = event => {
  if (event.isComposing) return;
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    choose(cursor + (event.key === 'ArrowDown' ? 1 : -1));
  }
  if (event.key === 'Enter') list.children[cursor]?.click();
};
document.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    if (picker.open) picker.close();
    else quick.click();
  }
});

// Check only public, same-origin pages on demand. Never ping ONCE's user-presence endpoint.
const probe = document.querySelector('#probe');
const output = document.querySelector('#probeResults');
probe.onclick = async () => {
  probe.disabled = true;
  output.textContent = '正在检查…';
  const pages = [['首页','./'], ...projects.filter(p => p.origin === location.origin).map(p => [p.querySelector('h3').textContent, p.href])];
  const states = await Promise.all(pages.map(async ([name, url]) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(url, {method:'HEAD',cache:'no-store',credentials:'omit',signal:controller.signal});
      return name + (res.ok && res.headers.get('content-type')?.includes('text/html') ? ' 可访问' : ' 未确认');
    } catch {
      return name + ' 未确认';
    } finally { clearTimeout(timer); }
  }));
  output.textContent = states.join(' · ');
  probe.disabled = false;
};
