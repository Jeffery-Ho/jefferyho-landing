// Serves https://jefferyho.com/* (and www). Notion system download pages are not Jeffery's:
// this Worker returns 410 Gone and never fetch(request)s them (that can loop if routes change).
import { hexFromNotionPath, notionHexToPath } from "./legacy-redirects";

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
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

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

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
