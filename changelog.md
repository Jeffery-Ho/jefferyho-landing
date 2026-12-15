# Changelog

## 2026-12-15 · 为全站可分享页面补齐双语 GEO 描述并完善 llms.txt 索引

- 为此前依赖正文首段截断或通用英文模板的 21 篇文章页（`content/thoughts-synced.json` 中的《2026 年终总结》，以及 `content/pages.mjs` 中的 8 篇写作文章、9 篇「重读 HIG」章节与 3 篇关于页）补齐手写双语 `summary`（`zh` / `en`）：统一写入 `<meta name="description">`、`itemprop="description"`、`og:description`、`twitter:description`、`BlogPosting` JSON-LD `description` 与顶栏「分享此页」浮层（`data-share-desc` / `data-share-desc-en`），同时限制 `.lead` 仅在顶层项目页渲染，保持所有文章与 HIG 章节可见正文不变。
- 在 `scripts/build.mjs` 中为 6 个二级频道页（中英文共 12 页：`/projects/`、`/writing/`、`/photography/`、`/tools/`、`/map/`、`/music/`）新增独立双语 `geo` 描述，作用于页面 `<head>` 元数据、`CollectionPage` JSON-LD `description` 与分享卡片描述；页面内可见副标题（`.index-lead`）以及首页、项目页、摄影详情页既有核准文案保持不变。
- 更新 `content/llms.txt`（构建同步至 `public/llms.txt`）：在保留既有个人简介、Polaris、Recap 与 Profiles 核准段落不变的前提下，按 `Sections`、`Writing`、`Projects & Case Studies`、`Revisiting Apple Human Interface Guidelines (HIG)`、`Photography` 与 `About` 结构化收录全站 48 个规范可分享 URL 及其 GEO 描述；新增自动化测试 `scripts/geo-desc.test.mjs`。
- 验证方式：`npm run build`、`npm test`（26 项通过，覆盖全站 50 个 HTML 页面的 GEO 元数据一致性、双语分享描述、可见文案隔离及 `llms.txt` 对 `sitemap.xml` 48 条 URL 的全覆盖校验）、`xmllint --noout public/sitemap.xml`、`npx wrangler deploy --dry-run`、`npm run deploy` 以及线上实测页面 `og:description` / JSON-LD 与 `/llms.txt`。

## 2026-12-15 · 优化 Notion 图片读取管线优先下载高清原图并更新《2026 年终总结》

- 优化 `scripts/notion-sync.mjs` 的图片读取与保存管线（`resolveImageUrls`、`saveImageBuffer`）：
  - 对 Notion 附件与内置存储图片优先请求 `/api/v3/getSignedFileUrls` 获取签名原图直链下载，失败时再回退至 `/image/` 代理地址；外链图片继续优先直连原地址。
  - 移除统一强制 `sips -Z 1600` 限高与 JPEG 78 有损转码：宽度不超过 `2400px` 且体积不超过 `4 MiB` 的原生 `png` / `jpg` / `webp` 直接无损保留原图（彻底修复竖版长截图因高度受限被压缩至 `222px` 宽及小尺寸照片被反向放大二次压缩失真的问题）；超宽图片仅按宽度等比缩放并保留 PNG 格式或高质量 JPEG（`88`）；新增单元测试 `scripts/notion-sync.test.mjs`。
- 在 `scripts/render-notion.mjs` 与 `scripts/build.mjs` 中为正文图片补充 `?v=<hash>` 内容版本参数（`ctx.mediaUrl`），避免同名图片更新后命中浏览器与边缘节点 7 天强缓存。
- 重新同步《2026 年终总结》（`2026-year-in-review`）的最新 Notion 正文与 5 张高清原图（`01.png` `720×2254`、`02.png` `720×5180`、`03.jpg` `768×1024`、`04.jpg` `768×1024`、`cover.jpg` `2172×724`）并部署上线。
- 验证方式：`npm run sync -- 2026-year-in-review`、`npm run build`、`npm test`（23 项通过）、`xmllint --noout public/sitemap.xml`、`npx wrangler deploy --dry-run`、`npm run deploy`，以及线上实测 `https://jefferyho.com/writing/2026-year-in-review/` 最新正文与 5 张高清原图 HTTP 200 响应及原始字节体积。

## 2026-12-14 · Notion 页面配置 Cover 时优先用作分享链接封面图

- 在 `scripts/notion-sync.mjs` 中新增 `downloadCover()`：同步 Notion 页面时自动读取 `format.page_cover`（兼容外链、Notion 内置封面路径与上传附件），压缩保存至 `public/media/<slug>/cover.(jpg|gif)` 并将尺寸与路径写入 `content/notion/<id>.json` 的 `cover` 字段。
- 在 `scripts/render-notion.mjs` 中新增 `pickShareMedia()` 并在 `scripts/build.mjs` 中启用：文章页生成 `og:image`、`twitter:image`、JSON-LD `image` 与分享浮层缩略图时，若 Notion 页面已配置封面图则优先使用，否则再按原顺序回退至正文首图、手动 `cover` 或站点默认 OG 图；补充对应单元测试（`scripts/render-notion.test.mjs`）。
- 已重新同步《2026 年终总结》（`2026-year-in-review`），分享封面图已切换为 Notion 配置的封面图（`media/2026-year-in-review/cover.jpg`）。
- 验证方式：`npm run sync -- 2026-year-in-review`、`npm run build`、`npm test`（18 项通过）、检查 `public/writing/2026-year-in-review/index.html` 的 `og:image` / `twitter:image` 与 `npm run deploy`。

## 2026-12-14 · 全站新增页面分享链接浮层并优化外部链接预览卡片（缩略图与描述）

- 优化全站 50 个页面的社交分享元数据（`scripts/build.mjs`、`scripts/render-notion.mjs`、`scripts/og.swift`）：
  - 补齐 `og:image:secure_url`、`og:image:type`、`twitter:site`、`twitter:url` 与微信/通用抓取兼容的 `itemprop="name/description/image"`，并为所有 `og:image` / `twitter:image` 统一附带 `?v=<hash>` 内容版本参数以刷新平台缓存。
  - 扩展 `scripts/og.swift` 为 6 个二级频道页（项目、写作、摄影、工具、地图、Jeffery's POP）生成中英文共 12 张 `1200×630` 专属 OG 缩略图（`public/og/*.png`），不再全部复用首页图。
  - 新增 `firstShareImage()` 并在文章页启用：自动跳过 `.gif` 与极端竖屏长截图（宽高比 `< 0.65`），优先选取适配分享卡片的横版/方形正文图，无合适正文图时回退至封面图或站点默认 OG 图；补充对应单元测试。
- 在全站顶栏右侧工具区新增「分享此页」按钮与链接预览浮层（`scripts/build.mjs`、`public/assets/site.css`、`public/assets/site.js`）：
  - 浮层实时展示当前页面的缩略图（`1200/630` 比例）、域名路径、页面标题与页面描述，支持一键复制规范链接（复制后切换中性色已复制状态）、分享到 X，并在支持 `navigator.share` 的浏览器中自动显示系统原生分享入口。
  - 通过 `<main class="panel">` 上的 `data-share-*` 与双语 `data-share-title-en` / `data-share-desc-en` 属性与 SPA 多标签页切换联动，在中文站与英文站（`/en/`）下打开任意页面（含独立产品页、项目页、摄影页与文章页）均自动同步对应语言的标题与页面描述；适配亮/暗主题、`Escape` 与外部点击关闭。
- 验证方式：`npm run og`、`npm run build`、`node --check public/assets/site.js`、`npm test`（17 项通过）；脚本全量校验 50 个 HTML 页面的 OG/Twitter/itemprop 元数据与图片文件完整性（50/50 通过）；本地 `wrangler dev` 浏览器实测首页、`/projects/` 与 `/writing/2026-year-in-review/` 的分享浮层缩略图加载、描述同步、复制链接状态切换与深色主题外观（无控制台报错）。

## 2026-12-11 · 接入 Notion MCP 自动同步 Thoughts 文章并配置每周定时任务

- 新增 `content/thoughts-synced.json` 清单并在 `content/pages.mjs` 中自动合并至 `Writing · Thoughts`（按 ID/slug 去重并支持 `ignoredIds` 跳过已在 `In public` 发布的重复条目），无缝复用 `scripts/notion-sync.mjs` 与 `scripts/build.mjs` 渲染管线。
- 创建 Antigravity 定时自动化任务 `Weekly Notion Thoughts Sync`（每周一上午 9:00 `Asia/Shanghai`），通过 Notion MCP 抓取 `Thoughts` 视图条目、过滤空白草稿与忽略项、按 `Updated Time` 增量拉取新增或更新文章的正文与图片，并自动构建、测试、提交与部署。
- 首次试运行已自动同步新文章《2026 年终总结》（`/writing/2026-year-in-review/`，含 2 张压缩配图）。
- 验证方式：Notion MCP 读取 `Thoughts` 数据库与页面、`npm run sync -- 2026-year-in-review`、`npm run build`、`npm test`（16 项通过）以及 `npm run deploy`。

