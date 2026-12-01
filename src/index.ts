// Serves only https://jefferyho.com/v2* — every other path stays on the Notion site (notion2 Worker).
interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

const CANONICAL_HOST = "jefferyho.com";

// HTML keeps the default (always revalidate) so edits show up immediately.
function cachePolicy(url: URL): string | null {
  // site.css / site.js are referenced with a content-hash ?v= by the build.
  if (url.pathname.startsWith("/v2/assets/") && url.searchParams.has("v")) {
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
