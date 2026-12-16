#!/usr/bin/env node
/* 機能ページごとの「下の空き（px）」と、各ブロックの高さを出す（デザインの回で、空きすぎ・詰まりすぎを探す）。
   使い方（リポジトリの直下で、build.py のあとに）:
     node .claude/skills/copilot-chat-handbook/book/space.js
   出力：f-NN slack 空き | ブロック:高さ …（空きが 0 未満ならはみ出し。30 をこえると下が空いて見える） */
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "../../../..");
const meta = JSON.parse(fs.readFileSync(path.join(__dirname, "content.json"), "utf8")).meta;
const FILE = process.argv[2] || path.join(ROOT, "pages", meta.dir || "", meta.html);
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 900 } });
  await p.goto("file://" + FILE);
  await p.waitForTimeout(1200);
  // 下の帯（関連機能）を上に詰めて、ページの下に残る空きを測る（ブロックの間のすき間 .sp は表示のまま）
  await p.addStyleTag({ content: ".f-foot{margin-top:10px !important}" });
  const r = await p.evaluate(() => [...document.querySelectorAll(".sheet.feat")].map((s) => {
    const sb = s.getBoundingClientRect();
    const kids = [...s.children].filter((c) => !c.classList.contains("folio") && !c.classList.contains("sp"));
    const parts = kids.map((c) => [c.className.split(" ")[0], Math.round(c.getBoundingClientRect().height)]);
    const last = kids[kids.length - 1].getBoundingClientRect();
    return { id: s.id, slack: Math.round(sb.bottom - 34 - last.bottom), parts: parts.map((x) => x.join(":")).join(" ") };
  }));
  r.forEach((x) => console.log(x.id, "slack", x.slack, "|", x.parts));
  await b.close();
})();