## 2026-12-11 · 访客浮层新增 Figma 风格「最近来访」列表、数量展示与时间筛选

- 新增 D1 迁移 `migrations/0004_visitor_last_seen.sql`（为 `visitors` 表增加 `last_seen_at` 字段及降序索引，并回填历史记录的 `first_seen_at`），已同步应用到本地与远端数据库。
- 更新 `GET /api/visitor` 并新增 `GET /api/visitors/recent?range=today|7d|30d|all` 与 `GET /api/owner?key=...`（`src/index.ts`）：访客列表严格限制仅站长本人可见（线上通过 `OWNER_KEY` 签发 1 年有效期的 `HttpOnly` 签名 Cookie `jh_owner`，普通访客调用 `/api/visitors/recent` 返回 `403`，`/api/visitor` 返回 `isOwner: false` 且不下发历史访客数据；本地 `localhost` 自动以站长身份预览）；每次访问刷新当前访客 `last_seen_at`，支持按北京时间今日零点、近 7 天、近 30 天与全部筛选访客列表（最多 50 条）及对应时段总数。
- 在访客浮层「换头像」主按钮下方新增 Figma `Previously viewed` 风格的「最近来访」滚动列表（`scripts/build.mjs`、`public/assets/site.css`、`public/assets/site.js`）：标题栏右侧展示当前筛选范围的访客数量，下方提供「今天 / 7天 / 30天 / 全部」4 档筛选胶囊（前端按范围缓存）；每行展示 `28px` Memoji 头像、昵称、`No.N` 徽标与中英文相对时间（在线访客实时亮起绿/蓝状态点并支持点击发起 1v1 私聊）；切换「换头像」网格或进入私聊视图时自动互斥隐藏。
- 验证方式：`npm run build`、`node --check public/assets/site.js`；本地 `wrangler dev` 实测 `/api/visitors/recent` 四档筛选（`today` / `7d` / `30d` / `all`）的 `totalCount` 与列表返回，以及浏览器实测「最近来访」滚动渲染与 81 头像网格互斥切换。

## 2026-12-10 · 完整显示 Polaris 与 Recap 官网首屏缩略图

- 从 Polaris 官网和 Recap 默认英文官网重新截取首屏，保留导航、标题、操作按钮和完整产品演示。个人站首页与项目列表按原始比例显示截图，悬停时也不会裁切边缘。
- 同步更新项目页预览图的尺寸与缓存版本。
- 验证方式：`npm run build`、`npm test`（16 项通过）。使用 Chromium 在 1440、820 和 390 像素宽度下验证中英文首页及项目列表的图片加载、比例和悬停状态，并验证两张卡片可打开对应的站内项目标签。

## 2026-12-10 · 访客身份升级为签名 Cookie 优先 + IP 哈希兜底

- 在 Worker (`src/index.ts`) 中新增统一的 `resolveVisitor()` 身份解析与 HMAC-SHA256 签名 `HttpOnly` Cookie（`jh_vid`，有效期 1 年，`SameSite=Lax`，HTTPS 下自动启用 `Secure`，支持通过 `VISITOR_COOKIE_SECRET` 自定义密钥）：
  - `/api/visitor`、`/api/visitor/avatar`、`/api/visitor/nickname` 与 `/api/presence` 全部优先校验签名 Cookie，按 `visitors.id` 识别并更新原访客记录，同一设备切换 Wi-Fi/5G 或开关代理不再重复分配新访客编号，也不丢失头像与昵称。
  - 无 Cookie 或签名无效时降级按 IP 的 SHA-256 哈希查找或创建记录并补发签名 Cookie，同局域网多设备首次打开仍可自动合并。
- 验证方式：本地 `wrangler dev` 实测首次访问签发 `jh_vid`（`No.13`）、携带该 Cookie 切换不同 `CF-Connecting-IP` 仍稳定返回 `No.13` 且 `totalVisitors` 不增加、跨 IP 携带 Cookie 修改昵称可写回原记录，以及篡改 Cookie 签名被正确拒绝。

## 2026-12-09 · 顶栏新增 Figma 风格 Memoji 访客头像、IP 访客编号与实时在线/聊天

- 创建 Cloudflare D1 数据库 `jefferyho-visitors`（迁移文件 `migrations/0001_visitors.sql`、`migrations/0002_visitor_avatar.sql`、`migrations/0003_visitor_nickname.sql`）并在 `wrangler.jsonc` 绑定为 `VISITORS_DB`，本地与远端均已应用建表、头像与昵称字段迁移。
- 新增 Cloudflare Durable Object `PresenceRoom`（`src/presence.ts`，在 `wrangler.jsonc` 绑定为 `PRESENCE_ROOM`），通过 WebSocket Hibernation API 实现实时在线人数统计、同访客多标签页去重、多人状态/头像/昵称同步、前后台自动离线检测，以及点对点单人实时私聊（`dm`，仅转发给发送者与指定接收者两条 WebSocket，不广播给第三方、零落盘不保存任何历史记录，关闭或刷新网页即清除，内置 1s 防刷频限流）。
- 在 Worker (`src/index.ts`) 新增 `GET /api/visitor`、`POST /api/visitor/avatar`、`POST /api/visitor/nickname` 与 `GET /api/presence`（WebSocket Upgrade）接口：对 `CF-Connecting-IP`（降级 `X-Forwarded-For` / `127.0.0.1`）做 SHA-256 哈希去重，不存储明文 IP；先查后插避免重复访问消耗序号，支持持久化自定义头像（`1..81`）与自定义昵称（最多 12 字），并由服务端校验真实访客编号、头像与昵称后透传给 `PresenceRoom`。
- 在顶栏右侧工具区（`scripts/build.mjs`、`public/assets/site.css`、`public/assets/site.js`）新增 Memoji 访客头像（首位为用户提供的派对贝雷帽 Memoji，换柔和浅蓝底 `#C7E5FF` 并视觉居中对齐底部圆框；后接从 Figma Community Memoji Avatars 库完整导出的 80 张 `138×138` 统一比例 PNG，共 81 张存放于 `public/icons/visitors/`）：
  - 顶栏采用 Figma UI3 风格胶囊触发器（`28px` 头像 + 向下小箭头 + 右下角在线绿 `#14AE5C` / 聊天蓝 `#0D99FF` / 离线灰 `#8E9299` 状态圆点），位于语言与主题切换按钮左侧；有其他在线访客时在其左侧由竖分隔线隔开，叠放最多 3 个 `26px` 在线访客头像与 `+N` 计数标，且两套悬停浮层完全独立：移入具体访客头像弹出对方专属卡片（昵称、状态、`No.N` 徽标与「聊两句」按钮），移入 `+N` 查看当前在线访客人数与列表，移入自己头像仅展开自身浮层。
  - 每个会话首次进入时触发头像弹性入场 + 蓝色脉冲环，并自动弹出精简无尖角欢迎浮层（约 3.6 秒后自动淡出收起，遵循 `prefers-reduced-motion`）。
  - 悬停或点击展开 Figma UI3 风格无尖角圆角浮层（深色 `#1E1E1E`）：第一行展示可点击弹出状态菜单（在线 / 聊天 / 离线）的 `36px` 头像、主标题「欢迎！昵称」（支持点击原地编辑自定义昵称，最多 12 字，清空恢复默认「动词 + 动物」随机昵称）与副行「你是第 N 位访客」；第二行展示全宽 Figma 蓝主按钮「换头像」（按需展开 81 张 Memoji 4 列滚动选择网格）；单人私聊入口统一收归左侧在线访客头像（收到未读私聊时对应访客头像右上角亮起红点提示，点开即进入对方信息置顶的 1v1 聊天窗口并常驻「仅双方实时可见，不保留任何聊天消息」备注）。
- 顶栏标签恢复贴合边缘风格（`.tabs` 去左右内边距与间隙，`.tab` 撑满顶栏高度，选中标签去上描边，仅保留左右竖分隔线并与下方内容区无缝连通）。
- 修复桌面端收起侧栏时的高度与水平抖动（`.home-banner` 改为视口比例高度 `clamp(140px, 20vw, 228px)`、`.home` 左右内边距改用 `clamp(20px, 4vw, 48px)` 消除过渡中卡片宽/高过冲回弹、`.side-expand-btn` 改为与侧栏同步平滑展开，避免 `.tab` 第 0 帧右跳）。
- 验证方式：`npm run build`、`node --check public/assets/site.js`；本地 `wrangler dev` 实测 `/api/visitor` 多 IP 连续递增与幂等不跳号、`POST /api/visitor/avatar` 与 `POST /api/visitor/nickname` 持久化，以及三端 WebSocket 实测单人私聊隔离与零历史落盘。

