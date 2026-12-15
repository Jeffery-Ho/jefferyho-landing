// Pulls every page in content/pages.mjs from the public Notion site and stores:
//   content/notion/<id>.json   simplified block tree + page facts
//   public/media/<slug>/NN.(jpg|png|webp|gif)   HD original images (downscaled by width only when > 2400px)
// Usage: NODE_USE_ENV_PROXY=1 node scripts/notion-sync.mjs [slug ...]
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { pages } from "../content/pages.mjs";

const SELF_PATH = fileURLToPath(import.meta.url);
const ROOT = join(dirname(SELF_PATH), "..");
const NOTION = "https://jefferyho.notion.site";
const OUT = join(ROOT, "content", "notion");
const MEDIA = join(ROOT, "public", "media");
const TMP = join(ROOT, ".cache", "notion-images");
const MAX_IMAGE_WIDTH = 2400;
const MAX_ORIGINAL_BYTES = 4 * 1024 * 1024;
const MAX_PNG_BYTES = 6 * 1024 * 1024;

const unwrap = (rec) => rec?.value?.value ?? rec?.value;

async function post(path, body) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(NOTION + path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.ok) return res.json();
    if (attempt >= 3) throw new Error(`${path} ${res.status}: ${(await res.text()).slice(0, 200)}`);
    await new Promise((r) => setTimeout(r, 1000 * attempt));
  }
}

async function loadBlocks(pageId) {
  const blocks = {};
  let cursor = { stack: [] };
  let chunkNumber = 0;
  do {
    const data = await post("/api/v3/loadCachedPageChunkV2", {
      page: { id: pageId }, limit: 500, cursor, chunkNumber, verticalColumns: false,
    });
    for (const [id, rec] of Object.entries(data.recordMap?.block ?? {})) {
      const v = unwrap(rec);
      if (v) blocks[id] = v;
    }
    cursor = data.cursor;
    chunkNumber++;
  } while (cursor?.stack?.length);

  // Fetch any referenced child blocks the chunk API left out.
  for (let round = 0; round < 5; round++) {
    const missing = Object.values(blocks)
      .filter((b) => b.type !== "page" || b.id === pageId)
      .flatMap((b) => b.content ?? [])
      .filter((id) => !blocks[id]);
    if (!missing.length) break;
    const data = await post("/api/v3/syncRecordValuesMain", {
      requests: missing.map((id) => ({ pointer: { table: "block", id }, version: -1 })),
    });
    for (const [id, rec] of Object.entries(data.recordMap?.block ?? {})) {
      const v = unwrap(rec);
      if (v) blocks[id] = v;
    }
  }
  return blocks;
}

function sh(cmd, args) {
  return execFileSync(cmd, args, { stdio: ["ignore", "pipe", "pipe"] }).toString();
}

function imageInfo(file) {
  const out = sh("sips", ["-g", "pixelWidth", "-g", "pixelHeight", "-g", "format", "-g", "hasAlpha", file]);
  return {
    w: Number(/pixelWidth:\s*(\d+)/.exec(out)?.[1] ?? 0),
    h: Number(/pixelHeight:\s*(\d+)/.exec(out)?.[1] ?? 0),
    format: (/format:\s*([A-Za-z0-9_-]+)/.exec(out)?.[1] ?? "").toLowerCase(),
    hasAlpha: /hasAlpha:\s*yes/i.test(out),
  };
}

function imageSize(file) {
  const { w, h } = imageInfo(file);
  return { w, h };
}

function isNotionHostedSource(src) {
  if (src.startsWith("attachment:")) return true;
  return /^https?:\/\//.test(src) && /(amazonaws\.com|notion-static\.com|notion\.so|file\.notion\.com)/i.test(src);
}

async function defaultSignFileUrl(src, blockId) {
  try {
    const data = await post("/api/v3/getSignedFileUrls", {
      urls: [{ url: src, permissionRecord: { table: "block", id: blockId } }],
    });
    const signed = data?.signedUrls?.[0];
    return typeof signed === "string" && signed ? signed : null;
  } catch {
    return null;
  }
}

