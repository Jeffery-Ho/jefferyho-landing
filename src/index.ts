// Serves https://jefferyho.com/* (and www). Notion system download pages are not Jeffery's:
// this Worker returns 410 Gone and never fetch(request)s them (that can loop if routes change).
import { hexFromNotionPath, notionHexToPath } from "./legacy-redirects";
export { PresenceRoom } from "./presence";

interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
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
  VISITOR_COOKIE_SECRET?: string;
  OWNER_KEY?: string;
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
const VISITOR_COOKIE_NAME = "jh_vid";
const OWNER_COOKIE_NAME = "jh_owner";
const VISITOR_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;
const DEFAULT_COOKIE_SECRET = "jefferyho-visitor-token-v1:714e00cb-facc-4055-a0d1-4c114c08598a";

interface VisitorRow {
  id: number;
  avatar_id: number | null;
  nickname: string | null;
}

function sanitizeNickname(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const cleaned = value.replace(/\s+/g, " ").trim();
  if (!cleaned) return null;
  return Array.from(cleaned).slice(0, VISITOR_NICKNAME_MAX).join("");
}

function getCookie(request: Request, name: string): string | null {
  const header = request.headers.get("Cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    if (part.slice(0, idx).trim() === name) {
      return part.slice(idx + 1).trim();
    }
  }
  return null;
}

async function importCookieKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

function toHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

function fromHex(hex: string): Uint8Array | null {
  if (!/^[0-9a-f]{64}$/i.test(hex)) return null;
  const out = new Uint8Array(32);
  for (let i = 0; i < 32; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

async function signVisitorToken(visitorId: number, env: Env): Promise<string> {
  const key = await importCookieKey(env.VISITOR_COOKIE_SECRET || DEFAULT_COOKIE_SECRET);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`v1:${visitorId}`));
  return `${visitorId}.${toHex(sig)}`;
}

async function verifyVisitorToken(token: string | null, env: Env): Promise<number | null> {
  if (!token) return null;
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const idStr = token.slice(0, dot);
  const sigHex = token.slice(dot + 1);
  if (!/^\d+$/.test(idStr)) return null;
  const id = Number(idStr);
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  const sigBytes = fromHex(sigHex);
  if (!sigBytes) return null;
  const key = await importCookieKey(env.VISITOR_COOKIE_SECRET || DEFAULT_COOKIE_SECRET);
  const ok = await crypto.subtle.verify("HMAC", key, sigBytes, new TextEncoder().encode(`v1:${id}`));
  return ok ? id : null;
}

function buildVisitorCookie(token: string, request: Request): string {
  const isHttps = new URL(request.url).protocol === "https:";
  const secure = isHttps ? "; Secure" : "";
  return `${VISITOR_COOKIE_NAME}=${token}; Path=/; Max-Age=${VISITOR_COOKIE_MAX_AGE}; HttpOnly; SameSite=Lax${secure}`;
}

function isLocalDev(request: Request, env: Env): boolean {
  const u = new URL(request.url);
  if (u.hostname === "localhost" || u.hostname === "127.0.0.1") return true;
  return u.protocol === "http:" && !env.OWNER_KEY;
}

async function signOwnerToken(env: Env): Promise<string> {
  const secret = env.OWNER_KEY || env.VISITOR_COOKIE_SECRET || DEFAULT_COOKIE_SECRET;
  const key = await importCookieKey(secret);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode("jh-owner-v1"));
  return toHex(sig);
}

async function isOwnerRequest(request: Request, env: Env): Promise<boolean> {
  if (isLocalDev(request, env)) return true;
  if (!env.OWNER_KEY) return false;
  const token = getCookie(request, OWNER_COOKIE_NAME);
  if (!token) return false;
  const sigBytes = fromHex(token);
  if (!sigBytes) return false;
  const key = await importCookieKey(env.OWNER_KEY);
  return crypto.subtle.verify("HMAC", key, sigBytes, new TextEncoder().encode("jh-owner-v1"));
}

function buildOwnerCookie(token: string, request: Request): string {
  const isHttps = new URL(request.url).protocol === "https:";
  const secure = isHttps ? "; Secure" : "";
  return `${OWNER_COOKIE_NAME}=${token}; Path=/; Max-Age=${VISITOR_COOKIE_MAX_AGE}; HttpOnly; SameSite=Lax${secure}`;
}

function constantTimeEqual(a: string, b: string): boolean {
  const ab = new TextEncoder().encode(a);
  const bb = new TextEncoder().encode(b);
  if (ab.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i++) diff |= ab[i] ^ bb[i];
  return diff === 0;
}