## 2026-12-08 · 稳定 sitemap lastmod，并从既有说明补图片 alt

- 索引页 sitemap `lastmod` 不再使用构建当天的日期。写作 / 摄影取所列页的 Notion `edited`（写作页还含 HIG 章节与 about）；首页与项目索引再与 `content/pages.mjs` 的 git 提交日取 max（朋友链接、独立产品卡等写在该文件）；地图取足迹条目日期；音乐取 `spotify.json` 的 `syncedAt`；工具取 `pages.mjs` 的 git 提交日。缺日期则省略 `lastmod`。文章页仍用 Notion `edited`。URL 列表仍为 47 条，不含 `/v2`、`/download`、`/projects/polaris/`、`/projects/recap/`。
- Notion 正文图在缺少 caption 时，改从相邻灰色图题、「如下图…」句或摄影页标题补 `alt`；已有 caption 的图（如智能猫砂机）不变；无说明的配图保持空 alt。
- 验证方式：`npm test`（16）、`npm run build`、`xmllint --noout public/sitemap.xml`；连续两次构建 `sitemap.xml` 字节级一致；索引 `lastmod` 均非构建日；身份文案仍为「独立开发者」/ Indie Maker。

## 2026-12-08 · 标签栏去分隔线、嵌入页改描边地址栏，补齐悬停过渡

- 标签栏高度 44 → 40px，标签之间不再有竖分隔线；未选中标签悬停时内嵌 6px 圆角浅底；选中标签保持直角并与下方内容区连通（1px 描边 + 底边遮盖）；关闭按钮缩至 20px，右上角工具按钮缩至 28px。
- Polaris / Recap 嵌入页地址栏由通栏改为 32px 高的直角描边条（1px 内描边，悬停变亮）：点击网址复制链接并短暂显示「已复制 / Copied」，右侧新增复制、重新加载（重设 iframe `src`）与新窗口打开三个图标按钮；iframe 加 1px 描边（直角），与地址栏间隔 6px。剪贴板权限被拒时静默忽略。
- `.tool`、`.side-item` 颜色与背景切换加入 100ms 过渡。
- 验证方式：`npm run build`、`node --check public/assets/site.js`；本地 `wrangler dev` 浏览器实测亮/暗主题与手机宽度下的标签栏、Recap 嵌入页地址栏、模拟剪贴板的复制状态与重新加载（iframe 重新触发 `load`）。真实剪贴板写入因预览面板无权限未能实测。

## 2026-12-05 · 侧栏新增 Spotify 卡片与 `/music/`（Jeffery's POP）音乐页

- 新增 `scripts/spotify-sync.mjs`（`npm run sync:spotify`），通过本地 Spotify OAuth 凭据同步近期常听歌手（12 位，含各自专辑列表与我常听的曲目）及常听专辑（18 张，支持排除指定歌手与专辑）至 `content/spotify.json`，并缓存封面/头像至 `public/media/spotify/`。
- 在全站侧栏底部新增 Spotify 风格深色卡片（`.side-spotify`），默认展示「Spotify / Jeffery's POP」、热门专辑封面与绿色播放/均衡器状态，支持 `⌘K` 搜索，点击以站内标签页打开 `/music/`（英文 `/en/music/`）。
- 新增 `/music/` 与 `/en/music/` 页面（中英文统一标题 `Jeffery's POP`），遵循站点二级索引页居中页头、`.tool-filter` 切换胶囊与 `@container` 卡片网格规范，保留「常听歌手」（默认）与「常听专辑」两个视图；点击歌手或专辑在内页右侧滑出详情侧边栏，查看歌手 Profile、我常听的曲目与专辑列表；点击任意曲目可直接在站内播放音频试听，左下角侧栏卡片实时切换为当前播放歌曲（含专辑封面、歌名、歌手、播放/暂停切换与底部进度条），跨站内标签页切换不中断播放；同步更新 `sitemap.xml` 与 `llms.txt`。
- 验证方式：完成 `npm run sync:spotify`、`npm run build`、`impeccable detect` 检查，并通过本地 `wrangler dev` 浏览器实测侧栏卡片、歌手/专辑视图切换、排除列表、内页右侧详情侧边栏与点击曲目站内播放联动。

## 2026-12-04 · 友情链接新增 Jaason Xiong

- 在 `content/pages.mjs` 的 `friends` 列表中新增 `Jaason Xiong`（`https://jaasonxiong.work/`），并保存站点头像至 `public/icons/friends/jaasonxiong.png`（`64×64` PNG）。
- 重新运行 `npm run build`，同步更新中英文首页（`public/index.html`、`public/en/index.html`）友情链接区块。

## 2026-12-04 · 中文人设改为独立产品人；中英产品类型改为 iOS App 和 Chrome 插件 / iOS apps and Chrome extensions

- 中文首页首段身份与产品类型由「产品设计师和独立开发者，做 SwiftUI 应用与 Chrome 扩展」改为「产品设计师和独立产品人，做 iOS App 和 Chrome 插件」。其余段落、业余独立开发 Polaris: AI Chat Navigator 和 Recap 未改。
- 中文短身份标题改为 `Jeffery Ho · 产品设计师与独立产品人`，覆盖中文首页 `title` / `og:title` / `twitter:title` / ProfilePage JSON-LD `name` / `data-title`，以及中文页 `og:image:alt` / `twitter:image:alt`（后缀 · 深圳保留）。
- 英文只改产品类型从句：`I make SwiftUI apps and Chrome extensions —` → `I make iOS apps and Chrome extensions —`。身份用语不变：`Product Designer & Indie Developer`（含中英首页 slogan）、英文 title / og / twitter / image alt / ProfilePage name / data-title、`a product designer and indie developer in Shenzhen`。官方 meta description、Person JSON-LD `description` / `jobTitle`（Senior Product Designer）/ `knowsAbout`、llms.txt、产品卡、写作正文与标题、「独立项目」标签、robots 政策未改。

## 2026-12-03 · 给子页 BreadcrumbList 补 @id 与 name，并提升为 @graph 节点

- Google Search Console 将项目、写作、地图等子页的面包屑富结果标成「未命名的项」，因为 BreadcrumbList 嵌在页面节点的 `breadcrumb` 属性里，且自身没有 `name` / `@id`。ListItem 文案本来就有（如「首页 / 项目」），不是缺 crumb 文本。
- 构建时把每条 BreadcrumbList 提升为 `@graph` 独立节点：`@id` 为页面 URL + `#breadcrumb`（如 `https://jefferyho.com/projects/#breadcrumb`、`https://jefferyho.com/en/projects/#breadcrumb`），`name` 复用最后一节 crumb 的现有名称；页面节点改为 `"breadcrumb": { "@id": "..." }`。ListItem 的 `name` 与 `item` URL 未改。
- 中英首页仍不输出 BreadcrumbList。可见 UI、Title / Meta、人设、产品卡与 SoftwareApplication / Person Schema、robots.txt、llms.txt、sitemap URL 列表未改。

## 2026-12-02 · 恢复 Polaris / Recap 站内标签页入口，卡片上保留官网外链

- 首页（中英）、项目索引（中英）、侧栏置顶磁贴与打字区产品图标再次指向 `/projects/polaris/`、`/projects/recap/`，由 `site.js` 以站内标签打开现有 noindex iframe 嵌入页；不再给这些入口加 `target="_blank"` / `data-no-tab`。
- 精选卡上的 `polaris-ai.work` / `recapmoments.app` 主机名链接与 Chrome 应用商店链接保持可见，并继续 `target="_blank" rel="noopener" data-no-tab`，便于抓取产品站。
- 嵌入页本身、Title / Meta / 人设与产品文案、Person/product `@id`、sameAs、robots.txt、llms.txt、sitemap URL 列表、Schema 描述未改；未新增英文 `/en/projects/polaris/` 或 `/en/projects/recap/`。重建仅刷新了索引页 `lastmod`。

## 2026-12-01 · 允许搜索与引用、禁止训练的 robots.txt，并新增 llms.txt

- `public/robots.txt` 由构建脚本写出完整政策：默认允许抓取，Content-Signal 为 search=yes, ai-input=yes, ai-train=no, use=reference；显式允许 Googlebot、Bingbot、DuckDuckBot、Applebot、Baiduspider、PetalBot 以及 OAI-SearchBot、ChatGPT-User、Claude-User、ClaudeSearchBot、PerplexityBot；仅对 GPTBot、Google-Extended、Applebot-Extended、CCBot、ClaudeBot、anthropic-ai、Claude-Web、cohere-ai、Bytespider、Amazonbot、meta-externalagent、Diffbot、omgili、MistralAI-Training、Google-CloudVertexBot、KimiBot 设 `Disallow: /`。Sitemap 仍为 `https://jefferyho.com/sitemap.xml`。Cloudflare 托管 robots 前置需在本文件上线后再关闭。
- 新增站点根路径 `/llms.txt`（源文件 `content/llms.txt`，构建时复制到 `public/llms.txt`；不列入 sitemap），用已核准的中英人设与 Polaris / Recap 文案及链接，供模型引用。

