import { DurableObject } from "cloudflare:workers";

export type PresenceStatus = "online" | "chat" | "offline";

interface SessionAttachment {
  sessionId: string;
  visitorNumber: number;
  avatarId: number;
  nickname: string;
  status: PresenceStatus;
  lastMsgAt: number;
}

const MAX_AVATAR_ID = 81;
const MAX_NICKNAME_LEN = 12;
const MAX_TEXT_LEN = 120;
const RATE_LIMIT_MS = 1000;

function validStatus(value: unknown): PresenceStatus {
  if (value === "chat" || value === "offline") return value;
  return "online";
}

function validAvatar(value: unknown, fallback = 1): number {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= MAX_AVATAR_ID ? n : fallback;
}

function validVisitor(value: unknown): number {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : 0;
}

function validNickname(value: unknown): string {
  if (typeof value !== "string") return "";
  const cleaned = value.replace(/\s+/g, " ").trim();
  return Array.from(cleaned).slice(0, MAX_NICKNAME_LEN).join("");
}

export class PresenceRoom extends DurableObject {
  constructor(ctx: DurableObjectState, env: unknown) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      try {
        this.ctx.storage.sql.exec("DROP TABLE IF EXISTS chat_messages");
      } catch {
        // ignore
      }
    });
  }

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
      return new Response("Expected WebSocket", { status: 426 });
    }

    const url = new URL(request.url);
    const visitorNumber = validVisitor(url.searchParams.get("visitor"));
    const avatarId = validAvatar(
      url.searchParams.get("avatar"),
      visitorNumber > 0 ? ((visitorNumber - 1) % MAX_AVATAR_ID) + 1 : 1
    );
    const status = validStatus(url.searchParams.get("status"));
    const nickname = validNickname(url.searchParams.get("nickname"));

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);

    const attachment: SessionAttachment = {
      sessionId: crypto.randomUUID(),
      visitorNumber,
      avatarId,
      nickname,
      status,
      lastMsgAt: 0,
    };

    this.ctx.acceptWebSocket(server);
    server.serializeAttachment(attachment);

    const initPayload = JSON.stringify({
      type: "init",
      selfSessionId: attachment.sessionId,
      peers: this.collectPeers(),
    });
    try {
      server.send(initPayload);
    } catch {
      // ignore closed socket
    }

    this.broadcastPresence();
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): void {
    if (typeof message !== "string") return;
    let data: { type?: string; status?: unknown; avatarId?: unknown; nickname?: unknown; to?: unknown; text?: unknown };
    try {
      data = JSON.parse(message);
    } catch {
      return;
    }

    const att = this.readAttachment(ws);
    if (!att) return;

    if (data.type === "ping") {
      try {
        ws.send('{"type":"pong"}');
      } catch {
        // ignore
      }
      return;
    }

    if (data.type === "set_status") {
      att.status = validStatus(data.status);
      ws.serializeAttachment(att);
      this.broadcastPresence();
      return;
    }

    if (data.type === "set_avatar") {
      att.avatarId = validAvatar(data.avatarId, att.avatarId);
      ws.serializeAttachment(att);
      this.broadcastPresence();
      return;
    }

    if (data.type === "set_nickname") {
      att.nickname = validNickname(data.nickname);
      ws.serializeAttachment(att);
      this.broadcastPresence();
      return;
    }

    if (data.type === "dm") {
      const now = Date.now();
      if (now - att.lastMsgAt < RATE_LIMIT_MS) return;
      const targetId = typeof data.to === "string" ? data.to.trim() : "";
      if (!targetId || targetId === att.sessionId) return;
      const raw = typeof data.text === "string" ? data.text.replace(/\s+/g, " ").trim() : "";
      if (!raw) return;
      const text = raw.slice(0, MAX_TEXT_LEN);

      // Find the exact target WebSocket (1-on-1 delivery only, never broadcast)
      let targetWs: WebSocket | null = null;
      for (const sock of this.ctx.getWebSockets()) {
        const peerAtt = this.readAttachment(sock);
        if (peerAtt && peerAtt.sessionId === targetId && peerAtt.status !== "offline") {
          targetWs = sock;
          break;
        }
      }
      if (!targetWs) return;

      att.lastMsgAt = now;
      if (att.status !== "offline") {
        att.status = "chat";
      }
      ws.serializeAttachment(att);

      const payload = JSON.stringify({
        type: "dm",
        fromSessionId: att.sessionId,
        toSessionId: targetId,
        message: {
          id: now,
          visitorNumber: att.visitorNumber,
          avatarId: att.avatarId,
          nickname: att.nickname || "",
          text,
          createdAt: now,
        },
      });

      // Deliver only to sender and recipient — zero broadcast, zero persistence.
      try {
        targetWs.send(payload);
      } catch {
        return;
      }
      try {
        ws.send(payload);
      } catch {
        // ignore
      }
      this.broadcastPresence();
    }
  }

  webSocketClose(): void {
    this.broadcastPresence();
  }

  webSocketError(): void {
    this.broadcastPresence();
  }

  private readAttachment(ws: WebSocket): SessionAttachment | null {
    try {
      const att = ws.deserializeAttachment() as SessionAttachment | null;
      return att && typeof att.sessionId === "string" ? att : null;
    } catch {
      return null;
    }
  }

  private collectPeers(): Array<{
    sessionId: string;
    visitorNumber: number;
    avatarId: number;
    nickname: string;
    status: PresenceStatus;
  }> {
    const rank = (s: PresenceStatus): number => (s === "chat" ? 2 : s === "online" ? 1 : 0);
    const byVisitor = new Map<
      number,
      {
        sessionId: string;
        visitorNumber: number;
        avatarId: number;
        nickname: string;
        status: PresenceStatus;
      }
    >();

    for (const ws of this.ctx.getWebSockets()) {
      const att = this.readAttachment(ws);
      if (!att || att.visitorNumber <= 0) continue;
      const existing = byVisitor.get(att.visitorNumber);
      if (!existing || rank(att.status) >= rank(existing.status)) {
        byVisitor.set(att.visitorNumber, {
          sessionId: att.sessionId,
          visitorNumber: att.visitorNumber,
          avatarId: att.avatarId,
          nickname: att.nickname || "",
          status: att.status,
        });
      }
    }
    return Array.from(byVisitor.values());
  }

  private broadcastPresence(): void {
    const payload = JSON.stringify({
      type: "presence",
      peers: this.collectPeers(),
    });
    for (const ws of this.ctx.getWebSockets()) {
      try {
        ws.send(payload);
      } catch {
        // ignore closed sockets
      }
    }
  }
}
