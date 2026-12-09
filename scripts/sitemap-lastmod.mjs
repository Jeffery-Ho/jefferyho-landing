import { execFileSync } from "node:child_process";

export const shDate = (iso) => new Date(iso).toLocaleDateString("sv-SE", { timeZone: "Asia/Shanghai" });

export function maxDate(dates) {
  const vals = dates.filter(Boolean);
  return vals.length ? vals.slice().sort().at(-1) : null;
}

export function lastmodXml(date) {
  return date ? `\n    <lastmod>${date}</lastmod>` : "";
}

export function gitSourceDate(cwd, rel) {
  try {
    const iso = execFileSync("git", ["log", "-1", "--format=%cI", "--", rel], {
      cwd,
      encoding: "utf8",
    }).trim();
    return iso ? shDate(iso) : null;
  } catch {
    return null;
  }
}

const editedDates = (isos) => (isos ?? []).filter(Boolean).map(shDate);

export function indexLastmods({
  writing,
  chapters,
  about,
  projects,
  photography,
  footprintDates,
  musicSyncedAt,
  pagesSourceDate,
}) {
  const writingMax = maxDate(editedDates([...(writing ?? []), ...(chapters ?? []), ...(about ?? [])]));
  const projectMax = maxDate([...editedDates(projects), pagesSourceDate]);
  const photoMax = maxDate(editedDates(photography));
  const homeMax = maxDate([writingMax, projectMax, photoMax, pagesSourceDate]);
  return {
    "": homeMax,
    "projects/": projectMax,
    "writing/": writingMax,
    "photography/": photoMax,
    "tools/": pagesSourceDate,
    "map/": maxDate(footprintDates ?? []),
    "music/": musicSyncedAt ? shDate(musicSyncedAt) : null,
  };
}