## 2026-12-01 · 首页 SEO/AEO 细节：knowsAbout、Polaris OS 字段、单节点面包屑、产品卡标题层级

- Person.knowsAbout 在原有 9 项后追加 `SwiftUI`、`iOS App Development`、`Browser Extension Development`（中英首页同一数组）。
- Polaris `SoftwareApplication` 去掉 `operatingSystem`（Chrome / Edge / Firefox 不是操作系统，也不另编 OS 列表）；Recap 仍为 `iOS`。产品 name / alternateName / applicationCategory / url / @id / description / sameAs / creator 未改。
- 中英首页 JSON-LD 去掉仅含一个节点的 BreadcrumbList；项目、写作、摄影、工具、地图及文章/产品子页仍保留面包屑。
- 首页与项目索引上的 Polaris / Recap 精选卡标题改为 `h2.card-title`（页内已有人物/页面 `h1`）；`.card-title` 补 `margin: 0`，可见字号、字重、间距与布局保持原样，标题/标签/简介文案未改。

## 2026-12-01 · 下线个人域名上的 Notion `/download` 系统页

- Worker 对 `/download`、`/download/`、`/en-US/download`、`/en-US/download/`（含大小写）直接返回 **410 Gone**，带 `X-Robots-Tag: noindex` 与 HTML `robots` noindex。不 301/302 到首页或其他地址，也不再 `fetch(request)` 放行到 Notion / notion2。

## 2026-12-01 · Schema 产品节点定稿，并将站点从 `/v2` 迁到根路径

- JSON-LD（无可见 UI / 正文改动）：中英首页 `@graph` 增加 Polaris / Recap 的 SoftwareApplication 节点（`@id` 仍为 `https://polaris-ai.work/#software` 与 `https://www.recapmoments.app/#software`，`creator` 指向 Person）。项目页 `/projects/polaris/`、`/projects/recap/` 仍 `noindex,follow`，产品字段与首页同一套文案。Polaris：`name` Polaris: AI Chat Navigator，`alternateName` 仅为 Polaris，`operatingSystem` Chrome, Microsoft Edge, Firefox，`url` https://polaris-ai.work/，`sameAs` 为 Chrome / Edge / Firefox 商店；描述用核准原文，不写 Marker。Recap：`name` Recap，`operatingSystem` iOS，`url` https://www.recapmoments.app/，`sameAs` App Store，含 slogan 与 featureList；英文不写 Polaroid，不声称清理/删除照片。Person.sameAs 仍为 X、Quaily、LinkedIn。
- 根路径：`BASE` 改为 `/`，静态文件从 `public/v2/` 挪到 `public/`。canonical、og:url、hreflang、面包屑、JSON-LD、sitemap 均为 `https://jefferyho.com/`、`/en/`、`/projects/…`。Person `@id` 仍为 `https://jefferyho.com/#person`。本 Worker 提供 `/sitemap.xml` 与 `/robots.txt`（Allow: /；Sitemap: https://jefferyho.com/sitemap.xml）。`/v2` 与 `/v2/*` 301 去前缀（保留 query）；`www`→apex 与资源缓存保留。`/download`、`/en-US/download` 若落到本 Worker 则 `fetch(request)` 放行。`wrangler.jsonc` 路由改为 `jefferyho.com/*` 与 `www.jefferyho.com/*`。能从 `pages.mjs` 对上的旧 Notion UUID 路径 301 到新地址。

## 2026-12-01 · 加强 JSON-LD 人设与页面类型

- 仅改结构化数据生成：首页改为 ProfilePage + Person（`@id` 固定为 `https://jefferyho.com/#person`），产品完整节点放到 Polaris / Recap 详情页，列表页 CollectionPage（工具页带 ItemList），文章/案例/摄影按类型引用同一 Person `@id`。可见文案、URL、robots、sitemap 未改。

## 2026-12-01 · 更新中英文首页 meta description

- 仅替换首页 `meta description` / `og:description` / `twitter:description` 与 Person JSON-LD `description`（中文 `/v2/`、英文 `/v2/en/`）。标题、可见正文首段、产品文案、跳转与 robots 未改。中文描述按 Jeffery 最新原文：现居深圳、UBTECH（优必选）高级产品设计师，专注智能硬件软件体验与 AI 产品创作，独立项目 Polaris 与 Recap。

## 2026-12-01 · SEO / AEO：统一人设与产品描述、补全 JSON-LD，并将 `/v2` 无斜杠改为 301

- 站内可改部分：`src/index.ts` 在 Worker 内将 `www`→apex、以及无扩展名目录路径补尾斜杠合并为一次 **301**（覆盖先前 Assets 对 `/v2` → `/v2/` 的 307）。HTTP→HTTPS 仍由 zone 的 Always Use HTTPS 处理（线上已是 301；Worker 再写一层会让 `wrangler dev` 因 Host 被改写成 `jefferyho.com` 而自循环）。根路径 `/`、`/robots.txt`、`/sitemap.xml`、`/download` 仍由 `notion2` Worker 提供，本仓库不接管这些路由。
- 人设与 meta：中英文首页 title / description / og / twitter / 首段介绍改为「产品设计师与独立开发者」，白天智能硬件软件体验、业余独立开发 Polaris: AI Chat Navigator 与 Recap；全站补 `twitter:creator @JefferyHo_`。
- Person JSON-LD：保留 name / url / image / address，补 description、worksFor（UBTECH）、sameAs（X、Quaily、产品站；不含 xhslink 短链），并以 `makes` / `author` 挂上 `SoftwareApplication`（Polaris: AI Chat Navigator，BrowserApplication，https://polaris-ai.work/）与 `MobileApplication`（Recap，iOS，https://www.recapmoments.app/）。
- 产品卡片：始终使用全名 **Polaris: AI Chat Navigator**，副标题与简介只写已上线能力（侧边栏 TOC、当前对话标题/段落搜索、Outline 分段阅读、Long Conversation Mode、Markdown/HTML 导出）；Recap 副标题改为「照片回忆 · iOS App」，去掉未确认的「清理相似照片」，改为按周/城市/智能分类与一次成像风格分享卡片。首页、侧栏置顶与打字区图标链到产品官网（不再只链 noindex 的 iframe 页），Polaris 另给出 Chrome Web Store 链接；封面与图标补有意义的 alt。
- 验证：`npm run build`，本地 `wrangler dev` 对 `/v2` 与 `/v2/en` 做 `curl -I` 确认 301，并检查首页 view-source 的 canonical、JSON-LD 与产品外链。根域名 301、robots.txt Sitemap 行、`/download` noindex 需在 Cloudflare / `notion2` 上手动处理。

## 2026-12-01 · 全站一级标题居中点阵排版与 Polaris / Recap 字体规范统一

- 自托管字体与边缘缓存接入：在 `public/assets/` 接入 `inter-latin.woff2`（`Inter` 可变正文字体）、`newsreader.woff2`（`Newsreader` 英文衬线标题字体）、`noto-serif-sc-500.woff2`（覆盖全站 47 个 HTML 页面全部 `<h1>` 与 `<h2>` 汉字及标点的 `Noto Serif SC` 500 字重精确子集，约 50.5KB，与英文 `Newsreader` 笔画粗细均衡匹配）及开源协议 `OFL.txt`；在 `src/index.ts` 对 `/assets/*.woff2` 启用一年 `public, max-age=31536000, immutable` 强缓存。
- 一级标题（`<h1>`）参考 Polaris 居中衬线与羽化点阵背景：
  - 五个一级导航二级页（`.index-head`：写作、项目、摄影、工具、地图）：改为居中排布，`.index-head h1` 切换为 `--font-serif`（`clamp(38px, 5.4vw, 56px)`，`font-weight: 400`，`letter-spacing: -0.025em`），`h1::before` 绘制居中椭圆羽化 `10px×10px` 点阵光晕（`min(640px, 100%) × 148px`，`ellipse 50% 58% at 50% 50%`，深浅色 `--title-dot` 自适应），副标题 `.index-lead` 与 `.tools-filters` 同步居中对齐。
  - 全部文章与项目详情页（`.article-head`）：面包屑 `.crumbs`、`.article-head h1`（`clamp(32px, 4.8vw, 48px)`，`--font-serif`）及 `.article-meta` 居中排布，`h1::before`（`inset: -38px 0`）随单行或多行标题高度自适应铺设椭圆羽化点阵光晕。
  - 主页主标题（`.home-studio` `Jeffery Ho`）：保持在头像下方左对齐，切换为 `--font-serif`（`clamp(32px, 4vw, 40px)`）。
