"use strict";
/**
 * 奶龙五子棋在线匹配服务
 * - 匿名匹配池：进入队列后与下一位玩家自动配对
 * - 服务器权威判定：落子合法性、回合、胜负、超时
 * - 断线重连：20 秒宽限，凭 token 回到对局
 * 无数据库，全部状态在内存，进程重启即清空（对局本就短暂）。
 */
const http = require("http");
const crypto = require("crypto");
const { WebSocketServer } = require("ws");

const PORT = Number(process.env.PORT || 3001);
const SIZE = 15;
const TURN_MS = 90 * 1000;        // 每步限时
const RECONNECT_MS = 20 * 1000;   // 断线宽限
const MAX_PLAYERS = 500;
const DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];
const ALLOWED_ORIGINS = [
  "https://soaix.com",
  "https://www.soaix.com",
];

const players = new Map(); // token -> player
const queue = [];          // 等待匹配的 player
const rooms = new Map();   // roomId -> room
const inviteRooms = new Map(); // code -> { player, timer }

function newName() {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 4; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return "奶龙骑士·" + s;
}

function send(player, obj) {
  if (player && player.ws && player.ws.readyState === 1) {
    try { player.ws.send(JSON.stringify(obj)); } catch (e) { /* ignore */ }
  }
}

function stats() {
  let online = 0;
  players.forEach((p) => { if (p.ws && p.ws.readyState === 1) online++; });
  return { online, waiting: queue.length, rooms: rooms.size };
}

function broadcastStats() {
  const s = stats();
  players.forEach((p) => send(p, { type: "stats", online: s.online, waiting: s.waiting }));
}

function removeFromQueue(player) {
  const i = queue.indexOf(player);
  if (i >= 0) queue.splice(i, 1);
}

function emptyBoard() {
  return Array.from({ length: SIZE }, () => new Array(SIZE).fill(0));
}

function checkWin(board, x, y, who) {
  for (const [dx, dy] of DIRS) {
    const cells = [[x, y]];
    for (let i = 1; i < 5; i++) {
      const nx = x + dx * i, ny = y + dy * i;
      if (nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE || board[ny][nx] !== who) break;
      cells.push([nx, ny]);
    }
    for (let i = 1; i < 5; i++) {
      const nx = x - dx * i, ny = y - dy * i;
      if (nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE || board[ny][nx] !== who) break;
      cells.unshift([nx, ny]);
    }
    if (cells.length >= 5) return [cells[0], cells[cells.length - 1]];
  }
  return null;
}

function startTurnTimer(room) {
  clearTimeout(room.timer);
  room.deadline = Date.now() + TURN_MS;
  room.timer = setTimeout(() => {
    if (room.over) return;
    const loser = room.turn;
    finishRoom(room, loser === 1 ? 2 : 1, null, "timeout");
  }, TURN_MS);
}

function roomStateFor(room, player, sync) {
  return {
    type: "matched",
    roomId: room.id,
    you: player.color,
    opponent: { name: opponentOf(room, player).name },
    board: room.board,
    history: room.history,
    turn: room.turn,
    deadline: room.deadline,
    over: room.over,
    winner: room.winner || 0,
    sync: !!sync,
  };
}

function opponentOf(room, player) {
  return room.players[0] === player ? room.players[1] : room.players[0];
}

function createRoom(a, b) {
  console.log("match", a.name, b.name);
  const room = {
    id: crypto.randomUUID(),
    players: [a, b],
    board: emptyBoard(),
    history: [],
    turn: 1,
    over: false,
    winner: 0,
    timer: null,
    deadline: 0,
    rematch: new Set(),
  };
  // 随机分配黑子 / 奶龙子
  if (Math.random() < 0.5) { a.color = 1; b.color = 2; }
  else { a.color = 2; b.color = 1; }
  a.room = room; b.room = room;
  rooms.set(room.id, room);
  startTurnTimer(room);
  send(a, roomStateFor(room, a));
  send(b, roomStateFor(room, b));
  broadcastStats();
  return room;
}