async function resolveVisitor(
  request: Request,
  env: Env
): Promise<{ row: VisitorRow; setCookie: string | null }> {
  const rawToken = getCookie(request, VISITOR_COOKIE_NAME);
  const tokenId = await verifyVisitorToken(rawToken, env);

  if (tokenId !== null) {
    const byId = await env.VISITORS_DB.prepare("SELECT id, avatar_id, nickname FROM visitors WHERE id = ?")
      .bind(tokenId)
      .first<VisitorRow>();
    if (byId) {
      return { row: byId, setCookie: null };
    }
  }

  const ipHash = await hashVisitorIp(clientIp(request));
  let row = await env.VISITORS_DB.prepare("SELECT id, avatar_id, nickname FROM visitors WHERE ip_hash = ?")
    .bind(ipHash)
    .first<VisitorRow>();

  if (!row) {
    await env.VISITORS_DB.prepare("INSERT OR IGNORE INTO visitors (ip_hash) VALUES (?)")
      .bind(ipHash)
      .run();
    row = await env.VISITORS_DB.prepare("SELECT id, avatar_id, nickname FROM visitors WHERE ip_hash = ?")
      .bind(ipHash)
      .first<VisitorRow>();
  }

  if (!row) {
    throw new Error("Failed to resolve visitor");
  }

  const token = await signVisitorToken(row.id, env);
  return { row, setCookie: buildVisitorCookie(token, request) };
}

type RecentRange = "today" | "7d" | "30d" | "all";

function parseRecentRange(raw: string | null): RecentRange {
  if (raw === "today" || raw === "7d" || raw === "30d") return raw;
  return "all";
}

function sinceIsoForRange(range: RecentRange): string | null {
  if (range === "all") return null;
  const now = Date.now();
  if (range === "7d") return new Date(now - 7 * 86_400_000).toISOString();
  if (range === "30d") return new Date(now - 30 * 86_400_000).toISOString();
  // "today": start of current day in Asia/Shanghai (UTC+8)
  const offsetMs = 8 * 3_600_000;
  const shNow = new Date(now + offsetMs);
  const shStartUtcMs = Date.UTC(shNow.getUTCFullYear(), shNow.getUTCMonth(), shNow.getUTCDate()) - offsetMs;
  return new Date(shStartUtcMs).toISOString();
}