- 全站排版规范对齐 Polaris 与 Recap：在 `public/assets/site.css` 统一 `--font`、`--font-serif`、`--font-mono` 三套字体栈并开启 `font-synthesis: none`、`font-optical-sizing: auto` 与 `text-rendering: optimizeLegibility`；区块标题 `.sec-head h2`（`clamp(22px, 2.5vw, 26px)`）与文章正文 `.prose h2`（桌面 `26px` / 窄屏 `23px`，`margin: 2.2em 0 .75em`）统一采用 `--font-serif` 衬线层级；文章正文 `.prose` 升级为 `17px`（窄屏 `16px`）、`line-height: 1.85` 与柔和正文色阶，行内及块级代码绑定 `--font-mono`。
- 验证与部署：`npm run build`、`xmllint --noout public/sitemap.xml` 与 `impeccable detect`（`site.css`、中英文首页、中英文工具页、写作页、`smart-litter-box` 与 `polaris-story` 零告警）通过；内置浏览器实测桌面端与移动端三个自托管 `.woff2` 字体、点阵标题、衬线层级与窄屏自适应正常。

## 2026-11-30 · 新增「智能猫砂机系列的软件设计」项目案例并统一全站子页面宽度与位置

- 新增核心工作项目案例：在 `content/pages.mjs` 与 `content/external/ubpet-smart-litter-box.json` 接入优必选智能猫砂机系列软件设计主案例（`/v2/projects/smart-litter-box/`，中英文项目页置于「工作项目」首位，周期标注为 `2022.10 — 至今` / `2022.10 — Present` 并补充检索词，`sitemap.xml` 增至 45 个 URL）。正文采用面向读者的第一人称叙述，按「项目背景、产品背景、个人贡献、突出成就、延伸经历」展开：交代 2022 年 10 月至今的软件规划与交互设计职责、C10 至 C40 四代机型演进、「AIR宠物」约 4 年 7 个月公开上架记录、台湾嘖嘖 C20 单次预购成绩（1,314 人赞助、新台币 13,254,550 元）、系列整体盈利，以及智能客服（月均 1,000+ 会话、300+ 咨询用户）与 C40 双十一推广（半个月 3,000+ 点击）等独立售后与运营数据；除 5 张 1600px 界面设计稿外，直接拉取 Apple App Store 公开评论原文与真实应用图标生成 4 张评价展示卡片图（`UPET-NA`、`AIR宠物`、`Robotail`、`FurryTail`），呈现星级、标题、用户名、日期、版本号与关键句高亮，讲清 C20 按如厕次数提醒闭环与「提前换袋无法主动重置」的流程边界，其他硬件品类（V10 扫地机、M20 割草机、喂食器）仅在文末简述。
- 统一项目与写作全部子页面的宽度与水平位置：重构 `public/v2/assets/site.css` 的 `.doc` 网格列定义为统一的 `minmax(32px, 1fr) minmax(0, 720px) minmax(32px, 1fr) 220px`（右侧预留 `220px` 目录轨道靠边停靠，720px 正文列在「左侧边栏」与「右侧目录轨道」之间严格左右等距居中），使有目录与无目录的项目、写作、HIG 章节等所有子页面在宽度与水平坐标上完全一致，切换页内标签不再产生左右跳动；`≤ 1040px` 容器宽度下自动收起右侧轨道并保持正文等距居中；同时在 `public/v2/assets/site.js` 的页内标签加载逻辑中同步检查并热更新 `site.css` 版本哈希，避免已打开会话沿用旧版样式缓存；微调 `.prose h2` 字号至 `23px` 以拉开二级与三级标题层级。
- 验证：`npm run build`、`xmllint --noout public/v2/sitemap.xml`、`impeccable detect`（猫砂机详情页、`iot-open-platform`、`polaris-story` 与 `site.css` 零告警）及全站 47 个 HTML 文件 `[id]` 唯一性与静态资源引用扫描通过。尚未执行自动化浏览器交互回归，未部署上线。

## 2026-11-30 · 全站高亮色切换为 Recap 同款墨绿并优化写作 / 摄影页排版

- 主题色与交互态更新：将 `public/v2/assets/site.css` 原靛蓝高亮色替换为 Recap 同款墨绿体系——浅色模式采用 `--accent: #2f5b45`、`--accent-solid: #2f5b45`、`--accent-bg: #e5ece7`，深色模式采用 `--accent: #8cc4a3`、`--accent-solid: #3f7a5c`、`--accent-bg: #21382e`（正文与弹窗链接对比度均满足 WCAG AA ≥ 4.5:1）；同步更新 `.tool-card` 鼠标跟随点阵与边框高光色值、地图城市标记圆点 `.map-dot` 及选中态 `.city-chip[aria-pressed="true"]` 副文本配色，覆盖文本选区、键盘聚焦环、侧栏选中态与分类图标、打字光标、侧栏拖拽指示线及正文链接。
- 分享图同步：更新 `scripts/og.swift` 右上角柔和径向光晕为 Recap 墨绿并重新生成 `public/v2/og.png`、`public/v2/og-en.png`。
- 写作页宽度对齐与文本排版重构：移除 `.index-writing` 的 `820px` 最大宽度限制，使中英文「写作」页（`/v2/writing/`、`/v2/en/writing/`）与全站其他二级页面的 `1080px` 左右边界完全一致；参考 `clu.so/blog` 将列表重构为无前置图标、无年份左栏、无来源胶囊的极简「标题（左）+ 完整日期（右，等宽数字）」单列平铺结构，拉开行间呼吸感（`16px` 标题完整换行不截断、`14px` 日期右对齐），悬停改为无底框的标题轻微右移与行微放动效，窄屏（`≤ 600px` 容器宽度）自动转为标题折行在上、日期在下的垂直堆叠。
- 摄影页与主页近期写作去图标：移除中英文「摄影」页（`/v2/photography/`、`/v2/en/photography/`）专辑卡片 `.card-body` 左侧相机小图标，以及中英文主页「近期写作」列表项前的小图标，使标题与区块左边界完全齐平，点击进入内页时顶部标签栏仍保留对应图标展示。
- 主页高清封面图替换：基于原始高清 PNG 导出 `2172×724` 的新版 `Explore. Experience. Express.` 横幅图至 `public/v2/covers/home-cover.jpg`，同步调整 `.home-banner` 宽高比（`3 / 1`）与 `alt` / 尺寸属性并刷新内容哈希。
- 文章右侧目录精简：保留详情页右侧目录锚点列表、左侧细竖线、无障碍 `aria-label` 与滚动高亮交互，移除顶部冗余的「本页目录」可见标题文字（`.rail-title`）。
- 工具页新增 Grok Bot、Dia 与分类标签筛选及文案统一：从本地客户端提取 `128×128` 图标（`public/v2/icons/tools/grok-bot.png`、`public/v2/icons/tools/dia.png`），在 `Antigravity` 之后依次新增 `Grok Bot`（`https://x.ai/bot/`，「代码之外的事&个人健康管理」）与 `Dia`（`https://www.diabrowser.com/`，「桌面主力浏览器」），同步更新 `Codex`（「生图工具」）、`Claude`（「顶级开发工具」）、`Antigravity`（「主力开发工具」）、`Figma`（「主力设计工具」）、`Linear`（「开发项目管理」）与 `Cloudflare`（「项目域名托管和Worker部署，以及Email-Sending」）共 6 款工具的中英文描述，并将页面简介、分类名与卡片副标题中的「编码 / 编程」统一为「开发」（`Development` / `AI Development`），工具总数增至 15 款并纳入 `⌘K` 检索；在中英文工具页顶部加入带计数的胶囊标签切换筛选栏（`全部 / 设计 / 开发 / 灵感整理 / 效率工具`）。
- 验证与部署：`npm run og`、`npm run build`、`xmllint --noout public/v2/sitemap.xml`、全站 47 个 HTML 文件 `[id]` 唯一性检查与 `impeccable detect` 扫描通过（零告警）；内置浏览器在 `http://localhost:8788` 实测宽屏（`1440×900`）文章右侧目录无顶部标题文字且滚动高亮正常、桌面端（`1280×900`）与移动端（`375×812`）中英文「工具」页 15 款工具图标加载与 5 个分类胶囊切换过滤、中英文主页 `2172×724` 高清封面显示与「近期写作」无图标左对齐、「写作」页左右边界与「工具」「项目」页逐像素一致（`296.95px` 至 `1239.05px`），无横向溢出，控制台零报错。已通过 `npm run deploy` 部署上线（版本 `2abd96e7`）：`jefferyho-landing` 仅绑定 `jefferyho.com/v2*` 与 `www.jefferyho.com/v2*` 路由；线上实测 `/v2/`、`/v2/en/`、`/v2/tools/`、`/v2/en/tools/`、`/v2/writing/`、`/v2/photography/`、`/v2/map/`、`/v2/projects/smart-litter-box/`、`/v2/sitemap.xml` 均返回 `200` 且「开发 / Development」统一文案已在线上生效，`www.jefferyho.com/v2/` 返回 `301` 跳转主域，`https://jefferyho.com/` 仍保持 `302` 跳转 Notion 首页。

