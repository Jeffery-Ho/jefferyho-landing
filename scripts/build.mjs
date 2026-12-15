// Generates the site: public/index.html (zh), public/en/index.html (en), secondary index
// pages (projects, writing, photography, tools, map), one page per migrated Notion page
// (content/pages.mjs + content/notion/*.json), public/sitemap.xml, public/robots.txt, and public/llms.txt.
// Every page is the same app shell (sidebar, tab bar, one panel); site.js turns in-site links into
// in-page tabs by fetching the target page and moving its panel in.
// Usage: node scripts/build.mjs
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { toSvg } from "kubai-icons";
import CameraIcon from "kubai-icons/duotone/icons/camera";
import CheckIcon from "kubai-icons/duotone/icons/circle-check";
import ChevronRightIcon from "kubai-icons/duotone/icons/circle-chevron-right";
import CopyIcon from "kubai-icons/duotone/icons/copy";
import XIcon from "kubai-icons/duotone/icons/circle-x";
import ExternalLinkIcon from "kubai-icons/duotone/icons/external-link";
import FileTextIcon from "kubai-icons/duotone/icons/file-text";
import FolderIcon from "kubai-icons/duotone/icons/folder";
import GlobeIcon from "kubai-icons/duotone/icons/globe";
import HomeIcon from "kubai-icons/duotone/icons/home";
import MapIcon from "kubai-icons/duotone/icons/map";
import MenuIcon from "kubai-icons/duotone/icons/menu";
import MonitorIcon from "kubai-icons/duotone/icons/monitor";
import MoonIcon from "kubai-icons/duotone/icons/moon";
import PencilIcon from "kubai-icons/duotone/icons/pencil";
import RotateIcon from "kubai-icons/duotone/icons/rotate-cw";
import SearchIcon from "kubai-icons/duotone/icons/search";
import ShareIcon from "kubai-icons/duotone/icons/share";
import SidebarIcon from "kubai-icons/duotone/icons/sidebar";
import SunIcon from "kubai-icons/duotone/icons/sun";
import ToolboxIcon from "kubai-icons/duotone/icons/toolbox";
import UserIcon from "kubai-icons/duotone/icons/user";
import { footprints, friends, independentSlugs, pagePath, pages, toolCategories, tools, ventures } from "../content/pages.mjs";
import { esc, pickShareMedia, renderBlocks, textOf } from "./render-notion.mjs";
import { gitSourceDate, indexLastmods, lastmodXml, shDate } from "./sitemap-lastmod.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SITE = "https://jefferyho.com";
const BASE = "/";
const OUT = join(ROOT, "public");
const require = createRequire(import.meta.url);

const ICON_SPECS = {
  home: [HomeIcon, "icon"],
  search: [SearchIcon, "icon"],
  folder: [FolderIcon, "icon"],
  doc: [FileTextIcon, "icon"],
  photo: [CameraIcon, "icon"],
  tools: [ToolboxIcon, "icon"],
  map: [MapIcon, "icon"],
  user: [UserIcon, "icon"],
  pen: [PencilIcon, "icon"],
  share: [ShareIcon, "icon"],
  globe: [GlobeIcon, "icon"],
  ext: [ExternalLinkIcon, "icon ext"],
  copy: [CopyIcon, "icon icon-copy"],
  check: [CheckIcon, "icon icon-check"],
  reload: [RotateIcon, "icon"],
  chevron: [ChevronRightIcon, "icon chevron"],
  x: [XIcon, "icon"],
  menu: [MenuIcon, "icon"],
  sidebar: [SidebarIcon, "icon"],
  system: [MonitorIcon, "icon icon-system"],
  light: [SunIcon, "icon icon-light"],
  dark: [MoonIcon, "icon icon-dark"],
};

function buildIconsRuntime() {
  const kubaiPkg = require.resolve("kubai-icons/package.json");
  const duoSrc = readFileSync(join(dirname(kubaiPkg), "dist", "duotone.js"), "utf8");
  const m = /\b([A-Za-z0-9_$]+)\s+as\s+animateDuotone\b/.exec(duoSrc);
  if (!m) throw new Error("Could not locate animateDuotone export in kubai-icons/dist/duotone.js");
  const body = duoSrc.replace(/export\s*\{[^}]+\};?\s*$/, "");
  const specMap = Object.fromEntries(
    Object.values(ICON_SPECS)
      .filter(([icon]) => icon.moves && Object.keys(icon.moves).length)
      .map(([icon]) => [icon.name, { moves: icon.moves, ...(icon.ms ? { ms: icon.ms } : {}) }])
  );
  return `(function () {
${body}
var animateDuotone = ${m[1]};
var SPECS = ${JSON.stringify(specMap)};
var TRIGGERS = "a, button, summary, .side-search";
var ctrls = new WeakMap();

function getCtrl(svg) {
  var c = ctrls.get(svg);
  if (c) return c;
  var match = /kubai-icon-([a-z0-9-]+)/.exec(svg.getAttribute("class") || "");
  var spec = match && SPECS[match[1]];
  if (!spec) return null;
  c = animateDuotone(svg, spec);
  ctrls.set(svg, c);
  return c;
}

function setHover(el, on) {
  if (!el) return;
  var list = el.querySelectorAll("svg.kubai-duotone");
  for (var i = 0; i < list.length; i++) {
    var svg = list[i];
    if (on && !svg.getClientRects().length) continue;
    var c = getCtrl(svg);
    if (c) c.hover(on);
  }
}

var hovered = null;
document.addEventListener("pointerover", function (e) {
  if (e.pointerType && e.pointerType !== "mouse") return;
  var next = e.target && e.target.closest ? e.target.closest(TRIGGERS) : null;
  if (next === hovered) return;
  if (hovered) setHover(hovered, false);
  hovered = next;
  if (hovered) setHover(hovered, true);
}, { passive: true });

document.addEventListener("pointerout", function (e) {
  if (!hovered || (e.pointerType && e.pointerType !== "mouse")) return;
  var rel = e.relatedTarget;
  var next = rel && rel.closest ? rel.closest(TRIGGERS) : null;
  if (next === hovered) return;
  setHover(hovered, false);
  hovered = next;
  if (hovered) setHover(hovered, true);
}, { passive: true });

document.addEventListener("focusin", function (e) {
  var el = e.target && e.target.closest ? e.target.closest(TRIGGERS) : null;
  if (!el) return;
  var visible = true;
  try { visible = el.matches(":focus-visible"); } catch (err) {}
  if (visible) setHover(el, true);
});

document.addEventListener("focusout", function (e) {
  var el = e.target && e.target.closest ? e.target.closest(TRIGGERS) : null;
  if (el && el !== hovered) setHover(el, false);
});

document.addEventListener("click", function (e) {
  var btn = e.target && e.target.closest ? e.target.closest("[data-theme-toggle]") : null;
  if (!btn) return;
  requestAnimationFrame(function () {
    var list = btn.querySelectorAll("svg.kubai-duotone");
    for (var i = 0; i < list.length; i++) {
      var svg = list[i];
      if (!svg.getClientRects().length) continue;
      var c = getCtrl(svg);
      if (c) {
        c.hover(true);
        setTimeout(function () {
          if (!hovered || !hovered.contains(svg)) c.hover(false);
        }, 520);
      }
    }
  });
});
})();
`;
}

function copyLeafletAssets() {
  const leafletDir = dirname(require.resolve("leaflet/package.json"));
  const js = readFileSync(join(leafletDir, "dist", "leaflet.js"), "utf8").replace(/\/\/# sourceMappingURL=.*$/m, "");
  const css = readFileSync(join(leafletDir, "dist", "leaflet.css"), "utf8").replace(/background-image:\s*url\(images\/[^)]+\);?/g, "");
  writeFileSync(join(OUT, "assets", "leaflet.js"), js);
  writeFileSync(join(OUT, "assets", "leaflet.css"), css);
}

mkdirSync(join(OUT, "assets"), { recursive: true });
writeFileSync(join(OUT, "assets", "icons.js"), buildIconsRuntime());
copyLeafletAssets();

// Content hash per asset, appended as ?v= so the Worker can cache /assets/* as immutable.
const assetVersion = (name) =>
  createHash("sha256").update(readFileSync(join(OUT, "assets", name))).digest("hex").slice(0, 10);
// Covers and icons get the same ?v= so a replaced image (same file name) is not served from a stale cache.
const fileVersion = (rel) => createHash("sha256").update(readFileSync(join(OUT, rel))).digest("hex").slice(0, 8);
const imgUrl = (rel) => `${BASE}${rel}?v=${fileVersion(rel)}`;
const CSS_URL = `${BASE}assets/site.css?v=${assetVersion("site.css")}`;
const ICONS_URL = `${BASE}assets/icons.js?v=${assetVersion("icons.js")}`;
const JS_URL = `${BASE}assets/site.js?v=${assetVersion("site.js")}`;
const LEAFLET_CSS_URL = `${BASE}assets/leaflet.css?v=${assetVersion("leaflet.css")}`;
const LEAFLET_JS_URL = `${BASE}assets/leaflet.js?v=${assetVersion("leaflet.js")}`;

// ---------- content ----------

// Notion bodies; pages whose Notion body is empty fall back to an imported original (content/external/).
const data = Object.fromEntries(
  pages.map((p) => {
    const notionFile = join(ROOT, "content", "notion", `${p.id}.json`);
    const d = existsSync(notionFile)
      ? JSON.parse(readFileSync(notionFile, "utf8"))
      : { id: p.id, title: p.zh, created: "2026-10-08T11:39:50.000Z", edited: "2026-10-08T11:39:50.000Z", body: [] };
    const extFile = join(ROOT, "content", "external", `${p.id}.json`);
    if (!d.body.length && existsSync(extFile)) {
      const ext = JSON.parse(readFileSync(extFile, "utf8"));
      d.body = ext.body;
      d.published = ext.created;
      if (ext.edited) d.edited = ext.edited;
      d.imported = true;
    }
    return [p.id, d];
  })
);
const hex = (id) => id.replace(/-/g, "");
const byHex = Object.fromEntries(pages.map((p) => [hex(p.id), p]));
const bySlug = Object.fromEntries(pages.filter((p) => !p.parent).map((p) => [p.slug, p]));
const dateOf = (p) => p.date ?? data[p.id].published ?? shDate(data[p.id].created);
const urlOf = (p) => `${BASE}${p.alias ?? pagePath(p).replace(/\/$/, "")}/`;
const rendered = pages.filter((p) => !p.alias); // alias entries point at another page
const chapters = pages.filter((p) => p.parent === "rereading-hig");

const byDateDesc = (a, b) => dateOf(b).localeCompare(dateOf(a));
const home = {
  writing: pages.filter((p) => p.section === "writing" && !p.alias).sort(byDateDesc),
  projects: pages.filter((p) => p.section === "projects" && !p.parent),
  indie: independentSlugs.map((s) => bySlug[s]),
  work: pages.filter((p) => p.section === "projects" && !p.parent && !independentSlugs.includes(p.slug)),
  photography: pages.filter((p) => p.section === "photography"),
  about: pages.filter((p) => p.section === "about"),
};

const follow = [
  { zh: "Jeffery做产品", en: "Jeffery做产品", icon: "quaily.ico", url: "https://quaily.com/jefferystudio" },
  { zh: "24PX Design", en: "24PX Design", icon: "xiaohongshu.ico", url: "https://xhslink.cn/o/2IYPmKsMZKq" },
  { zh: "杰_弗里", en: "杰_弗里", icon: "xiaohongshu.ico", url: "https://xhslink.cn/o/7WcrFr18L9W" },
  { zh: "Hexianji@outlook.com", en: "Hexianji@outlook.com", icon: "email.svg", url: "mailto:Hexianji@outlook.com" },
];

const TOOLS_SEARCH_TERMS = [
  "工具",
  "tools",
  ...toolCategories.flatMap((c) => [c.zh, c.en.toLowerCase()]),
  ...tools.map((t) => t.name.toLowerCase()),
].join(" ");
const MAP_SEARCH_TERMS = ["地图", "map", "footprints", "足迹", ...footprints.flatMap((f) => [f.zh, f.en.toLowerCase()])].join(" ");

const SPOTIFY_FILE = join(ROOT, "content", "spotify.json");
const spotifyData = existsSync(SPOTIFY_FILE)
  ? JSON.parse(readFileSync(SPOTIFY_FILE, "utf8"))
  : { syncedAt: null, profile: null, topArtists: [], topAlbums: [] };
const spotifyArtists = Array.isArray(spotifyData.topArtists) ? spotifyData.topArtists : [];
const spotifyAlbums = Array.isArray(spotifyData.topAlbums) ? spotifyData.topAlbums : [];
const SPOTIFY_SEARCH_TERMS = [
  "spotify",
  "pop",
  "jeffery's pop",
  "音乐",
  "常听",
  "歌手",
  "专辑",
  "music",
  "artists",
  "albums",
  ...spotifyArtists.map((a) => a.name.toLowerCase()),
  ...spotifyAlbums.map((al) => `${al.name} ${al.artists}`.toLowerCase()),
].join(" ");

