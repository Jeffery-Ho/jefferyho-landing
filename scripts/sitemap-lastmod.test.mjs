import { test } from "node:test";
import assert from "node:assert/strict";
import { indexLastmods, lastmodXml, maxDate, shDate } from "./sitemap-lastmod.mjs";

test("lastmodXml omits the element when the date is missing", () => {
  assert.equal(lastmodXml("2026-11-29"), "\n    <lastmod>2026-11-29</lastmod>");
  assert.equal(lastmodXml(null), "");
});

test("maxDate returns the latest YYYY-MM-DD and ignores empty values", () => {
  assert.equal(maxDate(["2024-01-01", "", "2026-11-30", null, "2025-10-16"]), "2026-11-30");
  assert.equal(maxDate([]), null);
});

test("shDate is Shanghai calendar date, not the UTC build clock", () => {
  assert.equal(shDate("2026-12-05T03:40:29.819Z"), "2026-12-05");
  assert.equal(shDate("2025-10-16T04:44:39.276Z"), "2025-10-16");
});

test("index lastmods follow listed content dates, not Date.now()", () => {
  const dates = indexLastmods({
    writing: ["2025-10-16T04:44:39.276Z"],
    chapters: ["2025-10-16T04:40:10.912Z"],
    about: ["2022-09-23T00:00:00.000Z"],
    projects: ["2026-11-30T12:00:00.000Z"],
    photography: ["2025-10-16T04:44:39.276Z"],
    footprintDates: ["2026-11-29", "2026-10-07"],
    musicSyncedAt: "2026-12-05T03:40:29.819Z",
    pagesSourceDate: "2026-12-04",
  });

  assert.equal(dates[""], "2026-12-04");
  assert.equal(dates["projects/"], "2026-12-04");
  assert.equal(dates["writing/"], "2025-10-16");
  assert.equal(dates["photography/"], "2025-10-16");
  assert.equal(dates["tools/"], "2026-12-04");
  assert.equal(dates["map/"], "2026-11-29");
  assert.equal(dates["music/"], "2026-12-05");

  const today = new Date().toISOString().slice(0, 10);
  for (const [suffix, lastmod] of Object.entries(dates)) {
    if (suffix === "tools/" || suffix === "") continue;
    assert.notEqual(lastmod, today, `${suffix} should not use the build-day clock`);
  }
});

test("missing source dates stay null instead of using the build clock", () => {
  const dates = indexLastmods({
    writing: ["2025-10-16T00:00:00.000Z"],
    chapters: [],
    about: [],
    projects: [],
    photography: [],
    footprintDates: [],
    musicSyncedAt: null,
    pagesSourceDate: null,
  });
  assert.equal(dates["writing/"], "2025-10-16");
  assert.equal(dates["tools/"], null);
  assert.equal(dates["music/"], null);
  assert.equal(dates["map/"], null);
});

test("same content dates yield the same lastmods across repeated calls", () => {
  const input = {
    writing: ["2026-06-18T01:00:00.000Z"],
    chapters: ["2025-10-16T00:00:00.000Z"],
    about: ["2022-09-23T00:00:00.000Z"],
    projects: ["2026-11-30T00:00:00.000Z"],
    photography: ["2025-10-16T00:00:00.000Z"],
    footprintDates: ["2026-11-29"],
    musicSyncedAt: "2026-12-05T03:40:29.819Z",
    pagesSourceDate: "2026-12-04",
  };
  assert.deepEqual(indexLastmods(input), indexLastmods(input));
});
