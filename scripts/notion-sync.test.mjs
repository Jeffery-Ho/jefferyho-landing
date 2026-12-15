import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { resolveImageUrls, saveImageBuffer } from "./notion-sync.mjs";

test("resolveImageUrls prioritizes signed original URL for Notion attachments and S3 files", async () => {
  const calls = [];
  const signFileUrl = async (src, blockId) => {
    calls.push([src, blockId]);
    return `https://file.notion.com/f/f/signed?id=${blockId}`;
  };

  const attUrls = await resolveImageUrls("attachment:abc:image.png", "block-1", {
    signFileUrl,
    notionOrigin: "https://jefferyho.notion.site",
  });
  assert.deepEqual(attUrls, [
    "https://file.notion.com/f/f/signed?id=block-1",
    "https://jefferyho.notion.site/image/attachment%3Aabc%3Aimage.png?table=block&id=block-1&cache=v2",
  ]);

  const s3Urls = await resolveImageUrls(
    "https://s3-us-west-2.amazonaws.com/secure.notion-static.com/abc/photo.jpg",
    "block-2",
    { signFileUrl, notionOrigin: "https://jefferyho.notion.site" },
  );
  assert.equal(s3Urls[0], "https://file.notion.com/f/f/signed?id=block-2");
  assert.match(s3Urls[1], /\/image\/https%3A%2F%2Fs3-us-west-2\.amazonaws\.com/);
  assert.equal(calls.length, 2);
});

test("resolveImageUrls keeps external URLs directly and falls back when signing returns null", async () => {
  const extUrls = await resolveImageUrls("https://jefferyho.com/covers/home-cover.jpg?v=1", "root-1", {
    signFileUrl: async () => {
      throw new Error("should not sign external URLs");
    },
    notionOrigin: "https://jefferyho.notion.site",
  });
  assert.equal(extUrls[0], "https://jefferyho.com/covers/home-cover.jpg?v=1");
  assert.match(extUrls[1], /\/image\/https%3A%2F%2Fjefferyho\.com/);

  const fallbackUrls = await resolveImageUrls("attachment:abc:image.png", "block-3", {
    signFileUrl: async () => null,
    notionOrigin: "https://jefferyho.notion.site",
  });
  assert.deepEqual(fallbackUrls, [
    "https://jefferyho.notion.site/image/attachment%3Aabc%3Aimage.png?table=block&id=block-3&cache=v2",
  ]);
});

test("saveImageBuffer preserves HD tall PNG screenshots without height-clamping or JPEG conversion", () => {
  const dir = mkdtempSync(join(tmpdir(), "notion-sync-test-"));
  try {
    const mediaDir = join(dir, "media");
    const tmpDir = join(dir, "tmp");
    const sampleSrc = join(process.cwd(), "public", "favicon.png");
    const tallPng = join(dir, "tall.png");
    execFileSync("sips", ["-z", "3200", "720", "-s", "format", "png", sampleSrc, "--out", tallPng]);
    const buf = readFileSync(tallPng);

    const saved = saveImageBuffer(buf, "image/png", "summary", "02", "tall-id", {
      mediaDir,
      tmpDir,
      maxWidth: 2400,
    });
    assert.equal(saved.file, "summary/02.png");
    assert.equal(saved.w, 720);
    assert.equal(saved.h, 3200);
    assert.deepEqual(readFileSync(join(mediaDir, saved.file)), buf);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("saveImageBuffer downscales only width when image exceeds maxWidth and never upscales smaller JPEGs", () => {
  const dir = mkdtempSync(join(tmpdir(), "notion-sync-test-"));
  try {
    const mediaDir = join(dir, "media");
    const tmpDir = join(dir, "tmp");
    const sampleSrc = join(process.cwd(), "public", "favicon.png");

    const smallJpg = join(dir, "small.jpg");
    execFileSync("sips", ["-z", "1024", "768", "-s", "format", "jpeg", sampleSrc, "--out", smallJpg]);
    const smallBuf = readFileSync(smallJpg);
    const savedSmall = saveImageBuffer(smallBuf, "image/jpeg", "summary", "03", "small-id", {
      mediaDir,
      tmpDir,
      maxWidth: 2400,
    });
    assert.equal(savedSmall.file, "summary/03.jpg");
    assert.equal(savedSmall.w, 768);
    assert.equal(savedSmall.h, 1024);
    assert.deepEqual(readFileSync(join(mediaDir, savedSmall.file)), smallBuf);

    const wideJpg = join(dir, "wide.jpg");
    execFileSync("sips", ["-z", "2000", "3000", "-s", "format", "jpeg", sampleSrc, "--out", wideJpg]);
    const wideBuf = readFileSync(wideJpg);
    const savedWide = saveImageBuffer(wideBuf, "image/jpeg", "summary", "04", "wide-id", {
      mediaDir,
      tmpDir,
      maxWidth: 2400,
    });
    assert.equal(savedWide.file, "summary/04.jpg");
    assert.equal(savedWide.w, 2400);
    assert.equal(savedWide.h, 1600);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