const SPOTIFY_MARK_SVG = `<svg class="icon spotify-mark" viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M12 1.5C6.201 1.5 1.5 6.201 1.5 12S6.201 22.5 12 22.5 22.5 17.799 22.5 12 17.799 1.5 12 1.5Zm4.815 15.148a.75.75 0 0 1-1.032.248c-2.826-1.727-6.384-2.118-10.575-1.16a.75.75 0 1 1-.334-1.462c4.585-1.048 8.52-.597 11.693 1.342a.75.75 0 0 1 .248 1.032Zm1.285-2.86a.937.937 0 0 1-1.288.309c-3.235-1.988-8.168-2.564-11.995-1.402a.938.938 0 0 1-.545-1.795c4.372-1.327 9.805-.685 13.52 1.599a.937.937 0 0 1 .308 1.289Zm.11-2.978C14.332 8.506 7.936 8.294 4.234 9.418a1.125 1.125 0 1 1-.654-2.153c4.25-1.29 11.314-1.04 15.776 1.608a1.125 1.125 0 0 1-1.146 1.937Z"/></svg>`;
const PLAY_ICON_SVG = `<svg class="spotify-play-icon" viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M4.2 2.7a.8.8 0 0 1 1.21-.68l8.1 4.9a.8.8 0 0 1 0 1.36l-8.1 4.9a.8.8 0 0 1-1.21-.68V2.7Z"/></svg>`;
const PAUSE_ICON_SVG = `<svg class="spotify-pause-icon" viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true"><rect x="3.5" y="2.5" width="3.2" height="11" rx="1"/><rect x="9.3" y="2.5" width="3.2" height="11" rx="1"/></svg>`;

const i18n = {
  zh: {
    lang: "zh-CN",
    path: BASE,
    locale: "zh_CN",
    altLocale: "en_US",
    title: "Jeffery Ho · 产品设计师与独立开发者",
    description:
      "Jeffery Ho，深圳产品设计师与独立开发者。白天在优必选负责智能硬件的软件体验，业余独立开发 iOS App 与 Chrome 插件，代表作品包括 Polaris: AI Chat Navigator 和 Recap。",
    og: "og.png",
    ogAlt: "Jeffery Ho · 产品设计师与独立开发者 · 深圳",
    role: "产品设计师与独立开发者 · 深圳",
    sections: { thoughts: "写作", public: "公开分享", projects: "项目", photography: "摄影", about: "关于", tools: "工具", map: "地图", music: "Jeffery's POP" },
    groups: { indie: "独立项目", work: "工作项目", writing: "写作" },
    curated: {
      projects: "精选项目",
      writing: "近期写作",
      friends: "友情链接",
      photography: "摄影",
      allProjects: (n) => `全部 ${n} 个项目`,
      allWriting: (n) => `全部 ${n} 篇`,
      allPhotography: (n) => `全部 ${n} 组`,
      projectsLead: "独立产品、个人研究，以及过往负责的智能硬件、B 端平台与社区设计案例。",
      thoughtsLead: "围绕产品设计、工具体验与日常思考的记录与公开分享。",
      photographyLead: "日常随手拍、产品静物与城市空间记录。",
      toolsLead: "日常高频使用的设计、开发、灵感整理与效率工具。",
      mapLead: (n) => `常住深圳，记录走过的 ${n} 座城市与地区。点击下方城市可在地图定位查看。`,
      musicLead: (artists, albums) => `Jeffery's POP — 近期在 Spotify 常听的 ${artists} 位歌手与 ${albums} 张专辑，支持站内查看专辑列表与曲目试听。`,
      seriesOverview: "专题概览",
    },
    geo: {
      projects:
        "Jeffery Ho 的项目与设计作品集：涵盖独立开发的 Polaris: AI Chat Navigator 与 Recap、重读 Apple HIG 系列研究，以及在优必选（UBTECH）、中海物业与设计咨询时期主导的智能硬件、B 端物联网平台与企业级体验设计案例。",
      writing:
        "Jeffery Ho 的公开写作与设计思考：收录独立开发与 AI Coding 实践、年度总结、WWDC 设计观察、重读 Apple Human Interface Guidelines（HIG）系列笔记、flomo 与 Notion 记录工作流，以及关于个人与创造力的自述。",
      photography:
        "Jeffery Ho 的摄影作品集：收录获 Nothing CEO 点赞的 Nothing ear (1) 产品静物摄影、入围 Unsplash Awards 2020 Interiors 类别的建筑空间摄影与日常影像记录。",
      tools: (n) =>
        `Jeffery Ho 日常高频使用的 ${n} 款产品设计与独立开发工具清单：涵盖 Figma、Claude、Antigravity、Codex、Xcode、Linear、Hive、Notion 与 Cloudflare 等界面设计、AI Coding、灵感管理与边缘部署技术栈。`,
      map: (n) =>
        `Jeffery Ho 的旅行与生活足迹地图：常住深圳，交互式记录走过的香港、上海、成都、重庆、杭州、长沙、桂林等 ${n} 座城市与地区。`,
      music: (artists, albums) =>
        `Jeffery's POP · Jeffery Ho 的 Spotify 常听音乐歌单：同步近期高频收听的 ${artists} 位歌手与 ${albums} 张专辑，支持站内浏览歌手专辑列表并直接试听曲目。`,
    },
    spotifyUi: {
      cardTitle: "Spotify",
      cardMeta: () => "Jeffery's POP",
      tabArtists: "常听歌手",
      tabAlbums: "常听专辑",
      artistRole: "歌手",
      albumLabel: "专辑",
      singleLabel: "单曲",
      openProfile: "Spotify 主页",
      openInSpotify: "在 Spotify 打开",
      tracksCount: (n) => `${n} 首`,
      topTracksBadge: (n) => `常听 ${n} 首`,
      closeDetail: "关闭",
      artistTracksHead: "我常听的曲目",
      artistAlbumsHead: "专辑列表",
      albumTracksHead: "常听曲目",
      colIndex: "#",
      colTrack: "曲目",
      colDuration: "时长",
    },
    mapUi: {
      baseGroup: "常住",
      baseMeta: "常住地",
      reset: "重置视野",
      openGmaps: "在 Google Maps 查看",
      label: "足迹地图",
    },
    slogan: "Product Designer & Indie Maker",
    bio: [
      "Hi！我叫 Jeffery，是一名在深圳的产品设计师与独立开发者。白天负责智能硬件的软件体验，业余时间折腾 iOS App 和 Chrome 插件，独立开发了 Polaris: AI Chat Navigator 和 Recap。平时喜欢电影、阅读和咖啡。",
      "2017 年大学毕业后，我的职业路径从平面设计一路转向了产品与交互体验，曾主导过智能猫砂机、喂食器、扫地机器人及割草机等设备的软件端产品设计。",
      "我平时喜欢创造和整理，现在的理想是结合 AI Coding，做出真正好用、且让用户愿意为之付费的产品或服务。很感激活在这个最好的创作时代，每个人都能将自己的创意付诸实践。如果你也曾遇到过特别喜欢的工具，或许也可以试着亲手把它变成自己作品的一部分。",
    ],
    promptLead: "白天上班，晚上打造 ",
    promptTail: "",
    home: "首页",
    search: "搜索",
    noResults: "没有匹配的页面",
    contact: "联系我",
    closeTab: "关闭标签",
    collapseSide: "收起侧栏",
    expandSide: "展开侧栏",
    resizeSide: "调整侧栏宽度",
    openSite: "打开网站",
    copyUrl: "复制网址",
    copied: "已复制",
    reload: "重新加载",
    chapters: "章节",
    nav: "站内导航",
    menu: "菜单",
    toc: "本页目录",
    other: { href: `${BASE}en/`, label: "EN", lang: "en", aria: "Switch to English" },
    theme: { system: "主题：跟随系统", light: "主题：浅色", dark: "主题：深色" },
    share: {
      label: "分享此页",
      heading: "分享链接",
      copy: "复制链接",
      copied: "已复制",
      shareX: "分享到 X",
      native: "更多分享",
    },
    visitor: {
      label: "访客身份",
      greetingPrefix: "你是第 ",
      greetingSuffix: " 位访客",
      welcomePrefix: "欢迎！",
      editNickname: "点击修改昵称（最多 12 字）",
      nicknamePlaceholder: "输入昵称（最多 12 字）",
      loading: "正在连接…",
      unavailable: "欢迎来访",
      chooseAvatar: "换头像",
      avatarOption: "头像",
      onlineSuffix: " 人在线",
      statusOnline: "在线",
      statusChat: "聊天",
      statusOffline: "离线",
      statusHint: "（点击切换状态）",
      actionChat: "聊两句",
      chatEmpty: "打个招呼吧",
      chatBack: "返回",
      chatNoPeers: "当前暂无其他在线访客",
      chatPickPeer: "选择一位在线访客开始私聊",
      chatPlaceholder: "发一条私聊消息…",
      chatNotice: "仅双方实时可见，不保留任何聊天消息",
      chatSend: "发送",
      recentTitle: "最近来访",
      recentEmpty: "该时段暂无其他访客",
      filterToday: "今天",
      filter7d: "7天",
      filter30d: "30天",
      filterAll: "全部",
    },
    avatarAlt: "Jeffery 的插画头像",
    jobTitle: "产品设计师与独立开发者",
    city: "深圳",
    date: (d) => d.replaceAll("-", "."),
    shortDate: (d) => d.slice(5).replace("-", "."),
  },
  en: {
    lang: "en",
    path: `${BASE}en/`,
    locale: "en_US",
    altLocale: "zh_CN",
    title: "Jeffery Ho · Product Designer & Indie Maker",
    description:
      "Jeffery Ho, a Product Designer & Indie Maker based in Shenzhen. Crafting smart hardware software experiences at UBTECH by day, and building iOS apps and Chrome extensions by night — creator of Polaris: AI Chat Navigator and Recap.",
    og: "og-en.png",
    ogAlt: "Jeffery Ho · Product Designer & Indie Maker · Shenzhen",
    role: "Product Designer & Indie Maker · Shenzhen",
    sections: { thoughts: "Writing", public: "In public", projects: "Projects", photography: "Photography", about: "About", tools: "Tools", map: "Map", music: "Jeffery's POP" },
    groups: { indie: "Independent projects", work: "Client work", writing: "Writing" },
    curated: {
      projects: "Selected work",
      writing: "Recent writing",
      friends: "Friends",
      photography: "Photography",
      allProjects: (n) => `All ${n} projects`,
      allWriting: (n) => `All ${n} posts`,
      allPhotography: (n) => `All ${n} series`,
      projectsLead: "Independent products, personal research, and past work across smart hardware, B2B platforms, and community design.",
      thoughtsLead: "Notes, essays, and public shares on product design, tool experiences, and everyday thinking.",
      photographyLead: "Everyday frames, product still life, and architectural spaces.",
      toolsLead: "The design, development, visual reference, and workflow tools I reach for every day.",
      mapLead: (n) => `Based in Shenzhen — ${n} cities and regions visited along the way. Select any city below to focus on the map.`,
      musicLead: (artists, albums) => `Jeffery's POP — my ${artists} most-listened artists and ${albums} top albums on Spotify, with in-page discographies and track previews.`,
      seriesOverview: "Series overview",
    },
    geo: {
      projects:
        "Projects and portfolio by Jeffery Ho — featuring independently built products Polaris: AI Chat Navigator and Recap, the Revisiting Apple HIG research series, and smart hardware, B2B IoT platform, and enterprise UX case studies for UBTECH, China Merchants Bank, OPPO, and Tencent.",
      writing:
        "Essays and design notes by Jeffery Ho — covering AI coding and indie product building, annual reviews, WWDC design critiques, the Revisiting Apple Human Interface Guidelines (HIG) series, flomo and Notion workflows, and reflections on design craft and creativity.",
      photography:
        "Photography by Jeffery Ho — featuring the Nothing ear (1) product still-life series liked by Nothing's CEO, an Unsplash Awards 2020 Interiors finalist selection, and everyday architectural frames.",
      tools: (n) =>
        `Jeffery Ho's daily stack of ${n} product design and indie development tools — spanning Figma, Claude, Antigravity, Codex, Xcode, Linear, Hive, Notion, and Cloudflare across interface design, AI coding, visual reference, and edge deployment.`,
      map: (n) =>
        `Interactive footprint map of Jeffery Ho — based in Shenzhen, tracking ${n} cities and regions visited across Hong Kong, Shanghai, Chengdu, Chongqing, Hangzhou, Guilin, and beyond.`,
      music: (artists, albums) =>
        `Jeffery's POP — Jeffery Ho's live-synced Spotify rotation of ${artists} most-listened artists and ${albums} top albums, complete with in-page discographies and audio track previews.`,
    },
    spotifyUi: {
      cardTitle: "Spotify",
      cardMeta: () => "Jeffery's POP",
      tabArtists: "Top Artists",
      tabAlbums: "Top Albums",
      artistRole: "Artist",
      albumLabel: "Album",
      singleLabel: "Single",
      openProfile: "Spotify Profile",
      openInSpotify: "Open in Spotify",
      tracksCount: (n) => `${n} tracks`,
      topTracksBadge: (n) => `${n} top tracks`,
      closeDetail: "Close",
      artistTracksHead: "My top tracks",
      artistAlbumsHead: "Discography",
      albumTracksHead: "Top tracks",
      colIndex: "#",
      colTrack: "Title",
      colDuration: "Time",
    },
    mapUi: {
      baseGroup: "Base",
      baseMeta: "Home base",
      reset: "Reset view",
      openGmaps: "Open in Google Maps",
      label: "Footprint map",
    },
    slogan: "Product Designer & Indie Maker",
    bio: [
      "Hi! I'm Jeffery, a Product Designer and Indie Maker based in Shenzhen. By day, I craft software experiences for smart hardware; by night, I tinker with iOS apps and Chrome extensions, having independently built Polaris: AI Chat Navigator and Recap. Outside of work, I enjoy movies, reading, and coffee.",
      "Since graduating in 2017, my career has evolved from graphic design to product and interaction design. I've led the software product design for a variety of smart devices, including smart litter boxes, pet feeders, robot vacuums, and robotic lawn mowers.",
      "I love creating and organizing things. Right now, my goal is to combine AI coding with design to build genuinely useful products and services that people are happy to pay for. I'm grateful to be living in the best era for creators, where anyone can turn their ideas into reality. If there's a tool you've ever loved using, maybe you should consider making it part of your own creations.",
    ],
    promptLead: "Working by day, building ",
    promptTail: " by night.",
    home: "Home",
    search: "Search",
    noResults: "No matching pages",
    contact: "Get in touch",
    closeTab: "Close tab",
    collapseSide: "Collapse sidebar",
    expandSide: "Expand sidebar",
    resizeSide: "Resize sidebar",
    openSite: "Open site",
    copyUrl: "Copy URL",
    copied: "Copied",
    reload: "Reload",
    chapters: "Chapters",
    nav: "Site",
    menu: "Menu",
    toc: "On this page",
    other: { href: BASE, label: "中文", lang: "zh-CN", aria: "切换到中文" },
    theme: { system: "Theme: system", light: "Theme: light", dark: "Theme: dark" },
    share: {
      label: "Share page",
      heading: "Share link",
      copy: "Copy link",
      copied: "Copied",
      shareX: "Share on X",
      native: "More",
    },
    visitor: {
      label: "Visitor badge",
      greetingPrefix: "You're visitor No.",
      greetingSuffix: "",
      welcomePrefix: "Welcome! ",
      editNickname: "Click to edit nickname (max 12 chars)",
      nicknamePlaceholder: "Nickname (max 12)",
      loading: "Connecting…",
      unavailable: "Welcome!",
      chooseAvatar: "Change avatar",
      avatarOption: "Avatar",
      onlineSuffix: " online",
      statusOnline: "Online",
      statusChat: "Chat",
      statusOffline: "Offline",
      statusHint: " (click to switch status)",
      actionChat: "Chat live",
      chatEmpty: "Say hi",
      chatBack: "Back",
      chatNoPeers: "No other visitors online right now",
      chatPickPeer: "Pick an online visitor to chat",
      chatPlaceholder: "Send a direct message…",
      chatNotice: "Live 1-on-1 only · no chat messages are stored",
      chatSend: "Send",
      recentTitle: "Previously viewed",
      recentEmpty: "No other visitors in this range",
      filterToday: "Today",
      filter7d: "7d",
      filter30d: "30d",
      filterAll: "All",
    },
    avatarAlt: "Illustrated portrait of Jeffery",
    jobTitle: "Product Designer & Indie Maker",
    city: "Shenzhen",
    date: (d) => new Date(d + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }),
    shortDate: (d) => new Date(d + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }),
  },
};

