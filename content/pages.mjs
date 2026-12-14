// Every page migrated from Notion, with the editorial metadata Notion does not hold.
// `id` is the Notion page ID; the body comes from content/notion/<id>.json (scripts/notion-sync.mjs).
// section: projects | writing | photography | about. Writing entries carry `group` (thoughts | public).
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const CONTENT_DIR = dirname(fileURLToPath(import.meta.url));
const SYNCED_THOUGHTS_PATH = join(CONTENT_DIR, "thoughts-synced.json");

function loadSyncedThoughts() {
  if (!existsSync(SYNCED_THOUGHTS_PATH)) return [];
  const raw = JSON.parse(readFileSync(SYNCED_THOUGHTS_PATH, "utf8"));
  return (raw.items ?? []).map((item) => ({
    section: "writing",
    group: "thoughts",
    ...item,
  }));
}

const QUAILY = "https://quaily.com/jefferystudio/p/";
const dashed = (h) => `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;

const manualPages = [
  // Projects
  {
    id: "34a8557f-73f4-4a98-a931-82959147364b", section: "projects", slug: "rereading-hig",
    zh: "重读 HIG", en: "Revisiting HIG", cover: "hig.jpg", d: { zh: "系列文章", en: "Article series" },
    summary: {
      zh: "持续重读 Apple Human Interface Guidelines，把设计原则整理成一组公开写作。",
      en: "Revisiting Apple's Human Interface Guidelines and distilling its design principles into a public writing series.",
    },
    meta: { 状态: "进行中", 类型: "个人研究" },
  },
  {
    id: "7e3db60d-0af7-49b2-9547-18c2f08fc2c6", section: "projects", slug: "xiaobot-column",
    zh: "小报童付费专栏", en: "Paid column on Xiaobaotong", cover: "column.jpg", d: { zh: "专栏", en: "Column" },
    summary: {
      zh: "围绕产品设计、记录与个人成长建立的付费内容专栏。",
      en: "A paid newsletter column covering product design, note-taking workflows, and personal growth.",
    },
    meta: { 状态: "已上线", 类型: "个人项目" },
  },
  {
    id: "ef52ccb0-6311-414c-b9bf-72c77bb64173", section: "projects", slug: "telegram-design-channel",
    zh: "Telegram 设计分享频道", en: "Telegram design channel", cover: "telegram.jpg", d: { zh: "频道", en: "Channel" },
    summary: {
      zh: "在 Telegram 持续整理和分享设计、产品与工具信息。",
      en: "A Telegram channel curating design, product, and tool discoveries.",
    },
    meta: { 状态: "已上线", 入口: "24PX's Channel" },
  },
  {
    id: "ubpet-smart-litter-box", section: "projects", slug: "smart-litter-box", externalOnly: true, ogCover: true,
    zh: "智能猫砂机系列的软件设计", en: "Smart litter box series software design", cover: "smart-litter-box.jpg",
    d: { zh: "智能硬件", en: "Smart hardware" },
    search: "ubtech ubpet air宠物 furrytail robotail c10 c20 c30 c40 优必选 猫砂盆 宠物",
    summary: {
      zh: "在优必选主导 C10 至 C40 四代智能猫砂机的 App 产品规划与交互设计，打通远程清理、多猫如厕识别、便仓提醒及售后运营链路，支撑系列实现整体盈利。",
      en: "Led app product planning and interaction design across four generations of UBTECH smart litter boxes (C10–C40), covering remote care, multi-cat tracking, waste-bin reminders, and post-launch operations for a profitable hardware line.",
    },
    meta: { 角色: "软件规划与交互设计", 公司: "优必选", 周期: "2022.10 — 至今", 范围: "C10 — C40 四代机型" },
  },
  {
    id: "da64dd8a-09b4-4880-b288-616044a57c6e", section: "projects", slug: "iot-open-platform",
    zh: "物联网开放平台", en: "IoT open platform", cover: "iot.jpg", d: { zh: "平台设计", en: "Platform design" },
    summary: {
      zh: "公司年度重点项目，通过把握设计调性、规则和引导、简化复杂任务构成第一版，已上线，个人职级获得晋级。",
      en: "A flagship IoT open platform designed from 0 to 1, establishing visual direction, design rules, and streamlined workflows for complex B2B tasks.",
    },
    meta: { 状态: "已上线", 公司: "中海物业", 团队: "500+", 周期: "2022.03 — 2022.08", 类型: "B 端 · Web · UX" },
  },
  {
    id: "32202039-af88-4528-9ef5-8f382b237888", section: "projects", slug: "indoor-gateway-control-panel",
    zh: "室内网关中控屏", en: "Indoor gateway control panel", cover: "gateway.jpg", d: { zh: "智能硬件", en: "Smart hardware" },
    summary: {
      zh: "10 寸中控屏交互设计，侧重点在补全功能和主页改版。",
      en: "Interaction design for a 10-inch indoor gateway control panel, focusing on core feature completion and a home screen redesign.",
    },
    meta: { 状态: "已完成", 公司: "中海物业", 团队: "500+", 周期: "2022.01 — 2022.07", 类型: "B 端 · 硬件 · UX" },
  },
  {
    id: "57db2dc8-2f3e-484e-8bec-0c766a3654d6", section: "projects", slug: "cmb-tiangong-design-exploration",
    zh: "招商银行 · 天工设计平台的设计探索", en: "China Merchants Bank · Tiangong design platform exploration", cover: "cmb-exploration.jpg", d: { zh: "设计探索", en: "Design exploration" },
    summary: {
      zh: "面向招商银行活动运营场景，探索一款提升设计效率、释放运营资源的智能设计工具。",
      en: "Design exploration of an intelligent campaign design platform for China Merchants Bank to boost design efficiency and empower operations teams.",
    },
    meta: { 状态: "已完成", 团队: "50+", 周期: "2019.08 — 2020.04", 类型: "C 端 · Web · UX" },
  },
  {
    id: "41104488-5ef5-4e41-ad70-b5eed9068935", section: "projects", slug: "oppo-coloros-community",
    zh: "OPPO ColorOS 社区设计", en: "OPPO ColorOS community design", cover: "coloros.jpg", d: { zh: "社区设计", en: "Community design" },
    summary: {
      zh: "为 ColorOS 团队打造新版社区，负责整体视觉设计、视觉走查与项目交付。",
      en: "Visual design, design QA, and delivery for the redesigned OPPO ColorOS community.",
    },
    meta: { 状态: "已完成", 团队: "50+", 周期: "2020.04 — 2020.09", 类型: "C 端 · Web · UI" },
  },
  {
    id: "b83ed0d1-c222-4018-ae1e-593e73c1f023", section: "projects", slug: "cms-trading-master",
    zh: "招商证券 · 交易大师交互体验优化提案", en: "China Merchants Securities · Trading app UX proposal", cover: "cms-trading.jpg", d: { zh: "提案", en: "Proposal" },
    summary: {
      zh: "为招商证券交易大师平台提供改版方案，在与竞争公司比稿中讲述方案并赢得合作。",
      en: "UX redesign proposal for China Merchants Securities' desktop trading platform that won the competitive pitch.",
    },
    meta: { 状态: "已完成", 团队: "50+", 周期: "2019.12 — 2020.05", 类型: "C 端 · 设计提案 · Windows" },
  },
  {
    id: "af7a191d-32f1-4aec-9802-5e9dd2254082", section: "projects", slug: "tencent-healthcare-website",
    zh: "腾讯 · 医疗健康官网设计策略提案", en: "Tencent · Healthcare website design strategy", cover: "tencent-health.jpg", d: { zh: "提案", en: "Proposal" },
    summary: {
      zh: "为腾讯医疗健康官网提出视觉与信息策略，在咨询项目中形成可落地的设计方向。",
      en: "Visual and information architecture strategy for the Tencent Healthcare official website.",
    },
    meta: { 状态: "已完成", 团队: "50+", 日期: "2019.05", 类型: "设计提案 · Web · UI" },
  },
  {
    id: "4de2c030-5826-4efe-8fff-23a75b8f901a", section: "projects", slug: "cmb-tiangong-proposal",
    zh: "招商银行 · 天工设计平台提案", en: "China Merchants Bank · Tiangong design platform proposal", cover: "cmb-proposal.jpg", d: { zh: "提案", en: "Proposal" },
    summary: {
      zh: "在设计咨询公司期间完成的代表性提案，为客户与团队带来方法和设计沉淀。",
      en: "A flagship design consultancy proposal for China Merchants Bank's Tiangong design platform.",
    },
    meta: { 状态: "已完成", 团队: "50+", 日期: "2019.05", 类型: "C 端 · 设计提案 · 产品策划" },
  },

  // Revisiting HIG chapters (rows of the inline database on the Revisiting HIG page)
  ...[
    ["978c89f265cb40f3a3c36f8a55d6f4f4", "intro", "写在开头", "Introduction"],
    ["1d2b004aa6db48f485b5181ae043e45c", "new-architecture", "新的 HIG 架构", "The new HIG structure"],
    ["452b1756619442cbbdbe84091dde5d29", "platforms", "（一）Platforms", "(1) Platforms"],
    ["1f423762cf874793bdee39014f5c1807", "accessibility", "（二）Foundations / Accessibility", "(2) Foundations / Accessibility", "weekly-22-revisit-hig-2-accessibility"],
    ["41b6b7f24e7043d8833ea439048379f0", "app-icons-brand-color", "（三）Foundations / App icons、Brand、Color", "(3) Foundations / App icons, Brand, Color", "weekly-23-revisiting-hig-3-app-icons-brand-color"],
    ["94efbbc9865e45d5a6a59fdb889892bb", "dark-mode-icons", "（四）Foundations / Dark Mode、Icons", "(4) Foundations / Dark Mode, Icons", "weekly-24-revisit-hig-4-dark-mode-icons"],
    ["6d5fc46e1b214f7f96c5287c35782abe", "images-inclusion", "（五）Foundations / Images、Inclusion", "(5) Foundations / Images, Inclusion"],
    ["7ce4bcd3c6d740bda9a4f0e5c9ceff87", "layout-materials", "（六）Foundations / Layout、Materials", "(6) Foundations / Layout, Materials"],
    ["af3e46523cc64d60a7dbcec684c5b0da", "motion-right-to-left", "（七）Foundations / Motion、Right to left", "(7) Foundations / Motion, Right to left", "weekly-26-hig-revisit-motion-right-to-left"],
    // （八）SF Symbols、Typography (a689d724…) is still a draft that mostly duplicates chapter 7 — not migrated.
  ].map(([hex, slug, zh, en, quaily]) => ({
    id: dashed(hex), section: "projects", parent: "rereading-hig", slug, zh, en,
    external: quaily ? { href: QUAILY + quaily, label: "Quaily Newsletter" } : undefined,
  })),

  // Writing · Thoughts
  { id: "3652fd95-f55e-801c-b2b6-f57db7801d93", section: "writing", group: "thoughts", slug: "meditation", zh: "离冥想最近的一次“接触”", en: "My closest brush with meditation" },
  { id: "28d2fd95-f55e-80b1-ab13-e579c40e5339", section: "writing", group: "thoughts", slug: "before-turning-thirty", zh: "写在 30 岁前夕", en: "On the eve of turning 30" },
  { id: "3d2d5f4a-a24f-4177-a6d2-34877021e1c9", section: "writing", group: "thoughts", slug: "weekly-26", zh: "Weekly 26 重读 HIG（七）/ Motion、Right to left", en: "Weekly 26 · Revisiting HIG (7): Motion, Right to left", alias: "projects/rereading-hig/motion-right-to-left" },
  { id: "3ae962f9-ba32-4447-be07-e31335005d13", section: "writing", group: "thoughts", slug: "weekly-24", zh: "Weekly 24 重读 HIG（四）/ Dark Mode、Icons", en: "Weekly 24 · Revisiting HIG (4): Dark Mode, Icons", alias: "projects/rereading-hig/dark-mode-icons" },
  { id: "2de134c9-0864-42ff-9f88-3f8bf52eb393", section: "writing", group: "thoughts", slug: "weekly-23", zh: "Weekly 23 重读 HIG（三）/ App icons、Brand、Color", en: "Weekly 23 · Revisiting HIG (3): App icons, Brand, Color", alias: "projects/rereading-hig/app-icons-brand-color" },
  { id: "c4b1a0df-1f2e-4e91-91f6-188e98e0ad0f", section: "writing", group: "thoughts", slug: "weekly-22", zh: "Weekly 22 重读 HIG（二）/ Accessibility", en: "Weekly 22 · Revisiting HIG (2): Accessibility", alias: "projects/rereading-hig/accessibility" },
  {
    id: "f4429ca7-155f-4998-ae8e-41eb97793607", section: "writing", group: "thoughts", slug: "weekly-20",
    zh: "Weekly 20 从内容分发到工具体验", en: "Weekly 20 · From content distribution to tool experience",
    external: { href: QUAILY + "weekly-20-from-content-distribution-to-tool-experience", label: "Quaily Newsletter" },
  },
  {
    id: "74747545-2466-4e18-8a0e-5bd36428d652", section: "writing", group: "thoughts", slug: "weekly-19",
    zh: "Weekly 19 设计师的面试官心得", en: "Weekly 19 · Notes from interviewing designers",
    external: { href: QUAILY + "weekly-19-designer-interview-tips", label: "Quaily Newsletter" },
  },

  // Writing · In public
  {
    id: "wx-2247483992-1", section: "writing", group: "public", slug: "polaris-story", externalOnly: true,
    zh: "找不到 ChatGPT 里的一个数字，我用一天做了个插件",
    en: "Couldn't find one number in ChatGPT, so I built an extension in a day",
    src: { zh: "微信公众号", en: "WeChat" },
    external: {
      href: "https://mp.weixin.qq.com/s?__biz=MzA4MjU3Nzg0NQ==&mid=2247483992&idx=1&sn=de9cb440343d95b9deb2bf7cfe839f4e&chksm=9f82d282a8f55b944f6cbadfabc5025027a5bcfa7f4aab2f1ccf588b57f6bc8c45b536db0642#rd",
      label: "微信公众号「Jeffery做产品」",
    },
  },
  { id: "37b2fd95-f55e-8008-9bff-e84844983b1a", section: "writing", group: "public", slug: "wwdc26", zh: "WWDC26 观后感（设计吐槽 & 期待）", en: "WWDC26 takeaways: design gripes & hopes" },
  {
    id: "acd09984-3f35-45c7-914d-67c1c5b6de72", section: "writing", group: "public", slug: "flomo-notion-yuque",
    zh: "我的 flomo 心得，及 Notion、语雀、flomo 如何搭配使用", en: "My flomo notes, and how I pair Notion, Yuque and flomo",
    src: { zh: "微信公众号", en: "WeChat" },
    external: { href: "https://mp.weixin.qq.com/s/gye5hmJsBTA2ZdWDW39gpw", label: "微信公众号「flomo浮墨笔记」" },
  },
  {
    id: "6141acf3-1e7f-42b4-b22c-abda734d5a66", section: "writing", group: "public", slug: "my-recording-stack",
    zh: "我的记录战队：flomo + 语雀 + Notion", en: "My note-taking stack: flomo + Yuque + Notion",
    src: { zh: "小红书", en: "Xiaohongshu" },
    external: { href: "https://www.xiaohongshu.com/discovery/item/62f4c1b400000000090079d9", label: "小红书" },
  },

  // Photography
  {
    id: "28e2fd95-f55e-80af-b98e-e5103baee850", section: "photography", slug: "nothing-ear-1",
    zh: "Nothing ear (1)", en: "Nothing ear (1)", cover: "nothing-ear.jpg", d: { zh: "收获了 Nothing CEO 的点赞", en: "Got a like from the Nothing CEO" },
    summary: {
      zh: "一组 Nothing ear (1) 产品摄影，收获了 Nothing CEO 的点赞。",
      en: "A product photography series of Nothing ear (1), liked by Nothing's CEO.",
    },
  },
  {
    id: "28e2fd95-f55e-8092-a653-faf72b6db165", section: "photography", slug: "unsplash-2020",
    zh: "Unsplash 2020", en: "Unsplash 2020", cover: "unsplash-2020.jpg", d: { zh: "Interiors 类别入围", en: "Finalist, Interiors category" },
    summary: {
      zh: "Unsplash Awards 2020 Interiors 类别入围作品。",
      en: "Finalist in the Interiors category at Unsplash Awards 2020.",
    },
    external: { href: "https://awards.unsplash.com/2020/#/interiors", label: "Unsplash Awards 2020", verb: "入围页面" },
  },

  // About
  { id: "90008a05-eb1c-4c1a-a077-b126993d6b0a", section: "about", slug: "personal-manual", zh: "个人说明书", en: "A user manual for me", date: "2022-09-23" },
  { id: "6cc3629e-5d22-4463-bd8a-723a29237028", section: "about", slug: "personal-swot", zh: "基于 SWOT 分析自己", en: "A SWOT analysis of myself", date: "2022-09-23" },
  { id: "12a7ce80-d37d-4d7f-a757-0135c495d1f9", section: "about", slug: "creativity-questions", zh: "和创造力有关的 6 个问题", en: "6 questions about creativity", date: "2022-09-23" },
];

const manualIds = new Set(manualPages.map((p) => p.id));
const manualSlugs = new Set(manualPages.filter((p) => !p.parent).map((p) => p.slug));
const syncedThoughts = loadSyncedThoughts().filter((p) => !manualIds.has(p.id) && !manualSlugs.has(p.slug));

export const pages = [...manualPages, ...syncedThoughts];

export const pagePath = (p) => (p.parent ? `${p.section}/${p.parent}/${p.slug}/` : `${p.section}/${p.slug}/`);

// Independent products that live on their own sites. Each gets /projects/<slug>/, which opens in an
// in-site tab: `embed` sites load in an iframe; the others (their site forbids framing) show an intro page.
// `schema` is JSON-LD only (home + project pages); visible card/lead copy stays in `summary`.
export const ventures = [
  {
    section: "projects", slug: "polaris", pin: "Polaris",
    zh: "Polaris: AI Chat Navigator", en: "Polaris: AI Chat Navigator",
    cover: "polaris.jpg", href: "https://polaris-ai.work/",
    embed: true, embedOrigins: ["https://jefferyho.com"],
    schemaType: "SoftwareApplication", applicationCategory: "ProductivityApplication",
    store: {
      href: "https://chromewebstore.google.com/detail/lkdbbnpcfkjdfnopecpbdaeegncdmajb",
      zh: "Chrome 应用商店", en: "Chrome Web Store",
    },
    d: { zh: "AI Chat Navigator · 浏览器扩展", en: "AI Chat Navigator · Browser extension" },
    summary: {
      zh: "ChatGPT 对话导航插件，为长对话生成目录（TOC），可搜索当前对话的标题和段落，并导出 Markdown 或 HTML。",
      en: "ChatGPT navigator with a table of contents (TOC) for long chats: search the current chat's headings and export to Markdown or HTML.",
    },
    schema: {
      sameAs: [
        "https://chromewebstore.google.com/detail/lkdbbnpcfkjdfnopecpbdaeegncdmajb",
        "https://microsoftedge.microsoft.com/addons/detail/fiaclpfiiiphgijkinloimjidelcfhgi",
        "https://addons.mozilla.org/en-US/firefox/addon/polaris-ai-chat-navigator/",
      ],
      description: {
        zh: "ChatGPT 对话导航插件，为长对话生成目录（TOC），可搜索当前对话的标题和段落，并导出 Markdown 或 HTML。",
        en: "ChatGPT navigator with a table of contents (TOC) for long chats: search the current chat's headings and export to Markdown or HTML.",
      },
    },
  },
  {
    section: "projects", slug: "recap", pin: "Recap",
    zh: "Recap", en: "Recap",
    cover: "recap.jpg", href: "https://www.recapmoments.app/",
    embed: true,
    schemaType: "SoftwareApplication", operatingSystem: "iOS", applicationCategory: "MultimediaApplication",
    d: { zh: "照片回忆 · iOS App", en: "Photo memories · iOS app" },
    summary: {
      zh: "Recap，让照片整理更轻松。自动整理相册、每周照片回顾、随机浏览旧照片，还能添加拍立得相框，让日常照片管理与回忆发现更简单。",
      en: "Recap makes photo organizing easy: auto-organize your library, get weekly photo recaps, shuffle through old photos, and add instant-film-style frames.",
    },
    schema: {
      sameAs: ["https://apps.apple.com/app/id6806902034"],
      description: {
        zh: "Recap，让照片整理更轻松。自动整理相册、每周照片回顾、随机浏览旧照片，还能添加拍立得相框，让日常照片管理与回忆发现更简单。",
        en: "Recap makes photo organizing easy: auto-organize your library, get weekly photo recaps, shuffle through old photos, and add instant-film-style frames.",
      },
      slogan: {
        zh: "让相册，更值得打开。",
        en: "Make your photo library worth opening.",
      },
      featureList: {
        zh: ["每周照片回顾", "智能相册整理", "随机照片浏览", "拍立得相纸", "照片统计", "隐私优先"],
        en: ["Weekly photo recap", "Smart album organization", "Random photo browsing", "Instant-film-style frames", "Photo stats", "Privacy first"],
      },
    },
  },
];

// Projects done on my own (the rest of section "projects" is client and employer work).
export const independentSlugs = ["rereading-hig", "xiaobot-column", "telegram-design-channel"];

// Daily design & engineering stack shown on /tools/ and /en/tools/.
export const toolCategories = [
  { key: "all", zh: "全部", en: "All" },
  { key: "design", zh: "设计", en: "Design" },
  { key: "dev", zh: "开发", en: "Development" },
  { key: "inspiration", zh: "灵感整理", en: "Inspiration" },
  { key: "productivity", zh: "效率工具", en: "Productivity" },
];

export const tools = [
  {
    slug: "codex",
    name: "Codex",
    category: "dev",
    icon: "tools/codex.png",
    href: "https://openai.com/codex/",
    tag: { zh: "AI 开发", en: "AI Development" },
    desc: {
      zh: "生图工具",
      en: "Image generation tool.",
    },
  },
  {
    slug: "claude",
    name: "Claude",
    category: "dev",
    icon: "tools/claude.png",
    href: "https://claude.ai/",
    tag: { zh: "AI 开发", en: "AI Development" },
    desc: {
      zh: "顶级开发工具",
      en: "Top-tier development tool.",
    },
  },
  {
    slug: "antigravity",
    name: "Antigravity",
    category: "dev",
    icon: "tools/antigravity.png",
    href: "https://antigravity.google/",
    tag: { zh: "AI 开发", en: "AI Development" },
    desc: {
      zh: "主力开发工具",
      en: "Primary development tool.",
    },
  },
  {
    slug: "grok-bot",
    name: "Grok Bot",
    category: "productivity",
    icon: "tools/grok-bot.png",
    href: "https://x.ai/bot/",
    tag: { zh: "AI 助手", en: "AI Agent" },
    desc: {
      zh: "代码之外的事&个人健康管理",
      en: "Everything beyond code & personal health management.",
    },
  },
  {
    slug: "dia",
    name: "Dia",
    category: "productivity",
    icon: "tools/dia.png",
    href: "https://www.diabrowser.com/",
    tag: { zh: "桌面浏览器", en: "Desktop Browser" },
    desc: {
      zh: "桌面主力浏览器",
      en: "My primary desktop browser.",
    },
  },
  {
    slug: "xcode",
    name: "Xcode",
    category: "dev",
    icon: "tools/xcode.png",
    href: "https://developer.apple.com/xcode/",
    tag: { zh: "原生开发", en: "Apple IDE" },
    desc: {
      zh: "Build启动器",
      en: "Build launcher.",
    },
  },
  {
    slug: "figma",
    name: "Figma",
    category: "design",
    icon: "tools/figma.png",
    href: "https://www.figma.com/",
    tag: { zh: "界面设计", en: "Interface Design" },
    desc: {
      zh: "主力设计工具",
      en: "Primary design tool.",
    },
  },
  {
    slug: "linear",
    name: "Linear",
    category: "productivity",
    icon: "tools/linear.png",
    href: "https://linear.app/",
    tag: { zh: "项目管理", en: "Issue Tracking" },
    desc: {
      zh: "开发项目管理",
      en: "Dev project management.",
    },
  },
  {
    slug: "hive",
    name: "Hive",
    category: "inspiration",
    icon: "tools/hive.png",
    href: "https://hive.ink/",
    tag: { zh: "视觉参考库", en: "Visual Library" },
    desc: {
      zh: "个人心目中最佳跨端素材管理工具",
      en: "My personal favorite cross-platform asset manager.",
    },
  },
  {
    slug: "tweed",
    name: "Tweed",
    category: "productivity",
    icon: "tools/tweed.png",
    href: "https://tweedbrowser.com/",
    tag: { zh: "移动端浏览器", en: "Mobile Browser" },
    desc: {
      zh: "个人心目中最佳移动端浏览器",
      en: "My personal favorite mobile browser.",
    },
  },
  {
    slug: "nowdex",
    name: "Nowdex",
    category: "productivity",
    icon: "tools/nowdex.png",
    href: "https://nowdex.app/",
    tag: { zh: "用量监控", en: "Usage Widget" },
    desc: {
      zh: "AI Coding必备",
      en: "Essential for AI coding.",
    },
  },
  {
    slug: "airbuild",
    name: "AirBuild",
    category: "productivity",
    icon: "tools/airbuild.png",
    href: "https://air.build/",
    tag: { zh: "ASC 管理", en: "App Store Connect" },
    desc: {
      zh: "最佳ASC管理工具",
      en: "The best App Store Connect manager.",
    },
  },
  {
    slug: "notion",
    name: "Notion",
    category: "inspiration",
    icon: "tools/notion.png",
    href: "https://www.notion.so/",
    tag: { zh: "知识库与建站", en: "Docs & Personal Site" },
    desc: {
      zh: "长期依赖的知识库工具，2020 年用它搭建个人网站并入选中文社区主页墙。",
      en: "Long-time knowledge base — built my personal site on it in 2020, featured on the Notion CN Community Showcase.",
    },
  },
  {
    slug: "github",
    name: "GitHub",
    category: "dev",
    icon: "tools/github.png",
    href: "https://github.com/",
    tag: { zh: "代码托管", en: "Code & Ship" },
    desc: {
      zh: "AI Coding必备",
      en: "Essential for AI development.",
    },
  },
  {
    slug: "cloudflare",
    name: "Cloudflare",
    category: "dev",
    icon: "tools/cloudflare.png",
    href: "https://www.cloudflare.com/",
    tag: { zh: "边缘部署与域名", en: "Edge & Domains" },
    desc: {
      zh: "项目域名托管和Worker部署，以及Email-Sending",
      en: "Domain hosting, Worker deployment, and Email Sending for projects.",
    },
  },
];

// Friend links shown on the homepage (/ and /en/).
export const friends = [
  { name: "Bunny", icon: "friends/bunny.png", href: "https://bunny.design/" },
  { name: "Suithink", icon: "friends/suithink.png", href: "https://suithink.me/" },
  { name: "Jaason Xiong", icon: "friends/jaasonxiong.png", href: "https://jaasonxiong.work/" },
];

// Cities & regions shown on /map/ and /en/map/ (WGS-84; Mainland China shifts to GCJ-02 on Google road tiles).
export const footprints = [
  { slug: "shenzhen", zh: "深圳", en: "Shenzhen", region: { zh: "广东", en: "Guangdong" }, lat: 22.5431, lng: 114.0579, home: true },
  { slug: "foshan", zh: "佛山", en: "Foshan", region: { zh: "广东", en: "Guangdong" }, lat: 23.0215, lng: 113.1214, date: "2026-11-29" },
  { slug: "dongguan", zh: "东莞", en: "Dongguan", region: { zh: "广东", en: "Guangdong" }, lat: 23.0207, lng: 113.7518, date: "2026-11-21" },
  { slug: "hong-kong", zh: "香港", en: "Hong Kong", region: { zh: "香港特别行政区", en: "Hong Kong SAR" }, lat: 22.3193, lng: 114.1694, date: "2026-10-07", wgs84: true },
  { slug: "chengdu", zh: "成都", en: "Chengdu", region: { zh: "四川", en: "Sichuan" }, lat: 30.5728, lng: 104.0668, date: "2026-10-03" },
  { slug: "deyang", zh: "德阳", en: "Deyang", region: { zh: "四川", en: "Sichuan" }, lat: 31.1270, lng: 104.3979, date: "2026-10-03" },
  { slug: "suining", zh: "遂宁", en: "Suining", region: { zh: "四川", en: "Sichuan" }, lat: 30.5328, lng: 105.5929, date: "2026-10-03" },
  { slug: "chongqing", zh: "重庆", en: "Chongqing", region: { zh: "重庆", en: "Chongqing" }, lat: 29.5630, lng: 106.5516, date: "2026-10-03" },
  { slug: "zunyi", zh: "遵义", en: "Zunyi", region: { zh: "贵州", en: "Guizhou" }, lat: 27.7257, lng: 106.9274, date: "2026-10-03" },
  { slug: "guiyang", zh: "贵阳", en: "Guiyang", region: { zh: "贵州", en: "Guizhou" }, lat: 26.6470, lng: 106.6302, date: "2026-10-02" },
  { slug: "qiannan", zh: "黔南", en: "Qiannan", region: { zh: "贵州 · 黔南布依族苗族自治州", en: "Guizhou" }, lat: 26.2545, lng: 107.5222, date: "2026-10-02" },
  { slug: "liuzhou", zh: "柳州", en: "Liuzhou", region: { zh: "广西", en: "Guangxi" }, lat: 24.3255, lng: 109.4281, date: "2026-10-02" },
  { slug: "guilin", zh: "桂林", en: "Guilin", region: { zh: "广西", en: "Guangxi" }, lat: 25.2736, lng: 110.2902, date: "2026-10-02" },
  { slug: "hezhou", zh: "贺州", en: "Hezhou", region: { zh: "广西", en: "Guangxi" }, lat: 24.4036, lng: 111.5668, date: "2026-10-02" },
  { slug: "zhaoqing", zh: "肇庆", en: "Zhaoqing", region: { zh: "广东", en: "Guangdong" }, lat: 23.0472, lng: 112.4651, date: "2026-10-02" },
  { slug: "guangzhou", zh: "广州", en: "Guangzhou", region: { zh: "广东", en: "Guangdong" }, lat: 23.1291, lng: 113.2644, date: "2026-10-02" },
  { slug: "ningbo", zh: "宁波", en: "Ningbo", region: { zh: "浙江", en: "Zhejiang" }, lat: 29.8683, lng: 121.5440, date: "2026-05-05" },
  { slug: "shaoxing", zh: "绍兴", en: "Shaoxing", region: { zh: "浙江", en: "Zhejiang" }, lat: 30.0303, lng: 120.5802, date: "2026-05-05" },
  { slug: "suzhou", zh: "苏州", en: "Suzhou", region: { zh: "江苏", en: "Jiangsu" }, lat: 31.2990, lng: 120.5853, date: "2026-05-04" },
  { slug: "hangzhou", zh: "杭州", en: "Hangzhou", region: { zh: "浙江", en: "Zhejiang" }, lat: 30.2741, lng: 120.1551, date: "2026-05-04" },
  { slug: "huzhou", zh: "湖州", en: "Huzhou", region: { zh: "浙江", en: "Zhejiang" }, lat: 30.8943, lng: 120.0868, date: "2026-05-04" },
  { slug: "shanghai", zh: "上海", en: "Shanghai", region: { zh: "上海", en: "Shanghai" }, lat: 31.2304, lng: 121.4737, date: "2026-05-02" },
  { slug: "qingyuan", zh: "清远", en: "Qingyuan", region: { zh: "广东", en: "Guangdong" }, lat: 23.6818, lng: 113.0560, date: "2026-01-04" },
  { slug: "changsha", zh: "长沙", en: "Changsha", region: { zh: "湖南", en: "Hunan" }, lat: 28.2282, lng: 112.9388, date: "2026-01-02" },
  { slug: "zhuzhou", zh: "株洲", en: "Zhuzhou", region: { zh: "湖南", en: "Hunan" }, lat: 27.8278, lng: 113.1338, date: "2026-01-02" },
  { slug: "xiangtan", zh: "湘潭", en: "Xiangtan", region: { zh: "湖南", en: "Hunan" }, lat: 27.8297, lng: 112.9441, date: "2026-01-02" },
  { slug: "chenzhou", zh: "郴州", en: "Chenzhou", region: { zh: "湖南", en: "Hunan" }, lat: 25.7705, lng: 113.0147, date: "2026-01-02" },
  { slug: "shaoguan", zh: "韶关", en: "Shaoguan", region: { zh: "广东", en: "Guangdong" }, lat: 24.8104, lng: 113.5975, date: "2026-01-02" },
];
