"use strict";
/** 奶娃快跑在线竞技匹配服务：匿名队列配对，同步种子，转发进度，判定胜负。内存状态。 */
const http = require("http");
const crypto = require("crypto");
const { WebSocketServer } = require("ws");
const PORT = Number(process.env.PORT || 3002);
const ALLOWED = ["https://soaix.com", "https://www.soaix.com"];
const players = new Map(), queue = [], rooms = new Map();
const name = () => "奶娃跑者·" + Array.from({length:4},()=>"ABCDEFGHJKMNPQRSTUVWXYZ23456789"[Math.floor(Math.random()*31)]).join("");
const send = (p,o)=>{ if(p&&p.ws&&p.ws.readyState===1){ try{p.ws.send(JSON.stringify(o));}catch(e){} } };
function stats(){ let online=0; players.forEach(p=>{if(p.ws&&p.ws.readyState===1)online++;}); return {online,waiting:queue.length,rooms:rooms.size}; }
function bstats(){ const s=stats(); players.forEach(p=>send(p,{type:"stats",online:s.online,waiting:s.waiting})); }
function dequeue(p){ const i=queue.indexOf(p); if(i>=0)queue.splice(i,1); }
function tryMatch(){
  while(queue.length>=2){
    const a=queue.shift(), b=queue.shift();
    if(!a.ws||a.ws.readyState!==1){ if(b.ws&&b.ws.readyState===1)queue.unshift(b); continue; }
    if(!b.ws||b.ws.readyState!==1){ queue.unshift(a); continue; }
    const room={id:crypto.randomUUID(),seed:Math.floor(Math.random()*1e9),players:[a,b],state:new Map(),done:new Set(),startAt:Date.now()+3000};
    rooms.set(room.id,room); a.room=room; b.room=room;
    send(a,{type:"matched",room:room.id,seed:room.seed,opponent:{name:b.name},startAt:room.startAt});
    send(b,{type:"matched",room:room.id,seed:room.seed,opponent:{name:a.name},startAt:room.startAt});
  }
  bstats();
}
function finishRoom(room){
  if(room.finished) return; room.finished=true;
  const [a,b]=room.players;
  const sa=room.state.get(a.token)||{dist:0,coins:0}, sb=room.state.get(b.token)||{dist:0,coins:0};
  const score=s=>s.dist+s.coins*10;
  const winner = score(sa)===score(sb)?null:(score(sa)>score(sb)?a:b);
  for(const p of room.players){
    const me=p===a?sa:sb, op=p===a?sb:sa;
    send(p,{type:"result",win:winner===p,draw:!winner,me,opponent:op,oppDist:op.dist,oppCoins:op.coins,reason:room.reason||"finish",opponentName:(p===a?b:a).name});
    p.room=null;
  }
  rooms.delete(room.id); bstats();
}
const server=http.createServer((req,res)=>{
  if(req.url==="/health"){ res.writeHead(200,{"Content-Type":"application/json"}); res.end(JSON.stringify({ok:true,...stats()})); }
  else { res.writeHead(404); res.end(); }
});
const wss=new WebSocketServer({server,verifyClient:(info,cb)=>{
  const o=info.origin||"";
  cb(ALLOWED.includes(o)||o.startsWith("http://localhost")||o.startsWith("http://127.0.0.1"));
}});
wss.on("connection",(ws)=>{
  let player=null;
  ws.on("message",(raw)=>{
    let m; try{m=JSON.parse(raw);}catch(e){return;}
    if(m.type==="hello"){
      const token=(typeof m.token==="string"&&m.token.length>=8&&m.token.length<=64)?m.token:crypto.randomUUID();
      player=players.get(token)||{token,name:name(),ws:null,room:null};
      player.ws=ws; players.set(token,player);
      player.name=(typeof m.name==="string"&&m.name)?m.name.slice(0,24):player.name; send(player,{type:"hello_ok",token,name:player.name,...stats()}); bstats(); return;
    }
    if(!player) return;
    if(m.type==="queue"){ if(!player.room&&!queue.includes(player)){queue.push(player); send(player,{type:"queued"}); tryMatch();} }
    else if(m.type==="cancel"){ dequeue(player); send(player,{type:"cancelled"}); bstats(); }
    else if(m.type==="state"&&player.room){
      const s={dist:Math.max(0,Number(m.dist)||0),coins:Math.max(0,Number(m.coins)||0),alive:m.alive!==false};
      player.room.state.set(player.token,s);
      const op=player.room.players.find(p=>p!==player);
      send(op,{type:"opponent",...s});
      if(!s.alive){ player.room.done.add(player.token);
        if(player.room.done.size>=2) finishRoom(player.room);
        else { // 对手还活着：等对手结束或30秒后结算
          setTimeout(()=>finishRoom(player.room),30000);
          send(op,{type:"opponent_down",...s});
        }
      }
    }
    else if(m.type==="finish"&&player.room){
      const room=player.room;
      room.state.set(player.token,{dist:Math.max(0,Number(m.dist)||0),coins:Math.max(0,Number(m.coins)||0),alive:false});
      room.done.add(player.token); room.reason=m.reason||"crash";
      const op=room.players.find(p=>p!==player);
      send(op,{type:"opponent",dist:room.state.get(player.token).dist,coins:room.state.get(player.token).coins,alive:false});
      if(room.done.size>=2) finishRoom(room);
      else setTimeout(()=>finishRoom(room),30000);
    }
    else if(m.type==="rematch"){
      if(!player.room&&!queue.includes(player)){ queue.push(player); send(player,{type:"queued"}); tryMatch(); }
    }
    else if(m.type==="ping"){ send(player,{type:"pong"}); }
  });
  ws.on("close",()=>{
    if(!player) return; dequeue(player);
    if(player.room){ const room=player.room; player.room.state.set(player.token,{...(room.state.get(player.token)||{dist:0,coins:0}),alive:false}); room.done.add(player.token);
      const op=room.players.find(p=>p!==player); send(op,{type:"opponent_left"});
      if(room.done.size>=2) finishRoom(room); else setTimeout(()=>finishRoom(room),5000);
    }
    if(player.ws===ws) player.ws=null;
    bstats();
  });
});
server.listen(PORT,()=>console.log("run-match listening",PORT));