export async function resolveImageUrls(src, blockId, { signFileUrl = defaultSignFileUrl, notionOrigin = NOTION } = {}) {
  if (!src || typeof src !== "string") return [];
  if (src.startsWith("/")) return [`${notionOrigin}${src}`];
  const proxyUrl = `${notionOrigin}/image/${encodeURIComponent(src)}?table=block&id=${blockId}&cache=v2`;
  if (/^https?:\/\//.test(src) && !isNotionHostedSource(src)) {
    return [src, proxyUrl];
  }
  const signedUrl = await signFileUrl(src, blockId);
  return signedUrl ? [signedUrl, proxyUrl] : [proxyUrl];
}

async function fetchImageBuffer(urls, label) {
  for (const url of urls) {
    for (let attempt = 1; ; attempt++) {
      try {
        const res = await fetch(url);
        if (res.ok) {
          return { buf: Buffer.from(await res.arrayBuffer()), type: (res.headers.get("content-type") || "").toLowerCase() };
        }
        if (attempt >= 2) break;
      } catch (err) {
        if (attempt >= 3) {
          if (url === urls[urls.length - 1]) throw err;
          break;
        }
      }
      await new Promise((r) => setTimeout(r, 1000 * attempt));
    }
  }
  console.warn(`  ! image ${label} download failed`);
  return null;
}

export function saveImageBuffer(buf, type, slug, name, tmpId, { mediaDir = MEDIA, tmpDir = TMP, maxWidth = MAX_IMAGE_WIDTH } = {}) {
  const dir = join(mediaDir, slug);
  mkdirSync(dir, { recursive: true });
  if (type.includes("gif")) {
    const file = join(dir, `${name}.gif`);
    writeFileSync(file, buf);
    return { file: `${slug}/${name}.gif`, ...imageSize(file) };
  }
  mkdirSync(tmpDir, { recursive: true });
  const raw = join(tmpDir, tmpId);
  writeFileSync(raw, buf);
  const info = imageInfo(raw);
  if (info.format === "gif") {
    const file = join(dir, `${name}.gif`);
    writeFileSync(file, buf);
    return { file: `${slug}/${name}.gif`, w: info.w, h: info.h };
  }

  const nativeExt =
    info.format === "png" ? "png" : info.format === "jpeg" ? "jpg" : info.format === "webp" ? "webp" : null;
  if (nativeExt && info.w > 0 && info.w <= maxWidth && buf.length <= MAX_ORIGINAL_BYTES) {
    const file = join(dir, `${name}.${nativeExt}`);
    writeFileSync(file, buf);
    return { file: `${slug}/${name}.${nativeExt}`, w: info.w, h: info.h };
  }

  const resampleArgs = info.w > maxWidth ? ["--resampleWidth", String(maxWidth)] : [];
  if (info.format === "png") {
    const pngFile = join(dir, `${name}.png`);
    sh("sips", [...resampleArgs, "-s", "format", "png", raw, "--out", pngFile]);
    const pngSize = imageSize(pngFile);
    if (info.hasAlpha || existsSync(pngFile)) {
      const { size } = execFileStat(pngFile, buf.length);
      if (info.hasAlpha || size <= MAX_PNG_BYTES) {
        return { file: `${slug}/${name}.png`, ...pngSize };
      }
      rmSync(pngFile, { force: true });
    }
  }

  const jpgFile = join(dir, `${name}.jpg`);
  sh("sips", [...resampleArgs, "-s", "format", "jpeg", "-s", "formatOptions", "88", raw, "--out", jpgFile]);
  return { file: `${slug}/${name}.jpg`, ...imageSize(jpgFile) };
}

function execFileStat(path, fallback) {
  try {
    const out = sh("stat", ["-f", "%z", path]).trim();
    return { size: Number(out) || fallback };
  } catch {
    return { size: fallback };
  }
}

async function downloadImage(block, slug, index) {
  const src = block.properties?.source?.[0]?.[0] || block.format?.display_source;
  if (!src) return null;
  const urls = await resolveImageUrls(src, block.id);
  const fetched = await fetchImageBuffer(urls, block.id);
  if (!fetched) return null;
  return saveImageBuffer(fetched.buf, fetched.type, slug, String(index).padStart(2, "0"), block.id);
}

async function downloadCover(root, slug) {
  const src = root.format?.page_cover;
  if (!src || typeof src !== "string") return undefined;
  const urls = await resolveImageUrls(src, root.id);
  const fetched = await fetchImageBuffer(urls, `${root.id}:cover`);
  if (!fetched) return undefined;
  return saveImageBuffer(fetched.buf, fetched.type, slug, "cover", `${root.id}-cover`);
}

