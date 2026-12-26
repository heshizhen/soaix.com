// Run with node --test server/tests/ranking.cjs after installing ws in each service.
const {test} = require("node:test");
const assert = require("node:assert/strict");
const {spawn} = require("node:child_process");
const {once} = require("node:events");
const fs = require("node:fs");
const path = require("node:path");
const {tmpdir} = require("node:os");
const wait = ms => new Promise(resolve => setTimeout(resolve,ms));

for(const game of ["gomoku","run"]) test(game+" ranked settlement and restart",async t=>{
  const chess=game==="gomoku", port=chess?18371:18372;
  const dir=path.resolve(__dirname,"..",game+"-match");
  const WS=require(require.resolve("ws",{paths:[dir]}));
  const tmp=fs.mkdtempSync(path.join(tmpdir(),"soaix-"));
  const file=path.join(tmp,"scores.json");
  let child;
  const sockets=[];
  t.after(()=>{
    sockets.forEach(s=>s.terminate());
    child?.kill();
    fs.rmSync(tmp,{recursive:true,force:true});
  });
  async function boot(){
    child=spawn(process.execPath,["server.js"],{cwd:dir,env:{...process.env,PORT:port,RANK_FILE:file},stdio:["ignore","pipe","inherit"]});
    await once(child.stdout,"data",{signal:AbortSignal.timeout(4000)});
  }
  async function client(token){
    const socket=new WS("ws://127.0.0.1:"+port,{origin:"http://localhost"});
    sockets.push(socket);
    const inbox=[];
    socket.on("message",raw=>inbox.push(JSON.parse(raw)));
    await once(socket,"open");
    const send=(type,fields={})=>socket.send(JSON.stringify({type,...fields}));
    async function take(type){
      for(let i=0;i<200;i++){
        const index=inbox.findIndex(m=>m.type===type);
        if(index>=0)return inbox.splice(index,1)[0];
        await wait(10);
      }
      throw Error("missing "+type);
    }
    send("hello",{token});
    await take(chess?"hello":"hello_ok");
    if(chess)await take("ranks");
    return {send,take};
  }
  await boot();
  const a=await client("test-player-0001"), b=await client("test-player-0002");
  a.send("queue");b.send("queue");
  const x=await a.take("matched"),y=await b.take("matched");
  if(chess){
    assert.equal(x.ranked,true);
    a.send("resign");a.send("resign");
    await b.take("gameover");
  }else{
    assert.equal(x.seed,y.seed);
    await wait(2000);
    a.send("finish",{dist:99999,coins:0});
    a.send("finish",{dist:4,coins:1});
    a.send("finish",{dist:5,coins:2});
    b.send("finish",{dist:5,coins:0});
    assert.equal((await a.take("result")).win,true);
  }
  const rank=await a.take("ranks");
  assert.equal(rank.me.games,1);
  assert.equal(rank.me.score,chess?1184:14);
  assert.equal(rank.top[0].score,chess?1216:14);
  assert.ok(!JSON.stringify(rank).includes("test-player"));
  if(chess){
    a.send("rematch");b.send("rematch");
    assert.equal((await a.take("matched")).ranked,false);
    await b.take("matched");
    b.send("resign");await a.take("gameover");
    a.send("leave");b.send("leave");await b.take("left");
    a.send("create_room");
    b.send("join_room",{code:(await a.take("room_created")).code});
    assert.equal((await b.take("matched")).ranked,false);
    a.send("resign");await b.take("gameover");
    a.send("ranks");assert.deepEqual(await a.take("ranks"),rank);
  }
  for(let i=0;i<100&&!fs.existsSync(file);i++)await wait(10);
  assert.ok(fs.existsSync(file));
  child.kill();await once(child,"exit");
  await boot();
  const fresh=await client("test-player-0001");
  fresh.send("ranks");assert.deepEqual((await fresh.take("ranks")).top,rank.top);
});
