import { test } from "node:test";
import assert from "node:assert/strict";
import { firstShareImage, inferredAlt, pickShareMedia, renderBlocks } from "./render-notion.mjs";

const ctx = { media: "/media/", resolveLink: () => null };

const gray = (text) => ({ t: "text", color: "gray", r: [[text]] });
const graySpan = (text) => ({ t: "text", r: [[text, [["h", "gray"]]]] });
const para = (text) => ({ t: "text", r: [[text]] });
const img = (file, caption) => ({
  t: "image",
  file,
  w: 100,
  h: 80,
  ...(caption ? { caption: [[caption]] } : {}),
});

test("caption already on the image wins over nearby labels", () => {
  const nodes = [img("a.jpg", "C10 框架"), gray("过程设计")];
  assert.equal(inferredAlt(nodes, 0, {}), "C10 框架");
});

test("gray figure label after a run of images becomes alt", () => {
  const nodes = [img("01.jpg"), img("02.jpg"), graySpan("发现行业现状"), img("03.jpg"), gray("回顾产品痛点")];
  assert.equal(inferredAlt(nodes, 0, {}), "发现行业现状");
  assert.equal(inferredAlt(nodes, 1, {}), "发现行业现状");
  assert.equal(inferredAlt(nodes, 3, {}), "回顾产品痛点");
});

test("trailing image after a gray label reuses that label", () => {
  const nodes = [img("12.jpg"), gray("提供具体计划表"), img("13.jpg")];
  assert.equal(inferredAlt(nodes, 2, {}), "提供具体计划表");
});

test("attribution and callouts are not used as alt", () => {
  assert.equal(inferredAlt([img("06.jpg"), gray("图源：@fenx")], 0, {}), "");
  assert.equal(inferredAlt([img("20.jpg"), gray("图片已作模糊处理。")], 0, {}), "");
  assert.equal(
    inferredAlt(
      [
        img("02.jpg"),
        { t: "callout", color: "gray", r: [["正文共计 2063 字，预计您需要阅读 5 分钟。"]] },
      ],
      0,
      {},
    ),
    "",
  );
});

test("如下图为… on the previous block becomes alt", () => {
  const nodes = [
    para("如下图为键盘弹出和收回时安全区判断。做设计时如果是指定了常驻底部的元素。"),
    img("02.jpg"),
  ];
  assert.equal(inferredAlt(nodes, 1, {}), "键盘弹出和收回时安全区判断");
});

test("如下图所示 keeps the preceding clause", () => {
  const nodes = [
    { t: "numbered_list", r: [["我们对内容区域进行 12 栅格的划分设置，如下图所示。栅格的总宽度是 11 列。"]] },
    img("25.jpg"),
  ];
  assert.equal(inferredAlt(nodes, 1, {}), "12 栅格的划分设置");
});

test("photography fallback title is used only when nothing else exists", () => {
  const nodes = [img("01.jpg"), img("02.jpg")];
  assert.equal(inferredAlt(nodes, 0, { fallbackAlt: "Nothing ear (1)" }), "Nothing ear (1)");
  assert.equal(inferredAlt([img("01.jpg"), gray("腾讯医疗背景")], 0, { fallbackAlt: "提案" }), "腾讯医疗背景");
});

test("images without caption, label, or 如下图 stay empty", () => {
  const nodes = [para("那天我对着屏幕想，东西明明都在里面。"), img("01.jpg"), para("大学那会儿，我想去实习。")];
  assert.equal(inferredAlt(nodes, 1, {}), "");
});

test("renderBlocks writes inferred alt and leaves decorative images empty", () => {
  const html = renderBlocks(
    [para("如下图为键盘弹出和收回时安全区判断。"), img("kb.jpg"), para("上线一个月。"), img("story.jpg")],
    ctx,
  );
  assert.match(html, /kb\.jpg[^>]*alt="键盘弹出和收回时安全区判断"/);
  assert.match(html, /story\.jpg[^>]*alt=""/);
});

test("column images inherit 如下图 from the parent sibling", () => {
  const html = renderBlocks(
    [
      para("如下图为键盘弹出和收回时安全区判断。"),
      {
        t: "column_list",
        c: [
          { t: "column", ratio: 1, c: [img("02.jpg")] },
          { t: "column", ratio: 1, c: [img("03.jpg")] },
        ],
      },
    ],
    ctx,
  );
  assert.match(html, /02\.jpg[^>]*alt="键盘弹出和收回时安全区判断"/);
  assert.match(html, /03\.jpg[^>]*alt="键盘弹出和收回时安全区判断"/);
});

test("firstShareImage skips tall screenshots and gifs, picking first landscape/square image", () => {
  const nodes = [
    { t: "image", file: "anim.gif", w: 1200, h: 630 },
    { t: "image", file: "tall.jpg", w: 511, h: 1600 },
    { t: "image", file: "good.jpg", w: 1600, h: 900 },
  ];
  assert.equal(firstShareImage(nodes)?.file, "good.jpg");
  assert.equal(firstShareImage([{ t: "image", file: "tall.jpg", w: 511, h: 1600 }]), null);
});

test("pickShareMedia prefers Notion page cover over body images", () => {
  const body = [{ t: "image", file: "post/01.jpg", w: 1600, h: 900 }];
  const cover = { file: "post/cover.jpg", w: 1600, h: 533 };
  assert.equal(pickShareMedia({ cover, body })?.file, "post/cover.jpg");
  assert.equal(pickShareMedia({ body })?.file, "post/01.jpg");
  assert.equal(pickShareMedia({ body }, { ogCover: true }), null);
});

test("renderBlocks uses ctx.mediaUrl when provided for cache-busted image paths", () => {
  const html = renderBlocks([img("post/01.png")], {
    ...ctx,
    mediaUrl: (file) => `/media/${file}?v=deadbeef`,
  });
  assert.match(html, /src="\/media\/post\/01\.png\?v=deadbeef"/);
});