## 2026-11-30 · 精简侧边栏为五项一级导航并新增摄影 / 工具 / 足迹地图页

- 侧边栏置顶、一级导航与底部胶囊改造：保留左侧边栏外壳（头像姓名、收起/展开与拖拽调宽）及顶栏纯标签栏交互；顶部置顶方格精简为单排 3 项（`首页`、`Polaris`、`Recap`，移除 HIG、小报童与 Telegram 置顶项）；下方默认仅按顺序展示「写作、项目、摄影、工具、地图」5 个一级入口，不再展开下属文章树（浏览内页时自动标记所属一级分类），同时 `⌘K` 搜索框支持检索全站所有文章、章节、项目、13 款工具名称及 28 座足迹城市；侧边栏底部 4 个联系入口改为「图标 + 实际名称/地址」胶囊样式（`Jeffery做产品`、`24PX Design`、`杰_弗里`、`Hexianji@outlook.com`），并同步更新两个小红书主页短链；「关于」分类下的 3 篇文章合入「写作」页底部并保留各自独立地址与面包屑回跳；同步将公众号文章《找不到 ChatGPT 里的一个数字，我用一天做了个插件》（`2026-10-08`）全文及 5 张高清配图导入「写作」（`/v2/writing/polaris-story/`）；「写作」列表（含主页近期写作）移除水平分割线，改为留白分隔并增加标题悬停微放大（`scale(1.045)`）动效，「重读 HIG」区块标题精简移除 `· 章节` 与「专题概览」入口。
- 主页恢复 Notion 封面与 Profile 并优化视觉层级：从原版 Notion 首页拉取高清封面图（`public/v2/covers/home-cover.jpg`，`2048×640`）置于主页顶部通栏并收敛最大高度（`228px`），叠压带白色光环与细描边的圆角插画头像，下方主标题设为 `Jeffery Ho`、副标题设为 `Senior Product Designer & AI Product Builder`；将三段式完整个人介绍与 `Work at · UBTECH` 单色矢量标识模块整合为 `.home-intro`（宽屏 `@container (min-width: 820px)` 下左右双栏无分割线排布、窄屏单栏自然回落），消除桌面宽屏右上空白并将下方作品区提入首屏；将圆角动态打字框（`白天上班，晚上打造` + `30×30` 白边微倾叠压 `Polaris`、`Recap` 图标卡片，支持悬停暂停擦除与点击直达项目标签页；右侧「联系我」按钮配 X 品牌矢量图标并跳转 `https://x.com/JefferyHo_`，邮箱保留在侧栏底部）与下方两张独立产品大图卡片紧凑编组（`16px` 间距，卡片元数据升级为胶囊标签，移除「精选项目」标题栏与 4 张案例小卡）；「近期写作」精简为最新 3 篇；底部新增「友情链接」板块（收录 `Bunny` 与 `Suithink` 站点图标加名称入口）；移除主页底部的「摄影」区块（侧栏保持 5 个一级入口，不含「关于」）。
- 新增二级页面（均支持中英文双语及 `hreflang` 互指，`sitemap.xml` 扩展至 44 个 URL）：
  - 「摄影」（`/v2/photography/`、`/v2/en/photography/`）：集中呈现摄影专辑封面、入围/互动备注与简介。
  - 「工具」（`/v2/tools/`、`/v2/en/tools/`）：采用标准化 `128×128` 图标加描述的响应式宫格卡片（桌面 3 列、平板 2 列、手机单列），收录 `Codex`、`Claude`、`Antigravity`、`Xcode`、`Figma`、`Linear`、`Hive`（`hive.ink`）、`Tweed`、`Nowdex`、`AirBuild`、`Notion`（记录 2020 年搭建个人网站并入选中文社区主页墙）、`GitHub` 与 `Cloudflare` 共 13 款日常主力工具并同步更新全部个性化短评描述；为 `.tool-card` 增加 `requestAnimationFrame` 驱动的鼠标跟随柔和面光、紧贴光标周围约 `24pt`（`36px` 羽化遮罩半径、`8px` 间距）的细密点阵纹理（`::before`）及 `1px` 边框感应高光（`::after`，深浅色双主题适配，触屏自动跳过）。
  - 「地图」（`/v2/map/`、`/v2/en/map/`）：按需懒加载本地打包带哈希的 Leaflet 资源并接入 Google Maps 高清道路瓦片（中国大陆城市自动转换 `GCJ-02` 坐标对齐路网，香港保持 `WGS-84`），标记常住地深圳及走过的共 28 座城市与地区；支持点击下方按时间分组的城市按钮平滑定位弹窗、一键跳转 Google Maps 查看、重置全览视野、侧栏缩放收起自适应重绘及深色模式地图滤镜适配。
- 修复 Polaris 本地预览嵌入黑屏：针对 `polaris-ai.work` 的 `Content-Security-Policy: frame-ancestors 'self' https://jefferyho.com` 父源白名单限制，增加 `embedOrigins` 来源判断——线上 `https://jefferyho.com` 访问时按需挂载实时官网 `iframe`，本地等非白名单域名预览时自动切换为站内 Polaris 截图介绍页与打开官网入口，避免发起被拦截的 `iframe` 请求及黑屏。
- 验证：`npm run build` 构建、`xmllint --noout public/v2/sitemap.xml` 校验及全站 45 个 HTML 文件 `[id]` 唯一性扫描（异常数均为 0）通过；`impeccable detect` 检测零告警；本地 `wrangler dev` + 内置浏览器在桌面端（`1280×800`）与移动端（`375×812`）实测单排 3 项置顶方格、Polaris 介绍页切换与零 CSP 报错、5 项一级导航及多标签打开与图标映射、`⌘K` 全站检索（文章 / 章节 / 工具 / 城市）、12 款工具图标加载、Google Maps 28 城定位与侧栏折叠自适应、深浅色与中英文切换及窄屏抽屉开合，无横向溢出，控制台零报错。未在 Safari / Firefox 实测，未部署上线。

## 2026-11-30 · 使用 kubai-icons 更新全站图标（Two-tone 双色调风格）

- 全站图标替换：引入 `kubai-icons/duotone`（Two-tone 填充双色调风格），替换站内全部 18 个界面与分类图标（`home`、`search`、`folder`、`file-text`、`camera`、`user`、`pencil`、`share`、`globe`、`external-link`、`circle-chevron-right`、`circle-x`、`menu`、`sidebar`、`circle-arrow-right`、`monitor`、`sun`、`moon`），并同步将侧栏底部 `public/v2/icons/email.svg` 更新为双色调信封图形；保留独立项目与外部平台自有品牌 favicon。
- 深浅色与容器混色适配：在 `public/v2/assets/site.css` 基于容器底色（`--bg`、`--chrome`、`--surface`、`--surface-hover`、`--accent-bg` 与反色按钮 `--text`）动态计算 `.kubai-duotone` 次级色 `--kd-b`，确保浅色、深色及选中态下主次双色调层次一致、不泛白反色；微调折叠箭头与标签关闭图标至 `14px` 以保证圆形双色调细节清晰。
- 悬停微动效与动态标签防冲突：构建脚本生成带内容哈希的 `public/v2/assets/icons.js`（约 8.9KB），使用 `animateDuotone` 与事件委托驱动悬停、键盘聚焦及主题切换微动效（遵循 `prefers-reduced-motion`）；每次图标渲染生成独立 SVG `<mask>` / `<clipPath>` ID，并在 `site.js` 复用页面 `<template>` 及自动去重遮罩与裁剪路径 ID。
- 验证：`npm run build` 构建、`xmllint --noout public/v2/sitemap.xml` 校验及全站 39 个 HTML 文件的 `[id]` 唯一性扫描通过（重复数为 0）；本地 `wrangler dev` + 内置浏览器在桌面与移动视口实测浅色与深色模式双色调层次、悬停动效触发与复位、多标签挂载下实时 DOM ID 唯一性及反色按钮显示，控制台零报错。未在 Safari / Firefox 实测，未部署上线。

## 2026-11-29 · 策展型主页、项目与想法二级页面及侧栏目录重构

