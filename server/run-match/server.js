"use strict";
/** 奶娃快跑：匿名竞速、同种子赛道、限时结算。兼容 t/type 协议。 */
const http = require("http");
const crypto = require("crypto");
const { WebSocketServer } = require("ws");
// Single-process leaderboard. Only derived IDs are stored; public rows contain no identifiers.
const fs = require("node:fs");
const file = process.env.RANK_FILE || __dirname + "/run-ranks.json";
const ranks = new Map(fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : []);
const key = p => crypto.createHash("sha256").update(p.token).digest("hex");
let top, writing = false, dirty = false;
function persist() {
  dirty = true;
  if (writing) return;
  writing = true;
  setImmediate(async () => {
    dirty = false;
    try {
      await fs.promises.writeFile(file+".tmp", JSON.stringify([...ranks]), {mode:0o600});
      await fs.promises.rename(file+".tmp", file);
    } catch (err) { console.error("rank save failed",err.message); }
    writing = false;
    if (dirty) persist();
  });
}
function profile(p) {
  return ranks.get(key(p)) || {name:p.name,score:0,games:0,wins:0};
}
function publicTop() {
  if (!top) top = [...ranks.values()].sort((a,b)=>b.score-a.score || b.wins-a.wins).slice(0,20);
  return top;
}
function rankView(p) {
  send(p,{type:"ranks",me:profile(p),top:publicTop()});
}
function settle(room,winner) {
  const [a,b] = room.players;
  const x = profile(a), y = profile(b);
  for (const [p,row] of [[a,x],[b,y]]) {
    const result = room.state.get(p.token);
    if (result) row.score = Math.max(row.score,result.dist+10*result.coins);
  }
  for(const [p,row] of [[a,x],[b,y]]) {
    row.games++;
    if (winner===p) row.wins++;
    ranks.set(key(p),row);
  }
  top = null;
  persist();
  room.players.forEach(rankView);
}

