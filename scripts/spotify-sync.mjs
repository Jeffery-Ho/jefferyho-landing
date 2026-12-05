// Syncs Spotify top artists (with their albums and user's top tracks) and top albums
// into content/spotify.json, and caches cover/avatar thumbnails in public/media/spotify/.
// Reads OAuth credentials from ~/.mcp/spotify-mcp-server/spotify-config.json.
// Usage: node scripts/spotify-sync.mjs
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CONFIG_PATH = process.env.SPOTIFY_CONFIG_PATH || join(homedir(), ".mcp", "spotify-mcp-server", "spotify-config.json");
const OUT_JSON = join(ROOT, "content", "spotify.json");
const COVER_DIR = join(ROOT, "public", "media", "spotify");
const MAX_TOP_ARTISTS = 12;
const MAX_TOP_ALBUMS = 18;
const MAX_ARTIST_ALBUMS = 10;
const EXCLUDED_ARTIST_IDS = new Set([
  "1MNhL3vOZZu1179Z031OF5", // susumu.
  "4I7F7bTQ9tBnRI2razDP9B", // メガテラ・ゼロ
  "7KSbqXHO0xzNQhzaIWILIo", // 音田 雅則
]);
const EXCLUDED_ALBUM_IDS = new Set([
  "6GzwsJa5isu6JCSy8NTCNw", // スカー (Tatsuya Kitani)
  "7lUN85inPYtrXRud9OjYNR", // オノガミ (メガテラ・ゼロ)
  "5YuOGMU5bHqfBPLbnDHhrH", // 飛ぶ時 / 飛ぼうよ (Vaundy, yama)
  "1wzQdcHzHx4nIF2HsvWfCa", // back shot (音田 雅則)
]);

if (!existsSync(CONFIG_PATH)) {
  throw new Error(`Spotify config not found at ${CONFIG_PATH}. Run spotify-mcp-server auth first.`);
}

let cfg = JSON.parse(readFileSync(CONFIG_PATH, "utf8"));

async function ensureToken() {
  const now = Date.now();
  if (cfg.accessToken && cfg.expiresAt && now < cfg.expiresAt - 60_000) {
    return cfg.accessToken;
  }
  if (!cfg.refreshToken) {
    throw new Error("No refreshToken in spotify-config.json; re-run spotify-mcp-server auth.");
  }
  const basic = Buffer.from(`${cfg.clientId}:${cfg.clientSecret}`).toString("base64");
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: cfg.refreshToken,
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(`Spotify token refresh failed (${res.status}): ${JSON.stringify(data)}`);
  }
  cfg.accessToken = data.access_token;
  if (data.refresh_token) cfg.refreshToken = data.refresh_token;
  cfg.expiresAt = Date.now() + (data.expires_in || 3600) * 1000;
  writeFileSync(CONFIG_PATH, `${JSON.stringify(cfg, null, 2)}\n`);
  return cfg.accessToken;
}