- 角色分工去重：侧边栏承担「全站归档文件树 + `⌘K` 搜索」，主页改为「精选橱窗」，移除原有的全量 28 张卡片平铺、14 张纯文字渐变占位卡、顶部分类筛选栏与网格/列表切换。
- 侧边栏整理：合并「想法」与「公开分享」为「写作」（7 篇），剔除与《重读 HIG》章节同地址的 4 条 `Weekly` 重复别名（保留 Notion 块内跳转解析）；默认仅展开「工作项目」与「写作」，「重读 HIG · 章节」「摄影」「关于」默认折叠，支持记住用户开合状态（`v2-side-groups`），并在访问对应内页或搜索命中时自动展开。
- 策展型主页：页头仅在桌面端侧栏收起时显式展示 `Jeffery Ho · ` 前缀（其余状态在侧栏或移动端顶栏已有展示，读屏与 SEO 保持完整标题）；主体依次为「精选项目」（`Polaris` 与 `Recap` 双栏大图带简介 + 4 个核心案例响应式网格）、「近期写作」（最新 5 篇单行紧凑列表）、「摄影」（双栏无框图集）。
- 新增二级页面（支持中英文及 `hreflang` 互指，收录进 `sitemap.xml` 共 37 个 URL）：
  - 「项目」（`/v2/projects/`、`/v2/en/projects/`）：由主页「精选项目」右上角「全部 12 个项目」及项目内页面包屑进入，桌面端以页内标签打开（带文件夹图标）；按「独立项目」（2 个独立产品 + 3 个个人项目）与「工作项目」（7 个案例，含周期与简介）分组呈现。
  - 「想法」（`/v2/writing/`、`/v2/en/writing/`）：由主页「近期写作」右上角「全部 7 篇」及文章内页面包屑进入，桌面端以页内标签打开（带画笔图标）；上方按年份（`2026` / `2025` / `2022` / `2020`）双栏归档全部文章，下方附「重读 HIG · 章节」（9 篇）及专题概览入口。
- 视觉与无障碍细节：调整深浅色 `--faint` / `--muted` 对比度满足 WCAG AA（≥ 4.5:1），拉开 `h1` / `h2` / 正文字号层级，补充文本选区主题色。
- 验证：`node scripts/build.mjs` 构建与 `xmllint --noout public/v2/sitemap.xml` 校验通过；`impeccable detect` 扫描中英文首页、中英文二级页与 `site.css` 共 7 个目标零告警；本地 `wrangler dev` + 内置浏览器在 `1280×800`（中英文主页与两个二级页、多标签图标与标题、文章面包屑回跳、深浅色、侧栏折叠与 `⌘K` 搜索）及 `375×812`（主页与两个二级页单列堆叠、无横向溢出）实测通过，控制台零报错。已部署上线（版本 `63baaf26`）：`jefferyho-landing` 仅绑定 `/v2*` 路由；线上 `/v2/`、`/v2/en/`、`/v2/projects/`、`/v2/en/projects/`、`/v2/writing/`、`/v2/en/writing/`、`/v2/sitemap.xml` 及带哈希的 `site.css` / `site.js` 均返回 `200`，`www.jefferyho.com/v2/` 返回 `301` 跳转主域，`/` 仍 `302` 至 Notion 首页。

## 2026-11-29 · 侧栏底部联系图标

- Newsletter、两个小红书账号与邮箱改为图标入口，悬停和读屏时显示对应名称。
- 已通过静态构建并核对生成页面的链接、名称与图标资源。

## 2026-11-28 · 侧边栏支持拖拽调整宽度、展开与收起

