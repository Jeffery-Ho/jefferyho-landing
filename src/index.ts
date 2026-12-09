// Serves https://jefferyho.com/* (and www). Notion system download pages are not Jeffery's:
// this Worker returns 410 Gone and never fetch(request)s them (that can loop if routes change).
import { hexFromNotionPath, notionHexToPath } from "./legacy-redirects";
export { PresenceRoom } from "./presence";

interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<{ success: boolean }>;
}

interface D1Result<T = Record<string, unknown>> {
  results: T[];
  success: boolean;
}

interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch<T = Record<string, unknown>>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]>;
}

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  VISITORS_DB: D1Database;
  PRESENCE_ROOM: {
    getByName(name: string): { fetch(request: Request): Promise<Response> };
  };
}

const CANONICAL_HOST = "jefferyho.com";

const GONE_BODY = `<!doctype html>
<meta charset="utf-8">
<meta name="robots" content="noindex">
<title>Gone</title>
Gone
`;

// /download, /download/, /en-US/download, /en-US/download/, plus case variants.
function isDownloadPath(pathname: string): boolean {
  const p = (pathname.replace(/\/+$/, "") || "/").toLowerCase();
  return p === "/download" || p === "/en-us/download";
}

function gone(): Response {
  return new Response(GONE_BODY, {
    status: 410,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "X-Robots-Tag": "noindex",
    },
  });
}

function localize(dest: string, en: boolean): string {
  if (!en) return dest;
  return dest === "/" ? "/en/" : `/en${dest}`;
}

function notionLocation(pathname: string): string | null {
  let en = false;
  let path = pathname;
  if (path.toLowerCase().startsWith("/en-us/")) {
    en = true;
    path = path.slice(6) || "/";
  }
  const hex = hexFromNotionPath(path);
  if (!hex) return null;
  const dest = notionHexToPath[hex];
  if (!dest) return null;
  return localize(dest, en);
}

function stripV2(pathname: string): string {
  if (pathname === "/v2" || pathname === "/v2/") return "/";
  if (pathname.startsWith("/v2/")) return pathname.slice(3) || "/";
  return pathname;
}

// HTML keeps the default (always revalidate) so edits show up immediately.
function cachePolicy(url: URL): string | null {
  // site.css / site.js are referenced with a content-hash ?v= by the build.
  if (url.pathname.startsWith("/assets/") && (url.searchParams.has("v") || url.pathname.endsWith(".woff2"))) {
    return "public, max-age=31536000, immutable";
  }
  if (/\.(jpe?g|png|gif|webp|svg)$/i.test(url.pathname)) {
    return "public, max-age=604800, stale-while-revalidate=86400";
  }
  return null;
}

function canonicalLocation(url: URL): string | null {
  const next = new URL(url);
  let changed = false;

  if (next.hostname === `www.${CANONICAL_HOST}`) {
    next.hostname = CANONICAL_HOST;
    changed = true;
  }

  const stripped = stripV2(next.pathname);
  if (stripped !== next.pathname) {
    next.pathname = stripped;
    changed = true;
  }

  const notion = notionLocation(next.pathname);
  if (notion && notion !== next.pathname) {
    next.pathname = notion;
    changed = true;
  }

  // Directory URLs (no file extension) get a trailing slash as a 301, not Assets' default 307.
  // HTTP→HTTPS is left to the zone's Always Use HTTPS: wrangler rewrites Host to
  // jefferyho.com while keeping http://, so a Worker upgrade would 301-loop locally.
  const last = next.pathname.split("/").pop() ?? "";
  if (next.pathname !== "/" && !next.pathname.endsWith("/") && !last.includes(".")) {
    next.pathname += "/";
    changed = true;
  }
  return changed ? next.toString() : null;
}