async function spotifyGet(url) {
  const token = await ensureToken();
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Spotify API ${res.status} for ${url}: ${body}`);
  }
  return res.json();
}

function pickImage(images, preferSmall = false) {
  if (!Array.isArray(images) || !images.length) return null;
  if (preferSmall) {
    const small = images.find((img) => img.width && img.width >= 150 && img.width <= 320);
    return (small || images[images.length - 1] || images[0]).url;
  }
  const medium = images.find((img) => img.width && img.width >= 240 && img.width <= 400);
  return (medium || images[0]).url;
}

const downloadedCache = new Map();
async function downloadImage(prefix, id, url) {
  if (!url) return null;
  const key = `${prefix}-${id}`;
  if (downloadedCache.has(key)) return downloadedCache.get(key);
  mkdirSync(COVER_DIR, { recursive: true });
  const res = await fetch(url);
  if (!res.ok) return null;
  const buf = Buffer.from(await res.arrayBuffer());
  const ct = res.headers.get("content-type") || "";
  const ext = ct.includes("png") ? "png" : ct.includes("webp") ? "webp" : "jpg";
  const file = `${key}.${ext}`;
  writeFileSync(join(COVER_DIR, file), buf);
  const rel = `media/spotify/${file}`;
  downloadedCache.set(key, rel);
  return rel;
}

async function fetchArtistAlbums(artistId) {
  const data = await spotifyGet(
    `https://api.spotify.com/v1/artists/${encodeURIComponent(artistId)}/albums?include_groups=album,single&limit=10`
  );
  const seen = new Set();
  const picked = [];
  // Prefer full albums first, then singles, preserving release order within each.
  const sorted = [...(data.items || [])].sort((a, b) => {
    const aAlbum = a.album_type === "album" ? 0 : 1;
    const bAlbum = b.album_type === "album" ? 0 : 1;
    if (aAlbum !== bAlbum) return aAlbum - bAlbum;
    return String(b.release_date || "").localeCompare(String(a.release_date || ""));
  });
  for (const al of sorted) {
    if (!al || !al.id || !al.name) continue;
    const norm = al.name.trim().toLowerCase();
    if (seen.has(norm)) continue;
    seen.add(norm);
    const cover = await downloadImage("album", al.id, pickImage(al.images, true));
    picked.push({
      id: al.id,
      name: al.name,
      year: (al.release_date || "").slice(0, 4),
      albumType: al.album_type || "album",
      totalTracks: al.total_tracks || 0,
      cover,
      url: al.external_urls?.spotify || `https://open.spotify.com/album/${al.id}`,
    });
    if (picked.length >= MAX_ARTIST_ALBUMS) break;
  }
  return picked;
}

