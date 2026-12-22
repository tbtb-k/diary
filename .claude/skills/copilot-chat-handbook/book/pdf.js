#!/usr/bin/env node
/* Microsoft Copilot Chat 機能ハンドブックの PDF を作る（A4・背景つき）。
   使い方（リポジトリの直下で、build.py のあとに）:
     node .claude/skills/copilot-chat-handbook/book/pdf.js
   pages/books/ に HTML と同じ名前の .pdf ができる。ページ数が HTML のページ数と同じかも確かめる。 */
const { chromium } = require("playwright");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");

/* PDF を軽くするための、印刷のときだけ使うフォント。
   Web 版で使う Google Fonts（woff2）は、Noto Sans JP・Outfit が「可変フォント」で、Chromium の PDF では
   ページごとに図形（Type3）として埋めこまれ、日本語は文字の範囲ごとに分かれてもいて、6MB をこえてしまう。同じ Google Fonts に、ふつうの curl で頼むと
   返ってくる「太さを固定した TrueType 版」（同じデザイン）を一時フォルダに取ってきて印刷に使うと、ずっと軽くなる。
   フォントはリポジトリには入れない。取れなかったときは、今までどおり（重いまま）作る。 */
const FONT_DIR = process.env.CJ_FONT_DIR || path.join(os.tmpdir(), "cch-fonts");
const FONT_CSS = "https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;700;900&family=Zen+Kaku+Gothic+New:wght@500;700;900&family=Outfit:wght@500;600;700;800";
const RENAME = { "Noto Sans JP": "PdfJP", "Zen Kaku Gothic New": "PdfHead", Outfit: "PdfNum" };

function getPrintFonts() {
  try {
    fs.mkdirSync(FONT_DIR, { recursive: true });
    const css = execFileSync("curl", ["-sSfL", "--retry", "3", FONT_CSS], { encoding: "utf8", timeout: 60000 });
    const faces = [];
    for (const block of css.split("@font-face").slice(1)) {
      const fam = (block.match(/font-family:\s*'([^']+)'/) || [])[1];
      const w = (block.match(/font-weight:\s*(\d+)/) || [])[1];
      const url = (block.match(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+\.ttf)\)/) || [])[1];
      if (!fam || !w || !url || !RENAME[fam]) continue;
      const file = path.join(FONT_DIR, `${RENAME[fam]}-${w}-${path.basename(url)}`);
      if (!(fs.existsSync(file) && fs.statSync(file).size > 10000)) {
        execFileSync("curl", ["-sSfL", "--retry", "3", "-o", file, url], { stdio: "pipe", timeout: 120000 });
      }
      faces.push([RENAME[fam], Number(w), file]);
    }
    if (faces.length < 11) throw new Error(`フォントが ${faces.length}/11 しか見つかりません`);
    return faces;
  } catch (e) {
    console.log("注意: 印刷用のフォントを取れなかったので、重いままの PDF を作ります（" + String(e.message).split("\n")[0] + "）");
    return null;
  }
}