function tryMatch() {
  // 清理已断开的排队者
  for (let i = queue.length - 1; i >= 0; i--) {
    if (!queue[i].ws || queue[i].ws.readyState !== 1) queue.splice(i, 1);
  }
  while (queue.length >= 2) {
    const a = queue.shift();
    const b = queue.shift();
    if (a === b) continue;
    createRoom(a, b);
  }
  queue.forEach((p, i) => send(p, { type: "queued", position: i + 1, waiting: queue.length, online: stats().online }));
}

function finishRoom(room, winner, line, reason) {
  if (room.over) return;
  room.over = true;
  room.winner = winner;
  clearTimeout(room.timer);
  const payload = { type: "gameover", winner, line: line || null, reason };
  room.players.forEach((p) => send(p, payload));
}

function leaveRoom(player, reason) {
  const room = player.room;
  if (!room) return;
  const opp = opponentOf(room, player);
  if (!room.over) finishRoom(room, opp.color, null, reason || "left");
  player.room = null;
  // 对方保留房间以便看结算；双方都离开后清理
  setTimeout(() => {
    if (rooms.has(room.id) && room.players.every((p) => p.room !== room)) {
      rooms.delete(room.id);
    }
  }, 60 * 1000);
}

function handleMove(player, msg) {
  const room = player.room;
  if (!room || room.over) return send(player, { type: "error", message: "对局不存在或已结束" });
  if (room.turn !== player.color) return send(player, { type: "error", message: "还没轮到你" });
  const x = msg.x, y = msg.y;
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= SIZE || y >= SIZE) {
    return send(player, { type: "error", message: "坐标不合法" });
  }
  if (room.board[y][x] !== 0) return send(player, { type: "error", message: "这里已经有棋子了" });

  room.board[y][x] = player.color;
  room.history.push([x, y, player.color]);
  const line = checkWin(room.board, x, y, player.color);
  room.turn = player.color === 1 ? 2 : 1;
  if (!line && room.history.length < SIZE * SIZE) startTurnTimer(room);

  const payload = { type: "move", x, y, who: player.color, turn: room.turn, deadline: room.deadline };
  room.players.forEach((p) => send(p, payload));

  if (line) finishRoom(room, player.color, line, "five");
  else if (room.history.length >= SIZE * SIZE) finishRoom(room, 0, null, "draw");
}

function handleRematch(player) {
  const room = player.room;
  if (!room || !room.over) return;
  room.rematch.add(player.token);
  const opp = opponentOf(room, player);
  send(opp, { type: "rematch_request" });
  if (room.rematch.size >= 2) {
    // 交换执子，重新开局
    room.players.forEach((p) => { p.color = p.color === 1 ? 2 : 1; });
    room.board = emptyBoard();
    room.history = [];
    room.turn = 1;
    room.over = false;
    room.winner = 0;
    room.rematch.clear();
    startTurnTimer(room);
    room.players.forEach((p) => send(p, roomStateFor(room, p)));
  }
}

const server = http.createServer((req, res) => {
  if (req.url === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true, ...stats() }));
    return;
  }
  res.writeHead(404, { "Content-Type": "text/plain" });
  res.end("not found");
});

const wss = new WebSocketServer({
  server,
  maxPayload: 1024,
  verifyClient: (info, cb) => {
    const origin = info.origin || "";
    const ok = !origin ||
      ALLOWED_ORIGINS.includes(origin) ||
      /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
    cb(ok, ok ? 200 : 403, ok ? undefined : "origin not allowed");
  },
});