// ---------- shared chrome ----------

const renderIcon = (key) => {
  if (key === "music") return SPOTIFY_MARK_SVG;
  const [icon, className] = ICON_SPECS[key];
  return toSvg(icon, { size: 16, className });
};

const I = {};
for (const key of Object.keys(ICON_SPECS)) {
  Object.defineProperty(I, key, { enumerable: true, get: () => renderIcon(key) });
}
const SECTION_ICON = { projects: "folder", thoughts: "pen", public: "share", photography: "photo", about: "user" };
// Site favicons (public/icons/) for the independent projects, shown like browser tabs.
const FAVICON = { polaris: "polaris.png", recap: "recap.png", "rereading-hig": "hig.png", "xiaobot-column": "xiaobot.png", "telegram-design-channel": "telegram.png" };
const favicon = (file, alt = "") =>
  `<img class="icon favicon" src="${imgUrl(`icons/${file}`)}" width="16" height="16" alt="${esc(alt)}" decoding="async">`;
const iconOf = (p, alt = "") =>
  !p.parent && FAVICON[p.slug]
    ? favicon(FAVICON[p.slug], alt)
    : p.parent
      ? I.doc
      : p.href
        ? I.globe
        : renderIcon(SECTION_ICON[p.section === "writing" ? p.group : p.section]);

const PERSON_ID = `${SITE}/#person`;
const PERSON_URL = `${SITE}${BASE}`;
const PERSON_IMAGE = `${SITE}${BASE}avatar.png`;
const SAME_AS = [
  "https://x.com/JefferyHo_",
  "https://quaily.com/jefferystudio",
  "https://www.linkedin.com/in/jefferyho-build/",
];
const WORKS_FOR = {
  "@type": "Organization",
  name: "UBTECH",
  alternateName: "优必选",
  url: "https://www.ubtrobot.com/",
};
const KNOWS_ABOUT = [
  "Product Design",
  "Smart Hardware UX",
  "User Experience Design",
  "Interaction Design",
  "IoT Product Design",
  "Consumer Robotics",
  "AI Product Design",
  "AI Coding",
  "Independent Product Development",
  "SwiftUI",
  "iOS App Development",
  "Browser Extension Development",
];
const personRef = () => ({ "@id": PERSON_ID });
const personNode = (t) => ({
  "@type": "Person",
  "@id": PERSON_ID,
  name: "Jeffery Ho",
  alternateName: "Jeffery",
  jobTitle: t.jobTitle,
  url: PERSON_URL,
  image: PERSON_IMAGE,
  description: t.description,
  address: {
    "@type": "PostalAddress",
    addressLocality: "Shenzhen",
    addressRegion: "Guangdong",
    addressCountry: "CN",
  },
  worksFor: WORKS_FOR,
  knowsAbout: KNOWS_ABOUT,
  sameAs: SAME_AS,
});
const productOrigin = (v) => v.href.replace(/\/$/, "");
const productId = (v) => `${productOrigin(v)}/#software`;
const productRef = (v) => ({ "@id": productId(v) });
function productNode(v, lang) {
  const schema = v.schema ?? {};
  const fallback = typeof v.summary === "object" ? v.summary[lang] ?? v.summary.zh : v.summary;
  const description = schema.description?.[lang] ?? fallback;
  const node = {
    "@type": "SoftwareApplication",
    "@id": productId(v),
    name: v.zh,
    url: v.href,
    description,
    creator: personRef(),
  };
  if (v.slug === "polaris") {
    node.alternateName = "Polaris";
    node.applicationCategory = "ProductivityApplication";
  }
  if (v.slug === "recap") {
    node.applicationCategory = "MultimediaApplication";
    node.operatingSystem = schema.operatingSystem ?? v.operatingSystem ?? "iOS";
  }
  if (schema.slogan?.[lang]) node.slogan = schema.slogan[lang];
  if (schema.featureList?.[lang]?.length) node.featureList = schema.featureList[lang];
  const sameAs = schema.sameAs ?? (v.store?.href ? [v.store.href] : undefined);
  if (sameAs?.length) node.sameAs = sameAs;
  return node;
}
const jsonLdGraph = (...nodes) => ({ "@context": "https://schema.org", "@graph": nodes.flat().filter(Boolean) });
function breadcrumbList(items) {
  const last = items[items.length - 1];
  return {
    "@type": "BreadcrumbList",
    "@id": `${last.url}#breadcrumb`,
    name: last.name,
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: it.url,
    })),
  };
}
function itemListNode(id, name, items) {
  return {
    "@type": "ItemList",
    "@id": id,
    name,
    numberOfItems: items.length,
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      url: it.url,
    })),
  };
}
function isTeamWork(p) {
  if (p.parent || independentSlugs.includes(p.slug)) return false;
  const kind = p.meta?.类型 ?? "";
  if (kind.includes("个人")) return false;
  return Boolean(p.meta?.公司 || p.meta?.团队);
}
const coverAltOf = (title, lang) => (lang === "en" ? `${title} cover` : `${title} 封面`);
const iconAltOf = (title, lang) => (lang === "en" ? `${title} icon` : `${title} 图标`);

function imageMime(url) {
  const clean = String(url || "").split("?")[0].toLowerCase();
  if (clean.endsWith(".png")) return "image/png";
  if (clean.endsWith(".webp")) return "image/webp";
  if (clean.endsWith(".gif")) return "image/gif";
  return "image/jpeg";
}

function head({ t, title, description, url, image, alternates, type, jsonld, extra = "", robots = "index, follow, max-image-preview:large" }) {
  const suffix = alternates === true ? "" : alternates || null;
  const alt =
    suffix !== null
      ? `
  <link rel="alternate" hreflang="zh-CN" href="${SITE}${BASE}${suffix}">
  <link rel="alternate" hreflang="en" href="${SITE}${BASE}en/${suffix}">
  <link rel="alternate" hreflang="x-default" href="${SITE}${BASE}${suffix}">`
      : "";
  return `<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <meta name="author" content="Jeffery Ho">
  <meta name="robots" content="${robots}">
  <meta itemprop="name" content="${esc(title)}">
  <meta itemprop="description" content="${esc(description)}">
  <meta itemprop="image" content="${image.url}">
  <link rel="canonical" href="${url}">${alt}

  <meta property="og:type" content="${type}">
  <meta property="og:site_name" content="Jeffery Ho">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${image.url}">
  <meta property="og:image:secure_url" content="${image.url}">
  <meta property="og:image:type" content="${imageMime(image.url)}">
  <meta property="og:image:width" content="${image.w}">
  <meta property="og:image:height" content="${image.h}">
  <meta property="og:image:alt" content="${esc(image.alt)}">
  <meta property="og:locale" content="${t.locale}">${extra}

  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:site" content="@JefferyHo_">
  <meta name="twitter:creator" content="@JefferyHo_">
  <meta name="twitter:url" content="${url}">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(description)}">
  <meta name="twitter:image" content="${image.url}">
  <meta name="twitter:image:alt" content="${esc(image.alt)}">

  <meta name="theme-color" media="(prefers-color-scheme: light)" content="#ffffff">
  <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#08090a">
  <link rel="icon" href="${BASE}favicon.png" type="image/png">
  <link rel="apple-touch-icon" href="${BASE}apple-touch-icon.png">
  <script>(function(){try{var d=document.documentElement,t=localStorage.getItem("theme");if(t==="light"||t==="dark")d.setAttribute("data-theme",t);var w=+localStorage.getItem("v2-side-w");if(w>=192&&w<=420)d.style.setProperty("--side-w",w+"px");if(localStorage.getItem("v2-side-collapsed")==="1")d.setAttribute("data-side-collapsed","");}catch(e){}})();</script>
  <link rel="stylesheet" href="${CSS_URL}">
  <script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, "\\u003c")}</script>
</head>`;
}

// ---------- sidebar ----------

function sideLink(p, lang, active) {
  const title = p[lang] ?? p.zh;
  const parentTerms = p.parent ? ` ${bySlug[p.parent].zh} ${bySlug[p.parent].en}` : "";
  const extraTerms = p.search ? ` ${p.search}` : "";
  const terms = esc(`${p.zh} ${p.en}${parentTerms}${extraTerms}`.toLowerCase());
  const url = urlOf(p);
  return `        <a class="side-item" href="${url}" data-search="${terms}"${url === active ? ' aria-current="page"' : ""}>${iconOf(p, title)}<span class="side-label">${esc(title)}</span></a>`;
}

function sideEntry(href, sectionKey, label, icon, terms, active, inSection) {
  const cur = href === active ? ' aria-current="page"' : inSection === sectionKey ? " data-in-section" : "";
  return `        <a class="side-item side-primary" href="${href}" data-section-key="${sectionKey}" data-search="${esc(terms)}"${cur}>${icon}<span class="side-label">${esc(label)}</span></a>`;
}

// Pinned tiles at the top of the sidebar (like a browser's pinned tabs): home, Polaris, and Recap,
// icon only, name in the tooltip.
function pin(href, title, terms, icon, active, extra = "") {
  const ext = /^https?:/.test(href) ? ' target="_blank" rel="noopener" data-no-tab' : "";
  return `        <a class="side-item pin${extra}" href="${esc(href)}" title="${esc(title)}"${terms ? ` data-search="${esc(terms)}"` : ""}${ext}${href === active ? ' aria-current="page"' : ""}>${icon}<span class="side-label">${esc(title)}</span></a>`;
}

function sectionOfUrl(url) {
  if (/\/projects\/(polaris|recap)\/$/.test(url)) return null;
  if (/\/(writing|about)\/.+/.test(url)) return "writing";
  if (/\/projects\/.+/.test(url)) return "projects";
  if (/\/photography\/.+/.test(url)) return "photography";
  return null;
}

