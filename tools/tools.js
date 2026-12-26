import { drafts, promptFor, clean, count } from './engine.js';

const get = id => document.getElementById(id);
const query = selector => Array.from(document.querySelectorAll(selector));
const views = {
  copy: ['writer','生成结果','从一个主题开始','填入主题，或试试示例，得到 6 条可收藏的草稿。'],
  prompt: ['prompter','提示词预览','先写下你想做的事','整理好任务、读者和格式后，复制到你使用的 AI 应用。'],
  text: ['cleaner','整理结果','粘贴文本，实时预览','原文会保留在输入区，你可以随时调整选项。']
};
let view;
let noticeTimer;
const batches = {copy:[], prompt:[], text:[]};
let favorites = [];
const storageKey = 'soaix-saved-v1';
function readFavorites() {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey) || '[]');
    if (Array.isArray(data)) favorites = [...new Set(data.filter(s=>typeof s === 'string' && s.length<=50000))].slice(0,50);
  } catch {}
}
readFavorites();
function toast(msg) {
  const box = get('saved').open ? get('saved').querySelector('[role=status]') : get('notice');
  clearTimeout(noticeTimer);
  get('notice').textContent = get('saved').querySelector('[role=status]').textContent = '';
  box.textContent = msg;
  noticeTimer = setTimeout(() => { box.textContent = ''; },3000);
}
async function copyText(text, element) {
  try {
    await navigator.clipboard.writeText(text);
    toast('已复制');
    return;
  } catch {}
  const previous = document.activeElement;
  const area = document.createElement('textarea');
  area.value = text;
  area.style.cssText = 'position:fixed;top:0;opacity:0';
  (get('saved').open ? get('saved') : document.body).append(area);
  area.focus();
  area.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch {}
  area.remove();
  previous?.focus({preventScroll:true});
  if (ok) return toast('已复制');
  if (element) {
    const range = new Range();
    range.selectNodeContents(element);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  }
  toast('没有剪贴板权限，请手动复制或导出 TXT');
}
function download(list,name) {
  const blob = new Blob(['\uFEFF', list.join('\n\n')],{type:'text/plain;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'SOAIX-'+name+'.txt';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(()=> URL.revokeObjectURL(url),10000);
}
function iconButton(icon,label) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'sx-round';
  b.title = label;
  b.setAttribute('aria-label',label);
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.classList.add('ico');
  svg.setAttribute('aria-hidden','true');
  const use = document.createElementNS(svg.namespaceURI,'use');
  use.setAttribute('href','../assets/icons.svg#'+icon);
  svg.append(use);
  b.append(svg);
  return b;
}
function toggleFavorite(text) {
  readFavorites();
  const removing = favorites.includes(text);
  if (!removing && favorites.length >= 50) return toast('收藏已满，请先移除部分内容');
  const next = removing ? favorites.filter(s => s!==text) : [text,...favorites];
  try { localStorage.setItem(storageKey,JSON.stringify(next)); }
  catch { return toast('无法保存到本机，请先导出 TXT'); }
  favorites = next;
  updateStars();
  toast(removing ? '已取消收藏' : '已保存到本机收藏');
}
function piece(text,idx,isSaved=false) {
  const row = document.createElement('div');
  row.className = 'piece' + (text.length>160||(!isSaved && view!=='copy')?' long':'');
  const content = document.createElement('div');
  if (!isSaved && view === 'copy') {
    const num = document.createElement('span');
    num.className='number';
    num.textContent = String(idx+1).padStart(2,'0');
    row.append(num);
  }
  const body = document.createElement('p');
  body.textContent = text;
  content.append(body);
  const actions = document.createElement('div');
  actions.className = 'piece-actions';
  const copy = iconButton('copy','复制第 '+(idx+1)+' 条');
  copy.onclick = () => copyText(text,body);
  const save = iconButton(isSaved?'close':'star',(isSaved?'移除':'收藏')+'第 '+(idx+1)+' 条');
  save.onclick = () => {
    toggleFavorite(text);
    if (isSaved) {
      displaySaved();
      (get('collection').children[Math.min(idx,favorites.length-1)]?.querySelector('button:last-child') || get('saved').querySelector('button')).focus();
    }
  };
  actions.append(copy,save);
  row.append(content,actions);
  return row;
}
function updateStars() {
  get('savedCount').textContent = favorites.length;
  query('#results .piece').forEach((row,i)=>{
    const b = row.querySelector('button:last-child');
    const on = favorites.includes(batches[view][i]);
    b.setAttribute('aria-pressed',String(on));
    b.title = on ? '取消收藏' : '收藏';
  });
}
function displaySaved() {
  get('collection').replaceChildren(...favorites.map((t,i)=>piece(t,i,true)));
  if (!favorites.length) get('collection').textContent = '还没有收藏。点结果旁的星标即可保存。';
  get('exportSaved').hidden = !favorites.length;
}
get('openSaved').onclick = () => {
  readFavorites();updateStars();displaySaved();
  get('saved').showModal();
};
window.addEventListener('storage', e => {
  if (e.key !== storageKey && e.key !== null) return;
  readFavorites();updateStars();
  if (get('saved').open) displaySaved();
});
function render() {
  const rows = batches[view];
  const empty = !rows.length;
  get('emptyBox').hidden = !empty;
  get('outputActions').hidden = empty;
  get('copyAll').hidden = rows.length<2;
  get('again').hidden = empty || view!=='copy';
  get('results').replaceChildren(...rows.map((t,i)=>piece(t,i)));
  if (!empty && view==='text') {
    const metrics = document.createElement('div');
    metrics.className='metrics';
    metrics.textContent=count(rows[0]);
    get('results').prepend(metrics);
  }
  updateStars();
}
function switchView() {
  const hash = location.hash.slice(1);
  view = Object.hasOwn(views,hash) ? hash : 'copy';
  const [active,title,headline,hint] = views[view];
  Object.values(views).forEach(([name])=>get(name).hidden = name!==active);
  query('.bar a').forEach(a=>{
    if (a.hash==='#'+view) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  });
  get('resultTitle').textContent=title;
  get('emptyBox').querySelector('h3').textContent=headline;
  get('emptyBox').querySelector('p').textContent=hint;
  render();
}
function showResults() {
  render();
  if (matchMedia('(max-width: 840px)').matches) {
    get('resultPanel').focus({preventScroll:true});
    get('resultPanel').scrollIntoView({block:'start'});
  } else toast('已更新'+views[view][1]);
}
get('download').onclick = () => download(batches[view],views[view][1]);
get('exportSaved').onclick = () => download(favorites,'收藏');
get('copyAll').onclick = () => copyText(batches[view].join('\n\n'));
window.addEventListener('hashchange',switchView);
function press(button) {
  for (const b of button.parentNode.children) b.setAttribute('aria-pressed',String(b === button));
}
query('.segments button').forEach(b => b.onclick = () => press(b));
function meter() { get('meter').textContent = get('topic').value.length+' / 60'; }
get('topic').oninput = meter;
let page = 0;
let last;
get('writer').onsubmit = e => {
  e.preventDefault();
  const topic = get('topic').value.trim();
  if (!topic) {get('topic').focus();return toast('请先输入文案主题');}
  const scene = document.querySelector('#scenes [aria-pressed=true]').dataset.scene;
  const tone = query('#tones button').findIndex(b => b.ariaPressed==='true' || b.getAttribute('aria-pressed')==='true');
  const detail = get('detail').value;
  const key = JSON.stringify([topic,scene,tone,detail]);
  page = key === last ? page + 1 : 0;
  last = key;
  batches.copy = drafts({topic,scene,tone,detail},page);
  showResults();
};
get('again').onclick = () => get('writer').requestSubmit();
query('#writer .examples button').forEach((b,i)=>b.onclick=()=>{
  get('topic').value = ['周末去南山看日落','坚持晨跑 30 天','我的第一款独立应用'][i];
  press(document.querySelector('#scenes [data-scene='+b.dataset.scene+']'));
  meter();
  get('writer').requestSubmit();
});
get('prompter').onsubmit = e => {
  e.preventDefault();
  const task = get('task').value;
  if (!task.trim()) {get('task').focus();return toast('请先输入任务');}
  batches.prompt = [promptFor({task,audience:get('audience').value,format:get('format').selectedIndex,constraints:get('constraints').value})];
  showResults();
};
query('#prompter .examples button').forEach((b,i)=>b.onclick=()=>{
  const [task,audience,format,constraints] = [
    ['介绍校园跑步路线','大一新生',0,'控制在 300 字内，保留我提供的地点，不确定的距离不要猜。'],
    ['为 Vue 搜索框实现输入防抖','前端初学者',3,'使用 Vue 3 和 TypeScript，组件卸载时清理计时器。'],
    ['对比栈与队列的操作和适用场景','准备数据结构期末考试的学生',2,'给出一个生活例子，并比较常见操作的时间复杂度。']
  ][i];
  get('task').value = task;
  get('audience').value = audience;
  get('format').selectedIndex = format;
  get('constraints').value = constraints;
  get('prompter').requestSubmit();
});
function preview() {
  const source = get('source').value;
  const options = Object.fromEntries(query('#cleaner input').map(c=>[c.id,c.checked]));
  get('sourceStats').textContent = count(source);
  const result = clean(source,options);
  batches.text = result ? [result] : [];
  if (view === 'text') render();
}
get('cleaner').oninput = preview;
get('cleaner').onsubmit = e => {e.preventDefault();preview();showResults();};
get('clearSource').onclick = ()=>{get('source').value='';preview();get('source').focus();};
try { get('topic').value=(localStorage.getItem('soaix-tools-topic') || '').slice(0,60); } catch {}
meter();preview();switchView();