// Simplified node: { t: type, r?: rich text, c?: children, ...type specific }
async function convert(blocks, ids, ctx) {
  const out = [];
  for (const id of ids ?? []) {
    const b = blocks[id];
    if (!b || b.alive === false) continue;
    const p = b.properties ?? {};
    const f = b.format ?? {};
    const node = { t: b.type, id: b.id };
    if (p.title) node.r = p.title;
    if (f.block_color) node.color = f.block_color;
    switch (b.type) {
      case "image": {
        const img = await downloadImage(b, ctx.slug, ++ctx.images);
        if (!img) continue;
        Object.assign(node, img, { caption: p.caption });
        break;
      }
      case "callout":
        node.icon = f.page_icon && !f.page_icon.startsWith("http") ? f.page_icon : undefined;
        break;
      case "bookmark":
        Object.assign(node, { href: p.link?.[0]?.[0], title: p.title?.[0]?.[0], desc: p.description?.[0]?.[0] });
        delete node.r;
        break;
      case "embed":
      case "video":
      case "file":
      case "pdf":
        node.href = p.source?.[0]?.[0] || f.display_source;
        node.caption = p.caption;
        break;
      case "to_do":
        node.checked = p.checked?.[0]?.[0] === "Yes";
        break;
      case "code":
        node.lang = p.language?.[0]?.[0];
        break;
      case "column":
        node.ratio = f.column_ratio;
        break;
      case "table":
        node.header = !!f.table_block_column_header;
        node.cols = f.table_block_column_order ?? [];
        break;
      case "table_row":
        node.cells = p;
        delete node.r;
        break;
      case "page":
      case "link_to_page":
      case "alias":
      case "collection_view":
      case "collection_view_page":
        node.ref = b.type === "alias" ? f.alias_pointer?.id : b.type === "link_to_page" ? p.page?.[0]?.[0] ?? b.id : b.id;
        node.title = p.title ? p.title.map((s) => s[0]).join("") : undefined;
        out.push(node);
        continue; // never descend into other pages
    }
    if (b.content?.length && b.type !== "page") node.c = await convert(blocks, b.content, ctx);
    out.push(node);
  }
  return out;
}

async function main() {
  const only = process.argv.slice(2);
  const syncable = pages.filter((p) => !p.externalOnly);
  const targets = only.length ? syncable.filter((p) => only.includes(p.slug)) : syncable;

  const report = [];
  for (const page of targets) {
    process.stdout.write(`${page.slug} ... `);
    const blocks = await loadBlocks(page.id);
    const root = blocks[page.id];
    if (!root) throw new Error(`page ${page.id} not found`);
    rmSync(join(MEDIA, page.slug), { recursive: true, force: true });
    const cover = await downloadCover(root, page.slug);
    const ctx = { slug: page.slug, images: 0 };
    const body = await convert(blocks, root.content, ctx);
    const titles = Object.fromEntries(
      Object.values(blocks).filter((b) => b.type === "page" && b.properties?.title).map((b) => [b.id, b.properties.title.map((s) => s[0]).join("")])
    );
    const data = {
      id: page.id,
      title: (root.properties?.title ?? []).map((s) => s[0]).join(""),
      icon: root.format?.page_icon && !root.format.page_icon.startsWith("http") ? root.format.page_icon : undefined,
      ...(cover ? { cover } : {}),
      created: new Date(root.created_time).toISOString(),
      edited: new Date(root.last_edited_time).toISOString(),
      titles,
      body,
    };
    mkdirSync(OUT, { recursive: true });
    writeFileSync(join(OUT, `${page.id}.json`), JSON.stringify(data, null, 1) + "\n");
    const types = {};
    (function walk(ns) { for (const n of ns) { types[n.t] = (types[n.t] ?? 0) + 1; if (n.c) walk(n.c); } })(body);
    report.push({ slug: page.slug, images: ctx.images, types });
    console.log(`${ctx.images} images, ${Object.entries(types).map(([k, v]) => `${k}:${v}`).join(" ")}`);
  }

  if (!existsSync(join(ROOT, ".cache"))) mkdirSync(join(ROOT, ".cache"));
  writeFileSync(join(ROOT, ".cache", "notion-sync-report.json"), JSON.stringify(report, null, 1));
}

if (process.argv[1] && resolve(process.argv[1]) === SELF_PATH) {
  await main();
}
