# jefferyho-landing

Jeffery Ho’s personal site, served at https://jefferyho.com/ (English: `/en/`).

## How the domain is split

| Route | Worker | Serves |
| --- | --- | --- |
| `jefferyho.com/*`, `www.jefferyho.com/*` | `jefferyho-landing` (this repo) | The site: pages, assets, `/sitemap.xml`, `/robots.txt`; `www` 301s to apex; `/v2` and `/v2/*` 301 to the same path without `/v2` |
| `jefferyho.com/download*`, `jefferyho.com/en-US/download*` (add these as **more specific** Cloudflare routes) | `notion2` (not in this repo) | Legacy Notion download pages. If a request still reaches this Worker, it `fetch(request)`s instead of 404ing |

`wrangler deploy` removes routes that point to this Worker but are not in `wrangler.jsonc`.
Before deploying this catch-all, add the more-specific `/download*` and `/en-US/download*` routes on `notion2`.

## Layout

| Path | Purpose |
| --- | --- |
| `content/pages.mjs` | Every migrated page: Notion ID, section, slug, titles, summary, project facts, cover; plus `ventures` (independent products on their own sites) and `independentSlugs` |
| `content/notion/<id>.json` | Page bodies pulled from Notion (simplified block tree) |
| `content/external/<id>.json` | Imported originals for pages whose Notion body only links out (Quaily, WeChat); used when the Notion body is empty |
| `scripts/notion-sync.mjs` | Pulls pages and images from the public Notion site into `content/notion/` and `public/media/` |
| `scripts/render-notion.mjs` | Renders the block tree to HTML |
| `scripts/build.mjs` | Generates the home pages, one page per entry, `public/sitemap.xml`, and `public/robots.txt`; every page is the same app shell (sidebar, tab bar, one panel) |
| `public/assets/site.js` | Theme, sidebar search, resize/collapse and mobile drawer, home filters and typing line, in-page tabs (fetches a page and moves its panel in) |
| `scripts/og.swift` | Renders `public/og.png`, `og-en.png`, `apple-touch-icon.png`, `favicon.png` from `avatar.png` (macOS) |
| `public/` | Static files served by the Worker (`covers/`, `media/`, `assets/`, pages) |
| `archive/notion-media/` | Original Notion images, kept for reference; not deployed |
| `src/index.ts` | Worker: www→apex, `/v2` strip, Notion UUID 301s, directory trailing-slash 301, `/download` passthrough, then static assets; long cache for images and `?v=`-hashed `assets/` |
| `src/legacy-redirects.ts` | Notion page UUID → new path |
| `wrangler.jsonc` | Worker config and `jefferyho.com/*` / `www.jefferyho.com/*` routes |

Page URLs: `/projects/<slug>/`, `/projects/rereading-hig/<chapter>/`, `/writing/<slug>/`,
`/photography/<slug>/`, `/about/<slug>/`. Weekly 22/23/24/26 are chapters of Revisiting HIG and
link to those chapter pages.

## Workflow

```bash
npm install
npm run sync    # re-pull Notion content and images (all pages, or: npm run sync -- <slug> ...)
npm run build   # regenerate pages, sitemap, and robots.txt
npm run og      # after changing share image copy
npm run dev     # local preview at http://localhost:8787/
npm run deploy  # needs `npx wrangler login` with the account that owns the jefferyho.com zone
```

To add a page: add an entry to `content/pages.mjs`, then `npm run sync -- <slug>` and `npm run build`.

After deploying, check `https://jefferyho.com/` and `/en/`, `https://jefferyho.com/v2` (301 to `/`),
`https://www.jefferyho.com/` (301 to apex), `/sitemap.xml`, `/robots.txt`, and `/download` (still notion2).

Submit `https://jefferyho.com/sitemap.xml` in Google Search Console / Bing Webmaster Tools.

Rollback: restore the `/v2*` routes in `wrangler.jsonc` and redeploy, or point the catch-all back at `notion2`.