function sideSpotifyCard(t, lang, active) {
  if (!spotifyArtists.length && !spotifyAlbums.length) return "";
  const href = `${t.path}music/`;
  const featured = spotifyAlbums.find((a) => a.cover) || spotifyArtists.find((a) => a.cover);
  const coverSrc = featured?.cover ? imgUrl(featured.cover) : "";
  const coverHtml = coverSrc
    ? `<img class="side-spotify-cover" data-player-cover src="${coverSrc}" width="38" height="38" alt="${esc(featured.name)}" decoding="async">`
    : `<span class="side-spotify-cover side-spotify-cover-fallback" data-player-cover aria-hidden="true">${SPOTIFY_MARK_SVG}</span>`;
  const cur = active === href ? ' aria-current="page"' : "";
  const toggleLabel = lang === "en" ? "Play or pause" : "播放或暂停";
  return `    <div class="side-spotify-wrap">
      <div class="side-spotify" data-side-player>
        <a class="side-item side-spotify-link" href="${href}" data-tab-title="${esc(t.sections.music)}" data-search="${esc(SPOTIFY_SEARCH_TERMS)}"${cur}>
          ${coverHtml}
          <span class="side-spotify-body">
            <span class="side-spotify-title">${SPOTIFY_MARK_SVG}<span class="side-label" data-player-title>${esc(t.spotifyUi.cardTitle)}</span></span>
            <span class="side-spotify-meta" data-player-meta>${esc(t.spotifyUi.cardMeta(spotifyArtists.length, spotifyAlbums.length))}</span>
          </span>
        </a>
        <button type="button" class="side-spotify-badge" data-player-toggle aria-label="${esc(toggleLabel)}" title="${esc(toggleLabel)}">${PLAY_ICON_SVG}${PAUSE_ICON_SVG}<span class="side-spotify-eq"><i></i><i></i><i></i></span></button>
        <span class="side-spotify-progress" data-player-progress aria-hidden="true"></span>
      </div>
    </div>`;
}

function sidebar(t, lang, active) {
  const inSection = sectionOfUrl(active);
  const navEntries = [
    [`${t.path}writing/`, "writing", t.sections.thoughts, I.pen, "写作 writing thoughts 想法 文章 博客"],
    [`${t.path}projects/`, "projects", t.sections.projects, I.folder, "项目 projects 案例 作品"],
    [`${t.path}photography/`, "photography", t.sections.photography, I.photo, "摄影 photography 相册 照片"],
    [`${t.path}tools/`, "tools", t.sections.tools, I.tools, TOOLS_SEARCH_TERMS],
    [`${t.path}map/`, "map", t.sections.map, I.map, MAP_SEARCH_TERMS],
  ];
  const searchablePages = [...home.indie, ...home.work, ...chapters, ...home.writing, ...home.photography, ...home.about];
  return `  <aside class="side" id="side" data-side aria-label="${esc(t.nav)}">
    <div class="side-top">
      <div class="side-bar">
        <a class="side-brand" href="${t.path}"><img src="${BASE}avatar.png" width="24" height="24" alt="${esc(t.avatarAlt)}"><span>Jeffery Ho</span></a>
        <button class="tool side-toggle-btn" type="button" data-side-toggle aria-controls="side" aria-expanded="true" aria-label="${esc(t.collapseSide)}" title="${esc(t.collapseSide)}">${I.sidebar}</button>
      </div>
      <label class="side-search">${I.search}<span class="sr-only">${esc(t.search)}</span><input type="search" placeholder="${esc(t.search)}" autocomplete="off" spellcheck="false" data-search-input><kbd>⌘K</kbd></label>
    </div>
    <nav class="side-scroll">
      <div class="pins" aria-label="${esc(t.groups.indie)}">
${pin(t.path, t.home, "", I.home, active, " side-home")}
${ventures.map((p) => pin(urlOf(p), p.pin ?? p[lang] ?? p.zh, `${p.zh} ${p.en}`.toLowerCase(), iconOf(p, iconAltOf(p.pin ?? p.zh, lang)), active)).join("\n")}
      </div>
      <div class="side-pages" data-side-primary>
${navEntries.map(([href, key, label, icon, terms]) => sideEntry(href, key, label, icon, terms, active, inSection)).join("\n")}
      </div>
      <div class="side-results" data-search-results hidden>
${searchablePages.map((p) => sideLink(p, lang, active)).join("\n")}
      </div>
      <p class="side-empty" data-search-empty hidden>${esc(t.noResults)}</p>
    </nav>
${sideSpotifyCard(t, lang, active)}
    <div class="side-foot">
${follow.map((f) => `      <a class="side-pill" href="${esc(f.url)}" title="${esc(f[lang])}"${f.url.startsWith("http") ? ' target="_blank" rel="noopener"' : ""}>${favicon(f.icon, f[lang])}<span>${esc(f[lang])}</span></a>`).join("\n")}
    </div>
    <div class="side-resizer" data-side-resize role="separator" aria-orientation="vertical" aria-controls="side" aria-label="${esc(t.resizeSide)}" aria-valuemin="192" aria-valuemax="420" aria-valuenow="256" tabindex="0"></div>
  </aside>`;
}

// ---------- tab bar + shell ----------

const X_BRAND_SVG = `<svg class="icon icon-x-brand" viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>`;

function tabbar(t, tab, otherHref = t.other.href, share) {
  const current = tab
    ? `
      <div class="tab" role="presentation" data-tab="${tab.url}" aria-current="page"><a href="${tab.url}" class="tab-link">${tab.icon}<span>${esc(tab.title)}</span></a><button type="button" class="tab-close" aria-label="${esc(t.closeTab)}">${I.x}</button></div>`
    : "";
  return `  <header class="bar" data-bar>
    <button class="tool menu-btn" type="button" data-menu aria-controls="side" aria-expanded="false" aria-label="${esc(t.menu)}">${I.menu}</button>
    <button class="tool side-expand-btn" type="button" data-side-expand aria-controls="side" aria-expanded="true" aria-label="${esc(t.expandSide)}" title="${esc(t.expandSide)}">${I.sidebar}</button>
    <nav class="tabs" data-tabs data-close-label="${esc(t.closeTab)}" aria-label="Tabs">
      <div class="tab tab-home" role="presentation" data-tab="${t.path}"${tab ? "" : ' aria-current="page"'}><a href="${t.path}" class="tab-link" aria-label="${esc(t.home)}">${I.home}<span class="tab-home-label">Jeffery Ho</span></a></div>${current}
    </nav>
    <div class="tools">
      <div class="visitor" data-visitor data-status="online" data-greeting-prefix="${esc(t.visitor.greetingPrefix)}" data-greeting-suffix="${esc(t.visitor.greetingSuffix)}" data-welcome-prefix="${esc(t.visitor.welcomePrefix)}" data-unavailable="${esc(t.visitor.unavailable)}" data-avatar-option="${esc(t.visitor.avatarOption)}" data-online-suffix="${esc(t.visitor.onlineSuffix)}" data-status-online="${esc(t.visitor.statusOnline)}" data-status-chat="${esc(t.visitor.statusChat)}" data-status-offline="${esc(t.visitor.statusOffline)}" data-status-hint="${esc(t.visitor.statusHint)}" data-action-chat="${esc(t.visitor.actionChat)}" data-chat-empty="${esc(t.visitor.chatEmpty)}" data-chat-no-peers="${esc(t.visitor.chatNoPeers)}" data-chat-pick="${esc(t.visitor.chatPickPeer)}" data-recent-empty="${esc(t.visitor.recentEmpty)}" data-locale="${esc(t.lang)}">
        <div class="visitor-peers-wrap" data-peers-wrap hidden>
          <div class="visitor-peers" data-visitor-peers></div>
          <div class="visitor-peer-pop" data-peer-pop hidden></div>
        </div>
        <div class="visitor-self" data-visitor-self>
          <button class="visitor-btn" type="button" data-visitor-btn aria-label="${esc(t.visitor.label)}" aria-expanded="false" aria-controls="visitor-pop">
            <span class="visitor-avatar-wrap" aria-hidden="true">
              <span class="visitor-avatar"><img class="visitor-img" data-visitor-img src="${BASE}icons/visitors/1.png" alt="" width="28" height="28" decoding="async"></span>
              <span class="visitor-dot"></span>
            </span>
            <svg class="visitor-caret" viewBox="0 0 12 12" width="10" height="10" fill="none" aria-hidden="true"><path d="M3 4.5 6 7.5 9 4.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </button>
          <div class="visitor-pop" id="visitor-pop" data-visitor-pop hidden>
            <div class="visitor-pop-head" role="status">
              <div class="visitor-status-anchor">
                <button type="button" class="visitor-pop-avatar-wrap" data-status-trigger aria-haspopup="menu" aria-expanded="false" aria-label="${esc(t.visitor.statusOnline + t.visitor.statusHint)}" title="${esc(t.visitor.statusOnline + t.visitor.statusHint)}">
                  <span class="visitor-pop-avatar"><img class="visitor-img" data-visitor-img src="${BASE}icons/visitors/1.png" alt="" width="36" height="36" decoding="async"></span>
                  <span class="visitor-dot" aria-hidden="true"></span>
                </button>
                <div class="visitor-status-menu" data-status-menu role="menu" hidden>
                  <button type="button" class="visitor-status-item" data-status-opt="online" role="menuitemradio" aria-checked="true"><span class="visitor-sdot is-online"></span><span>${esc(t.visitor.statusOnline)}</span><svg class="visitor-scheck" viewBox="0 0 12 12" width="11" height="11" fill="none" aria-hidden="true"><path d="M2.5 6.2 5 8.7 9.5 3.6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
                  <button type="button" class="visitor-status-item" data-status-opt="chat" role="menuitemradio" aria-checked="false"><span class="visitor-sdot is-chat"></span><span>${esc(t.visitor.statusChat)}</span><svg class="visitor-scheck" viewBox="0 0 12 12" width="11" height="11" fill="none" aria-hidden="true"><path d="M2.5 6.2 5 8.7 9.5 3.6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
                  <button type="button" class="visitor-status-item" data-status-opt="offline" role="menuitemradio" aria-checked="false"><span class="visitor-sdot is-offline"></span><span>${esc(t.visitor.statusOffline)}</span><svg class="visitor-scheck" viewBox="0 0 12 12" width="11" height="11" fill="none" aria-hidden="true"><path d="M2.5 6.2 5 8.7 9.5 3.6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
                </div>
              </div>
              <div class="visitor-pop-head-text">
                <div class="visitor-pop-title" data-visitor-title>
                  <span data-visitor-welcome>${esc(t.visitor.loading)}</span><button type="button" class="visitor-name-btn" data-name-edit aria-label="${esc(t.visitor.editNickname)}" title="${esc(t.visitor.editNickname)}" hidden><span data-visitor-name></span><svg class="visitor-name-pen" viewBox="0 0 12 12" width="10" height="10" fill="none" aria-hidden="true"><path d="M8.4 2.1a1.1 1.1 0 0 1 1.55 1.55L4.4 9.2 2 9.9l.7-2.4 5.7-5.4Z" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/></svg></button><input type="text" class="visitor-name-input" data-name-input maxlength="12" autocomplete="off" placeholder="${esc(t.visitor.nicknamePlaceholder)}" aria-label="${esc(t.visitor.editNickname)}" hidden>
                </div>
                <p class="visitor-pop-online" data-visitor-online hidden></p>
              </div>
            </div>
            <div class="visitor-controls">
              <button type="button" class="visitor-primary-btn" data-visitor-tab="avatar" aria-pressed="false">${esc(t.visitor.chooseAvatar)}</button>
            </div>
            <div class="visitor-recent" data-visitor-recent hidden>
              <div class="visitor-recent-bar">
                <p class="visitor-recent-head">${esc(t.visitor.recentTitle)}</p>
                <span class="visitor-recent-count" data-recent-count></span>
              </div>
              <div class="visitor-recent-filters" role="tablist" aria-label="${esc(t.visitor.recentTitle)}">
                <button type="button" class="visitor-filter-btn" data-recent-range="today" role="tab" aria-selected="false">${esc(t.visitor.filterToday)}</button>
                <button type="button" class="visitor-filter-btn" data-recent-range="7d" role="tab" aria-selected="false">${esc(t.visitor.filter7d)}</button>
                <button type="button" class="visitor-filter-btn" data-recent-range="30d" role="tab" aria-selected="false">${esc(t.visitor.filter30d)}</button>
                <button type="button" class="visitor-filter-btn" data-recent-range="all" role="tab" aria-selected="true">${esc(t.visitor.filterAll)}</button>
              </div>
              <div class="visitor-recent-list" data-visitor-recent-list></div>
            </div>
            <div class="visitor-picker" data-visitor-picker data-visitor-pane="avatar" role="group" aria-label="${esc(t.visitor.chooseAvatar)}" hidden></div>
            <div class="visitor-chat" data-visitor-pane="chat" hidden>
              <div class="visitor-chat-head">
                <div class="visitor-chat-peer" data-chat-peer></div>
                <button type="button" class="visitor-chat-back" data-chat-close aria-label="${esc(t.visitor.chatBack)}" title="${esc(t.visitor.chatBack)}"><svg viewBox="0 0 12 12" width="12" height="12" fill="none" aria-hidden="true"><path d="M3 3 9 9M9 3 3 9" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/></svg></button>
              </div>
              <div class="visitor-dm-bar" data-dm-bar hidden></div>
              <div class="visitor-chat-list" data-visitor-chat-list>
                <p class="visitor-chat-empty">${esc(t.visitor.chatEmpty)}</p>
              </div>
              <form class="visitor-chat-form" data-visitor-chat-form>
                <input class="visitor-chat-input" type="text" maxlength="120" autocomplete="off" placeholder="${esc(t.visitor.chatPlaceholder)}" data-visitor-chat-input aria-label="${esc(t.visitor.chatPlaceholder)}">
                <button class="visitor-chat-send" type="submit" data-visitor-chat-send>${esc(t.visitor.chatSend)}</button>
              </form>
              <p class="visitor-chat-note">${esc(t.visitor.chatNotice)}</p>
            </div>
          </div>
        </div>
      </div>
      <div class="share" data-share>
        <button class="tool share-btn" type="button" data-share-btn aria-label="${esc(t.share.label)}" title="${esc(t.share.label)}" aria-expanded="false" aria-controls="share-pop">${I.share}</button>
        <div class="share-pop" id="share-pop" data-share-pop hidden role="dialog" aria-label="${esc(t.share.heading)}">
          <div class="share-card">
            <div class="share-thumb-wrap">
              <img class="share-thumb" data-share-thumb src="${esc(share.image)}" alt="${esc(share.title)}" loading="lazy" decoding="async">
            </div>
            <div class="share-card-body">
              <span class="share-host" data-share-host>${esc(share.url.replace(/^https?:\/\//, ""))}</span>
              <strong class="share-title" data-share-title-el>${esc(share.title)}</strong>
              <p class="share-desc" data-share-desc-el>${esc(share.description)}</p>
            </div>
          </div>
          <div class="share-link-row">
            <span class="share-url" data-share-url-el title="${esc(share.url)}">${esc(share.url)}</span>
            <button type="button" class="share-copy-btn" data-share-copy data-label-copy="${esc(t.share.copy)}" data-label-copied="${esc(t.share.copied)}">${I.copy}${I.check}<span data-share-copy-text>${esc(t.share.copy)}</span></button>
          </div>
          <div class="share-actions">
            <a class="share-act" data-share-x href="https://x.com/intent/tweet?text=${encodeURIComponent(share.title)}&amp;url=${encodeURIComponent(share.url)}" target="_blank" rel="noopener">${X_BRAND_SVG}<span>${esc(t.share.shareX)}</span></a>
            <button type="button" class="share-act" data-share-native hidden>${I.share}<span>${esc(t.share.native)}</span></button>
          </div>
        </div>
      </div>
      <a class="tool" href="${otherHref}" data-lang-switch data-other-base="${t.other.href}" hreflang="${t.other.lang}" lang="${t.other.lang}" aria-label="${esc(t.other.aria)}" data-no-tab>${t.other.label}</a>
      <button class="tool" type="button" data-theme-toggle data-label-system="${esc(t.theme.system)}" data-label-light="${esc(t.theme.light)}" data-label-dark="${esc(t.theme.dark)}" aria-label="${esc(t.theme.system)}">${I.system}${I.light}${I.dark}</button>
    </div>
  </header>`;
}

