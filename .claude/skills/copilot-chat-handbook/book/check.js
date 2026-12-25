#!/usr/bin/env node
/* Microsoft Copilot Chat 機能ハンドブックの機械チェック（Copilot Cowork 活用事例集の check.js をもとにしたもの）。
   使い方（リポジトリの直下で）:
     node .claude/skills/copilot-chat-handbook/book/check.js            … チェックだけ
     node .claude/skills/copilot-chat-handbook/book/check.js --shots /tmp/cch-shots   … ページごとの画像も保存
   見ること:
     1. ページ数（前後のページ ＋ 機能ページの数）と、機能ページに対象ライセンスの表示があるか
     2. A4 のページから文字や枠がはみ出していないか（下のページ番号の帯にも重ならないか）
     3. 見えている文字に URL・メールアドレス・電話番号・実在の社名らしきものがないか
     4. リンク先がページ内（#…）と PDF だけか
     5. 白っぽい背景の上に黄色の文字がないか、薄すぎる文字（明るさの比が 4.5:1 未満）がないか
     6. スマホ幅（390px）で横にはみ出さないか
     7. 逆引き（#gyaku）に、すべての機能ページが載っているか（載っていなければ注意）
     8. ことば：Premium のみの機能の「ポイント」の最後に「Basic の場合は…」があるか、プロンプト例の文に
        操作の説明（ ）が混ざっていないか、表記ゆれ（VARIANTS）が残っていないか（あれば注意）
     9. 目次の下の「まず試したい機能」（#start）が、Basic の列は「Basic で利用可」、Premium の列は「Premium のみ」の機能だけか
   1つでも NG があれば終了コード 1。 */
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "../../../..");
const content = JSON.parse(fs.readFileSync(path.join(__dirname, "content.json"), "utf8"));
const FILE = path.join(ROOT, "pages", content.meta.dir || "", content.meta.html);
// 前後のページ（pages/*.html の数） ＋ 機能ページ（features/ch*.json の合計＝50）
const FRONT_BACK = fs.readdirSync(path.join(__dirname, "pages")).filter((f) => f.endsWith(".html")).length;
const FEATURES = fs.readdirSync(path.join(__dirname, "features")).filter((f) => /^ch\d+\.json$/.test(f))
  .flatMap((f) => JSON.parse(fs.readFileSync(path.join(__dirname, "features", f), "utf8")));
const EXPECT_SHEETS = FRONT_BACK + FEATURES.length;
const EXPECT_CASES = 50;
const args = process.argv.slice(2);
const shotsDir = args.includes("--shots") ? args[args.indexOf("--shots") + 1] : null;

// 実在の会社名・人名として出てはいけない語（公開事例で見かけた名前など）。必要に応じて足す。
const BANNED = ["Williams", "NFP", "Contoso", "Fabrikam", "Northwind"];

// 表記ゆれ：[使わない書き方, そろえる書き方]
const VARIANTS = [["会社の決まり", "会社のルール"], ["あとから", "後から"], ["入力欄", "チャット欄"], ["しくみ", "仕組み"], ["書きかえ", "書き換え"], ["「+」", "「＋」"], ["成果物", "作成物"], ["モバイルアプリ", "スマートフォンのアプリ"], ["表記の決まり", "表記のルール"]];

