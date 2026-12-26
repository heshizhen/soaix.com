const { test } = require('node:test');
const assert = require('node:assert/strict');
const engine = import('../../tools/engine.js');

test('all writing scenes and tones preserve literal input and change drafts', async () => {
  const { drafts } = await engine;
  for (const scene of ['xiaohongshu','douyin','moments','product','blessing','slogan']) {
    const voices = new Set();
    for(let tone=0;tone<5;tone++) {
      const input = {scene,tone,topic:'$&<b>好</b>🌿',detail:'两行\n细节'};
      const a = drafts(input), b = drafts(input,1);
      assert.equal(new Set([...a,...b]).size,12);
      assert.ok(a.every(s => s.includes(input.topic) && s.endsWith(input.detail)));
      voices.add(a[0]);
    }
    assert.equal(voices.size,5);
  }
});
test('text operations normalize line endings, remain opt-in and count code points', async () => {
  const {clean,count} = await engine;
  const text='  中文  \r\n\r\n文字\t  排版\r中文  ';
  assert.equal(clean(text,{}),'  中文  \n\n文字\t  排版\n中文  ');
  assert.equal(clean(text,{empty:true,spaces:true,dedup:true,trim:true}),'中文\n文字 排版');
  assert.equal(count('🌿一\nGo'),'5 字符 · 1 汉字 · 1 英文词 · 2 行');
});
test('prompt builder applies each format and omits empty fields', async () => {
  const {promptFor} = await engine;
  const task = {task:'比较方案',audience:' ',constraints:'不要猜测'};
  const prompts = Array.from({length:6},(_,format)=>promptFor({...task,format}));
  assert.equal(new Set(prompts).size,6);
  assert.ok(prompts.every(p=>p.includes('比较方案') && p.includes('不要猜测') && !p.includes('目标读者')));
});
