import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pagePath, pages, ventures } from "../content/pages.mjs";

const PUBLIC_DIR = join(process.cwd(), "public");

function collectHtmlFiles(dir, acc = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) collectHtmlFiles(full, acc);
    else if (entry.isFile() && entry.name === "index.html") acc.push(full);
  }
  return acc.sort();
}

const unesc = (s) =>
  String(s ?? "")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

test("every rendered page and venture defines explicit bilingual { zh, en } GEO summaries", () => {
  const rendered = pages.filter((p) => !p.alias);
  assert.equal(rendered.length, 34);
  for (const item of [...rendered, ...ventures]) {
    assert.equal(typeof item.summary, "object", `${item.slug} summary should be an object`);
    assert.ok(item.summary?.zh && item.summary.zh.trim().length >= 16, `${item.slug} missing zh summary`);
    assert.ok(item.summary?.en && item.summary.en.trim().length >= 24, `${item.slug} missing en summary`);
    assert.ok(!item.summary.zh.endsWith("…"), `${item.slug} zh summary should not be truncated`);
  }
});

test("all 50 built shareable pages carry consistent GEO meta/OG/Twitter/JSON-LD/share descriptions", () => {
  const files = collectHtmlFiles(PUBLIC_DIR);
  assert.equal(files.length, 50);

  for (const file of files) {
    const rel = file.slice(PUBLIC_DIR.length);
    const html = readFileSync(file, "utf8");

    const metaDesc = unesc(/<meta name="description" content="([^"]+)"/.exec(html)?.[1] ?? "");
    const itemDesc = unesc(/<meta itemprop="description" content="([^"]+)"/.exec(html)?.[1] ?? "");
    const ogDesc = unesc(/<meta property="og:description" content="([^"]+)"/.exec(html)?.[1] ?? "");
    const twDesc = unesc(/<meta name="twitter:description" content="([^"]+)"/.exec(html)?.[1] ?? "");
    const shareDesc = unesc(/data-share-desc="([^"]+)"/.exec(html)?.[1] ?? "");

    assert.ok(metaDesc.length >= 16, `${rel} meta description too short`);
    assert.ok(!metaDesc.endsWith("…"), `${rel} meta description is auto-truncated: ${metaDesc}`);
    assert.equal(itemDesc, metaDesc, `${rel} itemprop description mismatch`);
    assert.equal(ogDesc, metaDesc, `${rel} og:description mismatch`);
    assert.equal(twDesc, metaDesc, `${rel} twitter:description mismatch`);
    assert.equal(shareDesc, metaDesc, `${rel} data-share-desc mismatch`);

    const ldRaw = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1];
    assert.ok(ldRaw, `${rel} missing JSON-LD`);
    const ld = JSON.parse(ldRaw);
    const primaryNode = ld["@graph"]?.[0];
    assert.equal(primaryNode?.description, metaDesc, `${rel} JSON-LD primary description mismatch`);
  }

  for (const item of [...pages.filter((p) => !p.alias), ...ventures]) {
    const file = join(PUBLIC_DIR, pagePath(item), "index.html");
    const html = readFileSync(file, "utf8");
    const descEn = unesc(/data-share-desc-en="([^"]+)"/.exec(html)?.[1] ?? "");
    assert.ok(descEn.length >= 24, `${item.slug} missing data-share-desc-en`);
    assert.doesNotMatch(
      descEn,
      /— (Writing|About|Revisiting HIG|Projects|Photography) by Jeffery Ho\.$/,
      `${item.slug} still uses generic English fallback description`,
    );

    if (item.parent || item.section === "writing" || item.section === "about") {
      if (item.slug !== "my-recording-stack") {
        assert.doesNotMatch(html, /<p class="lead">/, `${item.slug} should not render visible .lead paragraph`);
      }
    }
  }

  for (const section of ["projects", "writing", "photography", "tools", "map"]) {
    for (const prefix of ["", "en/"]) {
      const html = readFileSync(join(PUBLIC_DIR, prefix, section, "index.html"), "utf8");
      const metaDesc = unesc(/<meta name="description" content="([^"]+)"/.exec(html)?.[1] ?? "");
      const visibleLead = unesc(/<p class="index-lead">([^<]+)<\/p>/.exec(html)?.[1] ?? "");
      assert.ok(visibleLead.length > 0, `${prefix}${section} missing visible .index-lead`);
      assert.notEqual(metaDesc, visibleLead, `${prefix}${section} meta GEO desc should enrich beyond visible UI lead`);
    }
  }
});

test("public/llms.txt indexes every canonical URL in public/sitemap.xml", () => {
  const sitemap = readFileSync(join(PUBLIC_DIR, "sitemap.xml"), "utf8");
  const llms = readFileSync(join(PUBLIC_DIR, "llms.txt"), "utf8");
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(locs.length, 48);
  for (const loc of locs) {
    assert.ok(llms.includes(loc), `llms.txt missing canonical URL: ${loc}`);
  }
});