const PORT = Number(process.env.PORT || 3002);
const ALLOWED = new Set(["https://soaix.com", "https://www.soaix.com"]);
const players = new Map(), queue = [], rooms = new Map();
const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const name = () => "奶娃跑者·" + Array.from({length:4},()=>chars[crypto.randomInt(chars.length)]).join("");
const send = (p,o) => {
  if (p?.ws?.readyState === 1) {
    try { p.ws.send(JSON.stringify({...o,t:o.type})); } catch(e) {}
  }
};
function stats() {
  return {online:[...players.values()].filter(p=>p.ws?.readyState===1).length,waiting:queue.length,rooms:rooms.size};
}
function bstats(){const s=stats();players.forEach(p=>send(p,{type:"stats",...s}));}
function dequeue(p){const i=queue.indexOf(p);if(i>=0)queue.splice(i,1);}
function empty(){return {dist:0,coins:0,alive:true};}
function tryMatch(){
  while(queue.length>=2){
    const a=queue.shift(),b=queue.shift();
    if(a.ws?.readyState!==1||a.room){if(b.ws?.readyState===1&&!b.room)queue.unshift(b);continue;}
    if(b.ws?.readyState!==1||b.room){queue.unshift(a);continue;}
    const room={id:crypto.randomUUID(),seed:crypto.randomInt(1000000000),players:[a,b],
      state:new Map(),done:new Set(),startAt:Date.now()+3000,timer:null,expiry:null,finished:false};
    rooms.set(room.id,room);a.room=room;b.room=room;
    for(const [p,op] of [[a,b],[b,a]])send(p,{type:"matched",room:room.id,seed:room.seed,opponent:{name:op.name},startAt:room.startAt});
    room.expiry=setTimeout(()=>finishRoom(room,null,"timeout"),20*60*1000);
  }
  bstats();
}
function finishRoom(room,forfeit=null,reason="finish"){
  if(!room||room.finished)return;
  room.finished=true;clearTimeout(room.timer);clearTimeout(room.expiry);
  const [a,b]=room.players,sa=room.state.get(a.token)||empty(),sb=room.state.get(b.token)||empty();
  const score=s=>s.dist+s.coins*10;
  const winner=forfeit?(forfeit===a?b:a):score(sa)===score(sb)?null:score(sa)>score(sb)?a:b;
  if(reason==="finish" && room.state.size===2) settle(room,winner);
  for(const [p,op,me,other] of [[a,b,sa,sb],[b,a,sb,sa]]){
    if(p.room===room){
      send(p,{type:"result",win:winner===p,draw:!winner,me,opponent:other,oppDist:other.dist,oppCoins:other.coins,reason,opponentName:op.name});
      p.room=null;
    }
  }
  rooms.delete(room.id);bstats();
}
function acceptState(p,m,terminal){
  const room=p.room;if(!room||room.finished||room.done.has(p.token))return;
  // Clients report progress; bound finite, nondecreasing values. Not a full anti-cheat simulation.
  if(!Number.isFinite(m.dist)||!Number.isFinite(m.coins)||m.dist<0||m.coins<0)return;
  const previous=room.state.get(p.token)||empty();
  const elapsed=Math.max(0,(Date.now()-room.startAt)/1000)+5;
  if(Date.now()<room.startAt-1400 || m.dist>elapsed*44 || m.coins>elapsed*24)return;
  const s={dist:Math.floor(m.dist),coins:Math.floor(m.coins),alive:!terminal&&m.alive!==false};
  if(s.dist<previous.dist||s.coins<previous.coins)return;
  room.state.set(p.token,s);
  const op=room.players.find(q=>q!==p);
  send(op,{type:"opponent",...s});
  if(!s.alive){
    room.done.add(p.token);
    if(room.done.size===2)finishRoom(room);
    else if(!room.timer)room.timer=setTimeout(()=>finishRoom(room),30000);
  }
}
const server=http.createServer((req,res)=>{
  if(req.url==="/health"){res.writeHead(200,{"Content-Type":"application/json"});res.end(JSON.stringify({ok:true,...stats()}));}
  else{res.writeHead(404);res.end();}
});
const wss=new WebSocketServer({server,maxPayload:2048,verifyClient:(info,cb)=>{
  const o=info.origin||"";
  cb(ALLOWED.has(o)||/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o));
}});
wss.on("connection",ws=>{
  let player=null,count=0;
  const rateTimer=setInterval(()=>{count=0;},1000);
  ws.on("message",raw=>{
    if(++count>30){ws.close(1008,"rate limit");return;}
    let m;try{m=JSON.parse(raw.toString());}catch(e){return;}
    if(!m||typeof m!=="object"||Array.isArray(m))return;
    const type=m.t||m.type;
    if(type==="ranks"){send({ws},{type:"ranks",top:publicTop()});return;}
    if(type==="hello"){
      if(player)return;
      const token=typeof m.token==="string"&&/^[a-zA-Z0-9-]{8,64}$/.test(m.token)?m.token:crypto.randomUUID();
      player=players.get(token);
      if(!player){
        if(players.size>=500){ws.close(1013,"server busy");return;}
        player={token,name:name(),ws:null,room:null};players.set(token,player);
      }
      const old=player.ws;player.ws=ws;
      if(old&&old!==ws)old.close(1000,"replaced");
      if(typeof m.name==="string"&&m.name.trim())player.name=m.name.trim().slice(0,24);
      send(player,{type:"hello_ok",token,name:player.name,...stats()});bstats();return;
    }
    if(!player||player.ws!==ws)return;
    if(type==="queue"||type==="rematch"){
      if(!player.room&&!queue.includes(player)){queue.push(player);send(player,{type:"queued"});tryMatch();}
      else if(player.room)send(player,{type:"error",message:"当前对局尚未结束"});
    }else if(type==="cancel"){dequeue(player);send(player,{type:"cancelled"});bstats();}
    else if(type==="state"||type==="finish")acceptState(player,m,type==="finish");
    else if(type==="ping")send(player,{type:"pong"});
  });
  ws.on("close",()=>{
    clearInterval(rateTimer);
    if(!player||player.ws!==ws)return;
    player.ws=null;dequeue(player);
    if(player.room)finishRoom(player.room,player,"disconnect");
    players.delete(player.token);bstats();
  });
  ws.on("error",()=>{});
});
server.listen(PORT,()=>console.log("run-match listening",PORT));