function shell({ t, lang, url, tab, panel, title, otherHref, share }) {
  const enAttrs =
    (share.titleEn ? ` data-share-title-en="${esc(share.titleEn)}"` : "") +
    (share.descriptionEn ? ` data-share-desc-en="${esc(share.descriptionEn)}"` : "");
  return `<body data-home="${t.path}">
<div class="app">
${sidebar(t, lang, url)}
  <div class="side-scrim" data-scrim hidden></div>
  <div class="work">
${tabbar(t, tab, otherHref, share)}
    <div class="panels" data-panels>
      <main class="panel" data-panel="${url}" data-title="${esc(title)}" data-share-title="${esc(share.title)}" data-share-desc="${esc(share.description)}" data-share-image="${esc(share.image)}" data-share-url="${esc(share.url)}"${enAttrs}>
${panel}
        <footer class="foot"><span>© 2026 Jeffery Ho</span></footer>
      </main>
    </div>
  </div>
</div>
<template data-tpl="projects">${I.folder}</template>
<template data-tpl="writing">${I.pen}</template>
<template data-tpl="photography">${I.photo}</template>
<template data-tpl="tools">${I.tools}</template>
<template data-tpl="map">${I.map}</template>
<template data-tpl="music">${SPOTIFY_MARK_SVG}</template>
<template data-tpl="close">${I.x}</template>
<script src="${ICONS_URL}" defer></script>
<script src="${JS_URL}" defer></script>
</body>`;
}

const ventureCoverSize = { w: 1200, h: 1200 };
const siteImage = (t) => ({ url: SITE + imgUrl(t.og), w: 1200, h: 630, alt: t.ogAlt });
function sectionImage(rel, lang, alt) {
  const key = rel.replace(/^\/|\/$/g, "");
  const file = lang === "en" ? `og/${key}-en.png` : `og/${key}.png`;
  if (existsSync(join(OUT, file))) return { url: SITE + imgUrl(file), w: 1200, h: 630, alt };
  return siteImage(i18n[lang]);
}

// ---------- homepage ----------

function featuredCard(p, lang) {
  const title = p[lang] ?? p.zh;
  const summary = typeof p.summary === "object" ? p.summary[lang] : p.summary;
  const tag = p.d ? p.d[lang] : "";
  const tabHref = urlOf(p);
  const siteHref = p.href;
  const host = new URL(siteHref).hostname.replace(/^www\./, "");
  const store = p.store
    ? `<a class="card-link" href="${esc(p.store.href)}" target="_blank" rel="noopener" data-no-tab>${esc(p.store[lang])}</a>`
    : "";
  return `            <article class="card card-featured">
              <a class="thumb" href="${tabHref}"><img src="${imgUrl(`covers/${p.cover}`)}" alt="${esc(coverAltOf(title, lang))}" width="${ventureCoverSize.w}" height="${ventureCoverSize.h}" decoding="async"></a>
              <span class="card-body">${iconOf(p, iconAltOf(p.pin ?? title, lang))}<span class="card-text"><span class="card-top"><h2 class="card-title"><a href="${tabHref}">${esc(title)}</a></h2>${tag ? `<span class="card-meta">${esc(tag)}</span>` : ""}</span>${summary ? `<span class="card-desc">${esc(summary)}</span>` : ""}<span class="card-links"><a class="card-link" href="${esc(siteHref)}" target="_blank" rel="noopener" data-no-tab>${esc(host)}</a>${store}</span></span></span>
            </article>`;
}

function writingRow(p, t, lang, fmtDate = t.date, { src = true } = {}) {
  const title = p[lang] ?? p.zh;
  const d = dateOf(p);
  const srcTag = src && p.src ? `<span class="row-src">${esc(p.src[lang])}</span>` : "";
  return `            <li><a class="writing-row" href="${urlOf(p)}"><span class="item-title row-title">${esc(title)}</span>${srcTag}<time class="row-date" datetime="${d}">${esc(fmtDate(d))}</time></a></li>`;
}

const UBTECH_SVG = `<svg class="work-logo" viewBox="0 0 1093.62 272.27" fill="currentColor" aria-hidden="true"><path d="M431.18,105.42c0,9.23-7.48,16.75-16.76,16.75c-9.26,0-16.76-7.52-16.76-16.75c0-9.28,7.5-16.81,16.76-16.81C423.69,88.61,431.18,96.14,431.18,105.42"/><path d="M568.67,245.73c-9.64,7.39-39.19,26.54-88.08,26.54c-47.28,0-78.58-19.8-88.03-26.69l9.69-14.19c0.24,0.18,31.58,23.24,78.34,23.24c49.19,0,76.95-21.96,77.99-22.91L568.67,245.73z"/><path d="M570.37,2.46c-8.63,7.98-30.31,10.94-41.94,10.94c-0.63,0-1.2,0-1.79-0.05h-32.78l4.37,4.51c6.31,6.46,10.08,15.6,10.08,24.44v2.64l20.83,0.05c9.29,0,37.53,0,55.57-15.16l1.56-1.31L573.05,0L570.37,2.46z"/><path d="M456.58,10.01h-84.15v30.67h78.37c2.34,0,13.98,0.76,13.98,15.97v162.26h31.61V50.37C496.39,31.75,485.97,10.01,456.58,10.01"/><path d="M129.63,134.43c0,19.49-4.27,34.2-12.71,43.7c-8.37,9.4-20.59,14.18-36.33,14.18c-15.8,0-28.05-4.78-36.4-14.18c-8.43-9.5-12.71-24.21-12.71-43.7V8.5H0v125.59c0,29.61,7.35,51.91,21.8,66.26c14.45,14.34,34.23,21.6,58.8,21.6c24.5,0,44.28-7.27,58.73-21.6c14.47-14.34,21.78-36.64,21.78-66.26V8.5h-31.48V134.43z"/><path d="M340.56,121.15c-4-4.19-8.47-7.58-13.34-10.1c-2.46-1.27-4.96-2.37-7.47-3.23c1.31-0.73,2.63-1.54,3.91-2.39c3.73-2.46,7.15-5.49,10.46-9.34c3.21-3.71,5.89-8.07,8.01-12.96c2.15-4.93,3.26-10.62,3.26-16.89c0-8.26-1.45-16.03-4.3-23.05c-2.87-7.18-7.24-13.42-13.02-18.5c-5.73-5.1-12.89-9.11-21.26-11.92c-8.39-2.83-18.2-4.27-29.15-4.27h-75.89v210.41h76.15c12.63,0,23.81-1.55,33.24-4.53c9.49-3.04,17.53-7.37,23.88-12.85c6.4-5.51,11.21-12.21,14.27-19.87c3.07-7.57,4.61-15.99,4.61-25.04c0-7.65-1.24-14.5-3.69-20.37C347.74,130.39,344.48,125.31,340.56,121.15 M232.64,37.24h45.01c11.51,0,20.72,2.43,27.3,7.25c6.46,4.7,9.59,11.41,9.59,20.52c0,5.05-0.93,9.58-2.8,13.44c-1.9,3.99-4.4,7.17-7.63,9.75c-3.24,2.6-7.14,4.58-11.57,5.92c-4.51,1.34-9.43,2.01-14.64,2.01h-16.2v28.45h15.61c7.15,0,13.64,0.59,19.23,1.75c5.58,1.18,10.38,3.04,14.32,5.58c3.88,2.47,6.89,5.73,8.99,9.65c2.12,3.98,3.2,9.04,3.2,15.04c0,10.76-3.77,18.82-11.57,24.66c-7.92,5.9-19.31,8.91-33.84,8.91h-45.01V37.24z"/><path d="M900.06,183.74c-6.5,3.14-13.52,5.48-20.83,6.95c-7.45,1.48-15.03,2.23-22.46,2.23c-22.2,0-39.44-6.98-51.25-20.68c-11.87-13.86-17.91-33.57-17.91-58.55c0-25.39,6.19-45.17,18.36-58.79c12.1-13.52,29.09-20.39,50.48-20.39c16.78,0,30.85,2.58,41.79,7.66l2.76,1.28l8.28-27.05l-2.11-0.97c-7.26-3.34-14.91-5.84-22.76-7.48c-7.83-1.66-17.31-2.52-28.23-2.52c-15.9,0-30.29,2.69-42.72,7.98c-12.5,5.33-23.13,12.88-31.54,22.46c-8.43,9.59-14.89,21.12-19.25,34.4c-4.33,13.2-6.53,27.81-6.53,43.42c0,15.97,1.99,30.76,5.89,43.99c3.97,13.31,10.13,24.83,18.34,34.32c8.22,9.48,18.75,16.93,31.26,22.14c12.44,5.18,27.46,7.81,44.56,7.81c10.32,0,19.87-0.93,28.39-2.8c8.58-1.84,16.84-4.7,24.47-8.42l2.04-1l-8.19-27.35L900.06,183.74z"/><polygon points="1062.14,8.51 1062.14,95.55 970.48,95.55 970.48,8.51 939,8.51 939,218.92 970.48,218.92 970.48,125.17 1062.14,125.17 1062.14,218.92 1093.62,218.92 1093.62,8.51"/><rect x="650.18" y="97.06" width="73.21" height="31.72"/><path d="M660.01,6.51c-6.19,0-27.62,1.22-43.99,16.81c-11.85,11.32-17.85,26.96-17.85,46.47l0.09,85.46c-0.27,2.71-2.13,27.02,14.56,45.45c11.18,12.32,27.26,18.58,47.83,18.58h78.36v-31.64h-78.36c-11.21,0-19.39-2.69-24.31-8.03c-6.94-7.55-6.81-19.17-6.59-22.84v-87c0-10.48,2.67-18.39,7.95-23.5c8.06-7.75,20.59-8.14,23.03-8.14l78.28,0.02V6.56l-76.78,0.02C661.85,6.55,661.09,6.51,660.01,6.51"/></svg>`;

function promptStack(lang) {
  const cards = ventures
    .map((v) => {
      const title = v[lang] ?? v.zh;
      return `<a class="prompt-app" href="${urlOf(v)}" data-tab-title="${esc(title)}" title="${esc(title)}" aria-label="${esc(title)}"><img src="${imgUrl(`icons/${FAVICON[v.slug]}`)}" width="30" height="30" alt="${esc(iconAltOf(v.pin ?? title, lang))}" decoding="async"></a>`;
    })
    .join("");
  return `<span class="prompt-apps">${cards}</span>`;
}

