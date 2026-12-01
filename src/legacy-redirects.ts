// Notion public URLs on jefferyho.com were `/{Title}-{uuidWithoutDashes}`
// (and sometimes the bare uuid). Mapped from content/pages.mjs + the old home page.
// Lookup is by the trailing 32-hex id so title spelling does not have to match.

export const NOTION_HOME_HEX = "4609df01dda74b6eb0160c96942aee8a";

/** compact uuid (no dashes) → new site path (with trailing slash) */
export const notionHexToPath: Record<string, string> = {
  [NOTION_HOME_HEX]: "/",
  "34a8557f73f44a98a93182959147364b": "/projects/rereading-hig/",
  "7e3db60d0af749b2954718c2f08fc2c6": "/projects/xiaobot-column/",
  "ef52ccb06311414cb9bf72c77bb64173": "/projects/telegram-design-channel/",
  "da64dd8a09b44880b288616044a57c6e": "/projects/iot-open-platform/",
  "32202039af8845289ef58f382b237888": "/projects/indoor-gateway-control-panel/",
  "57db2dc82f3e484e8bec0c766a3654d6": "/projects/cmb-tiangong-design-exploration/",
  "411044885ef54e41ad70b5eed9068935": "/projects/oppo-coloros-community/",
  "b83ed0d1c2224018ae1e593e73c1f023": "/projects/cms-trading-master/",
  "af7a191d32f14aec98025e9dd2254082": "/projects/tencent-healthcare-website/",
  "4de2c03058264efe8fff23a75b8f901a": "/projects/cmb-tiangong-proposal/",
  "978c89f265cb40f3a3c36f8a55d6f4f4": "/projects/rereading-hig/intro/",
  "1d2b004aa6db48f485b5181ae043e45c": "/projects/rereading-hig/new-architecture/",
  "452b1756619442cbbdbe84091dde5d29": "/projects/rereading-hig/platforms/",
  "1f423762cf874793bdee39014f5c1807": "/projects/rereading-hig/accessibility/",
  "41b6b7f24e7043d8833ea439048379f0": "/projects/rereading-hig/app-icons-brand-color/",
  "94efbbc9865e45d5a6a59fdb889892bb": "/projects/rereading-hig/dark-mode-icons/",
  "6d5fc46e1b214f7f96c5287c35782abe": "/projects/rereading-hig/images-inclusion/",
  "7ce4bcd3c6d740bda9a4f0e5c9ceff87": "/projects/rereading-hig/layout-materials/",
  "af3e46523cc64d60a7dbcec684c5b0da": "/projects/rereading-hig/motion-right-to-left/",
  "3652fd95f55e801cb2b6f57db7801d93": "/writing/meditation/",
  "28d2fd95f55e80b1ab13e579c40e5339": "/writing/before-turning-thirty/",
  "3d2d5f4aa24f4177a6d234877021e1c9": "/projects/rereading-hig/motion-right-to-left/",
  "3ae962f9ba324447be07e31335005d13": "/projects/rereading-hig/dark-mode-icons/",
  "2de134c9086442ff9f883f8bf52eb393": "/projects/rereading-hig/app-icons-brand-color/",
  "c4b1a0df1f2e4e9191f6188e98e0ad0f": "/projects/rereading-hig/accessibility/",
  "f4429ca7155f4998ae8e41eb97793607": "/writing/weekly-20/",
  "7474754524664e188a0e5bd36428d652": "/writing/weekly-19/",
  "37b2fd95f55e80089bffe84844983b1a": "/writing/wwdc26/",
  "acd099843f3545c7914d67c1c5b6de72": "/writing/flomo-notion-yuque/",
  "6141acf31e7f42b4b22cabda734d5a66": "/writing/my-recording-stack/",
  "28e2fd95f55e80afb98ee5103baee850": "/photography/nothing-ear-1/",
  "28e2fd95f55e8092a653faf72b6db165": "/photography/unsplash-2020/",
  "90008a05eb1c4c1aa077b126993d6b0a": "/about/personal-manual/",
  "6cc3629e5d224463bd8a723a29237028": "/about/personal-swot/",
  "12a7ce80d37d4d7fa7570135c495d1f9": "/about/creativity-questions/",
};

export function hexFromNotionPath(pathname: string): string | null {
  const seg = pathname.split("/").filter(Boolean).pop() ?? "";
  const compact = seg.replace(/-/g, "").toLowerCase();
  const m = /([0-9a-f]{32})$/.exec(compact);
  return m?.[1] ?? null;
}
