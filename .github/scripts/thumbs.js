#!/usr/bin/env node
/* トップページの一覧に出すサムネイル（thumbs/*.webp）を、本物のブラウザで撮る。

   いままでのサムネイルは、ページそのものを小さな窓（iframe）で開いていた。
   約140ページを訪れた人のブラウザで次々に開くので重く、ほかのページのプログラムもトップの中で動いていた。
   ここで前もって写真に撮っておけば、トップは小さな画像を読むだけで済む。

   いつ撮るか：ページの中身（HTML）が変わったものだけ。thumbs/index.json に「撮ったときの中身の指紋（h）」を
   覚えておき、指紋が変わったページ・新しいページだけを撮り直す。なくなったページ・隠したページの写真は消す。
   AI は使わない（GitHub Actions がページの push のたびに動かす）。

   使い方（リポジトリのどこからでも）:
     node .github/scripts/thumbs.js             変わったページだけ撮る
     node .github/scripts/thumbs.js --all       全部撮り直す（見た目の土台を変えたときなど）
     node .github/scripts/thumbs.js --plan      撮る予定だけ出す（ブラウザは起動しない）
     node .github/scripts/thumbs.js pages/a.html …  指定したページだけ撮る
   Playwright の場所は PLAYWRIGHT_PATH で指定できる（なければ require("playwright")）。 */
"use strict";
const fs = require("fs");
const path = require("path");
const http = require("http");
const crypto = require("crypto");

const ROOT = path.resolve(__dirname, "..", "..");
const PAGES = path.join(ROOT, "pages");
const OUT = path.join(ROOT, "thumbs");
const MANIFEST = path.join(OUT, "index.json");

const VIEW = { width: 1280, height: 800 };   // トップのサムネイルの枠と同じ 16:10
const SHOT = { width: 720, height: 450 };    // 保存する大きさ（カードの幅の約2倍＝高精細な画面でもくっきり）
const QUALITY = 0.74;
const SETTLE_MS = 2200;                      // 読み込んでから撮るまで待つ時間（はじめの動きが落ち着くまで）
const PARALLEL = 3;
/* 読み込み画面が長いページは、ここで待つ時間を足す（ミリ秒） */
const EXTRA_WAIT = { "game_jutaku-eigyo.html": 7000 };

const sha = s => crypto.createHash("sha256").update(s).digest("hex");

/* トップページで隠しているページ（index.html の HIDDEN）。写真も撮らない */
function hiddenSet() {
  const src = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const m = src.match(/const HIDDEN = new Set\(\[([\s\S]*?)\]\)/);
  return new Set(m ? m[1].match(/[0-9a-f]{16}/g) || [] : []);
}

function listPages() {
  const hidden = hiddenSet();
  return fs.readdirSync(PAGES, { withFileTypes: true })
    .filter(d => d.isFile() && /\.html?$/i.test(d.name) && !hidden.has(sha(d.name).slice(0, 16)))
    .map(d => d.name).sort();
}

const stem = name => name.replace(/(\.html?)+$/i, "");
const fingerprint = name => sha(fs.readFileSync(path.join(PAGES, name))).slice(0, 12);

function readManifest() {
  try { const d = JSON.parse(fs.readFileSync(MANIFEST, "utf8")); return d && typeof d === "object" ? d : {}; }
  catch (_) { return {}; }
}

function plan(args) {
  const pages = listPages();
  const man = readManifest();
  const all = args.includes("--all");
  const named = args.filter(a => !a.startsWith("--")).map(a => path.basename(a));
  const shoot = pages.filter(n => named.length ? named.includes(n)
    : all || !man[n] || man[n].h !== fingerprint(n) || !fs.existsSync(path.join(OUT, stem(n) + ".webp")));
  const gone = Object.keys(man).filter(n => !pages.includes(n));
  return { pages, man, shoot, gone };
}

/* ページを読み込むための、ごく小さな Web サーバー。
   pages/ と、ページが読むことのある直下のデータ（office.json など）だけを出す。
   .git などの隠しフォルダは出さない（ページのプログラムから鍵が読めないように） */
const TYPES = { ".html": "text/html; charset=utf-8", ".htm": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript",
  ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".gif": "image/gif", ".webp": "image/webp", ".avif": "image/avif", ".glb": "model/gltf-binary", ".gltf": "model/gltf+json", ".bin": "application/octet-stream",
  ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf", ".mp3": "audio/mpeg", ".wav": "audio/wav", ".ogg": "audio/ogg", ".mp4": "video/mp4", ".pdf": "application/pdf" };
function serve() {
  const server = http.createServer((req, res) => {
    let rel;
    try { rel = decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/^\/+/, ""); }
    catch (_) { res.writeHead(400).end(); return; }
    const file = path.resolve(ROOT, rel);
    const okPlace = file.startsWith(PAGES + path.sep) || (path.dirname(file) === ROOT && /\.(json)$/i.test(file));
    if (!okPlace || rel.split("/").some(seg => seg.startsWith("."))) { res.writeHead(404).end(); return; }
    fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404).end(); return; }
      res.writeHead(200, { "Content-Type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream" });
      res.end(buf);
    });
  });
  return new Promise(r => server.listen(0, "127.0.0.1", () => r(server)));
}