wss.on("connection", (ws, req) => {
  if (players.size >= MAX_PLAYERS) { ws.close(1013, "server busy"); return; }

  let player = null;
  let msgCount = 0;
  const rateTimer = setInterval(() => { msgCount = 0; }, 1000);

  ws.on("message", (raw) => {
    if (++msgCount > 20) { ws.close(1008, "too many messages"); return; }
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch (e) { return; }
    if (!msg || typeof msg.type !== "string") return;

    if (msg.type === "hello") {
      if (player) return;
      const token = typeof msg.token === "string" && /^[a-zA-Z0-9-]{8,64}$/.test(msg.token)
        ? msg.token : crypto.randomUUID();
      player = players.get(token);
      if (!player) {
        player = { token, name: newName(), ws, room: null, color: 0, disconnectTimer: null };
        players.set(token, player);
      } else {
        clearTimeout(player.disconnectTimer);
        const previous = player.ws;
        player.ws = ws;
        if (previous && previous !== ws && previous.readyState === 1) {
          try { previous.close(1000, "replaced"); } catch (e) { /* ignore */ }
        }
      }
      send(player, { type: "hello", token: player.token, name: player.name, inRoom: !!player.room, ...stats() });
      if (player.room) {
        send(player, roomStateFor(player.room, player));
        send(opponentOf(player.room, player), { type: "opponent_back" });
      }
      broadcastStats();
      return;
    }

    if (!player || player.ws !== ws) return;

    switch (msg.type) {
      case "queue":
        if (player.room) leaveRoom(player, "left");
        if (!queue.includes(player)) queue.push(player);
        console.log("queue", player.name, "waiting", queue.length);
        tryMatch();
        broadcastStats();
        break;
      case "cancel":
        removeFromQueue(player);
        send(player, { type: "cancelled" });
        broadcastStats();
        break;
      case "move":
        handleMove(player, msg);
        break;
      case "resign":
        if (player.room && !player.room.over) {
          finishRoom(player.room, opponentOf(player.room, player).color, null, "resign");
        }
        break;
      case "rematch":
        handleRematch(player);
        break;
      case "leave":
        removeFromQueue(player);
        leaveRoom(player, "left");
        send(player, { type: "left" });
        broadcastStats();
        break;
      case "emote": {
        const EMOTES = ["hi","nice","think","oops","gg","again","hurry","surrender","laugh","cry","angry","love","cool","sleep","clap","fire"];
        if (!player.room || !EMOTES.includes(msg.emote)) break;
        const now = Date.now();
        if (player.lastEmote && now - player.lastEmote < 1200) break;
        player.lastEmote = now;
        send(opponentOf(player.room, player), { type: "emote", emote: msg.emote, from: player.name });
        send(player, { type: "emote", emote: msg.emote, from: player.name, echo: true });
        break;
      }
      case "sync":
        if (player.room) send(player, roomStateFor(player.room, player, true));
        else send(player, { type: "hello", token: player.token, name: player.name, inRoom: false, ...stats() });
        break;
      case "undo_request": {
        const room = player.room;
        if (!room || room.over || room.history.length === 0) break;
        room.undoBy = player.token;
        send(opponentOf(room, player), { type: "undo_request", from: player.name });
        break;
      }
      case "undo_accept": {
        const room = player.room;
        if (!room || room.over || !room.undoBy || room.undoBy === player.token) break;
        const last = room.history.pop();
        if (last) { room.board[last[1]][last[0]] = 0; room.turn = last[2]; }
        room.undoBy = null;
        startTurnTimer(room);
        room.players.forEach((pp) => send(pp, roomStateFor(room, pp, true)));
        room.players.forEach((pp) => send(pp, { type: "undo_done" }));
        break;
      }
      case "undo_decline": {
        const room = player.room;
        if (!room || !room.undoBy || room.undoBy === player.token) break;
        const req = room.players.find((pp) => pp.token === room.undoBy);
        room.undoBy = null;
        if (req) send(req, { type: "undo_declined" });
        break;
      }
      case "chat": {
        if (!player.room || typeof msg.text !== "string") break;
        const text = msg.text.trim().slice(0, 50);
        if (!text) break;
        const now = Date.now();
        if (player.lastChat && now - player.lastChat < 1000) break;
        player.lastChat = now;
        send(opponentOf(player.room, player), { type: "chat", text, from: player.name });
        send(player, { type: "chat", text, from: player.name, echo: true });
        break;
      }
      case "draw_request": {
        const room = player.room;
        if (!room || room.over) break;
        room.drawBy = player.token;
        send(opponentOf(room, player), { type: "draw_request", from: player.name });
        break;
      }
      case "draw_accept": {
        const room = player.room;
        if (!room || room.over || !room.drawBy || room.drawBy === player.token) break;
        room.drawBy = null;
        finishRoom(room, 0, null, "draw");
        break;
      }
      case "draw_decline": {
        const room = player.room;
        if (!room || !room.drawBy || room.drawBy === player.token) break;
        const req = room.players.find((pp) => pp.token === room.drawBy);
        room.drawBy = null;
        if (req) send(req, { type: "draw_declined" });
        break;
      }
      case "create_room": {
        if (player.room && !player.room.over) break;
        if (player.room) leaveRoom(player, "left");
        removeFromQueue(player);
        let code;
        do { code = String(Math.floor(1000 + Math.random() * 9000)); } while (inviteRooms.has(code));
        const timer = setTimeout(() => {
          if (inviteRooms.get(code) && inviteRooms.get(code).player === player) {
            inviteRooms.delete(code);
            send(player, { type: "room_expired" });
          }
        }, 10 * 60 * 1000);
        inviteRooms.set(code, { player, timer });
        player.inviteCode = code;
        console.log("room_created", player.name, code);
        send(player, { type: "room_created", code });
        break;
      }
      case "join_room": {
        const code = String(msg.code || "");
        const inv = inviteRooms.get(code);
        console.log("join_room", player.name, code, inv ? "found" : "notfound");
        if (!inv || inv.player === player || !inv.player.ws || inv.player.ws.readyState !== 1) {
          send(player, { type: "error", message: "房间码无效或已过期" });
          break;
        }
        if (player.room && !player.room.over) break;
        if (player.room) leaveRoom(player, "left");
        removeFromQueue(player);
        removeFromQueue(inv.player);
        clearTimeout(inv.timer);
        inviteRooms.delete(code);
        inv.player.inviteCode = null;
        createRoom(inv.player, player);
        break;
      }
      case "cancel_room": {
        if (player.inviteCode && inviteRooms.has(player.inviteCode)) {
          clearTimeout(inviteRooms.get(player.inviteCode).timer);
          inviteRooms.delete(player.inviteCode);
          player.inviteCode = null;
        }
        send(player, { type: "cancelled" });
        break;
      }
      case "ping":
        send(player, { type: "pong" });
        break;
    }
  });

  ws.on("close", () => {
    clearInterval(rateTimer);
    if (!player || player.ws !== ws) return;
    player.ws = null;
    removeFromQueue(player);
    if (player.room && !player.room.over) {
      send(opponentOf(player.room, player), { type: "opponent_away", graceMs: RECONNECT_MS });
      clearTimeout(player.disconnectTimer);
      player.disconnectTimer = setTimeout(() => {
        if (!player.ws) {
          leaveRoom(player, "disconnect");
          players.delete(player.token);
          broadcastStats();
        }
      }, RECONNECT_MS);
    } else {
      setTimeout(() => { if (!player.ws) players.delete(player.token); }, 5000);
    }
    broadcastStats();
  });

  ws.on("error", () => { /* close handler cleans up */ });
});

// 心跳：清理僵尸连接
setInterval(() => {
  players.forEach((p) => {
    if (p.ws && p.ws.readyState === 1) {
      try { p.ws.ping(); } catch (e) { /* ignore */ }
    }
  });
}, 30000);

server.listen(PORT, "0.0.0.0", () => {
  console.log("gomoku-match listening on :" + PORT);
});