function homePanel(lang) {
  const t = i18n[lang];
  const recentWriting = home.writing.slice(0, 3);
  return `        <div class="home-page">
          <div class="home-banner">
            <img src="${imgUrl("covers/home-cover.jpg")}" alt="Explore. Experience. Express." width="2172" height="724" fetchpriority="high" decoding="async">
          </div>
          <section class="home home-with-banner">
            <header class="home-hero">
              <img class="home-avatar" src="${imgUrl("avatar.png")}" width="84" height="84" alt="${esc(t.avatarAlt)}" decoding="async">
              <h1 class="home-studio">Jeffery Ho</h1>
              <p class="home-slogan">${esc(t.slogan)}</p>
            </header>
            <div class="home-intro">
              <div class="home-bio">
${t.bio.map((line) => `                <p>${esc(line)}</p>`).join("\n")}
              </div>
              <div class="home-work">
                <span class="home-work-label">Work at</span>
                <div class="home-work-list">
                  <a class="home-work-item" href="https://www.ubtrobot.com/" target="_blank" rel="noopener">${UBTECH_SVG}<span class="sr-only">UBTECH</span></a>
                </div>
              </div>
            </div>
            <div class="prompt">
              <p class="prompt-text"><span class="typed" data-typed>${esc(t.promptLead)}${promptStack(lang)}${esc(t.promptTail)}</span></p>
              <a class="prompt-btn" href="https://x.com/JefferyHo_" target="_blank" rel="noopener">${esc(t.contact)}${X_BRAND_SVG}</a>
            </div>
            <div class="featured-grid home-ventures">
${ventures.map((p) => featuredCard(p, lang)).join("\n")}
            </div>
            <section class="home-sec" aria-labelledby="sec-writing">
              <div class="sec-head">
                <h2 id="sec-writing">${esc(t.curated.writing)}</h2>
                <a class="sec-more" href="${t.path}writing/" data-tab-title="${esc(t.sections.thoughts)}"><span>${esc(t.curated.allWriting(home.writing.length))}</span>${I.chevron}</a>
              </div>
              <ul class="writing-list">
${recentWriting.map((p) => writingRow(p, t, lang)).join("\n")}
              </ul>
            </section>
            <section class="home-sec" aria-labelledby="sec-friends">
              <div class="sec-head">
                <h2 id="sec-friends">${esc(t.curated.friends)}</h2>
              </div>
              <div class="friends-list">
${friends.map((f) => `                <a class="friend-link" href="${esc(f.href)}" target="_blank" rel="noopener"><img class="friend-icon" src="${imgUrl(`icons/${f.icon}`)}" width="20" height="20" alt="${esc(f.name)}" decoding="async"><span>${esc(f.name)}</span></a>`).join("\n")}
              </div>
            </section>
          </section>
        </div>`;
}

// ---------- secondary index pages (/projects/, /writing/, /photography/, /tools/, /map/) ----------

function indexDoc({ lang, rel, heading, iconKey, description, panel, listItems }) {
  const t = i18n[lang];
  const pageUrl = `${t.path}${rel}`;
  const pageAbs = SITE + pageUrl;
  const otherHref = `${t.other.href}${rel}`;
  const title = `${heading} · Jeffery Ho`;
  const breadcrumb = breadcrumbList([
    { name: t.home, url: SITE + t.path },
    { name: heading, url: pageAbs },
  ]);
  const collection = {
    "@type": "CollectionPage",
    "@id": `${pageAbs}#webpage`,
    name: title,
    description,
    url: pageAbs,
    inLanguage: t.lang,
    author: personRef(),
    breadcrumb: { "@id": breadcrumb["@id"] },
  };
  const nodes = [collection, breadcrumb];
  if (listItems?.length) {
    const list = itemListNode(`${pageAbs}#list`, heading, listItems);
    collection.mainEntity = { "@id": list["@id"] };
    nodes.push(list);
  }
  const jsonld = jsonLdGraph(nodes);
  const extra = `\n  <meta property="og:locale:alternate" content="${t.altLocale}">`;
  const image = sectionImage(rel, lang, title);
  const share = { title, description, image: image.url, url: pageAbs };
  return `<!doctype html>
<html lang="${t.lang}">
${head({ t, title, description, url: pageAbs, image, alternates: rel, type: "website", jsonld, extra })}
${shell({ t, lang, url: pageUrl, tab: { url: pageUrl, title: heading, icon: renderIcon(iconKey) }, panel, title, otherHref, share })}
</html>
`;
}

function projectDetailCard(p, lang) {
  const title = p[lang] ?? p.zh;
  const rawPeriod = p.meta?.周期 ?? p.meta?.日期 ?? "";
  const period = lang === "en" ? rawPeriod.replace("至今", "Present") : rawPeriod;
  const tagBits = [p.d?.[lang], period].filter(Boolean);
  const summary = typeof p.summary === "object" ? p.summary[lang] : lang === "zh" ? p.summary : "";
  return `            <a class="card card-project" href="${urlOf(p)}">
              <span class="thumb"><img src="${imgUrl(`covers/${p.cover}`)}" alt="${esc(coverAltOf(title, lang))}" width="1000" height="562" loading="lazy" decoding="async"></span>
              <span class="card-body">${iconOf(p, title)}<span class="card-text"><span class="card-top"><span class="card-title">${esc(title)}</span>${tagBits.length ? `<span class="card-meta">${esc(tagBits.join(" · "))}</span>` : ""}</span>${summary ? `<span class="card-desc">${esc(summary)}</span>` : ""}</span></span>
            </a>`;
}

function projectsPage(lang) {
  const t = i18n[lang];
  const heading = t.sections.projects;
  const lead = t.curated.projectsLead;
  const description = t.geo.projects;
  const panel = `        <section class="home index-page">
          <header class="index-head">
            <h1>${esc(heading)}</h1>
            <p class="index-lead">${esc(lead)}</p>
          </header>
          <section class="home-sec" aria-labelledby="proj-indie">
            <div class="sec-head">
              <h2 id="proj-indie">${esc(t.groups.indie)}</h2>
            </div>
            <div class="featured-grid">
${ventures.map((p) => featuredCard(p, lang)).join("\n")}
            </div>
            <div class="indie-grid">
${home.indie.map((p) => projectDetailCard(p, lang)).join("\n")}
            </div>
          </section>
          <section class="home-sec" aria-labelledby="proj-work">
            <div class="sec-head">
              <h2 id="proj-work">${esc(t.groups.work)}</h2>
            </div>
            <div class="projects-grid">
${home.work.map((p) => projectDetailCard(p, lang)).join("\n")}
            </div>
          </section>
        </section>`;
  const listItems = [
    ...ventures.map((p) => ({ name: p[lang] ?? p.zh, url: p.href })),
    ...home.indie.map((p) => ({ name: p[lang] ?? p.zh, url: SITE + urlOf(p) })),
    ...home.work.map((p) => ({ name: p[lang] ?? p.zh, url: SITE + urlOf(p) })),
  ];
  return indexDoc({ lang, rel: "projects/", heading, iconKey: "folder", description, panel, listItems });
}

function writingPage(lang) {
  const t = i18n[lang];
  const heading = t.sections.thoughts;
  const lead = t.curated.thoughtsLead;
  const description = t.geo.writing;
  const rowOpts = { src: false };
  const higPage = bySlug["rereading-hig"];
  const higHeading = higPage[lang] ?? higPage.zh;
  const panel = `        <section class="home index-page index-writing">
          <header class="index-head">
            <h1>${esc(heading)}</h1>
            <p class="index-lead">${esc(lead)}</p>
          </header>
          <ul class="writing-list writing-feed">
${home.writing.map((p) => writingRow(p, t, lang, t.date, rowOpts)).join("\n")}
          </ul>
          <section class="home-sec" aria-labelledby="sec-hig">
            <div class="sec-head">
              <h2 id="sec-hig">${esc(higHeading)}</h2>
            </div>
            <ol class="writing-list">
${chapters.map((c) => writingRow(c, t, lang, t.date, rowOpts)).join("\n")}
            </ol>
          </section>
          <section class="home-sec" id="sec-about-wrap" aria-labelledby="sec-about">
            <div class="sec-head">
              <h2 id="sec-about">${esc(t.sections.about)}</h2>
            </div>
            <ul class="writing-list">
${home.about.map((p) => writingRow(p, t, lang, t.date, rowOpts)).join("\n")}
            </ul>
          </section>
        </section>`;
  const listItems = [...home.writing, ...chapters, ...home.about].map((p) => ({
    name: p[lang] ?? p.zh,
    url: SITE + urlOf(p),
  }));
  return indexDoc({ lang, rel: "writing/", heading, iconKey: "pen", description, panel, listItems });
}

function photographyPage(lang) {
  const t = i18n[lang];
  const heading = t.sections.photography;
  const lead = t.curated.photographyLead;
  const description = t.geo.photography;
  const cards = home.photography
    .map((p) => {
      const title = p[lang] ?? p.zh;
      const note = p.d ? p.d[lang] : "";
      const summary = typeof p.summary === "object" ? p.summary[lang] : lang === "zh" ? p.summary : "";
      return `            <a class="card card-featured" href="${urlOf(p)}">
              <span class="thumb"><img src="${imgUrl(`covers/${p.cover}`)}" alt="${esc(coverAltOf(title, lang))}" width="1000" height="562" decoding="async"></span>
              <span class="card-body"><span class="card-text"><span class="card-top"><span class="card-title">${esc(title)}</span>${note ? `<span class="card-meta">${esc(note)}</span>` : ""}</span>${summary ? `<span class="card-desc">${esc(summary)}</span>` : ""}</span></span>
            </a>`;
    })
    .join("\n");
  const panel = `        <section class="home index-page">
          <header class="index-head">
            <h1>${esc(heading)}</h1>
            <p class="index-lead">${esc(lead)}</p>
          </header>
          <div class="featured-grid photo-index-grid">
${cards}
          </div>
        </section>`;
  const listItems = home.photography.map((p) => ({ name: p[lang] ?? p.zh, url: SITE + urlOf(p) }));
  return indexDoc({ lang, rel: "photography/", heading, iconKey: "photo", description, panel, listItems });
}

function toolCard(item, lang) {
  return `            <a class="tool-card" data-cat="${esc(item.category)}" href="${esc(item.href)}" target="_blank" rel="noopener">
              <span class="tool-head">
                <img class="tool-icon" src="${imgUrl(`icons/${item.icon}`)}" width="44" height="44" alt="${esc(item.name)}" decoding="async">
                <span class="tool-heading">
                  <span class="tool-name-row"><span class="tool-name">${esc(item.name)}</span>${I.ext}</span>
                  <span class="tool-tag">${esc(item.tag[lang])}</span>
                </span>
              </span>
              <span class="tool-desc">${esc(item.desc[lang])}</span>
            </a>`;
}

function toolsPage(lang) {
  const t = i18n[lang];
  const heading = t.sections.tools;
  const lead = t.curated.toolsLead;
  const description = t.geo.tools(tools.length);
  const filterLabel = lang === "en" ? "Filter by category" : "按分类筛选";
  const filtersHtml = toolCategories
    .map((cat) => {
      const count = cat.key === "all" ? tools.length : tools.filter((item) => item.category === cat.key).length;
      return `            <button type="button" class="tool-filter" data-tool-filter="${cat.key}" aria-pressed="${cat.key === "all" ? "true" : "false"}"><span>${esc(cat[lang])}</span><span class="tool-filter-count">${count}</span></button>`;
    })
    .join("\n");
  const panel = `        <section class="home index-page">
          <header class="index-head">
            <h1>${esc(heading)}</h1>
            <p class="index-lead">${esc(lead)}</p>
          </header>
          <div class="tools-filters" role="group" aria-label="${filterLabel}">
${filtersHtml}
          </div>
          <div class="tools-grid">
${tools.map((item) => toolCard(item, lang)).join("\n")}
          </div>
        </section>`;
  const listItems = tools.map((item) => ({ name: item.name, url: item.href }));
  return indexDoc({ lang, rel: "tools/", heading, iconKey: "tools", description, panel, listItems });
}

function mapPage(lang) {
  const t = i18n[lang];
  const heading = t.sections.map;
  const lead = t.curated.mapLead(footprints.length);
  const description = t.geo.map(footprints.length);
  const groups = [];
  for (const place of footprints) {
    const key = place.home ? t.mapUi.baseGroup : place.date.slice(0, 7).replace("-", ".");
    if (!groups.length || groups[groups.length - 1][0] !== key) groups.push([key, []]);
    groups[groups.length - 1][1].push(place);
  }
  const mapPayload = footprints.map((p) => ({
    slug: p.slug,
    name: p[lang],
    region: p.region[lang],
    lat: p.lat,
    lng: p.lng,
    home: !!p.home,
    wgs84: !!p.wgs84,
    meta: p.home ? t.mapUi.baseMeta : t.date(p.date),
    gmaps: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.zh} ${p.en}`)}`,
  }));
  const groupHtml = groups
    .map(
      ([label, list]) => `            <section class="year-group map-group" aria-label="${esc(label)}">
              <h2 class="year-head">${esc(label)}</h2>
              <div class="city-list">
${list
  .map((p) => {
    const sub = p.home ? t.mapUi.baseMeta : t.shortDate(p.date);
    return `                <button type="button" class="city-chip${p.home ? " city-home" : ""}" data-city="${p.slug}">
                  <span class="city-name">${esc(p[lang])}</span>
                  <span class="city-sub">${esc(sub)}</span>
                </button>`;
  })
  .join("\n")}
              </div>
            </section>`
    )
    .join("\n");

  const panel = `        <section class="home index-page index-map">
          <header class="index-head">
            <h1>${esc(heading)}</h1>
            <p class="index-lead">${esc(lead)}</p>
          </header>
          <div class="map-frame">
            <div class="map-canvas" data-map data-map-hl="${lang === "en" ? "en" : "zh-CN"}" data-open-label="${esc(t.mapUi.openGmaps)}" data-leaflet-css="${LEAFLET_CSS_URL}" data-leaflet-js="${LEAFLET_JS_URL}" role="region" aria-label="${esc(t.mapUi.label)}"></div>
            <button type="button" class="map-reset" data-map-reset>${esc(t.mapUi.reset)}</button>
            <script type="application/json" data-map-places>${JSON.stringify(mapPayload).replace(/</g, "\\u003c")}</script>
          </div>
          <div class="year-stack map-stack">
${groupHtml}
          </div>
        </section>`;
  return indexDoc({ lang, rel: "map/", heading, iconKey: "map", description, panel });
}