async function hashVisitorIp(ip: string): Promise<string> {
  const bytes = new TextEncoder().encode(`jefferyho-visitor-v1:${ip}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

function clientIp(request: Request): string {
  const cf = request.headers.get("CF-Connecting-IP")?.trim();
  if (cf) return cf;
  const xff = request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim();
  if (xff) return xff;
  return "127.0.0.1";
}

const VISITOR_AVATAR_COUNT = 81;
const VISITOR_NICKNAME_MAX = 12;

function sanitizeNickname(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const cleaned = value.replace(/\s+/g, " ").trim();
  if (!cleaned) return null;
  return Array.from(cleaned).slice(0, VISITOR_NICKNAME_MAX).join("");
}

async function handleVisitorApi(request: Request, env: Env): Promise<Response> {
  if (request.method !== "GET") {
    return new Response("Method Not Allowed", {
      status: 405,
      headers: { Allow: "GET", "Cache-Control": "no-store" },
    });
  }

  try {
    const ipHash = await hashVisitorIp(clientIp(request));
    let row = await env.VISITORS_DB.prepare("SELECT id, avatar_id, nickname FROM visitors WHERE ip_hash = ?")
      .bind(ipHash)
      .first<{ id: number; avatar_id: number | null; nickname: string | null }>();

    if (!row) {
      await env.VISITORS_DB.prepare("INSERT OR IGNORE INTO visitors (ip_hash) VALUES (?)")
        .bind(ipHash)
        .run();
      row = await env.VISITORS_DB.prepare("SELECT id, avatar_id, nickname FROM visitors WHERE ip_hash = ?")
        .bind(ipHash)
        .first<{ id: number; avatar_id: number | null; nickname: string | null }>();
    }

    const totalRow = await env.VISITORS_DB.prepare("SELECT COUNT(*) AS total FROM visitors")
      .first<{ total: number }>();

    const visitorNumber = Number(row?.id ?? 0);
    const totalVisitors = Number(totalRow?.total ?? visitorNumber);
    const rawAvatar = row?.avatar_id;
    const avatarId =
      typeof rawAvatar === "number" && Number.isInteger(rawAvatar) && rawAvatar >= 1 && rawAvatar <= VISITOR_AVATAR_COUNT
        ? rawAvatar
        : null;
    const nickname = sanitizeNickname(row?.nickname);

    return new Response(JSON.stringify({ visitorNumber, totalVisitors, avatarId, nickname }), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return new Response(JSON.stringify({ error: "visitor_unavailable" }), {
      status: 503,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  }
}

async function handleVisitorAvatarApi(request: Request, env: Env): Promise<Response> {
  if (request.method !== "POST") {
    return new Response("Method Not Allowed", {
      status: 405,
      headers: { Allow: "POST", "Cache-Control": "no-store" },
    });
  }

  let avatarId: unknown;
  try {
    const body = (await request.json()) as { avatarId?: unknown };
    avatarId = body?.avatarId;
  } catch {
    return new Response(JSON.stringify({ error: "invalid_json" }), {
      status: 400,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
    });
  }

  if (typeof avatarId !== "number" || !Number.isInteger(avatarId) || avatarId < 1 || avatarId > VISITOR_AVATAR_COUNT) {
    return new Response(JSON.stringify({ error: "invalid_avatar_id" }), {
      status: 400,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
    });
  }

  try {
    const ipHash = await hashVisitorIp(clientIp(request));
    let row = await env.VISITORS_DB.prepare("SELECT id FROM visitors WHERE ip_hash = ?")
      .bind(ipHash)
      .first<{ id: number }>();

    if (!row) {
      await env.VISITORS_DB.prepare("INSERT OR IGNORE INTO visitors (ip_hash, avatar_id) VALUES (?, ?)")
        .bind(ipHash, avatarId)
        .run();
    } else {
      await env.VISITORS_DB.prepare("UPDATE visitors SET avatar_id = ? WHERE ip_hash = ?")
        .bind(avatarId, ipHash)
        .run();
    }

    return new Response(JSON.stringify({ avatarId }), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return new Response(JSON.stringify({ error: "visitor_unavailable" }), {
      status: 503,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  }
}

async function handleVisitorNicknameApi(request: Request, env: Env): Promise<Response> {
  if (request.method !== "POST") {
    return new Response("Method Not Allowed", {
      status: 405,
      headers: { Allow: "POST", "Cache-Control": "no-store" },
    });
  }

  let rawNickname: unknown;
  try {
    const body = (await request.json()) as { nickname?: unknown };
    rawNickname = body?.nickname;
  } catch {
    return new Response(JSON.stringify({ error: "invalid_json" }), {
      status: 400,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
    });
  }

  if (rawNickname !== null && rawNickname !== undefined && typeof rawNickname !== "string") {
    return new Response(JSON.stringify({ error: "invalid_nickname" }), {
      status: 400,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
    });
  }

  const nickname = sanitizeNickname(rawNickname);

  try {
    const ipHash = await hashVisitorIp(clientIp(request));
    const row = await env.VISITORS_DB.prepare("SELECT id FROM visitors WHERE ip_hash = ?")
      .bind(ipHash)
      .first<{ id: number }>();

    if (!row) {
      await env.VISITORS_DB.prepare("INSERT OR IGNORE INTO visitors (ip_hash, nickname) VALUES (?, ?)")
        .bind(ipHash, nickname)
        .run();
    } else {
      await env.VISITORS_DB.prepare("UPDATE visitors SET nickname = ? WHERE ip_hash = ?")
        .bind(nickname, ipHash)
        .run();
    }

    return new Response(JSON.stringify({ nickname }), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return new Response(JSON.stringify({ error: "visitor_unavailable" }), {
      status: 503,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  }
}

async function handlePresenceApi(request: Request, env: Env): Promise<Response> {
  if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
    return new Response("Expected WebSocket", {
      status: 426,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const reqUrl = new URL(request.url);
  let visitorNumber = 0;
  let avatarId = 1;
  let nickname = "";
  try {
    const ipHash = await hashVisitorIp(clientIp(request));
    let row = await env.VISITORS_DB.prepare("SELECT id, avatar_id, nickname FROM visitors WHERE ip_hash = ?")
      .bind(ipHash)
      .first<{ id: number; avatar_id: number | null; nickname: string | null }>();
    if (!row) {
      await env.VISITORS_DB.prepare("INSERT OR IGNORE INTO visitors (ip_hash) VALUES (?)")
        .bind(ipHash)
        .run();
      row = await env.VISITORS_DB.prepare("SELECT id, avatar_id, nickname FROM visitors WHERE ip_hash = ?")
        .bind(ipHash)
        .first<{ id: number; avatar_id: number | null; nickname: string | null }>();
    }
    visitorNumber = Number(row?.id ?? 0);
    const rawAvatar = row?.avatar_id;
    avatarId =
      typeof rawAvatar === "number" && Number.isInteger(rawAvatar) && rawAvatar >= 1 && rawAvatar <= VISITOR_AVATAR_COUNT
        ? rawAvatar
        : visitorNumber > 0
          ? ((visitorNumber - 1) % VISITOR_AVATAR_COUNT) + 1
          : 1;
    nickname = sanitizeNickname(row?.nickname) ?? "";
  } catch {
    return new Response("Presence unavailable", { status: 503 });
  }

  const forwardUrl = new URL(request.url);
  forwardUrl.searchParams.set("visitor", String(visitorNumber));
  forwardUrl.searchParams.set("avatar", String(avatarId));
  if (nickname) forwardUrl.searchParams.set("nickname", nickname);
  const status = reqUrl.searchParams.get("status");
  if (status) forwardUrl.searchParams.set("status", status);

  const stub = env.PRESENCE_ROOM.getByName("site-lobby");
  return stub.fetch(new Request(forwardUrl.toString(), request));
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/visitor") {
      return handleVisitorApi(request, env);
    }

    if (url.pathname === "/api/visitor/avatar") {
      return handleVisitorAvatarApi(request, env);
    }

    if (url.pathname === "/api/visitor/nickname") {
      return handleVisitorNicknameApi(request, env);
    }

    if (url.pathname === "/api/presence") {
      return handlePresenceApi(request, env);
    }

    // Do not 301/302 these URLs anywhere — including www→apex or a trailing slash.
    if (isDownloadPath(url.pathname)) {
      return gone();
    }

    const location = canonicalLocation(url);
    if (location) return Response.redirect(location, 301);

    const response = await env.ASSETS.fetch(request);
    const cacheControl = cachePolicy(url);
    if (!cacheControl || !response.ok) return response;
    const cached = new Response(response.body, response);
    cached.headers.set("Cache-Control", cacheControl);
    return cached;
  },
};