- 拖拽调整宽度（桌面端 `> 760px`）：侧边栏右边缘新增分隔条，支持在 `192px` 至 `420px`（上限不超过视口 `45vw`）间拖拽缩放，双击重置为默认 `256px`；继续向左拖至 `< 110px` 自动吸附收起并保留拖前宽度；支持键盘方向键、`Home` / `End`、`Enter` 操作。拖拽期间禁用 `iframe` 指针事件防止丢焦。
- 展开与收起：侧栏顶部右侧新增「收起侧栏」按钮，收起后顶部标签栏最左侧显示「展开侧栏」按钮（首页标签自动补齐左边框）；支持 `⌘\` / `Ctrl+\` 切换展开/收起，收起状态下按 `⌘K` 自动展开侧栏并聚焦搜索框；窄屏抽屉打开时点击侧栏右上角按钮可关闭抽屉。
- 状态持久化：侧栏宽度（`v2-side-w`）与收起状态（`v2-side-collapsed`）存入 `localStorage`，并在 `<head>` 首屏同步恢复，避免刷新闪烁。
- 验证：本地 `npm run build` 构建通过；`wrangler dev` + 内置浏览器在 `1280×800` 与 `375×812` 视口实测拖拽缩放、最小/最大边界、双击重置、拖拽吸附收起后还原宽度、按钮展开/收起、`⌘\` 与 `⌘K` 快捷键、刷新持久化、中英文文案及窄屏抽屉开合，控制台无报错。跨站 `iframe`（Recap 官网）坐标区域受自动化沙盒跨站限制拦截，未自动完成鼠标穿越该区域的拖拽实测。

## 2026-11-28 · 首页 profile 打字回退优化

- 删除改为模拟按住退格键：先删一个字，停顿约 380ms（键盘重复延迟），随后逐字加速删除（中文最快 24ms/字，英文 10ms/字），取代原来匀速成段消失。
- profile 文案改为第一人称自我介绍（中英文）。
- 侧栏置顶方格与顶部标签栏的首页入口改用 home 线性图标，头像只保留在侧栏顶部姓名旁。
- 打字时在标点后稍作停顿；打字和删除过程中光标常亮，停留与清空后光标闪烁。
- 验证：构建通过；本地 `wrangler dev` 内置浏览器采样中文首页时间线：全文打完后停留 3.2s，首次删除后间隔约 385ms，之后间隔逐步缩短，约 2.5s 清空后重新打字；控制台无错误。未在 Safari / Firefox 实测，未部署。

## 2026-11-28 · Polaris 项目页嵌入官网

- 打开 Polaris 项目页可直接浏览官网，顶部保留「打开网站」入口。
- 验证：构建通过，发布仅上传 Polaris 项目页。使用 WebKit 访问线上页面，在 iframe 内读取到 Polaris 官网导航和首页正文。

## 2026-11-28 · 参考 Figma 客户端重构为应用式外壳

- 整体布局：左侧栏 + 顶部标签栏 + 内容区。所有页面输出同一外壳，直接访问任意地址都能完整渲染（SEO、分享链接不受影响）。
- 左侧栏：头像姓名、搜索（⌘K，实时过滤，回车打开第一条，Esc 清空）、首页入口；全部页面按「独立项目 / 工作项目 / 想法 / 公开分享 / 摄影 / 关于」分组列出，分组可折叠并记住状态；「重读 HIG」下嵌套章节；底部为社交链接。
- 页内标签（宽度 > 760px）：点击站内链接不跳页，而是取回目标页内容放进新标签；已打开的标签直接切换并保留滚动位置；标签可关闭（含中键），最多 12 个；浏览器前进后退切换标签；标签列表仅在当前会话保留（sessionStorage）。悬停链接 80ms 预取页面内容，取代原 Speculation Rules 预渲染。
- 首页：输入框样式的 profile 区，逐字打出、停留、删除并循环（系统开启「减少动态效果」时直接显示全文，完整文字始终供读屏和搜索引擎读取）；中文页使用中文版 profile。下方为「全部 / 项目 / 写作 / 摄影 / 关于」筛选与网格/列表切换（视图记住），所有条目以卡片展示，无封面条目用文字封面。
- 新增独立项目 Polaris（polaris-ai.work）与 Recap（recapmoments.app），各有站内页 `/v2/projects/polaris/`、`/v2/projects/recap/`（noindex），在页内标签中打开：Recap 以 iframe 嵌入官网，标签顶部有「打开网站」；Polaris 官网返回 `X-Frame-Options: SAMEORIGIN` 无法嵌入，改为介绍页 + 官网截图 + 打开网站按钮。Recap 封面为官网首屏截图（1440×900），Polaris 封面为官网分享图。
- 首页入口与独立项目（Polaris、Recap、重读 HIG、小报童专栏、Telegram 频道）改用 favicon（`public/v2/icons/`，取自各自官网 / 平台），在侧栏顶部以 3×2 置顶方格显示（仿浏览器置顶标签，只显示图标，悬停显示名称，参与搜索过滤）；原「独立项目」分组移除，「重读 HIG · 章节」单独成组。标签和卡片同样使用 favicon。
- 封面与图标地址加内容哈希 `?v=`，替换同名图片后不会命中旧缓存（图片缓存 7 天）。
- 文章页：去掉原顶部导航与左侧章节栏（由侧栏代替），右侧本页目录按内容区宽度（容器查询）显示。
- 手机端（≤ 760px）：侧栏改为抽屉，隐藏多标签，点击为普通页面跳转。

验证方式：本地 `wrangler dev` + 内置浏览器检查 1440 / 1280 / 375 宽度与深色模式；Recap 标签内 iframe 正常加载，Polaris 介绍页与 favicon 显示正常；用脚本验证打开标签、切换、关闭、前进后退、刷新后标签恢复、侧栏当前项高亮、搜索与空结果、首页筛选与打字循环；手机宽度抽屉开合、无横向溢出；控制台无错误。未在 Safari / Firefox 实测。已部署（版本 b6c0d33d）：部署前后核对 zone 路由不变（jefferyho-landing 仅 `/v2*`），线上 `/v2/`、`/v2/en/`、产品页、章节页、静态资源均 200，`www` 301，`/` 仍为 Notion 首页。

## 2026-11-18 · 参考 Linear 调整导航与页面布局

- 顶部导航：中间加入「想法 / 公开分享 / 项目 / 摄影 / 关于」分区链接；首页滚动时高亮当前分区，文章页高亮所属分区；页面滚动后才出现底部分隔线。内容区加宽到 1200px。
- 手机端（≤720px）：分区链接收进右上角菜单按钮，展开为整宽列表，点击链接、点外部或按 Esc 关闭。
- 首页：去掉分类筛选按钮（由顶部导航代替）；分区名改为 Linear 式大标题（32–52px、紧字距，条目数跟在后面），内容在下方占满整宽，分区间用整宽分隔线；姓名标题加渐变；列表行悬停整行高亮。
- 文章页（≥1180px）：三栏布局，正文居中 720px；右侧「本页目录」（正文 h2/h3 ≥ 3 个时显示，随滚动高亮）；「重读 HIG」概览与章节页左侧显示章节导航。窄屏隐藏两侧栏。

验证方式：本地 `wrangler dev` 内置浏览器检查 1440 / 1280 / 375 宽度、深浅色；首页分区高亮、文章目录高亮、手机菜单开合与锚点跳转；控制台无错误，手机宽度无横向溢出。

## 2026-11-18 · 站内链接打开加速

- 预渲染：每页加入 Speculation Rules，悬停站内 `/v2/` 链接约 200ms 即在后台预渲染目标页（Chrome / Edge），点击后几乎立即显示。
- 兜底预取：不支持 Speculation Rules 的浏览器（Safari、Firefox）在悬停或触摸链接时用 `<link rel="prefetch">` 预取页面，每个地址只取一次。
- 缓存：`site.css` / `site.js` 引用带内容哈希 `?v=`，Worker 对其返回一年 immutable 缓存；图片缓存 7 天（另加 1 天 stale-while-revalidate），跳转时不再逐个回源校验。HTML 仍每次校验，改动即时生效。

验证方式：本地 `wrangler dev` curl 核对页面、带版本 CSS、图片、404 的缓存头；内置浏览器确认规则存在、控制台无错误，模拟不支持 Speculation Rules 时悬停会插入预取且去重。内置浏览器（Electron）不执行预渲染，Chrome 中的预渲染效果未实测。

## 2026-11-18 · 外部原文搬到站内

- Weekly 19、Weekly 20（Quaily）与《我的 flomo 心得》（微信公众号「flomo浮墨笔记」）的原文正文与图片导入站内，存于 `content/external/`；Notion 正文为空时构建自动使用导入正文，日期改为原文发布日期，页尾保留「原文发布于」链接。
- 去掉了 Quaily 页面组件（PREMIUM、上一篇/下一篇）和 flomo 编辑的开头征稿语，保留作者自己的结尾。
- 《我的记录战队》（小红书）需要登录才能查看，暂时仍为原文链接。

验证方式：本地 `wrangler dev` 浏览器检查三篇渲染；本地逐个请求 290 个站内资源均 200；部署前后核对路由不变；线上三篇页面及图片 200，`/` 仍为 Notion 首页。

## 2026-11-18 · Notion 内容迁移到站内

- 首页所有条目改为站内页面，不再跳转 Notion：31 个页面，包括 10 个项目、9 篇「重读 HIG」章节、想法与公开分享、摄影、关于。
- 新增 `scripts/notion-sync.mjs`：从公开 Notion 站点拉取页面块与图片，图片缩到 1600px（GIF 原样），存入 `content/notion/` 与 `public/v2/media/`（约 35MB）。
- 新增 `scripts/render-notion.mjs`：渲染标题、段落、列表、引用、标注框、分栏、图片、书签、表格、Notion 颜色等；指向其他已迁移页面的链接改为站内链接。
- 文章页：面包屑、项目信息表、HIG 章节列表与上一章 / 下一章导航；每页独立 title、description、canonical、OG 图（正文首图）与 JSON-LD；sitemap 收录全部页面（33 个 URL）。
- Weekly 22/23/24/26 即「重读 HIG」第二、三、四、七章，首页条目直接指向章节页，并在章节页附 Quaily 原文链接。
- Weekly 19/20、两篇公开分享在 Notion 中只有外部链接，站内页面提供原文链接卡片。
- 首页关注入口改为直达小红书链接。
- 「重读 HIG」第八章仍是草稿且与第七章大部分重复，暂不迁移。

验证方式：本地 `wrangler dev` 浏览器检查项目页、HIG 章节、个人说明书、WWDC26、外链页的渲染与手机宽度；本地与线上逐个请求全部 282 个站内图片与链接均 200；产物中无残留 Notion 链接；部署前后核对路由不变，`/` 仍为 Notion 首页。

## 2026-11-18 · 卡片封面与原图存档

- 项目与摄影的 12 张卡片改用 Notion 页面图片作封面（1000px JPEG，共约 1MB，`public/v2/covers/`），替换原文字占位；悬停轻微放大。
- Notion 页面原图 170 张（141MB）存档到 `archive/notion-media/`，不部署。

验证方式：本地 `wrangler dev` 浏览器检查 12 张封面全部加载、无失败；部署前后核对 zone 路由不变（全站仍为 notion2）；线上 curl `/v2/`、`/v2/en/`、封面与样式均 200，`/` 仍 302 到 Notion 首页。

## 2026-11-18 · v2 独立 Worker

- `jefferyho-landing` 只绑定 `jefferyho.com/v2*` 与 `www.jefferyho.com/v2*`；全站路由交还 `notion2`，`/`、Notion 页面、根目录 sitemap 与 robots 恢复原状。
- v2 的样式、脚本、头像、分享图、图标全部移到 `/v2/` 下；新增 `/v2/sitemap.xml`（仅列 `/v2/`、`/v2/en/`）；去掉根目录 robots.txt / sitemap.xml 与对 `notion2` 的 Service Binding。
- 部署时发生约 1 分钟中断：wrangler 部署删除了不在配置中的全站路由，已立即为 `notion2` 重建。

验证方式：线上 curl，`/` 302 到 Notion 首页、Notion 详情页 200、根 sitemap/robots 为 notion2 原版；`/v2/`、`/v2/en/`、`/v2/og.png`、`/v2/assets/site.css`、`/v2/sitemap.xml` 均 200，www/v2 301 到 apex；浏览器确认 `/v2/` 样式与图片加载无失败请求。

## 2026-11-18 · 新首页移到 /v2

- 新页面改为 `https://jefferyho.com/v2/`（英文 `/v2/en/`），`/` 恢复为 Notion 首页。
- canonical、hreflang、og:url、JSON-LD 与页内链接改为 `/v2/` 路径。
- sitemap 改列 Notion 首页最终地址（`/Jeffery-Studio-…`）、`/v2/`、`/v2/en/` 与 Notion 详情页；不再列会 302 的 `/`。

验证方式：部署后线上实测，`/` 302 到 Notion 首页且正常渲染，`/v2` 307 到 `/v2/` 返回 200，`/v2/en/` 200，www 301 到 apex，sitemap 通过 `xmllint` 校验。

## 2026-11-18 · v2

- 新首页：参考 Notion 首页重新整理内容（简介、想法、公开分享、项目、摄影、关于、联系方式），深色卡片风格，分类筛选。
- 中英双语：`/`（中文）与 `/en/`（英文），hreflang 互指。
- 深浅色模式：默认跟随系统，可手动切换并记住选择。
- 头像：使用插画头像（白底圆形），用于页头、首屏、favicon、apple-touch-icon 与分享图。
- 元信息：title、description、canonical、Open Graph、Twitter Card、JSON-LD Person、favicon、apple-touch-icon；中英各一张 1200x630 分享图。
- 规范域名统一为 `https://jefferyho.com`：Worker 将 www 301 到 apex。
- sitemap 只列最终可索引地址（首页中英版 + Notion 详情页，均直接 200，无查询参数）；robots.txt 指向 sitemap。
- Worker：首页与元信息文件由 v2 提供，其余路径通过 Service Binding 交给现有的 `notion2` Worker（代理 jefferyho.notion.site）。
- 已部署：两条路由从 `notion2` 切换到 `jefferyho-landing`。

验证方式：`wrangler dev` 本地预览 + 内置浏览器检查渲染、主题切换、语言切换、筛选与 `<head>` 元信息；`xmllint` 校验 sitemap；`sips` 核对分享图尺寸；curl 确认 sitemap 中 Notion 页面均返回 200；用模拟环境直接调用 Worker，确认 www 301、资源命中、其余路径透传。部署后线上实测：`/`、`/en/`、sitemap、robots、og.png 均 200；www 301 到 apex；Notion 首页与详情页 200 且在浏览器中正常渲染。