function musicPage(lang) {
  const t = i18n[lang];
  const ui = t.spotifyUi;
  const heading = t.sections.music;
  const description = t.geo.music(spotifyArtists.length, spotifyAlbums.length);
  const tabs = [
    ["artists", ui.tabArtists, spotifyArtists.length],
    ["albums", ui.tabAlbums, spotifyAlbums.length],
  ];
  const artistsPayload = spotifyArtists.map((a) => ({
    id: a.id,
    name: a.name,
    genres: a.genres || [],
    cover: a.cover ? imgUrl(a.cover) : "",
    url: a.url,
    myTracks: (a.myTracks || []).map((tr) => ({
      id: tr.id || "",
      name: tr.name,
      artists: tr.artists || a.name,
      album: tr.album || "",
      cover: tr.cover ? imgUrl(tr.cover) : a.cover ? imgUrl(a.cover) : "",
      durationMs: tr.durationMs || 0,
      url: tr.url || "",
      previewUrl: tr.previewUrl || "",
    })),
    albums: (a.albums || []).map((al) => ({
      id: al.id,
      name: al.name,
      year: al.year,
      albumType: al.albumType || "album",
      totalTracks: al.totalTracks || 0,
      cover: al.cover ? imgUrl(al.cover) : "",
      url: al.url,
    })),
  }));
  const albumsPayload = spotifyAlbums.map((al) => ({
    id: al.id,
    name: al.name,
    artists: al.artists,
    year: al.year,
    totalTracks: al.totalTracks || al.tracks.length,
    cover: al.cover ? imgUrl(al.cover) : "",
    url: al.url,
    tracks: (al.tracks || []).map((tr) => ({
      id: tr.id || "",
      name: tr.name,
      artists: tr.artists || al.artists,
      cover: al.cover ? imgUrl(al.cover) : "",
      durationMs: tr.durationMs || 0,
      url: tr.url || "",
      previewUrl: tr.previewUrl || "",
    })),
  }));

  const artistCardsHtml = artistsPayload
    .map((a) => {
      const avatarHtml = a.cover
        ? `<img src="${a.cover}" width="300" height="300" alt="${esc(a.name)}" loading="lazy" decoding="async">`
        : `<span class="spotify-cover-fallback" aria-hidden="true">${SPOTIFY_MARK_SVG}</span>`;
      const sub = a.genres.length ? a.genres.join(" · ") : ui.artistRole;
      return `              <button type="button" class="spotify-card spotify-artist-card" data-artist-id="${esc(a.id)}" aria-pressed="false">
                <span class="spotify-cover spotify-avatar">
                  ${avatarHtml}
                </span>
                <span class="spotify-card-info">
                  <span class="spotify-card-title">${esc(a.name)}</span>
                  <span class="spotify-card-meta">${esc(sub)}</span>
                </span>
              </button>`;
    })
    .join("\n");

  const albumCardsHtml = albumsPayload
    .map((al) => {
      const coverHtml = al.cover
        ? `<img src="${al.cover}" width="300" height="300" alt="${esc(coverAltOf(al.name, lang))}" loading="lazy" decoding="async">`
        : `<span class="spotify-cover-fallback" aria-hidden="true">${SPOTIFY_MARK_SVG}</span>`;
      const meta = [al.artists, al.year].filter(Boolean).join(" · ");
      const badge = al.tracks.length > 1 ? `<span class="spotify-card-badge">${esc(ui.topTracksBadge(al.tracks.length))}</span>` : "";
      return `              <button type="button" class="spotify-card" data-album-id="${esc(al.id)}" aria-pressed="false">
                <span class="spotify-cover">
                  ${coverHtml}
                </span>
                <span class="spotify-card-info">
                  <span class="spotify-card-title">${esc(al.name)}</span>
                  <span class="spotify-card-meta">${esc(meta)}</span>
                  ${badge}
                </span>
              </button>`;
    })
    .join("\n");

  const profileLink = spotifyData.profile?.url
    ? `\n            <a class="tool-filter spotify-profile-pill" href="${esc(spotifyData.profile.url)}" target="_blank" rel="noopener">${SPOTIFY_MARK_SVG}<span>${esc(ui.openProfile)}</span>${I.ext}</a>`
    : "";

  const panel = `        <section class="home index-page index-spotify" data-spotify-app data-lang="${lang}">
          <header class="index-head">
            <h1>${esc(heading)}</h1>
          </header>
          <div class="tools-filters spotify-filters" role="group" aria-label="${lang === "en" ? "Switch Spotify view" : "切换音乐视图"}">
${tabs
  .map(
    ([key, label, count]) =>
      `            <button type="button" class="tool-filter" data-spotify-view="${key}" aria-pressed="${key === "artists" ? "true" : "false"}"><span>${esc(label)}</span><span class="tool-filter-count">${count}</span></button>`
  )
  .join("\n")}${profileLink}
          </div>
          <section class="spotify-sec" data-spotify-section="artists" aria-label="${esc(ui.tabArtists)}">
            <div class="spotify-grid spotify-artist-grid">
${artistCardsHtml}
            </div>
          </section>
          <section class="spotify-sec" data-spotify-section="albums" aria-label="${esc(ui.tabAlbums)}" hidden>
            <div class="spotify-grid">
${albumCardsHtml}
            </div>
          </section>
          <div class="spotify-drawer-scrim" data-spotify-scrim hidden></div>
          <aside class="spotify-drawer" data-spotify-drawer hidden aria-label="${esc(heading)}">
            <div class="spotify-drawer-bar">
              <span class="spotify-drawer-kind" data-drawer-kind></span>
              <button type="button" class="tool spotify-drawer-close" data-spotify-close aria-label="${esc(ui.closeDetail)}" title="${esc(ui.closeDetail)}">${I.x}</button>
            </div>
            <div class="spotify-drawer-scroll" data-drawer-body></div>
          </aside>
          <script type="application/json" data-spotify-data>${JSON.stringify({
            artists: artistsPayload,
            albums: albumsPayload,
            i18n: {
              artistRole: ui.artistRole,
              albumLabel: ui.albumLabel,
              singleLabel: ui.singleLabel,
              openInSpotify: ui.openInSpotify,
              artistTracksHead: ui.artistTracksHead,
              artistAlbumsHead: ui.artistAlbumsHead,
              albumTracksHead: ui.albumTracksHead,
              tracksSuffix: lang === "en" ? " tracks" : " 首",
            },
          }).replace(/</g, "\\u003c")}</script>
        </section>`;
  const listItems = [
    ...artistsPayload.map((a) => ({ name: a.name, url: a.url })),
    ...albumsPayload.map((al) => ({ name: al.name, url: al.url })),
  ];
  return indexDoc({ lang, rel: "music/", heading, iconKey: "music", description, panel, listItems });
}

function homePage(lang) {
  const t = i18n[lang];
  const pageAbs = SITE + t.path;
  const jsonld = jsonLdGraph(
    {
      "@type": "ProfilePage",
      "@id": `${pageAbs}#webpage`,
      url: pageAbs,
      name: t.title,
      description: t.description,
      inLanguage: t.lang,
      mainEntity: personRef(),
      mentions: ventures.map(productRef),
    },
    personNode(t),
    ...ventures.map((v) => productNode(v, lang)),
  );
  const extra = `
  <meta property="og:locale:alternate" content="${t.altLocale}">
  <meta property="profile:first_name" content="Jeffery">
  <meta property="profile:last_name" content="Ho">`;

  const homeImg = siteImage(t);
  const homeShare = { title: t.title, description: t.description, image: homeImg.url, url: pageAbs };
  return `<!doctype html>
<html lang="${t.lang}">
${head({ t, title: t.title, description: t.description, url: pageAbs, image: homeImg, alternates: true, type: "profile", jsonld, extra })}
${shell({ t, lang, url: t.path, tab: null, panel: homePanel(lang), title: t.title, share: homeShare })}
</html>
`;
}

// ---------- article pages ----------

function resolver(page) {
  return (href) => {
    if (!href) return null;
    const internal = href.startsWith("/") || /^https?:\/\/(www\.)?(jefferyho\.com|[\w-]+\.notion\.site|notion\.so)\//.test(href);
    if (!internal) return { href };
    const m = /([0-9a-f]{32})(?![0-9a-f])/.exec(href.replace(/-/g, ""));
    if (!m) return null;
    if (m[1] === hex(page.id)) return null; // table-of-contents links back to the same page
    const target = byHex[m[1]];
    return target ? { href: urlOf(target) } : null;
  };
}

function chapterList() {
  return `<ol class="chapters">
${chapters.map((c) => `  <li><a href="${urlOf(c)}"><span class="item-title">${esc(c.zh)}</span><span class="item-meta"><time datetime="${dateOf(c)}">${esc(i18n.zh.date(dateOf(c)))}</time></span></a></li>`).join("\n")}
</ol>`;
}

// Gives each prose h2/h3 an id and returns the outline for the "on this page" rail.
function outline(html) {
  const items = [];
  const out = html.replace(/<(h[23])([^>]*)>([\s\S]*?)<\/\1>/g, (m, tag, attrs, inner) => {
    const text = inner.replace(/<[^>]+>/g, "").trim();
    if (!text) return m;
    const id = `s-${items.length + 1}`;
    items.push({ tag, id, text });
    return `<${tag} id="${id}"${attrs}>${inner}</${tag}>`;
  });
  return { html: out, items };
}

function tocRail(items, t) {
  if (items.length < 3) return "";
  return `<nav class="toc" aria-label="${esc(t.toc)}">
        <ul>
${items.map((h) => `          <li class="toc-${h.tag}"><a href="#${h.id}" data-toc>${h.text}</a></li>`).join("\n")}
        </ul>
      </nav>`;
}

function crumbs(p) {
  const t = i18n.zh;
  const section = p.section === "writing" ? p.group : p.section;
  const indexHref =
    p.section === "projects"
      ? `${BASE}projects/`
      : p.section === "writing"
        ? `${BASE}writing/`
        : p.section === "photography"
          ? `${BASE}photography/`
          : p.section === "about"
            ? `${BASE}writing/#sec-about-wrap`
            : null;
  const tabTitle =
    p.section === "projects"
      ? t.sections.projects
      : p.section === "writing" || p.section === "about"
        ? t.sections.thoughts
        : p.section === "photography"
          ? t.sections.photography
          : "";
  const label = esc(t.sections[section]);
  const parts = [indexHref ? `<a href="${indexHref}" data-tab-title="${esc(tabTitle)}">${label}</a>` : `<span>${label}</span>`];
  if (p.parent) parts.push(`<a href="${urlOf(bySlug[p.parent])}">${esc(bySlug[p.parent].zh)}</a>`);
  return `<nav class="crumbs" aria-label="面包屑">${parts.join('<span aria-hidden="true">/</span>')}</nav>`;
}

