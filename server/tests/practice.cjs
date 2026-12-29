// Run from the repository root with node --test server/tests/*.cjs
const {test}=require("node:test");
const assert=require("node:assert/strict"), fs=require("node:fs");
const game=fs.readFileSync("game/index.html","utf8"),run=fs.readFileSync("run/index.html","utf8");
function between(src,start,end){
  const from=src.indexOf(start),to=src.indexOf(end,from);
  assert.ok(from>=0 && to>from,start);
  return src.slice(from,to);
}
const {validReplay,tacticalMoments,notationFor}=new Function(
  between(game,"var SIZE =","var board,")+between(game,"function tacticalMoments","let moments=[]")+
  "return {validReplay,tacticalMoments,notationFor}")();
const moves=pts=>pts.map(([x,y],n)=>[x,y,1+n%2]);

test("replay identifies a missed block then a winning move without mutating the record",()=>{
  const line=moves([[0,4],[0,2],[1,4],[2,2],[3,4],[5,2],[4,4],[9,3],[2,4]]);
  assert.ok(validReplay(line));
  const before=JSON.stringify(line),qs=tacticalMoments(line);
  assert.deepEqual(qs.map(q=>[q.n,q.win,q.miss,q.answers]),[[7,false,true,[62]],[8,true,false,[62]]]);
  assert.equal(notationFor(62),"C11");
  assert.equal(JSON.stringify(line),before);
  assert.equal(tacticalMoments([...line.slice(0,7),[2,4,2]])[0].miss,false);
  assert.ok(!validReplay([...line,[2,4,2]]));
  assert.ok(!validReplay([[0,20,1]]));
  assert.ok(!validReplay([[1,1,2]]));
});

test("skips impossible double block, accepts either win and prioritizes a win over defense",()=>{
  const open=moves([[1,4],[1,1],[2,4],[3,2],[3,4],[5,2],[4,4],[7,2],[5,4]]);
  const qs=tacticalMoments(open);
  assert.equal(qs.length,1);assert.deepEqual(qs[0].answers,[60,65]);
  const diagonal=moves([[14,0],[4,4],[13,1],[5,4],[11,3],[6,4],[10,4],[7,4],[12,2]]);
  assert.deepEqual(tacticalMoments(diagonal).at(-1).answers,[42]);
  assert.ok(tacticalMoments(diagonal).at(-1).win);
});

const {planTrip,readTrips}=new Function(between(run,"const target=day","let career=")+
  between(run,"function validTrip","let logAvailable=")+"return {planTrip,readTrips}")();
test("solo history is bounded, survives malformed storage and separates race, free and daily retries",()=>{
  const date=20261230;
  const row={route:date%3,seed:date,day:date,metres:215,coins:7,score:235,at:Date.now()};
  assert.deepEqual(readTrips("broken"),[]);
  assert.deepEqual(readTrips(JSON.stringify([{...row,seed:-1},{...row,route:4},null,row])),[row]);
  assert.equal(readTrips(JSON.stringify(Array(24).fill(row))).length,20);
  assert.equal(planTrip(null,false,row,0,date,[row]).day,date);
  assert.equal(planTrip(null,false,row,0,date+1,[row]).day,0);
  assert.equal(planTrip(17,true,row,2,date,[row]).goal,0);
  const free={...row,day:0,route:2,seed:42};
  assert.deepEqual(planTrip(null,false,free,0,date,[free,{...free,metres:350}]),
    {seed:42,route:2,day:0,goal:351,retry:true});
});

// Exercise the production track generator with a small renderer that records geometry.
const simulate=new Function("dt","route","seed","boost",`
  const track={route},gp={sinceBreather:0,nextPowerupAt:420,powerups:[]};
  const clamp=(n,a,b)=>Math.min(b,Math.max(a,n)), scene={add(){}};
  const obstacles=[],reservationsInit=[],coins=[];
  const gpPowerupMesh=type=>({position:{set(){}}}), LANES=[-2,0,2];
  const SPAWN_Z=-138, ROOF_H=2.62;
  let speed=15,distance=0,spawnIn=34,reservations=reservationsInit,raceMode=false,zone=route;
  const coinArc=()=>{}, coinLine=()=>{}, coinDiagonal=()=>{}, spawnCoin=()=>{};
  const spawnObstacle=(kind,lane,z)=>obstacles.push([kind,lane,Math.round((distance-z-speed*dt)*1000)]);
  ${between(run,"const routes=[","const today=")}
  ${between(run,"function laneReserved","/* ================= 输入")}
  ${between(run,"function gpSpawnGap","/* ---- 道具生成")}
  ${between(run,"function gpMaybeSpawnPowerup","function gpSkyCoins")}
  spawnSeed=seed;spawnCount=4;
  while(distance<4000) {
    speed=boost?35:16;
    distance+=speed*dt;
    ${between(run,"/* 生成 */\n    if(raceMode)", "gpTick(dt);")}
  }
  return obstacles.filter(a=>a[2]<4000000);
`);
test("seeded solo obstacles stay fixed across frame rates, route changes at 500 m and speed boosts",()=>{
  for(let route=0;route<3;route++){
    const normal=simulate(1/60,route,42,false);
    assert.ok(normal.length>50);
    assert.deepEqual(simulate(1/30,route,42,true),normal);
    assert.notDeepEqual(simulate(1/60,route,43,false),normal);
  }
});