(async () => {
  const errors = [];
  const warns = [];
  const browser = await chromium.launch();

  // ---- A4（印刷と同じ見た目）でのチェック ----
  const page = await browser.newPage({ viewport: { width: 1200, height: 1700 }, deviceScaleFactor: 1 });
  await page.goto("file://" + FILE, { waitUntil: "networkidle" });
  await page.emulateMedia({ media: "print" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);

  const res = await page.evaluate(({ BANNED }) => {
    const out = { errors: [], warns: [], sheets: 0, cases: 0 };
    const sheets = [...document.querySelectorAll(".sheet")];
    out.sheets = sheets.length;
    out.cases = document.querySelectorAll(".sheet.feat").length;
    document.querySelectorAll(".sheet.feat").forEach((f) => { if (!f.querySelector(".lic .lic-row")) out.errors.push(`#${f.id}: 対象ライセンスの表示がありません`); });
    // 逆引き（#gyaku）から、すべての機能ページへ行けるか
    const gy = document.getElementById("gyaku");
    if (gy) {
      const linked = new Set([...gy.querySelectorAll('a[href^="#f-"]')].map((a) => a.getAttribute("href").slice(1)));
      const miss = [...document.querySelectorAll(".sheet.feat")].map((f) => f.id).filter((id) => !linked.has(id));
      if (miss.length) out.warns.push(`逆引きに載っていない機能：${miss.join("・")}`);
    }
    // 目次の下の「まず試したい機能」：列のライセンスと、機能ページの data-tier が合っているか
    document.querySelectorAll("[data-start]").forEach((c) => {
      c.querySelectorAll('a[href^="#f-"]').forEach((a) => {
        const f = document.getElementById(a.getAttribute("href").slice(1));
        if (f && f.dataset.tier !== c.dataset.start) out.errors.push(`目次の「まず試したい機能」：#${f.id} は ${c.dataset.start} の機能ではありません`);
      });
    });
    const FOLIO_SPACE = 34; // 下の帯（ページ番号）の分だけ空けておく
    sheets.forEach((s, i) => {
      const r = s.getBoundingClientRect();
      const name = `p.${String(i + 1).padStart(2, "0")}（#${s.id}）`;
      if (Math.abs(r.height - 1122.5) > 2) out.errors.push(`${name}: ページの高さが A4 ではありません（${r.height.toFixed(1)}px）`);
      const isCover = s.classList.contains("cover");
      const els = isCover ? s.querySelectorAll(".cv-in *") : s.querySelectorAll("*");
      const seen = new Set();
      els.forEach((el) => {
        if (el.closest(".folio") || el.closest("svg") || el.closest("defs")) return;
        const cs = getComputedStyle(el);
        if (cs.display === "none" || cs.visibility === "hidden") return;
        const e = el.getBoundingClientRect();
        if (e.width === 0 && e.height === 0) return;
        const limitB = r.bottom - (isCover ? 20 : FOLIO_SPACE);
        const over = e.bottom > limitB + 0.5 || e.right > r.right - 20 + 0.5 || e.left < r.left + 20 - 0.5;
        if (over) {
          // いちばん外側のはみ出しだけを報告する
          let p = el.parentElement, parentOver = false;
          while (p && p !== s) { if (seen.has(p)) { parentOver = true; break; } p = p.parentElement; }
          seen.add(el);
          if (!parentOver) {
            const txt = (el.innerText || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 30);
            out.errors.push(`${name}: はみ出し ${Math.round(e.bottom - limitB)}px 下・右 ${Math.round(e.right - (r.right - 20))}px「${txt || el.className}」`);
          }
        }
        // 文字が箱からあふれていないか
        if (el.scrollWidth > el.clientWidth + 2 && cs.overflowX === "visible" && el.children.length === 0 && el.clientWidth > 0) {
          const txt = (el.innerText || "").trim().slice(0, 20);
          out.warns.push(`${name}: 文字が横にあふれているかも「${txt}」`);
        }
      });
      // 下の余白（中身がページの下にどれくらい余っているか）
      if (!isCover) {
        let maxB = 0;
        s.querySelectorAll(":scope > *:not(.folio)").forEach((c) => { maxB = Math.max(maxB, c.getBoundingClientRect().bottom); });
        const free = r.bottom - FOLIO_SPACE - maxB;
        if (free > 140) out.warns.push(`${name}: 下に ${Math.round(free)}px の空き（詰めるか、中身を足せます）`);
      }
    });

    // 見えている文字のチェック
    const text = document.querySelector(".book").innerText;
    const pats = [
      [/https?:\/\/|www\./i, "URL"],
      [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/, "メールアドレス"],
      [/\b0\d{1,4}-\d{1,4}-\d{3,4}\b/, "電話番号"],
      [/(?<![○△□])(株式会社|有限会社|合同会社)(?![○△□])/, "社名（○○ で伏せていない）"],
    ];
    pats.forEach(([re, label]) => {
      const m = text.match(re);
      if (m) {
        const at = text.indexOf(m[0]);
        out.errors.push(`${label}らしき文字があります：「${text.slice(Math.max(0, at - 12), at + 20).replace(/\s+/g, " ")}」`);
      }
    });
    BANNED.forEach((w) => {
      if (text.includes(w)) out.errors.push(`載せない名前「${w}」があります`);
    });

    // リンク先
    const pdf = document.querySelector('.tb-btn.primary')?.getAttribute("href") || "";
    document.querySelectorAll("a[href]").forEach((a) => {
      const h = a.getAttribute("href");
      if (h.startsWith("#")) {
        if (h.length > 1 && !document.getElementById(h.slice(1))) out.errors.push(`ページ内リンク ${h} の行き先がありません`);
      } else if (h !== pdf) {
        out.errors.push(`外へのリンクがあります：${h}`);
      }
    });

    // 黄色の文字が明るい背景の上にないか
    const lum = (rgb) => {
      const v = rgb.map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
      return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
    };
    const parse = (c) => (c.match(/[\d.]+/g) || []).map(Number);
    document.querySelectorAll(".book *").forEach((el) => {
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return;
      const col = parse(getComputedStyle(el).color);
      if (!(col[0] > 230 && col[1] > 180 && col[1] < 225 && col[2] < 60)) return; // 黄色の文字だけ
      let p = el, bg = null;
      while (p) {
        const st = getComputedStyle(p);
        const b = parse(st.backgroundColor);
        if (st.backgroundImage !== "none" && p.classList.contains("cv-bg")) { bg = [27, 54, 93]; break; }
        if (b.length >= 3 && (b.length < 4 || b[3] > 0.5)) { bg = b; break; }
        if (p.classList && p.classList.contains("cover")) { bg = [27, 54, 93]; break; }
        p = p.parentElement;
      }
      if (!bg) bg = [255, 255, 255];
      const L1 = lum(col.slice(0, 3)), L2 = lum(bg.slice(0, 3));
      const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
      if (ratio < 4.5) out.errors.push(`黄色の文字が読みにくい背景の上にあります（${ratio.toFixed(1)}:1）「${el.textContent.trim().slice(0, 20)}」`);
    });
    // 薄すぎる文字がないか（文字と背景の明るさの比が 4.5:1 未満。同じ見た目のものは1回だけ知らせる）
    const over = (top, base) => { const k = top.length > 3 ? top[3] : 1; return [0, 1, 2].map((i) => top[i] * k + base[i] * (1 - k)); };
    const thin = new Map();
    document.querySelectorAll(".sheet *").forEach((el) => {
      if (el.closest("svg") || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return;
      const st = getComputedStyle(el);
      if (st.display === "none" || st.visibility === "hidden" || el.getClientRects().length === 0) return;
      const layers = [];
      let p = el, base = [255, 255, 255];
      while (p) {
        const ps = getComputedStyle(p), c = parse(ps.backgroundColor);
        if (p.classList.contains("cover")) { base = [27, 54, 93]; break; }
        if (c.length === 3 || c[3] === 1) { base = c.slice(0, 3); break; }
        if (c[3] > 0) layers.push(c);
        p = p.parentElement;
      }
      const bg = layers.reverse().reduce((acc, c) => over(c, acc), base);
      const L1 = lum(over(parse(st.color), bg)), L2 = lum(bg);
      const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
      if (ratio >= 4.5) return;
      const key = `${el.className || el.parentElement.className}|${ratio.toFixed(1)}`;
      const t = thin.get(key) || { n: 0, id: el.closest(".sheet").id, s: el.textContent.trim().slice(0, 16), r: ratio };
      t.n++; thin.set(key, t);
    });
    thin.forEach((t) => out.warns.push(`文字が薄すぎます（${t.r.toFixed(1)}:1・${t.n}か所）#${t.id}「${t.s}」`));
    return out;
  }, { BANNED });

  errors.push(...res.errors);
  // 8. ことば
  FEATURES.forEach((f) => {
    const nm = `No.${f.no}`;
    if (f.tier === "premium" && !f.points[f.points.length - 1].startsWith("Basic の場合は")) warns.push(`${nm}: ポイントの最後に「Basic の場合は…」がありません`);
    if (/^（|）$/.test(f.prompt)) warns.push(`${nm}: プロンプト例に操作の説明が混ざっています（prompt_note へ）`);
  });
  const bodyText = await page.evaluate(() => [...document.querySelectorAll(".sheet")].map((x) => x.textContent));
  bodyText.forEach((t, k) => VARIANTS.forEach(([ng, ok]) => { if (t.includes(ng)) warns.push(`p.${String(k + 1).padStart(2, "0")}: 「${ng}」→「${ok}」にそろえてください`); }));
  warns.push(...res.warns);
  if (res.sheets !== EXPECT_SHEETS) errors.push(`ページ数が ${res.sheets} です（${EXPECT_SHEETS} のはず。増やすときは check.js の EXPECT_SHEETS も直す）`);
  if (res.cases !== EXPECT_CASES) errors.push(`機能ページが ${res.cases} 件です（${EXPECT_CASES} 件のはず）`);

  if (shotsDir) {
    fs.mkdirSync(shotsDir, { recursive: true });
    const sheets = await page.$$(".sheet");
    for (let i = 0; i < sheets.length; i++) {
      await sheets[i].screenshot({ path: path.join(shotsDir, `p${String(i + 1).padStart(2, "0")}.png`) });
    }
  }

  // ---- スマホ幅 ----
  const m = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  await m.goto("file://" + FILE, { waitUntil: "networkidle" });
  await m.evaluate(() => document.fonts.ready);
  const mw = await m.evaluate(() => {
    const w = document.documentElement.scrollWidth;
    const bad = [];
    document.querySelectorAll(".sheet *").forEach((el) => {
      if (el.closest(".hy-wrap") || el.closest(".cover") || el.closest("svg")) return;
      const r = el.getBoundingClientRect();
      if (r.width && r.right > window.innerWidth + 1) bad.push((el.className || el.tagName) + "「" + (el.innerText || "").trim().slice(0, 16) + "」");
    });
    return { w, bad: bad.slice(0, 8) };
  });
  if (mw.w > 391) errors.push(`スマホ幅で横にはみ出しています（${mw.w}px）`);
  mw.bad.forEach((b) => warns.push(`スマホ幅で右にはみ出し：${b}`));
  if (shotsDir) {
    await m.screenshot({ path: path.join(shotsDir, "mobile-top.png") });
    const c = await m.$(".sheet.feat");
    if (c) await c.screenshot({ path: path.join(shotsDir, "mobile-feat.png") });
  }

  // ---- 絞り込みのボタン：各ラベルの件数が、機能ページの tier の数と合うか ----
  const want = {};
  FEATURES.forEach((f) => { want[f.tier] = (want[f.tier] || 0) + 1; });
  const fl = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  await fl.goto("file://" + FILE, { waitUntil: "networkidle" });
  for (const t of ["basic", "basic-partial", "premium", "all"]) {
    const btn = await fl.$(`[data-tier-btn="${t}"]`);
    if (!btn) { errors.push(`絞り込みのボタン（${t}）がありません`); continue; }
    await btn.click();
    const n = await fl.evaluate(() => document.querySelectorAll(".sheet.feat:not(.hide)").length);
    const exp = t === "all" ? EXPECT_CASES : (want[t] || 0);
    if (n !== exp) errors.push(`絞り込み「${t}」で ${n} 件です（${exp} 件のはず）`);
  }

  await browser.close();
  warns.forEach((w) => console.log("注意: " + w));
  if (errors.length) {
    errors.forEach((e) => console.log("NG: " + e));
    console.log(`NG ${errors.length} 件`);
    process.exit(1);
  }
  console.log(`OK（${res.sheets} ページ・機能ページ ${res.cases} 件・注意 ${warns.length} 件）`);
})().catch((e) => { console.error(e); process.exit(2); });
