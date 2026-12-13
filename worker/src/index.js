const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const MAX_NAME = 18;

function roomCode() {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return [...bytes].map((b) => CODE_CHARS[b % CODE_CHARS.length]).join("");
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders(request) });
    }
    if (url.pathname === "/health") {
      return withCors(json({ ok: true, service: "Flashlight Escape rooms" }), request);
    }
    if (url.pathname === "/api/room/create" && request.method === "POST") {
      let body;
      try { body = await request.json(); } catch { return withCors(json({ error: "بيانات غير صالحة" }, 400), request); }
      const maxPlayers = Number(body.maxPlayers);
      if (![2, 3, 4].includes(maxPlayers)) return withCors(json({ error: "عدد اللاعبين يجب أن يكون 2 أو 3 أو 4" }, 400), request);
      const code = roomCode();
      const id = env.ROOMS.idFromName(code);
      const stub = env.ROOMS.get(id);
      const init = await stub.fetch("https://room.internal/init", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ maxPlayers })
      });
      if (!init.ok) return withCors(json({ error: "تعذر إنشاء الغرفة" }, 500), request);
      return withCors(json({ code, maxPlayers }), request);
    }
    const match = url.pathname.match(/^\/api\/room\/([A-Z0-9]{6})\/ws$/);
    if (match) {
      const code = match[1];
      const id = env.ROOMS.idFromName(code);
      const stub = env.ROOMS.get(id);
      return stub.fetch("https://room.internal/ws" + url.search, request);
    }
    if (env.ASSETS) return env.ASSETS.fetch(request);
    return withCors(json({ error: "Not found" }, 404), request);
  }
};

function corsHeaders(request) {
  const origin = request.headers.get("Origin") || "*";
  return {
    "access-control-allow-origin": origin,
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "Content-Type",
    "access-control-max-age": "86400",
    "vary": "Origin"
  };
}
function withCors(response, request) {
  const headers = new Headers(response.headers);
  for (const [k,v] of Object.entries(corsHeaders(request))) headers.set(k,v);
  return new Response(response.body, { status: response.status, headers });
}

export class GameRoom {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/init" && request.method === "POST") {
      const body = await request.json();
      if (![2,3,4].includes(Number(body.maxPlayers))) return json({ error: "invalid player count" }, 400);
      const existing = await this.ctx.storage.get("maxPlayers");
      if (existing) return json({ ok: true });
      const keyIndex = crypto.getRandomValues(new Uint8Array(1))[0] % 20;
      await this.ctx.storage.put({
        maxPlayers: Number(body.maxPlayers),
        keyIndex,
        createdAt: Date.now()
      });
      return json({ ok: true });
    }
    if (url.pathname === "/ws") {
      if (request.headers.get("Upgrade") !== "websocket") return json({ error: "WebSocket required" }, 426);
      const maxPlayers = await this.ctx.storage.get("maxPlayers");
      if (!maxPlayers) return json({ error: "الغرفة غير موجودة أو انتهت" }, 404);
      const sockets = this.ctx.getWebSockets();
      if (sockets.length >= maxPlayers) return json({ error: "الغرفة مكتملة" }, 409);
      const name = (url.searchParams.get("name") || "لاعب").trim().slice(0, MAX_NAME) || "لاعب";
      const id = crypto.randomUUID();
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      server.serializeAttachment({ id, name, x: 0, y: 1.65, z: 8.1, yaw: 0, pitch: 0 });
      this.ctx.acceptWebSocket(server);
      const keyIndex = await this.ctx.storage.get("keyIndex");
      const hasKey = Boolean(await this.ctx.storage.get("hasKey"));
      server.send(JSON.stringify({ type: "welcome", id, name, keyIndex, maxPlayers, hasKey }));
      this.broadcast({ type: "room", players: this.players(), maxPlayers });
      if (this.players().length >= maxPlayers) this.broadcast({ type: "start" });
      return new Response(null, { status: 101, webSocket: client });
    }
    return json({ error: "Not found" }, 404);
  }

  players() {
    return this.ctx.getWebSockets().map((ws) => ws.deserializeAttachment()).filter(Boolean);
  }

  broadcast(payload, except) {
    const message = JSON.stringify(payload);
    for (const ws of this.ctx.getWebSockets()) {
      if (ws !== except) {
        try { ws.send(message); } catch {}
      }
    }
  }

  async webSocketMessage(ws, message) {
    let data;
    try { data = JSON.parse(message); } catch { return; }
    const player = ws.deserializeAttachment();
    if (!player || !data || typeof data.type !== "string") return;
    if (data.type === "move") {
      player.x = Number(data.x) || 0;
      player.y = Number(data.y) || 1.65;
      player.z = Number(data.z) || 0;
      player.yaw = Number(data.yaw) || 0;
      player.pitch = Number(data.pitch) || 0;
      ws.serializeAttachment(player);
      this.broadcast({ type: "move", player }, ws);
    } else if (data.type === "pickup") {
      const alreadyPickedUp = await this.ctx.storage.get("hasKey");
      if (!alreadyPickedUp) {
        await this.ctx.storage.put("hasKey", true);
        this.broadcast({ type: "pickup", playerId: player.id });
      }
    } else if (data.type === "escaped") {
      this.broadcast({ type: "escaped", playerId: player.id, name: player.name });
    }
  }

  async webSocketClose(ws) {
    const player = ws.deserializeAttachment();
    this.broadcast({ type: "left", playerId: player?.id });
    this.broadcast({ type: "room", players: this.players(), maxPlayers: await this.ctx.storage.get("maxPlayers") });
  }

  webSocketError(ws) {
    try { ws.close(1011, "connection error"); } catch {}
  }
}