const ROOT = path.resolve(__dirname, "../../../..");
const content = JSON.parse(fs.readFileSync(path.join(__dirname, "content.json"), "utf8"));
const HTML = path.join(ROOT, "pages", content.meta.dir || "", content.meta.html);
const PDF = path.join(ROOT, "pages", content.meta.dir || "", content.meta.pdf);

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const faces = getPrintFonts();
  const useLocal = !!faces;
  if (useLocal) {
    // 一時フォルダのフォントを、架空のアドレスから配る（file:// のページから file:// のフォントは読めないため）
    await page.route("https://cj-print-fonts.invalid/**", (route) => {
      const file = path.join(FONT_DIR, path.basename(new URL(route.request().url()).pathname));
      route.fulfill({ status: 200, body: fs.readFileSync(file), headers: { "Access-Control-Allow-Origin": "*", "Content-Type": "font/ttf" } });
    });
  }
  await page.goto("file://" + HTML, { waitUntil: "networkidle" });
  await page.emulateMedia({ media: "print" });
  if (useLocal) {
    const rules = faces.map(([fam, w, file]) =>
      `@font-face{font-family:"${fam}";font-weight:${w};font-style:normal;src:url("https://cj-print-fonts.invalid/${path.basename(file)}")}`).join("\n");
    await page.addStyleTag({ content: rules + `
:root{--f-jp:"PdfJP",sans-serif;--f-head:"PdfHead","PdfJP",sans-serif;--f-num:"PdfNum","PdfJP",sans-serif}` });
    const loaded = await page.evaluate(async () => {
      const fs_ = [...document.fonts].filter((f) => f.family.replace(/"/g, "").startsWith("Pdf"));
      await Promise.all(fs_.map((f) => f.load().catch(() => null)));
      return fs_.filter((f) => f.status === "loaded").length;
    });
    if (loaded < faces.length) console.log(`注意: 印刷用のフォントが ${loaded}/${faces.length} しか読めませんでした`);
  }
  await page.evaluate(() => document.fonts.ready);
  // しおり用：章の名前を見出し（h2）に、機能の題名をその下の見出し（h3）にして、題名の前に番号を入れる（番号は見えない大きさ。PDF だけ）
  await page.evaluate(() => {
    let ch = null;
    document.querySelectorAll(".sheet.feat").forEach((s) => {
      const t = s.querySelector("h2.f-title");
      const h3 = document.createElement("h3");
      h3.className = t.className;
      h3.style.position = "relative";
      const no = document.createElement("span");
      no.textContent = `No.${s.id.replace("f-", "")} `;
      no.style.cssText = "position:absolute;left:0;top:0;font-size:1px;line-height:1;color:transparent;white-space:pre";
      h3.append(no, ...t.childNodes);
      t.replaceWith(h3);
      if (s.dataset.chapter !== ch) {
        ch = s.dataset.chapter;
        const b = s.querySelector(".f-ch b");
        const h2 = document.createElement("h2");
        h2.style.cssText = "font:inherit;margin:0;padding:0;color:inherit;letter-spacing:inherit";
        b.replaceWith(h2);
        h2.append(b);
      }
    });
  });
  // 使う文字をすべて読みこませてから印刷する
  await page.waitForTimeout(800);
  const sheets = await page.evaluate(() => document.querySelectorAll(".sheet").length);
  // 印刷用のフォントに替えたあとも、A4 からはみ出していないか（check.js と同じ目安）
  const over = await page.evaluate(() => {
    const bad = [];
    document.querySelectorAll(".sheet").forEach((s, i) => {
      const r = s.getBoundingClientRect();
      const cover = s.classList.contains("cover");
      const limit = r.bottom - (cover ? 20 : 34) + 0.5;
      const els = cover ? s.querySelectorAll(".cv-in *") : s.querySelectorAll("*");
      for (const el of els) {
        if (el.closest(".folio") || el.closest("svg")) continue;
        const e = el.getBoundingClientRect();
        if ((e.width || e.height) && (e.bottom > limit || e.right > r.right - 19.5)) {
          bad.push(`p.${String(i + 1).padStart(2, "0")}（#${s.id}）「${(el.innerText || el.className || "").trim().slice(0, 24)}」`);
          break;
        }
      }
    });
    return bad;
  });
  if (over.length) {
    console.log("NG: 印刷用のフォントで、はみ出したページがあります：\n  " + over.join("\n  "));
    await browser.close();
    process.exit(1);
  }
  // tagged：読み上げソフトや文字のコピーで順番が崩れにくい PDF に。outline：見出しから「しおり」を作る（57ページを行き来しやすく）
  await page.pdf({ path: PDF, format: "A4", printBackground: true, preferCSSPageSize: true, tagged: true, outline: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
  await browser.close();
  const buf = fs.readFileSync(PDF).toString("latin1");
  const n = (buf.match(/\/Type\s*\/Page(?!s)/g) || []).length;
  const kb = Math.round(fs.statSync(PDF).size / 1024);
  if (n !== sheets) {
    console.log(`NG: PDF が ${n} ページになりました（HTML は ${sheets} ページ）。はみ出しで1枚が2ページに分かれていないか確かめます`);
    process.exit(1);
  }
  console.log(`OK: ${path.relative(ROOT, PDF)}（${n} ページ・${kb} KB${useLocal ? "" : "・印刷用フォントなし"}）`);
})().catch((e) => { console.error(e); process.exit(2); });