const previewCache = new Map();
async function resolvePreviewUrl(track) {
  if (track.preview_url) return track.preview_url;
  if (previewCache.has(track.id)) return previewCache.get(track.id);
  const title = String(track.name || "").trim();
  const primaryArtist = (track.artists && track.artists[0]?.name) || "";
  const queries = [
    [`${title} ${primaryArtist}`, "JP"],
    [`${title} ${primaryArtist}`, "HK"],
    [`${title} ${primaryArtist}`, "US"],
    [title, "HK"],
    [title, "JP"],
  ];
  for (const [term, country] of queries) {
    if (!term.trim()) continue;
    try {
      const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&country=${country}&entity=song&limit=1`;
      const res = await fetch(url);
      if (!res.ok) continue;
      const json = await res.json();
      const hit = json.results && json.results[0];
      if (hit && hit.previewUrl) {
        previewCache.set(track.id, hit.previewUrl);
        return hit.previewUrl;
      }
    } catch {
      // ignore transient lookup failures
    }
  }
  previewCache.set(track.id, "");
  return "";
}

async function fetchTopTracksRaw() {
  const data = await spotifyGet("https://api.spotify.com/v1/me/top/tracks?time_range=medium_term&limit=50");
  return data.items || [];
}

async function fetchTopArtists(topTracksRaw) {
  const fetchLimit = Math.min(50, MAX_TOP_ARTISTS + EXCLUDED_ARTIST_IDS.size + 10);
  const data = await spotifyGet(`https://api.spotify.com/v1/me/top/artists?time_range=medium_term&limit=${fetchLimit}`);
  const picked = (data.items || []).filter((a) => a && !EXCLUDED_ARTIST_IDS.has(a.id)).slice(0, MAX_TOP_ARTISTS);
  const out = [];
  for (const a of picked) {
    const cover = await downloadImage("artist", a.id, pickImage(a.images));
    let albums = [];
    try {
      albums = await fetchArtistAlbums(a.id);
    } catch (err) {
      console.warn(`Warning: failed to fetch albums for "${a.name}": ${err.message}`);
    }
    const rawArtistTracks = topTracksRaw
      .filter((t) => Array.isArray(t.artists) && t.artists.some((ar) => ar.id === a.id))
      .slice(0, 8);
    const myTracks = [];
    for (const t of rawArtistTracks) {
      const previewUrl = await resolvePreviewUrl(t);
      const trackCover = t.album?.id ? await downloadImage("album", t.album.id, pickImage(t.album.images, true)) : cover;
      myTracks.push({
        id: t.id,
        name: t.name,
        artists: (t.artists || []).map((x) => x.name).filter(Boolean).join(", ") || a.name,
        album: t.album?.name || "",
        cover: trackCover || cover,
        durationMs: t.duration_ms || 0,
        url: t.external_urls?.spotify || "",
        previewUrl,
      });
    }
    out.push({
      id: a.id,
      name: a.name,
      genres: (a.genres || []).slice(0, 3),
      cover,
      url: a.external_urls?.spotify || `https://open.spotify.com/artist/${a.id}`,
      albums,
      myTracks,
    });
  }
  return out;
}

async function buildTopAlbums(topTracksRaw) {
  const map = new Map();
  let rank = 0;
  for (const t of topTracksRaw) {
    rank++;
    const al = t.album;
    if (!al || !al.id || EXCLUDED_ALBUM_IDS.has(al.id)) continue;
    if (Array.isArray(al.artists) && al.artists.some((ar) => EXCLUDED_ARTIST_IDS.has(ar.id))) continue;
    let entry = map.get(al.id);
    if (!entry) {
      entry = {
        id: al.id,
        name: al.name,
        artists: (al.artists || []).map((x) => x.name).filter(Boolean).join(", "),
        year: (al.release_date || "").slice(0, 4),
        albumType: al.album_type || "album",
        totalTracks: al.total_tracks || 0,
        imageUrl: pickImage(al.images),
        url: al.external_urls?.spotify || `https://open.spotify.com/album/${al.id}`,
        bestRank: rank,
        tracks: [],
      };
      map.set(al.id, entry);
    }
    entry.tracks.push({
      id: t.id,
      name: t.name,
      artists: (t.artists || []).map((x) => x.name).filter(Boolean).join(", "),
      durationMs: t.duration_ms || 0,
      url: t.external_urls?.spotify || "",
      _raw: t,
    });
  }
  const sorted = [...map.values()]
    .sort((a, b) => b.tracks.length - a.tracks.length || a.bestRank - b.bestRank)
    .slice(0, MAX_TOP_ALBUMS);

  const out = [];
  for (const al of sorted) {
    const cover = await downloadImage("album", al.id, al.imageUrl);
    const tracks = [];
    for (const tr of al.tracks) {
      const previewUrl = await resolvePreviewUrl(tr._raw);
      tracks.push({
        id: tr.id,
        name: tr.name,
        artists: tr.artists,
        cover,
        durationMs: tr.durationMs,
        url: tr.url,
        previewUrl,
      });
    }
    out.push({
      id: al.id,
      name: al.name,
      artists: al.artists,
      year: al.year,
      albumType: al.albumType,
      totalTracks: al.totalTracks,
      cover,
      url: al.url,
      tracks,
    });
  }
  return out;
}

async function main() {
  const me = await spotifyGet("https://api.spotify.com/v1/me");
  const topTracksRaw = await fetchTopTracksRaw();
  const topArtists = await fetchTopArtists(topTracksRaw);
  const topAlbums = await buildTopAlbums(topTracksRaw);

  const payload = {
    syncedAt: new Date().toISOString(),
    timeRange: "medium_term",
    profile: {
      id: me.id,
      name: me.display_name || me.id,
      url: me.external_urls?.spotify || `https://open.spotify.com/user/${me.id}`,
    },
    topArtists,
    topAlbums,
  };

  writeFileSync(OUT_JSON, `${JSON.stringify(payload, null, 2)}\n`);
  const totalArtistAlbums = topArtists.reduce((sum, a) => sum + a.albums.length, 0);
  console.log(
    `Synced ${topArtists.length} top artists (${totalArtistAlbums} artist albums), ${topAlbums.length} top albums -> content/spotify.json`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