function mapRecentRows(
  rows: Array<{
    id?: number;
    avatar_id?: number | null;
    nickname?: string | null;
    last_seen_at?: string | null;
  }>
) {
  return rows
    .map((r) => {
      const id = Number(r.id ?? 0);
      if (!id) return null;
      const av =
        typeof r.avatar_id === "number" &&
        Number.isInteger(r.avatar_id) &&
        r.avatar_id >= 1 &&
        r.avatar_id <= VISITOR_AVATAR_COUNT
          ? r.avatar_id
          : ((id - 1) % VISITOR_AVATAR_COUNT) + 1;
      return {
        visitorNumber: id,
        avatarId: av,
        nickname: sanitizeNickname(r.nickname),
        lastSeenAt: typeof r.last_seen_at === "string" ? r.last_seen_at : null,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);
}

async function handleRecentVisitorsApi(request: Request, env: Env): Promise<Response> {
  if (request.method !== "GET") {
    return new Response("Method Not Allowed", {
      status: 405,
      headers: { Allow: "GET", "Cache-Control": "no-store" },
    });
  }

  if (!(await isOwnerRequest(request, env))) {
    return new Response(JSON.stringify({ error: "forbidden" }), {
      status: 403,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
    });
  }

  try {
    const url = new URL(request.url);
    const range = parseRecentRange(url.searchParams.get("range"));
    const sinceIso = sinceIsoForRange(range);
    const { row, setCookie } = await resolveVisitor(request, env);
    const selfId = Number(row.id);

    const [countRes, listRes] = sinceIso
      ? await env.VISITORS_DB.batch<{
          total?: number;
          id?: number;
          avatar_id?: number | null;
          nickname?: string | null;
          last_seen_at?: string | null;
        }>([
          env.VISITORS_DB.prepare(
            "SELECT COUNT(*) AS total FROM visitors WHERE id != ? AND COALESCE(last_seen_at, first_seen_at) >= ?"
          ).bind(selfId, sinceIso),
          env.VISITORS_DB.prepare(
            "SELECT id, avatar_id, nickname, COALESCE(last_seen_at, first_seen_at) AS last_seen_at FROM visitors WHERE id != ? AND COALESCE(last_seen_at, first_seen_at) >= ? ORDER BY COALESCE(last_seen_at, first_seen_at) DESC, id DESC LIMIT 50"
          ).bind(selfId, sinceIso),
        ])
      : await env.VISITORS_DB.batch<{
          total?: number;
          id?: number;
          avatar_id?: number | null;
          nickname?: string | null;
          last_seen_at?: string | null;
        }>([
          env.VISITORS_DB.prepare("SELECT COUNT(*) AS total FROM visitors WHERE id != ?").bind(selfId),
          env.VISITORS_DB.prepare(
            "SELECT id, avatar_id, nickname, COALESCE(last_seen_at, first_seen_at) AS last_seen_at FROM visitors WHERE id != ? ORDER BY COALESCE(last_seen_at, first_seen_at) DESC, id DESC LIMIT 50"
          ).bind(selfId),
        ]);

    const totalCount = Number(countRes?.results?.[0]?.total ?? 0);
    const visitors = mapRecentRows(listRes?.results ?? []);

    const headers: Record<string, string> = {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    };
    if (setCookie) headers["Set-Cookie"] = setCookie;

    return new Response(JSON.stringify({ range, totalCount, visitors }), {
      status: 200,
      headers,
    });
  } catch {
    return new Response(JSON.stringify({ error: "visitor_unavailable" }), {
      status: 503,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
}

async function handleVisitorApi(request: Request, env: Env): Promise<Response> {
  if (request.method !== "GET") {
    return new Response("Method Not Allowed", {
      status: 405,
      headers: { Allow: "GET", "Cache-Control": "no-store" },
    });
  }

  try {
    const { row, setCookie } = await resolveVisitor(request, env);
    const visitorNumber = Number(row.id);
    const isOwner = await isOwnerRequest(request, env);

    const statements: D1PreparedStatement[] = [
      env.VISITORS_DB.prepare(
        "UPDATE visitors SET last_seen_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?"
      ).bind(visitorNumber),
      env.VISITORS_DB.prepare("SELECT COUNT(*) AS total FROM visitors"),
    ];
    if (isOwner) {
      statements.push(
        env.VISITORS_DB.prepare(
          "SELECT id, avatar_id, nickname, COALESCE(last_seen_at, first_seen_at) AS last_seen_at FROM visitors WHERE id != ? ORDER BY COALESCE(last_seen_at, first_seen_at) DESC, id DESC LIMIT 50"
        ).bind(visitorNumber)
      );
    }

    const batchRes = await env.VISITORS_DB.batch<{
      total?: number;
      id?: number;
      avatar_id?: number | null;
      nickname?: string | null;
      last_seen_at?: string | null;
    }>(statements);

    const totalVisitors = Number(batchRes[1]?.results?.[0]?.total ?? visitorNumber);
    const rawAvatar = row.avatar_id;
    const avatarId =
      typeof rawAvatar === "number" && Number.isInteger(rawAvatar) && rawAvatar >= 1 && rawAvatar <= VISITOR_AVATAR_COUNT
        ? rawAvatar
        : null;
    const nickname = sanitizeNickname(row.nickname);

    const headers: Record<string, string> = {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    };
    if (setCookie) headers["Set-Cookie"] = setCookie;

    const payload: Record<string, unknown> = {
      visitorNumber,
      totalVisitors,
      avatarId,
      nickname,
      isOwner,
    };
    if (isOwner) {
      payload.recentVisitors = mapRecentRows(batchRes[2]?.results ?? []);
      payload.recentTotalCount = Math.max(0, totalVisitors - 1);
    }

    return new Response(JSON.stringify(payload), {
      status: 200,
      headers,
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
    const { row, setCookie } = await resolveVisitor(request, env);
    await env.VISITORS_DB.prepare("UPDATE visitors SET avatar_id = ? WHERE id = ?")
      .bind(avatarId, row.id)
      .run();

    const headers: Record<string, string> = {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    };
    if (setCookie) headers["Set-Cookie"] = setCookie;

    return new Response(JSON.stringify({ avatarId }), {
      status: 200,
      headers,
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
    const { row, setCookie } = await resolveVisitor(request, env);
    await env.VISITORS_DB.prepare("UPDATE visitors SET nickname = ? WHERE id = ?")
      .bind(nickname, row.id)
      .run();

    const headers: Record<string, string> = {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    };
    if (setCookie) headers["Set-Cookie"] = setCookie;

    return new Response(JSON.stringify({ nickname }), {
      status: 200,
      headers,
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
    const { row } = await resolveVisitor(request, env);
    visitorNumber = Number(row.id);
    const rawAvatar = row.avatar_id;
    avatarId =
      typeof rawAvatar === "number" && Number.isInteger(rawAvatar) && rawAvatar >= 1 && rawAvatar <= VISITOR_AVATAR_COUNT
        ? rawAvatar
        : visitorNumber > 0
          ? ((visitorNumber - 1) % VISITOR_AVATAR_COUNT) + 1
          : 1;
    nickname = sanitizeNickname(row.nickname) ?? "";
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

    if (url.pathname === "/api/visitors/recent") {
      return handleRecentVisitorsApi(request, env);
    }

    if (url.pathname === "/api/owner") {
      const key = url.searchParams.get("key") || "";
      if (!env.OWNER_KEY || !key || !constantTimeEqual(key, env.OWNER_KEY)) {
        return new Response("Not Found", { status: 404, headers: { "Cache-Control": "no-store" } });
      }
      const token = await signOwnerToken(env);
      return new Response(null, {
        status: 302,
        headers: {
          Location: "/",
          "Set-Cookie": buildOwnerCookie(token, request),
          "Cache-Control": "no-store",
        },
      });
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
    const out = new Response(response.body, response);
    out.headers.set("X-Content-Type-Options", "nosniff");
    out.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
    const cacheControl = cachePolicy(url);
    if (cacheControl && response.ok) {
      out.headers.set("Cache-Control", cacheControl);
    }
    return out;
  },
};
