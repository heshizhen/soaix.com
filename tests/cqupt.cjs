const assert=require('node:assert/strict');
const {Race,lane,LAP}=require('../cqupt/field.js').Canteen;
const tick=1/60;
const r=new Race(33);
assert.equal(r.list.length,96);
assert.equal(new Set(r.list.map(a=>a.kind)).size,8);
assert.equal(r.call(),true);
assert.equal(r.call(),false);
assert(r.list.some(a=>a.bound&&a.spin));
for(let i=0;i<361;i++)r.step(tick);
assert(r.call());
assert.deepEqual(lane(0),lane(LAP));
r.aimAt(0,1e5);assert(r.aim.z<=17.71);
function play(style){
 const race=new Race(351),events=new Set(),windows=new Set();
 let eat=0,points=0;
 const cb=(type,n)=>{
   if(type==='switch')windows.add(n);
   if(type==='wave')events.add(n);
   if(type==='eat'){eat++;points+=n}
 };
 for(let i=0;i<2880;i++){
   if(style===1||style===2&&i%240===120)race.aimAt(race.goal.x,race.goal.z);
   if(style===2&&i%240===0)race.aimAt(0,0);
   if(style===2&&i%380===0)race.call();
   race.step(tick,cb);
   if(i%60===0)for(let a of race.list)assert(Number.isFinite(a.x+a.z+a.yaw)&&Math.abs(a.x)<36&&Math.abs(a.z)<20);
 }
 assert.equal(windows.size,3);assert.equal(events.size,4);
 assert.equal(race.left,0);assert.equal(points,race.score);assert.equal(eat,race.count);
 assert.equal(race.deliveries.reduce((a,b)=>a+b),race.count);
 race.step(tick,cb);assert.equal(points,race.score);assert(!race.call());
 return race.count;
}
const idle=play(0),camp=play(1),active=play(2);
const stopped=new Race(351);
stopped.leg=stopped.goal; stopped.aimAt(stopped.goal.x,stopped.goal.z);
for(let i=0;i<710;i++)stopped.step(tick);
assert.equal(stopped.follow,0);
assert.equal(stopped.count,0);
assert(active>camp*2&&idle===0);
console.log('CQUPT regression OK',{idle,camp,active});
