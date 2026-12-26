// Run from repository root with node --test server/tests/gameplay.cjs
const assert=require('node:assert/strict'),fs=require('fs');
const game=fs.readFileSync('game/index.html','utf8'),run=fs.readFileSync('run/index.html','utf8');
const ai=new Function('history','board',game.slice(game.indexOf('var SIZE ='),game.indexOf('var board,'))+'const level="hard";'+game.slice(game.indexOf('function lineScore'),game.indexOf('function aiTurn'))+'return aiChoose()');
for(const side of [1,2,0]){
 const b=Array.from({length:15},()=>Array(15).fill(0)),h=[];
 for(const x of [0,1,3,4]){
   const y=side?5:x;
   b[y][x]=side||1+x%2;h.push([x,y,b[y][x]]);
 }
 const old=JSON.stringify(b);const pick=ai(h,b);
 if(side)assert.deepEqual([pick.x,pick.y],[2,5]);
 assert.equal(b[pick.y][pick.x],0);assert.equal(JSON.stringify(b),old);
}
const reward=run.slice(run.indexOf('function payRun'),run.indexOf('function shop()'));
const simulate=new Function('gp','career','distance','daily','today','target','saveCareer','lobby','showToast',reward+'payRun()');
const gp={bank:0},career={xp:0,paid:0};
for(const d of [199,200,220])simulate(gp,career,d,1,()=>1,()=>200,()=>{},()=>{},()=>{});
assert.deepEqual(gp,{bank:50});assert.equal(career.xp,619);
console.log('AI tactics, board restoration, daily threshold, idempotent daily payout OK')