async function main() {
  const args = process.argv.slice(2);
  const { man, shoot, gone } = plan(args);

  if (args.includes("--plan")) {
    console.log(`撮る：${shoot.length} ページ／消す：${gone.length} 枚`);
    shoot.forEach(n => console.log("  撮る  " + n));
    gone.forEach(n => console.log("  消す  " + n));
    if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `need=${shoot.length + gone.length}\nshoot=${shoot.length}\n`);
    return;
  }

  fs.mkdirSync(OUT, { recursive: true });
  for (const n of gone) {
    fs.rmSync(path.join(OUT, stem(n) + ".webp"), { force: true });
    delete man[n];
    console.log("消した  " + n);
  }

  if (shoot.length) {
    const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");
    const server = await serve();
    const base = `http://127.0.0.1:${server.address().port}/pages/`;
    const browser = await chromium.launch();
    /* 写真を縮めて WebP にする係（ブラウザの canvas を使うので、ほかの道具は要らない） */
    const shrinker = await (await browser.newContext()).newPage();
    const toWebp = png => shrinker.evaluate(async ({ b64, w, h, q }) => {
      const blob = await (await fetch("data:image/png;base64," + b64)).blob();
      const bmp = await createImageBitmap(blob);
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      const g = c.getContext("2d");
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
      g.drawImage(bmp, 0, 0, w, h);
      /* 一色だけの画面（読み込みに失敗した・まだ何も描かれていない）かどうかを、明るさのばらつきで見る */
      const s = document.createElement("canvas");
      s.width = 64; s.height = 40;
      const sg = s.getContext("2d");
      sg.drawImage(c, 0, 0, 64, 40);
      const px = sg.getImageData(0, 0, 64, 40).data;
      let sum = 0, sq = 0, n = 0;
      for (let i = 0; i < px.length; i += 4) { const l = .2126 * px[i] + .7152 * px[i + 1] + .0722 * px[i + 2]; sum += l; sq += l * l; n++; }
      const sd = Math.sqrt(Math.max(0, sq / n - (sum / n) ** 2));
      return { data: c.toDataURL("image/webp", q).split(",")[1], sd };
    }, { b64: png.toString("base64"), w: SHOT.width, h: SHOT.height, q: QUALITY });

    const queue = shoot.slice();
    let ok = 0, ng = 0;
    const worker = async () => {
      while (queue.length) {
        const name = queue.shift();
        /* ページごとに新しい部屋（保存データ・ログイン状態なし）で開く */
        const ctx = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 1, colorScheme: "light",
          reducedMotion: "reduce", locale: "ja-JP", timezoneId: "Asia/Tokyo" });
        const page = await ctx.newPage();
        page.on("dialog", d => d.dismiss().catch(() => {}));
        try {
          try { await page.goto(base + encodeURIComponent(name), { waitUntil: "load", timeout: 45000 }); }
          catch (e) { console.log(`  （${name}：読み込みが遅いので、そのまま撮ります）`); }
          /* 3D の模型などを後から読みこむページもあるので、通信が落ち着くまで少し待つ（最大8秒） */
          await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
          await page.evaluate(() => document.fonts && document.fonts.ready).catch(() => {});
          await page.waitForTimeout(SETTLE_MS + (EXTRA_WAIT[name] || 0));
          const png = await page.screenshot({ type: "png", clip: { x: 0, y: 0, ...VIEW }, timeout: 30000 });
          const { data, sd } = await toWebp(png);
          if (sd < 2) {
            /* 真っ白（一色）の写真は保存しない。トップは今までどおりの小さな窓で見せ、次の回にもう一度撮る */
            ng++;
            console.log(`撮れなかった  ${name}：画面が一色のままでした（読み込みに失敗した可能性）`);
            continue;
          }
          const webp = Buffer.from(data, "base64");
          fs.writeFileSync(path.join(OUT, stem(name) + ".webp"), webp);
          man[name] = { h: fingerprint(name), at: new Date().toISOString().replace(/\.\d+Z$/, "Z") };
          ok++;
          console.log(`撮った  ${name}（${(webp.length / 1024).toFixed(0)} KB）`);
        } catch (e) {
          ng++;
          console.log(`撮れなかった  ${name}：${String(e.message || e).split("\n")[0]}`);
        } finally {
          await ctx.close().catch(() => {});
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(PARALLEL, shoot.length) }, worker));
    await browser.close();
    server.close();
    console.log(`サムネイル：撮った ${ok}・撮れなかった ${ng}`);
  }

  const sorted = Object.fromEntries(Object.keys(man).sort().map(k => [k, man[k]]));
  fs.writeFileSync(MANIFEST, JSON.stringify(sorted, null, 1) + "\n");
}

main().catch(e => { console.error(e); process.exit(1); });
