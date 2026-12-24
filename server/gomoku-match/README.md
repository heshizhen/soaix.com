# 奶龙五子棋在线匹配服务

匿名匹配池 + 服务器权威判定的五子棋对弈服务，运行在 Oracle Cloud，
通过 nginx 以 `wss://once.soaix.com/gomoku-ws` 对外提供 WebSocket。

## 部署

```bash
cd ~/gomoku-match
DOCKER_BUILDKIT=0 docker build -t soaix-gomoku-match:latest .
docker rm -f gomoku-match
docker run -d --name gomoku-match --restart unless-stopped \
  -p 127.0.0.1:3001:3001 soaix-gomoku-match:latest
curl http://127.0.0.1:3001/health
```

nginx（once.soaix.com 站点）需要 `/gomoku-ws` location 反代到
`127.0.0.1:3001` 并透传 Upgrade 头，读写超时 3600s。

## 协议（JSON）

客户端 → 服务端：`hello{token?}`、`queue`、`cancel`、`move{x,y}`、
`resign`、`rematch`、`leave`、`ping`

服务端 → 客户端：`hello`、`stats`、`queued`、`matched`、`move`、
`gameover{winner,line,reason}`、`rematch_request`、
`opponent_away/back`、`error`

规则：15×15、黑子先行、每步 90 秒超时判负、断线 20 秒重连宽限、
再来一局需双方同意且交换执子。状态全在内存，重启即清空。