function articlePage(p) {
  const t = i18n.zh;
  const d = data[p.id];
  const url = SITE + urlOf(p);
  const ctx = {
    media: `${BASE}media/`,
    mediaUrl: (file) => (existsSync(join(OUT, "media", file)) ? imgUrl(`media/${file}`) : `${BASE}media/${file}`),
    resolveLink: resolver(p),
    collection: () => (p.slug === "rereading-hig" ? chapterList() : null),
    fallbackAlt: p.section === "photography" ? p.zh : "",
  };
  const { html: bodyHtml, items: headings } = outline(renderBlocks(d.body, ctx));
  const text = textOf(d.body);
  const summaryZh = typeof p.summary === "object" ? p.summary.zh : p.summary;
  const summaryEn = typeof p.summary === "object" ? p.summary.en : "";
  const description = summaryZh ?? (text ? text.slice(0, 110) + (text.length > 110 ? "…" : "") : `${p.zh} · Jeffery Ho`);
  const sectionEn =
    p.parent
      ? bySlug[p.parent].en
      : p.section === "projects"
        ? i18n.en.sections.projects
        : p.section === "photography"
          ? i18n.en.sections.photography
          : p.section === "about"
            ? i18n.en.sections.about
            : i18n.en.sections.thoughts;
  const titleEn = `${p.en ?? p.zh} · Jeffery Ho`;
  const descriptionEn = summaryEn || `${p.en ?? p.zh} — ${p.d?.en ? `${p.d.en} · ` : ""}${sectionEn} by Jeffery Ho.`;
  const img = pickShareMedia(d, { ogCover: p.ogCover });
  const image = img
    ? { url: SITE + imgUrl(`media/${img.file}`), w: img.w, h: img.h, alt: p.zh }
    : p.cover
      ? { url: SITE + imgUrl(`covers/${p.cover}`), w: 1000, h: 562, alt: p.zh }
      : siteImage(t);
  const published = dateOf(p);
  const modified = shDate(d.edited);

  const metaBits = [];
  if (p.section !== "projects" || p.parent) metaBits.push(`<time datetime="${published}">${t.date(published)}</time>`);
  if (p.src) metaBits.push(esc(p.src.zh));
  const metaTable = p.meta
    ? `<dl class="facts">${Object.entries(p.meta).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>`
    : "";
  const lead = summaryZh && p.section === "projects" && !p.parent ? `<p class="lead">${esc(summaryZh)}</p>` : "";
  const external = p.external
    ? `<a class="n-card n-card-source" href="${esc(p.external.href)}" rel="noopener" target="_blank"><span class="n-card-title">${p.external.verb ?? (d.imported ? "原文发布于" : bodyHtml ? "同步发布于" : "阅读原文")} · ${esc(p.external.label)}</span><span class="n-card-host">${esc(new URL(p.external.href).hostname.replace(/^www\./, ""))}</span></a>`
    : "";
  const emptyNote = !bodyHtml && p.external ? `<p class="lead">这篇文章首发于${/^[A-Za-z]/.test(p.external.label) ? " " : ""}${esc(p.external.label)}，正文请阅读原文。</p>` : "";

  let pager = "";
  if (p.parent) {
    const i = chapters.indexOf(p);
    const prev = chapters[i - 1];
    const next = chapters[i + 1];
    pager = `<nav class="pager" aria-label="章节导航">${prev ? `<a class="pager-prev" href="${urlOf(prev)}"><span>上一章</span>${esc(prev.zh)}</a>` : "<span></span>"}${next ? `<a class="pager-next" href="${urlOf(next)}"><span>下一章</span>${esc(next.zh)}</a>` : "<span></span>"}</nav>`;
  }

  const pageType =
    p.section === "photography"
      ? "Photograph"
      : p.section === "writing" || p.section === "about" || p.parent
        ? "BlogPosting"
        : "CreativeWork";
  const credit = isTeamWork(p) ? { contributor: personRef() } : pageType === "BlogPosting" ? { author: personRef() } : { creator: personRef() };
  const crumbItems = [{ name: t.home, url: SITE + BASE }];
  if (p.section === "projects") crumbItems.push({ name: t.sections.projects, url: `${SITE}${BASE}projects/` });
  else if (p.section === "writing" || p.section === "about") crumbItems.push({ name: t.sections.thoughts, url: `${SITE}${BASE}writing/` });
  else if (p.section === "photography") crumbItems.push({ name: t.sections.photography, url: `${SITE}${BASE}photography/` });
  if (p.parent) crumbItems.push({ name: bySlug[p.parent].zh, url: SITE + urlOf(bySlug[p.parent]) });
  crumbItems.push({ name: p.zh, url });
  const breadcrumb = breadcrumbList(crumbItems);
  const jsonld = jsonLdGraph({
    "@type": pageType,
    "@id": `${url}#content`,
    headline: p.zh,
    name: p.zh,
    description,
    url,
    image: image.url,
    inLanguage: "zh-CN",
    datePublished: published,
    dateModified: modified,
    ...credit,
    breadcrumb: { "@id": breadcrumb["@id"] },
  }, breadcrumb);
  const extra = `
  <meta property="article:published_time" content="${published}">
  <meta property="article:modified_time" content="${modified}">
  <meta property="article:author" content="Jeffery Ho">`;

  const panel = `        <div class="doc">
          <article class="article">
            ${crumbs(p)}
            <header class="article-head">
              <h1>${esc(p.zh)}</h1>
              ${metaBits.length ? `<p class="article-meta">${metaBits.join('<span aria-hidden="true">·</span>')}</p>` : ""}
            </header>
            ${metaTable}
            ${lead}
            <div class="prose">
${emptyNote}
${bodyHtml}
            </div>
            ${external}
            ${pager}
          </article>
          <aside class="rail rail-right">
            ${tocRail(headings, t)}
          </aside>
        </div>`;

  const title = `${p.zh} · Jeffery Ho`;
  const share = { title, description, titleEn, descriptionEn, image: image.url, url };
  return `<!doctype html>
<html lang="zh-CN">
${head({ t, title, description, url, image, alternates: false, type: "article", jsonld, extra })}
${shell({ t, lang: "zh", url: urlOf(p), tab: { url: urlOf(p), title: p.zh, icon: iconOf(p, p.zh) }, panel, title, share })}
</html>
`;
}

// ---------- independent product pages ----------

function venturePage(v) {
  const t = i18n.zh;
  const url = SITE + urlOf(v);
  const host = new URL(v.href).hostname.replace(/^www\./, "");
  const intro = (attrs = "") => `        <div class="doc"${attrs}>
          <article class="article venture">
            <nav class="crumbs" aria-label="面包屑"><a href="${BASE}projects/" data-tab-title="${esc(t.sections.projects)}">${esc(t.sections.projects)}</a><span aria-hidden="true">/</span><span>${esc(t.groups.indie)}</span></nav>
            <header class="article-head">
              <h1>${esc(v.zh)}</h1>
              <p class="article-meta">${esc(v.d.zh)}</p>
            </header>
            <p class="lead">${esc(v.summary.zh)}</p>
            <a class="venture-shot" href="${esc(v.href)}" target="_blank" rel="noopener"><img src="${imgUrl(`covers/${v.cover}`)}" alt="${esc(v.zh)} 官网截图" width="${ventureCoverSize.w}" height="${ventureCoverSize.h}"></a>
            <a class="prompt-btn venture-open" href="${esc(v.href)}" target="_blank" rel="noopener">${esc(t.openSite)} · ${esc(host)}${I.ext}</a>
          </article>
        </div>`;
  const embedBar = `<div class="embed-bar" data-embed-bar>
            <button class="embed-url" type="button" data-embed-copy="${esc(v.href)}" title="${esc(v.href)}" aria-label="${esc(t.copyUrl)}">${I.globe}<span class="embed-host">${esc(host)}</span><span class="embed-copied" aria-live="polite">${esc(t.copied)}</span></button>
            <button class="tool embed-act" type="button" data-embed-copy="${esc(v.href)}" aria-label="${esc(t.copyUrl)}" title="${esc(t.copyUrl)}">${I.copy}${I.check}</button>
            <button class="tool embed-act" type="button" data-embed-reload aria-label="${esc(t.reload)}" title="${esc(t.reload)}">${I.reload}</button>
            <a class="tool embed-act" href="${esc(v.href)}" target="_blank" rel="noopener" aria-label="${esc(t.openSite)}" title="${esc(t.openSite)}">${I.ext}</a>
          </div>`;
  const body = v.embed
    ? v.embedOrigins
      ? `        <div class="embed" data-embed-origins="${esc(v.embedOrigins.join(" "))}">
          ${embedBar}
          <iframe class="embed-frame" data-embed-src="${esc(v.href)}" title="${esc(v.zh)}" loading="eager" referrerpolicy="strict-origin-when-cross-origin" allow="clipboard-write; fullscreen"></iframe>
        </div>
${intro(" data-embed-fallback hidden")}`
      : `        <div class="embed">
          ${embedBar}
          <iframe class="embed-frame" src="${esc(v.href)}" title="${esc(v.zh)}" loading="eager" referrerpolicy="strict-origin-when-cross-origin" allow="clipboard-write; fullscreen"></iframe>
        </div>`
    : intro();
  const title = `${v.zh} · Jeffery Ho`;
  const breadcrumb = breadcrumbList([
    { name: t.home, url: SITE + BASE },
    { name: t.sections.projects, url: `${SITE}${BASE}projects/` },
    { name: v.zh, url },
  ]);
  const jsonld = jsonLdGraph(
    {
      "@type": "WebPage",
      "@id": `${url}#webpage`,
      url,
      name: title,
      description: v.summary.zh,
      inLanguage: "zh-CN",
      mainEntity: productRef(v),
      breadcrumb: { "@id": breadcrumb["@id"] },
    },
    breadcrumb,
    productNode(v, "zh")
  );
  const vImage = { url: SITE + imgUrl(`covers/${v.cover}`), ...ventureCoverSize, alt: v.zh };
  const vShare = { title, description: v.summary.zh, titleEn: `${v.en} · Jeffery Ho`, descriptionEn: v.summary.en, image: vImage.url, url };
  return `<!doctype html>
<html lang="zh-CN">
${head({ t, title, description: v.summary.zh, url, image: vImage, alternates: false, type: "website", jsonld, robots: "noindex, follow" })}
${shell({ t, lang: "zh", url: urlOf(v), tab: { url: urlOf(v), title: v.zh, icon: iconOf(v, v.pin ?? v.zh) }, panel: body, title, share: vShare })}
</html>
`;
}

// ---------- write ----------

for (const dir of ["en", "projects", "writing", "photography", "tools", "map", "playlists", "music", "about"]) {
  rmSync(join(OUT, dir), { recursive: true, force: true });
}

const write = (rel, html) => {
  const file = join(OUT, rel, "index.html");
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
};

write("", homePage("zh"));
write("en", homePage("en"));
write("projects", projectsPage("zh"));
write("en/projects", projectsPage("en"));
write("writing", writingPage("zh"));
write("en/writing", writingPage("en"));
write("photography", photographyPage("zh"));
write("en/photography", photographyPage("en"));
write("tools", toolsPage("zh"));
write("en/tools", toolsPage("en"));
write("map", mapPage("zh"));
write("en/map", mapPage("en"));
write("music", musicPage("zh"));
write("en/music", musicPage("en"));
for (const p of rendered) write(pagePath(p), articlePage(p));
for (const v of ventures) write(pagePath(v), venturePage(v));
console.log(`wrote 2 home pages + 12 index pages + ${rendered.length} article pages + ${ventures.length} product pages`);

const editedOf = (list) => list.map((p) => data[p.id]?.edited);
const indexLastmod = indexLastmods({
  writing: editedOf(home.writing),
  chapters: editedOf(chapters),
  about: editedOf(home.about),
  projects: editedOf([...home.indie, ...home.work]),
  photography: editedOf(home.photography),
  footprintDates: footprints.map((f) => f.date).filter(Boolean),
  musicSyncedAt: spotifyData.syncedAt,
  pagesSourceDate: gitSourceDate(ROOT, "content/pages.mjs"),
});
const pairEntries = (suffix = "") =>
  [`${SITE}${BASE}${suffix}`, `${SITE}${BASE}en/${suffix}`].map(
    (loc) => `  <url>
    <loc>${loc}</loc>${lastmodXml(indexLastmod[suffix])}
    <xhtml:link rel="alternate" hreflang="zh-CN" href="${SITE}${BASE}${suffix}"/>
    <xhtml:link rel="alternate" hreflang="en" href="${SITE}${BASE}en/${suffix}"/>
    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE}${BASE}${suffix}"/>
  </url>`
  );
const indexEntries = [
  ...pairEntries(""),
  ...pairEntries("projects/"),
  ...pairEntries("writing/"),
  ...pairEntries("photography/"),
  ...pairEntries("tools/"),
  ...pairEntries("map/"),
  ...pairEntries("music/"),
];
const articleEntries = rendered.map((p) => `  <url>\n    <loc>${SITE}${urlOf(p)}</loc>\n    <lastmod>${shDate(data[p.id].edited)}</lastmod>\n  </url>`);
writeFileSync(
  join(OUT, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${[...indexEntries, ...articleEntries].join("\n")}
</urlset>
`
);
console.log(`wrote sitemap.xml (${indexEntries.length + articleEntries.length} urls)`);
writeFileSync(
  join(OUT, "robots.txt"),
  `# Search and citation are allowed. AI training is not.

User-agent: *
Content-Signal: search=yes, ai-input=yes, ai-train=no, use=reference
Allow: /

# Search engines
User-agent: Googlebot
User-agent: Bingbot
User-agent: DuckDuckBot
User-agent: Applebot
User-agent: Baiduspider
User-agent: PetalBot
Allow: /

# Answer and citation crawlers
User-agent: OAI-SearchBot
User-agent: ChatGPT-User
Allow: /

User-agent: Claude-User
User-agent: ClaudeSearchBot
Allow: /

User-agent: PerplexityBot
Allow: /

# Training and dataset crawlers
User-agent: GPTBot
User-agent: Google-Extended
User-agent: Applebot-Extended
User-agent: CCBot
User-agent: ClaudeBot
User-agent: anthropic-ai
User-agent: Claude-Web
User-agent: cohere-ai
User-agent: Bytespider
User-agent: Amazonbot
User-agent: meta-externalagent
User-agent: Diffbot
User-agent: omgili
User-agent: MistralAI-Training
User-agent: Google-CloudVertexBot
User-agent: KimiBot
Disallow: /

Sitemap: ${SITE}/sitemap.xml
`
);
console.log("wrote robots.txt");
copyFileSync(join(ROOT, "content", "llms.txt"), join(OUT, "llms.txt"));
console.log("wrote llms.txt");
