// ほしくずサバイバーの自動プレイテスト
// 使い方（リポジトリのルートで）: node .claude/skills/daily-game/tests/playtest.js [ゲームのHTML]
// 結果: tests/out/ にスクリーンショットと report.json。問題があれば終了コード 1。
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const FILE = path.resolve(process.argv[2] || 'pages/game_hoshikuzu-survivor.html');
const OUT = path.join(__dirname, 'out');
const SEEDS = [1, 2, 3, 4];
fs.mkdirSync(OUT, { recursive: true });

const errors = [];
const checks = [];
const shots = [];
const check = (name, ok, detail = '') => { checks.push({ name, ok: !!ok, detail }); console.log(`${ok ? 'OK ' : 'NG '} ${name}${detail ? ' … ' + detail : ''}`); };
const wait = ms => new Promise(r => setTimeout(r, ms));

// 自動操作のボット（ページの中で動く）は bots.js に。比較用の compare.js と共用
const { BOTS } = require('./bots.js');
// 本番と同じ https の形で開く（中身は手元のファイル。Day 55：file:// だと、重いときに読み込み直しで localStorage が空の別物に入れかわることがあった）
const SITE = 'https://hoshikuzu.example/', HTML = fs.readFileSync(FILE, 'utf8');

async function open(viewport, opts = {}) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: opts.dpr || 2, isMobile: !!opts.mobile, hasTouch: !!opts.mobile });
  if (opts.noStorage) await ctx.addInitScript(() => { const no = () => { throw new Error('storage blocked'); }; Storage.prototype.getItem = no; Storage.prototype.setItem = no; });
  if (opts.seenHow) await ctx.addInitScript(() => { try { localStorage.setItem('hs-seen-how', 'true'); } catch (_) {} });
  // 画面の書きかわりを、テストから1コマずつ進める（window.__raf(時刻ms)。Day 58）
  if (opts.stepFrames) await ctx.addInitScript(() => { window.requestAnimationFrame = cb => { window.__raf = cb; return 1; }; });
  // 今日のステージ（Day 54）は日付で変わるので、テストはいつも「いつもの星空」で。stage: 'today' のときだけ本物の日付で動かす
  if (opts.stage !== 'today') await ctx.addInitScript(id => { window.__hsStage = id; }, opts.stage || 'sky');
  await ctx.route(SITE + '**', r => r.fulfill({ contentType: 'text/html; charset=utf-8', body: HTML }));
  const page = await ctx.newPage();
  const tag = opts.tag || `${viewport.width}x${viewport.height}`;
  page.on('pageerror', e => errors.push(`[${tag}] pageerror: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)/.test(m.text())) errors.push(`[${tag}] console: ${m.text()}`); });
  await page.goto(SITE, { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => window.__game, null, { timeout: 15000 });
  await page.addScriptTag({ content: BOTS });
  return { ctx, page };
}
async function shot(page, name) {
  const f = path.join(OUT, name + '.png');
  await page.screenshot({ path: f });
  shots.push(f);
}
// ゲームが少なくとも1フレーム描くまで待つ（重いときに、描く前の画面を読んでしまわないように。Day 52）
const drawn = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
const visible = (page, id) => page.evaluate(i => !document.getElementById(i).hidden, id);

let browser;
(async () => {
  browser = await chromium.launch();
  const report = { file: path.relative(process.cwd(), FILE), date: new Date().toISOString(), sims: [], perf: null };

  // ---- 1. スマホ（390×844）で、実際の画面操作どおりに通す ----
  const phone = async () => {
    const { ctx, page } = await open({ width: 390, height: 844 }, { mobile: true, tag: 'phone' });
    await wait(800);
    await shot(page, '01_title_390');
    check('はじめての人のタイトルには★の声かけが出ない（Day 46）', await page.evaluate(() => document.getElementById('t-rate').hidden));
    await page.click('#b-start');
    check('はじめての「あそぶ」で遊び方が出る', await visible(page, 'how'));
    await shot(page, '02_how_390');
    await page.click('#b-how-ok');
    await wait(300);
    check('「はじめる」でゲームが始まる', (await page.evaluate(() => window.__game.scene)) === 'play');
    // 指でスライドして動く
    const before = await page.evaluate(() => window.__game.state());
    await page.mouse.move(195, 600); await page.mouse.down();
    for (let i = 1; i <= 10; i++) { await page.mouse.move(195 + i * 6, 600 - i * 3); await wait(30); }
    await wait(700);
    await shot(page, '03_play_390');
    await page.mouse.up();
    const after = await page.evaluate(() => window.__game.state());
    check('指でスライドすると自機が動く', after.x - before.x > 20, `x: ${before.x} → ${after.x}`);
    // レベルアップ
    await page.evaluate(() => window.__game.debug.addXp(8));
    await page.waitForFunction(() => window.__game.scene === 'levelup', null, { timeout: 3000 }).catch(() => {});
    check('ほしくずが貯まるとレベルアップ画面が出る', await visible(page, 'levelup'));
    await wait(500);
    await shot(page, '04_levelup_390');
    // 引き直し（2回まで）
    const rr0 = await page.textContent('#b-reroll');
    await page.click('#b-reroll'); await wait(500);
    const rr1 = await page.textContent('#b-reroll');
    await page.click('#b-reroll'); await wait(500);
    const rr2 = await page.textContent('#b-reroll');
    check('引き直しができて、2回で打ち止めになる', rr0.includes('2') && rr1.includes('1') && rr2.includes('0') && (await visible(page, 'levelup')) && (await page.$$('#choices .choice')).length === 3, `${rr0} / ${rr1} / ${rr2}`);
    await shot(page, '04b_reroll_390');
    const w0 = await page.evaluate(() => Object.keys(window.__game.state().weapons).length + Object.keys(window.__game.state().passives).length);
    await page.click('#choices .choice');
    await wait(200);
    const st = await page.evaluate(() => window.__game.state());
    check('強化をえらぶとゲームに戻る', st.scene === 'play');
    check('えらんだ強化が反映される', Object.keys(st.weapons).length + Object.keys(st.passives).length > w0 || Object.values(st.weapons).reduce((a, b) => a + b, 0) > 1);
    // 強敵を倒すと一瞬だけ止まる（ヒットストップ）
    const hs = await page.evaluate(() => { const d = window.__game.debug; d.god(true); d.spawn('elite', 1); const ok = d.killOne('elite'); return { ok, fr: window.__game.world().freeze }; });
    check('強敵を倒すと一瞬だけ時間が止まる（ヒットストップ）', hs.ok && hs.fr > 0 && hs.fr <= 0.1, `freeze=${hs.fr}`);
    await page.evaluate(() => window.__game.debug.god(false));
    // 宝箱（Day 43）：強敵を倒すと宝箱が出て、拾うと「宝箱！」の画面でボーナスの強化を1つもらえる（レベルは上がらない）
    const cb0 = await page.evaluate(() => { const d = window.__game.debug, g = window.__game.world(), p = g.player; d.god(true); g.items.length = 0;
      window.__chestKeep = { w: Object.assign({}, g.weapons), ps: Object.assign({}, g.passives), level: g.level, xp: g.xp, xpNeed: g.xpNeed }; // あとで元に戻す（もらった強化が後ろのチェックを動かさないように）
      d.spawn('elite', 1); const e = g.enemies[g.enemies.length - 1]; e.x = p.x + 140; e.y = p.y - 60; d.killOne('elite');
      g.gems.length = 0; g.items = g.items.filter(o => o.type === 'chest'); // 強敵の大きなほしくずで後ろのチェック中にレベルアップしないように
      const s = window.__game.state(); return { items: s.chestItems, chests: s.chests, level: s.level, ups: Object.values(s.weapons).reduce((a, b) => a + b, 0) + Object.values(s.passives).reduce((a, b) => a + b, 0) }; });
    await wait(400);
    await shot(page, '04e_chest_drop_390');
    await page.evaluate(() => { const g = window.__game.world(), it = g.items.find(o => o.type === 'chest'); if (it) { it.x = g.player.x; it.y = g.player.y; } });
    await page.waitForFunction(() => window.__game.scene === 'levelup', null, { timeout: 3000 }).catch(() => {});
    await wait(500);
    const cb1 = await page.evaluate(() => ({ scene: window.__game.scene, title: document.getElementById('lv-title').textContent, sub: document.getElementById('lv-sub').textContent, gold: document.getElementById('levelup').classList.contains('chest'), cards: document.querySelectorAll('#choices .choice').length, pend: window.__game.state().chestPending }));
    await shot(page, '04f_chest_open_390');
    await page.click('#choices .choice'); await wait(300);
    const cb2 = await page.evaluate(() => { const s = window.__game.state(); return { scene: s.scene, chests: s.chests, pend: s.chestPending, items: s.chestItems, level: s.level, ups: Object.values(s.weapons).reduce((a, b) => a + b, 0) + Object.values(s.passives).reduce((a, b) => a + b, 0) }; });
    await page.evaluate(() => window.__game.debug.openLevel(['pulse', 'power', 'armor']));
    await wait(450);
    const cb3 = await page.evaluate(() => ({ title: document.getElementById('lv-title').textContent, sub: document.getElementById('lv-sub').textContent, gold: document.getElementById('levelup').classList.contains('chest'), lv: window.__game.world().level }));
    await page.click('#choices .choice'); await wait(300);
    await page.evaluate(() => { const g = window.__game.world(), k = window.__chestKeep; g.weapons = k.w; g.passives = k.ps; g.level = k.level; g.xp = k.xp; g.xpNeed = k.xpNeed; g.pendingLevels = 0; g.chestPending = 0; window.__game.debug.give('pulse', k.w.pulse || 1); window.__game.debug.god(false); });
    check('強敵を倒すと宝箱が出て、拾うと「🎁 宝箱！」の画面でボーナスの強化を1つもらえる（レベルは上がらない。次のふつうのレベルアップは元の見た目）（Day 43）',
      cb0.items === 1 && cb0.chests === 0 && cb1.scene === 'levelup' && cb1.title.includes('宝箱') && cb1.sub.includes('宝箱') && cb1.gold && cb1.cards === 3 && cb1.pend === 1
      && cb2.scene === 'play' && cb2.chests === 1 && cb2.pend === 0 && cb2.items === 0 && cb2.level === cb0.level && cb2.ups === cb0.ups + 1
      && cb3.title === 'LEVEL UP' && !cb3.gold && cb3.sub.includes(`Lv ${cb3.lv} になった`), JSON.stringify({ cb0, cb1, cb2, cb3 }));
    // 宝箱の実績（Day 50）：1つあけると「はじめての宝箱」がその場で取れる。「宝箱コンプ」は1回で2つ。進み具合は hs-prog の chest
    await wait(700);
    const ca50 = await page.evaluate(() => {
      const G = window.__game, f = id => G.ACH.find(a => a.id === id), c1 = f('chest1'), c2 = f('chest2');
      let have = {}; try { have = JSON.parse(localStorage.getItem('hs-ach') || '{}'); } catch (_) {}
      const keep = localStorage.getItem('hs-prog');
      G.saveProg(Object.assign({}, G.world(), { chests: 1 })); const pr = G.loadProg();
      const pv = c2 && c2.p ? c2.p(pr) : null, aim = G.nextAim({}, { t: 0, kills: 0, lv: 0, nohit: 0, wpn: 0, chain: 0, link: 0, killsum: 0, chest: 1 });
      if (keep === null) localStorage.removeItem('hs-prog'); else localStorage.setItem('hs-prog', keep);
      return { exists: !!(c1 && c2), saved1: !!have.chest1, now1: G.world().achGot.some(a => a.id === 'chest1'), saved2: !!have.chest2,
        ok2: !!c2 && c2.ok({ chests: 2 }) && !c2.ok({ chests: 1 }), ok1: !!c1 && !c1.ok({ chests: 0 }), prog: pv ? pv.slice(0, 2) : null, aim: aim ? aim.id : null, total: G.ACH.length };
    });
    check('宝箱をあけると実績「はじめての宝箱」がその場で取れて、「宝箱コンプ」は1回で2つ（進み具合 1 / 2 が「つぎのねらい」に出る）（Day 50）',
      ca50.exists && ca50.saved1 && ca50.now1 && !ca50.saved2 && ca50.ok1 && ca50.ok2 && ca50.prog && ca50.prog[0] === 1 && ca50.prog[1] === 2 && ca50.aim === 'chest2' && ca50.total === 15, JSON.stringify(ca50));
    // 強敵・ボスが画面の外にいると、ふちに矢印が出る
    await page.evaluate(() => { const d = window.__game.debug; d.god(true); d.spawn('elite', 1); });
    await wait(250);
    const ar = await page.evaluate(() => window.__game.state().arrows);
    check('画面の外の強敵に、方向の矢印が出る', ar >= 1, `arrows=${ar}`);
    await page.evaluate(() => { const g = window.__game.world(); g.enemies.filter(e => e.type === 'elite').forEach(e => { e.x = g.player.x + 10; e.y = g.player.y + 10; }); });
    await wait(250);
    const ar2 = await page.evaluate(() => window.__game.state().arrows);
    check('近くに来た強敵の矢印は消える', ar2 === 0, `arrows=${ar2}`);
    await page.evaluate(() => { const g = window.__game.world(); g.enemies.filter(e => e.type === 'elite').forEach(e => { e.dead = true; }); window.__game.debug.god(false); });
    // 宝箱が画面の外にあると、ふちに金色の矢印が出る（Day 49）。近くなら出ない。強敵・ボスの矢印の数には入らない
    const ca = await page.evaluate(async () => { const g = window.__game.world(), p = g.player, d = window.__game.debug; d.god(true);
      const nx = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      g.items = g.items.filter(o => o.type !== 'chest');
      g.items.push({ x: p.x - 700, y: p.y + 300, type: 'chest', life: 40, dead: false }); await nx();
      const far = window.__game.state();
      const it = g.items.find(o => o.type === 'chest'); it.x = p.x + 80; it.y = p.y - 700; await nx();
      const up = window.__game.state();
      return { far: far.arrowChest, farA: far.arrows, up: up.arrowChest }; });
    await shot(page, '04g_chest_arrow_390');
    const ca2 = await page.evaluate(async () => { const g = window.__game.world(), p = g.player, it = g.items.find(o => o.type === 'chest');
      it.x = p.x + 120; it.y = p.y + 40; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const s = window.__game.state(); g.items = g.items.filter(o => o.type !== 'chest'); window.__game.debug.god(false); return { near: s.arrowChest, scene: s.scene }; });
    check('画面の外の宝箱に、ふちの金色の矢印が出る（近くなら出ない・強敵の矢印とは別に数える）（Day 49）', ca.far === 1 && ca.farA === 0 && ca.up === 1 && ca2.near === 0, JSON.stringify({ ca, ca2 }));
    // 分裂する敵：倒すと小さな2体に分かれる
    const sp = await page.evaluate(() => { const d = window.__game.debug, g = window.__game.world(); d.god(true); d.spawn('splitter', 1); const ok = d.killOne('splitter'); return { ok, minis: g.enemies.filter(e => e.type === 'mini' && !e.dead).length }; });
    check('分裂する敵を倒すと小さな敵が2体出る', sp.ok && sp.minis === 2, `minis=${sp.minis}`);
    await page.evaluate(() => { const g = window.__game.world(); g.enemies.forEach(e => { if (e.type === 'mini') e.dead = true; }); window.__game.debug.god(false); });
    // ここから一時停止のチェックまでは、途中でレベルアップさせない（Day 57 に花火から。Day 60 に、ドカンのチェックぜんぶへ広げた：
    // チェックとチェックのすき間も本当の時間が流れていて、そこでほしくずを拾うと3択が開き、時間が止まったままになることがあった）
    await page.evaluate(() => { const g = window.__game.world(); window.__xpKeep = [g.xp, g.xpNeed]; g.xpNeed = 1e9; });
    await drawn(page);
    if ((await page.evaluate(() => window.__game.scene)) === 'levelup') { await wait(450); await page.evaluate(() => { window.__game.world().pendingLevels = 1; }); await page.click('#choices .choice'); await wait(100); } // もう開いていたら、1つえらんで閉じる
    // 自爆する敵「ドカン」（Day 12）：近づくと点滅して爆発し、まわりの敵と自機にダメージ。爆発の前に倒せば爆発しない
    const bm = await page.evaluate(() => {
      const d = window.__game.debug, g = window.__game.world(), p = g.player;
      d.give('armor', 0); // 装甲でへらされないように（Day 52）
      d.give('regen', 0); // ナノリペアの回復でダメージが18未満に見えないように（Day 17）
      const need = g.xpNeed; g.xpNeed = 1e9; // 途中でレベルアップさせない（Day 55）
      g.enemies.forEach(e => { e.dead = true; }); g.enemies.length = 0;
      d.spawn('bomber', 1); const b = g.enemies[g.enemies.length - 1]; b.x = p.x + 50; b.y = p.y; b.hp = 1e6; // 自機の武器に先に倒されないように（爆発のしくみだけを見る）
      d.spawn('drifter', 1); const v = g.enemies[g.enemies.length - 1]; v.x = p.x + 95; v.y = p.y + 20; v.spd = 0;
      const hp0 = p.hp, k0 = g.kills, b0 = g.booms; p.inv = 0;
      window.__game.sim(0.2, () => [0, 0]); const fused = b.fuse != null && !b.dead;
      window.__game.sim(1.0, () => [0, 0]);
      const r = { fused, boomed: g.booms - b0 === 1 && b.dead, victim: v.dead, hurt: hp0 - p.hp, kills: g.kills - k0 };
      d.spawn('bomber', 1); const b2 = g.enemies[g.enemies.length - 1]; b2.x = p.x + 300; b2.y = p.y;
      const b1 = g.booms; d.killOne('bomber'); r.safeKill = b2.dead && g.booms === b1; g.xpNeed = need;
      return r;
    });
    check('自爆する敵は近づくと点滅して爆発し、まわりの敵も巻きこむ', bm.fused && bm.boomed && bm.victim && bm.hurt >= 18, `点滅=${bm.fused} 爆発=${bm.boomed} 巻きこみ=${bm.victim} 自機-${bm.hurt}`);
    check('爆発する前に倒した自爆敵は爆発しない', bm.safeKill);
    // 「○体まきこみ！」（Day 19）：爆発で2体以上倒すと大きな文字が出る。1体では出ない
    // 文字は演出なので sim（演出オフ）ではなく、ふつうの時間の流れで確かめる
    const chainSetup = (k) => page.evaluate((k) => {
      const d = window.__game.debug, g = window.__game.world(), p = g.player;
      d.god(true);
      g.enemies.forEach(e => { e.dead = true; }); g.enemies.length = 0;
      d.fxArrays()[1].length = 0;
      d.spawn('bomber', 1); const b = g.enemies[g.enemies.length - 1]; b.x = p.x + 50; b.y = p.y; b.hp = 1e6;
      for (let i = 0; i < k; i++) { d.spawn('drifter', 1); const v = g.enemies[g.enemies.length - 1]; v.x = p.x + 80 + i * 6; v.y = p.y + 30 - i * 12; v.spd = 0; v.hp = 1; }
      b.fuse = 0.001; // 次のフレームの最初（武器より先）に爆発する
    }, k);
    const chainRead = () => page.evaluate(() => {
      const d = window.__game.debug, g = window.__game.world(), big = d.fxArrays()[1].find(n => n.big);
      return { chain: g.lastChain, best: g.chainBest, text: big ? big.text : '' };
    });
    await chainSetup(4); await wait(150); const c4 = await chainRead();
    await shot(page, '04b_chain_390');
    await chainSetup(1); await wait(150); const c1 = await chainRead();
    await page.evaluate(() => window.__game.debug.god(false));
    const ch = { chain4: c4.chain, best: c4.best, text: c4.text, chain1: c1.chain, big1: !!c1.text };
    check('ドカンで2体以上倒すと「○体まきこみ！」が出る（1体では出ない）', ch.chain4 === 4 && ch.text === '4体まきこみ！' && ch.best >= 4 && ch.chain1 === 1 && !ch.big1, JSON.stringify(ch));
    await page.evaluate(() => { const p = window.__game.world().player; p.hp = p.maxHp; });
    // ドカンの誘爆（Day 26）：爆発の輪の中のドカンは少しおくれて爆発し、つながった爆発で自機に当たるのは1回だけ
    const lk = await page.evaluate(() => {
      const d = window.__game.debug, g = window.__game.world(), p = g.player;
      d.give('regen', 0); d.give('armor', 0); d.god(false); p.hp = p.maxHp;
      const need = g.xpNeed; g.xpNeed = 1e9; // 途中でレベルアップして装甲などが選ばれると、HPの差が動いてしまうため（Day 55）
      g.enemies.forEach(e => { e.dead = true; }); g.enemies.length = 0;
      const put = (type, x, y, hp) => { d.spawn(type, 1); const e = g.enemies[g.enemies.length - 1]; e.x = p.x + x; e.y = p.y + y; e.spd = 0; e.kb = 0; if (hp) e.hp = hp; return e; };
      const b1 = put('bomber', 50, 0, 1e6), b2 = put('bomber', 50, 62, 1e6), b3 = put('bomber', 105, 120, 1e6); // b1・b2 は自機に届く、b3 は届かない
      const lone = put('bomber', -400, 0, 1e6); // 遠くのドカンは誘爆しない
      const hp0 = p.hp, b0 = g.booms; p.inv = 0;
      b1.fuse = 0.001;
      window.__game.sim(0.05, () => [0, 0]);
      const lit = b2.fuse != null && b2.fuse <= 0.17 && !b2.dead; // 1つ目のすぐあとは、まだ爆発していない（少しおくれる）
      window.__game.sim(0.6, () => [0, 0]);
      const r = { lit, booms: g.booms - b0, all: b1.dead && b2.dead && b3.dead, lone: !lone.dead && lone.fuse == null, hurt: Math.round(hp0 - p.hp), links: g.linkBest, chain: g.lastChain };
      p.hp = p.maxHp; lone.dead = true; g.xpNeed = need;
      return r;
    });
    check('ドカンが爆発に巻きこまれると少しおくれて誘爆し、自機に当たるのは1回だけ', lk.lit && lk.booms === 3 && lk.all && lk.lone && lk.hurt === 18 && lk.links >= 3 && lk.chain >= 2, JSON.stringify(lk));
    // 誘爆の見た目（演出つき）をスクリーンショットで残す
    await page.evaluate(() => {
      const d = window.__game.debug, g = window.__game.world(), p = g.player;
      d.god(true); g.enemies.forEach(e => { e.dead = true; }); g.enemies.length = 0; d.fxArrays()[1].length = 0;
      const put = (type, x, y) => { d.spawn(type, 1); const e = g.enemies[g.enemies.length - 1]; e.x = p.x + x; e.y = p.y + y; e.spd = 0; e.hp = type === 'bomber' ? 1e6 : 1; return e; };
      put('bomber', 0, -90).fuse = 0.001; put('bomber', 60, -140); put('bomber', 120, -190);
      for (let i = 0; i < 4; i++) put('drifter', 150 + i * 8, -230 + i * 10);
    });
    await wait(450); await shot(page, '04c_link_390');
    await page.evaluate(() => { window.__game.debug.god(false); const p = window.__game.world().player; p.hp = p.maxHp; });
    // 「○体まきこみ！」は組で1枚だけ（Day 42）：5体の群れを本当の時間で誘爆させ、札の枚数を数え続ける。数は上がっていき、最後の札が組の合計になる
    await page.evaluate(() => {
      const d = window.__game.debug, g = window.__game.world(), p = g.player;
      d.god(true); g.enemies.forEach(e => { e.dead = true; }); g.enemies.length = 0; d.fxArrays()[1].length = 0;
      const packs0 = g.packs; g.packs = 2; const grp = g.enemies; d.pack(); g.packs = packs0;
      const c = grp[0], ox = p.x + 20 - c.x, oy = p.y - 150 - c.y;
      grp.forEach(e => { e.x += ox; e.y += oy; e.hp = 1e6; e.kb = 0; e.spd = 0; });
      // ザコは群れのまん中から 100px（最初の爆発には入らず、外がわのドカンの爆発で倒れる）に置き、数が上がっていくのを見る
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; d.spawn('drifter', 1); const v = g.enemies[g.enemies.length - 1]; v.x = grp[0].x + Math.cos(a) * 100; v.y = grp[0].y + Math.sin(a) * 100; v.spd = 0; v.hp = 1; v.kb = 0; }
      grp[0].fuse = 0.001;
      window.__lbl = { max: 0, seen: [], b0: g.booms };
      const tick = () => {
        const L = d.fxArrays()[1].filter(n => n.big && /体まきこみ！$/.test(n.text));
        window.__lbl.max = Math.max(window.__lbl.max, L.length);
        if (L.length) { const v = parseInt(L[L.length - 1].text, 10); if (window.__lbl.seen[window.__lbl.seen.length - 1] !== v) window.__lbl.seen.push(v); }
        if (!window.__lblStop) requestAnimationFrame(tick);
      };
      window.__lblStop = false; requestAnimationFrame(tick);
    });
    await wait(500); await shot(page, '04d_chain_one_390');
    await wait(500);
    const lb = await page.evaluate(() => { window.__lblStop = true; const g = window.__game.world(); return { max: window.__lbl.max, seen: window.__lbl.seen, last: g.lastChain, booms: g.booms - window.__lbl.b0 }; });
    await page.evaluate(() => { const g = window.__game.world(); g.enemies.forEach(e => { e.dead = true; }); window.__game.debug.god(false); const p = g.player; p.hp = p.maxHp; });
    const up = lb.seen.length >= 1 && lb.seen.every((v, i) => i === 0 || v > lb.seen[i - 1]);
    check('誘爆がつながっても「○体まきこみ！」の札は1枚だけで、数は組の合計まで上がっていく（Day 42）', lb.max === 1 && lb.booms >= 5 && up && lb.seen[lb.seen.length - 1] === lb.last && lb.last >= 5, JSON.stringify(lb));
    // ドカンの群れ（Day 33）：2:15 に3体、そのあと1分ごとに4→5体が、爆発の輪におさまるかたまりで来る。1つの爆発で群れぜんぶが誘爆し、自機に当たるのは1回だけ
    const pk = await page.evaluate(() => {
      const d = window.__game.debug, g = window.__game.world(), p = g.player;
      d.god(true); g.enemies.forEach(e => { e.dead = true; }); g.enemies.length = 0;
      const t0 = g.t, packs0 = g.packs, need = g.xpNeed; g.xpNeed = 1e9; d.setTime(134.9); // xpNeed：途中でレベルアップさせない（Day 55）
      const next = g.nextPack;
      window.__game.sim(0.2, () => [0, 0]);
      const first = g.enemies.filter(e => e.pack && !e.dead), n1 = first.length;
      const spread = Math.max(...first.flatMap(a => first.map(b => Math.hypot(a.x - b.x, a.y - b.y))));
      const sizes = [d.pack(), d.pack(), d.pack()]; // 4・5・5（5体で頭打ち）
      // 4体の群れを自機の近くに運んで、爆発させる
      g.enemies.forEach(e => { if (e.pack !== g.packs - 2 && !e.dead) e.dead = true; });
      const grp = g.enemies.filter(e => !e.dead), c = grp[0], ox = p.x + 95 - c.x, oy = p.y - c.y;
      grp.forEach(e => { e.x += ox; e.y += oy; e.hp = 1e6; e.kb = 0; });
      d.god(false); d.give('regen', 0); d.give('armor', 0); p.hp = p.maxHp; p.inv = 0;
      const hp0 = p.hp, b0 = g.booms, l0 = g.linkBest; g.linkBest = 0;
      window.__game.sim(2, () => [0, 0]);
      const r = { next, n1, spread: Math.round(spread), sizes, gone: grp.every(e => e.dead), booms: g.booms - b0, hurt: Math.round(hp0 - p.hp), links: g.linkBest };
      g.linkBest = Math.max(l0, g.linkBest); p.hp = p.maxHp; d.setTime(t0); g.packs = packs0; g.xpNeed = need;
      return r;
    });
    check('ドカンの群れが 2:15 に3体→4体→5体（頭打ち）でかたまって来て、1つの爆発で全部が誘爆し自機に当たるのは1回だけ', pk.next === 135 && pk.n1 === 3 && pk.spread < 80 && pk.sizes.join() === '4,5,5' && pk.gone && pk.booms === 4 && pk.hurt === 18 && pk.links === 4, JSON.stringify(pk));
    // 群れの置き直し（Day 35）：群れが自機から遠くはなれすぎたら、ばらけずにかたまりのまま近くへ置き直される
    const rl = await page.evaluate(() => {
      const d = window.__game.debug, g = window.__game.world(), p = g.player;
      d.god(true); g.enemies.forEach(e => { e.dead = true; }); g.enemies.length = 0;
      const packs0 = g.packs; d.pack();
      const grp = g.enemies.filter(e => e.pack && !e.dead), c = grp[0];
      const before = grp.map(e => [e.x - c.x, e.y - c.y]);
      const ox = p.x + g.spawnR + 600 - c.x, oy = p.y - c.y;
      grp.forEach(e => { e.x += ox; e.y += oy; e.hp = 1e6; });
      window.__game.sim(1 / 60, () => [0, 0]);
      const keep = Math.max(...grp.map((e, i) => Math.hypot(e.x - grp[0].x - before[i][0], e.y - grp[0].y - before[i][1])));
      const far = Math.max(...grp.map(e => Math.hypot(e.x - p.x, e.y - p.y)));
      const r = { n: grp.length, alive: grp.every(e => !e.dead), keep: Math.round(keep), far: Math.round(far), lim: Math.round(g.spawnR + 240) };
      g.enemies.forEach(e => { e.dead = true; }); g.packs = packs0; d.god(false); p.hp = p.maxHp;
      return r;
    });
    check('ドカンの群れが遠くはなれすぎたら、かたまりの形のまま自機の近くへ置き直される', rl.n >= 3 && rl.alive && rl.keep <= 6 && rl.far < rl.lim, JSON.stringify(rl));
    // ドカン花火（Day 40）：誘爆が5つめの爆発までつながると「ドカン花火！」（組で1回だけ）。4つまでは出ない
    const fw = await page.evaluate(() => {
      const d = window.__game.debug, g = window.__game.world(), p = g.player;
      d.god(true); const packs0 = g.packs, l0 = g.linkBest, f0 = g.fireworks;
      const run = size => {
        g.enemies.forEach(e => { e.dead = true; }); g.enemies.length = 0;
        g.packs = size - 3; d.pack(); const grp = g.enemies.filter(e => !e.dead), c = grp[0], ox = p.x + 95 - c.x, oy = p.y - c.y;
        grp.forEach(e => { e.x += ox; e.y += oy; e.hp = 1e6; e.kb = 0; e.spd = 0; });
        const n = grp.length, f1 = g.fireworks; grp[0].fuse = 0.001;
        window.__game.sim(1.5, () => [0, 0]);
        return { n, fw: g.fireworks - f1, gone: grp.every(e => e.dead) };
      };
      const r = { five: run(5), four: run(4), three: run(3) };
      g.packs = packs0; g.linkBest = Math.max(l0, g.linkBest); d.god(false); p.hp = p.maxHp;
      r.total = g.fireworks - f0;
      return r;
    });
    check('ドカンの誘爆が5つつながると「ドカン花火！」が1回だけ出る（4つ・3つでは出ない）', fw.five.n === 5 && fw.five.gone && fw.five.fw === 1 && fw.four.n === 4 && fw.four.fw === 0 && fw.three.fw === 0, JSON.stringify(fw));
    // 花火の見た目：本当の時間で動かして、5色の玉が昇って花ひらき、大きな文字が出る
    await page.evaluate(() => {
      const d = window.__game.debug, g = window.__game.world(), p = g.player;
      d.god(true); g.enemies.forEach(e => { e.dead = true; }); g.enemies.length = 0; d.fxArrays()[1].length = 0; d.fxArrays()[4].length = 0;
      const packs0 = g.packs; g.packs = 2; const grp = g.enemies; d.pack(); g.packs = packs0;
      const c = grp[0], ox = p.x + 20 - c.x, oy = p.y - 150 - c.y;
      grp.forEach(e => { e.x += ox; e.y += oy; e.hp = 1e6; e.kb = 0; e.spd = 0; });
      grp[0].fuse = 0.001; window.__fw0 = g.fireworks;
    });
    await wait(380);
    const fv = await page.evaluate(() => { const s = window.__game.state(), nums = window.__game.debug.fxArrays()[1]; return { fw: s.fireworks - window.__fw0, shells: s.shells, text: nums.some(n => n.text === 'ドカン花火！') }; });
    await wait(150); await shot(page, '04k_hanabi_390');
    await wait(1000);
    const fv2 = await page.evaluate(() => ({ shells: window.__game.state().shells }));
    check('ドカン花火は5色の玉が昇って花ひらき、大きな「ドカン花火！」が出る（玉はあとで消える）', fv.fw === 1 && fv.shells >= 1 && fv.shells <= 5 && fv.text && fv2.shells === 0, JSON.stringify({ ...fv, after: fv2.shells }));
    await page.evaluate(() => { const g = window.__game.world(); g.enemies.forEach(e => { e.dead = true; }); window.__game.debug.god(false); const p = g.player; p.hp = p.maxHp; });
    // 群れが近づいてくる見た目をスクリーンショットで残す
    await page.evaluate(() => {
      const d = window.__game.debug, g = window.__game.world(), p = g.player;
      d.god(true); g.enemies.forEach(e => { e.dead = true; }); g.enemies.length = 0; d.fxArrays()[1].length = 0;
      const pack = g.enemies; d.pack(); const c = pack[0], ox = p.x - c.x, oy = p.y - 170 - c.y;
      pack.forEach(e => { e.x += ox; e.y += oy; e.hp = 1e6; });
      for (let i = 0; i < 6; i++) { d.spawn('drifter', 1); const v = g.enemies[g.enemies.length - 1]; v.x = p.x - 80 + i * 30; v.y = p.y - 110 + (i % 2) * 20; v.spd = 0; v.hp = 1e6; }
    });
    await wait(500); await shot(page, '04i_pack_390');
    await page.evaluate(() => { const g = window.__game.world(); g.enemies.forEach(e => { e.dead = true; }); window.__game.debug.god(false); const p = g.player; p.hp = p.maxHp; });
    // Day 27 の実績3つ：誘爆3つで「誘爆リレー」がその場で取れる。だいばくはつ・まよわず一直線は条件のとおりに判定される
    await wait(700);
    const na = await page.evaluate(() => {
      const A = window.__game.ACH, f = id => A.find(a => a.id === id);
      let have = {}; try { have = JSON.parse(localStorage.getItem('hs-ach') || '{}'); } catch (_) {}
      const c5 = f('chain5'), l3 = f('link3'), nr = f('noreroll');
      return { exists: !!(c5 && l3 && nr), linkSaved: !!have.link3, linkNow: window.__game.world().achGot.some(a => a.id === 'link3'),
        c5: !!c5 && c5.ok({ chainBest: 5 }) && !c5.ok({ chainBest: 4 }),
        l3: !!l3 && l3.ok({ linkBest: 3 }) && !l3.ok({ linkBest: 2 }),
        nr: !!nr && nr.ok({ clear: true, rerolls: 2 }) && !nr.ok({ clear: true, rerolls: 1 }) && !nr.ok({ clear: false, rerolls: 2 }) };
    });
    check('新しい実績（だいばくはつ・誘爆リレー・まよわず一直線）が条件どおりに取れる', na.exists && na.linkSaved && na.linkNow && na.c5 && na.l3 && na.nr, JSON.stringify(na));
    // 一時停止
    await page.click('#b-pause');
    check('一時停止できる', await visible(page, 'pause'));
    await shot(page, '05_pause_390');
    const tP = (await page.evaluate(() => window.__game.state())).t; await wait(500);
    check('一時停止中は時間が止まる', (await page.evaluate(() => window.__game.state())).t === tP);
    // 振動のON/OFF（OFFなら navigator.vibrate が呼ばれない。設定は保存される）
    const vb = await page.evaluate(() => {
      let n = 0; try { Object.defineProperty(navigator, 'vibrate', { value: () => { n++; return true; }, configurable: true }); } catch (_) { }
      const b = document.getElementById('b-vib2'); const t0 = b.textContent;
      b.click(); const t1 = b.textContent; const saved = localStorage.getItem('hs-vib');
      return { t0, t1, saved };
    });
    check('振動をOFFにできて、設定が保存される', /ON/.test(vb.t0) && /OFF/.test(vb.t1) && vb.saved === 'false', `${vb.t0} → ${vb.t1} / 保存=${vb.saved}`);
    await page.click('#b-vib2'); // ONにもどす
    check('振動ボタンでONにもどせる', /ON/.test(await page.textContent('#b-vib2')));
    await page.click('#b-resume');
    await page.evaluate(() => { const g = window.__game.world(); [g.xp, g.xpNeed] = window.__xpKeep; });
    // 結果画面の「自己ベスト」用に、ほしくずの長いコンボを1回つくっておく（コンボの出方そのものは evoGems で確かめる）
    await page.evaluate(() => { const g = window.__game.world(); g.gemCombo = 113; g.gemComboT = 0.6; window.__game.debug.addXp(0); });
    // ボス
    await page.evaluate(() => { window.__game.debug.god(true); window.__game.debug.give('nova', 3); window.__game.debug.setTime(299); });
    await page.waitForFunction(() => window.__game.state().boss !== null, null, { timeout: 5000 }).catch(() => {});
    check('5:00 でボスが出る', (await page.evaluate(() => window.__game.state())).boss !== null);
    await wait(1200);
    // 遊んでいる最中に実績が取れると、その場で画面の上に小さく出る（Day 20）
    // お知らせは1枚2.6秒で順番に出るので、入れかわりの途中（うすい瞬間）に当たらないよう、はっきり見えるまで少し待つ（Day 29）
    let at = null;
    for (let i = 0; i < 12; i++) {
      at = await page.evaluate(() => {
        let have = {}; try { have = JSON.parse(localStorage.getItem('hs-ach') || '{}'); } catch (_) {}
        const t = document.getElementById('achtoast'), r = t.getBoundingClientRect(), bb = document.getElementById('bossbar').getBoundingClientRect();
        return { scene: window.__game.scene, boss: !!have.boss, on: t.classList.contains('on'), text: t.textContent, op: +getComputedStyle(t).opacity,
          fits: r.left >= 0 && r.right <= innerWidth, below: r.top >= bb.bottom - 1, got: window.__game.world().achGot.map(a => a.id) };
      });
      if (at.on && at.op > 0.5) break;
      await wait(250);
    }
    check('遊んでいる最中に実績が取れると、その場で「実績ゲット！」が出る（結果画面を待たない）', at.scene === 'play' && at.boss && at.on && at.op > 0.5 && /実績ゲット/.test(at.text) && at.fits && at.below && at.got.includes('boss'),
      `場面=${at.scene} 保存=${at.boss} 表示=「${at.text}」 はみ出しなし=${at.fits} ボスバーの下=${at.below} この回=${at.got.join(',')}`);
    await shot(page, '06_boss_390');
    // ボス戦中はドカンが出ない／60秒たつとボスが弱って受けるダメージが増える（Day 17）
    const bw = await page.evaluate(() => {
      const g = window.__game, G = g.world();
      G.enemies.forEach(e => { if (e.type === 'bomber') e.dead = true; });
      const hpKeep = G.boss.hp; G.boss.hp = G.boss.maxHp = 1e6;
      g.sim(40, () => [0, 0]);
      const bombers = G.enemies.filter(e => e.type === 'bomber' && !e.dead).length;
      const weak0 = G.boss.weak;
      const barWeak0 = document.getElementById('bossbar').classList.contains('weak');
      let before = 0; for (let i = 0; i < 20; i++) before += g.debug.hitBoss(100);
      G.boss.born = G.t - 59.97;
      return { bombers, weak0, barWeak0, before, hpKeep };
    });
    await wait(500);
    const bw2 = await page.evaluate(() => {
      const g = window.__game, G = g.world();
      let after = 0; for (let i = 0; i < 20; i++) after += g.debug.hitBoss(100);
      const bb = document.getElementById('bossbar'), tag = bb.querySelector('.bw');
      const fillBg = getComputedStyle(document.getElementById('bossfill')).backgroundImage;
      return { weak: G.boss.weak, after, banner: document.getElementById('banner').textContent,
        barWeak: bb.classList.contains('weak'), tagShown: !!tag && getComputedStyle(tag).display !== 'none' && tag.getBoundingClientRect().width > 0,
        tagText: tag ? tag.textContent : '', yellow: /255, 216, 74/.test(fillBg),
        fits: bb.getBoundingClientRect().right <= innerWidth && (!tag || tag.getBoundingClientRect().right <= innerWidth) };
    });
    check('ボス戦中はドカンが出ない', bw.bombers === 0 && !bw.weak0, `40秒でドカン ${bw.bombers}体`);
    const ratio = bw2.after / bw.before;
    check('ボス戦が60秒続くとボスが弱り、受けるダメージが約1.6倍になる', bw2.weak && ratio > 1.4 && ratio < 1.8 && /弱った/.test(bw2.banner), `×${ratio.toFixed(2)} / ${bw2.banner}`);
    check('ボスが弱るとHPバーが黄色に変わり「弱ってる！」の印が出る（弱る前は出ない）', !bw.barWeak0 && bw2.barWeak && bw2.tagShown && bw2.yellow && bw2.fits, `前=${bw.barWeak0} 後=${bw2.barWeak} 印=「${bw2.tagText}」 黄色=${bw2.yellow} はみ出しなし=${bw2.fits}`);
    await shot(page, '06b_boss_weak_390');
    // 弱ったボスが画面の外にいると、ふちの矢印が黄色く大きくなる（Day 39）。弱る前のボスの矢印は赤のまま
    const bossAway = () => page.evaluate(() => { const G = window.__game.world(), B = G.boss; B.x = G.player.x + 520; B.y = G.player.y + 30; B.mode = 'chase'; B.chargeCd = 99; });
    await page.evaluate(() => { const G = window.__game.world(); G.boss.weak = false; G.boss.born = G.t; });
    await bossAway(); await wait(250);
    const wa0 = await page.evaluate(() => { const s = window.__game.state(); return { arrows: s.arrows, weak: s.arrowWeak }; });
    await page.evaluate(() => { const G = window.__game.world(); G.boss.weak = true; G.boss.born = G.t - 61; });
    await bossAway(); await wait(250);
    const wa1 = await page.evaluate(() => { const s = window.__game.state(); return { arrows: s.arrows, weak: s.arrowWeak }; });
    check('弱ったボスが画面の外にいると、ふちの矢印が黄色になる（弱る前は赤のまま）', wa0.arrows >= 1 && wa0.weak === 0 && wa1.arrows >= 1 && wa1.weak === 1, `弱る前 矢印${wa0.arrows}・黄色${wa0.weak} ／ 弱ったあと 矢印${wa1.arrows}・黄色${wa1.weak}`);
    await shot(page, '06c_boss_weak_arrow_390');
    await page.evaluate(() => { const G = window.__game.world(), B = G.boss; B.x = G.player.x + 80; B.y = G.player.y - 40; });
    await page.evaluate(() => { const B = window.__game.world().boss; B.hp = B.maxHp = 5400; });
    // ゲームオーバー → 結果 → もう1回
    // ボス戦の場面でザコを倒してレベルアップの3択が開いていることがある（Day 42・47 に結果画面が出ずに止まった原因）。先に選んで遊びの画面へ戻す
    for (let i = 0; i < 6 && (await page.evaluate(() => window.__game.scene)) === 'levelup'; i++) { await page.evaluate(() => { window.__game.world().pendingLevels = 1; }); await page.click('#choices .choice'); await wait(350); }
    await page.evaluate(() => { window.__game.debug.god(false); window.__game.debug.hurt(9999); });
    await page.waitForFunction(() => window.__game.scene === 'result', null, { timeout: 8000 }).catch(() => {});
    check('HPが0になると結果画面が出る', await visible(page, 'result'), await page.evaluate(() => window.__game.scene));
    await wait(400);
    const bname = await page.evaluate(() => document.getElementById('res-bname').textContent);
    check('結果画面にビルド名が出る', /型$/.test(bname), bname);
    const rc = await page.evaluate(() => { const e = document.getElementById('r-combo'), r = e.getBoundingClientRect(); let saved = null; try { saved = JSON.parse(localStorage.getItem('hs-combo')); } catch (_) { } return { text: e.textContent, fits: r.width > 0 && r.left >= 0 && r.right <= innerWidth, saved, max: window.__game.world().comboBest }; });
    check('結果画面に最大コンボと「自己ベスト！」が出て、記録が hs-combo に残る', new RegExp('×' + rc.max + '自己ベスト').test(rc.text) && rc.saved === rc.max && rc.fits, `${rc.text} 保存=${rc.saved}`);
    const achNew = await page.evaluate(() => [...document.querySelectorAll('#res-ach span')].map(x => x.textContent));
    const achHead = await page.evaluate(() => { const h = document.querySelector('#res-ach b'); return h ? h.textContent : ''; });
    check('5:00まで生きのびると、結果画面に「実績ゲット！」が出る', /実績ゲット/.test(achHead) && achNew.length >= 3 && achNew.some(t => /ブラックスターと対面/.test(t)), `${achHead} ${achNew.join(' / ')}`);
    // 結果画面の「つぎのねらい」（Day 48）：まだの実績のうち いちばんゴールに近いものを1つだけ、進み具合のバーつきで出す
    const aim = await page.evaluate(() => {
      const G = window.__game, e = document.getElementById('res-aim'), r = e.getBoundingClientRect();
      const out = { text: e.textContent, bar: !!e.querySelector('.pg i') && !!e.querySelector('.pv'), fits: r.width > 0 && r.left >= 0 && r.right <= innerWidth, known: G.ACH.some(a => e.textContent.includes(a.name)) };
      const pr = { t: 150, kills: 200, lv: 12, nohit: 20, wpn: 2, chain: 1, link: 1, killsum: 640 };
      const id = (have, p) => { const a = G.nextAim(have, p); return a ? a.id : null; };
      out.pick = id({}, pr);                                   // min1 は済んでいるのと同じ（100%）→ いちばん近い min3（83%）
      out.pick2 = id({ min3: 48 }, pr);                        // min3 を取ったら、次に近い kill1000（64%）
      const all = {}; G.ACH.forEach(a => { all[a.id] = 1; }); out.none = id(all, pr);
      out.zero = id({}, { t: 0, kills: 0, lv: 0, nohit: 0, wpn: 0, chain: 0, link: 0, killsum: 0 });
      return out;
    });
    check('結果画面に、いちばん近い実績が「つぎのねらい」としてバーつきで1つ出る（全部取った・まだ0のときは出ない）',
      /つぎのねらい/.test(aim.text) && aim.bar && aim.fits && aim.known && aim.pick === 'min3' && aim.pick2 === 'kill1000' && aim.none === null && aim.zero === null,
      `${aim.text} / ${aim.pick}→${aim.pick2} 全部=${aim.none} 0=${aim.zero}`);
    await shot(page, '07_result_390');
    await page.click('#b-retry');
    await wait(300);
    const re = await page.evaluate(() => window.__game.state());
    check('「もう1回」ですぐ始まる', re.scene === 'play' && re.t < 2 && re.hp === re.maxHp);
    // リロードしてもベスト記録が残る
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => window.__game);
    const bestText = await page.textContent('#best');
    check('リロードしてもベスト記録が残る', /ベスト/.test(bestText), bestText.trim());
    // 実績：リロード後も残り、タイトルから一覧が見られる。取った実績は2回目には出ない
    const achBtn = await page.textContent('#b-ach');
    const achN = +(achBtn.match(/(\d+) \/ (\d+)/) || [])[1];
    await page.click('#b-ach');
    await wait(300);
    const achList = await page.evaluate(() => ({ got: document.querySelectorAll('#achs li.got').length, all: document.querySelectorAll('#achs li').length, total: window.__game.ACH.length }));
    check('実績がリロード後も残り、タイトルの一覧で見られる', achN >= 3 && (await visible(page, 'ach')) && achList.got === achN && achList.all === achList.total, `${achBtn.trim()} / 一覧 ${achList.got}/${achList.all}`);
    await shot(page, '08_ach_390');
    // 実績一覧の並び（Day 34）：まだのものが上で大きく、取ったものは下に2列で Day つき。全部取ると「ぜんぶ取ったよ」
    const achLay = await page.evaluate(() => {
      const box = document.querySelector('#achs'), uls = [...box.querySelectorAll('ul')];
      const todo = box.querySelector('ul.todo'), gotl = box.querySelector('ul.gotl');
      const cols = gotl ? getComputedStyle(gotl).gridTemplateColumns.split(' ').length : 0;
      const r = gotl && gotl.children.length >= 2 ? [gotl.children[0].getBoundingClientRect(), gotl.children[1].getBoundingClientRect()] : null;
      const res = {
        todoFirst: !!todo && uls[0] === todo && !todo.querySelector('li.got'),
        gotAll: !!gotl && gotl.querySelectorAll('li').length === gotl.querySelectorAll('li.got').length,
        cols, side: !!r && Math.abs(r[0].top - r[1].top) < 2 && r[1].left > r[0].right - 1,
        day: !!gotl && /Day \d+ で取ったよ/.test(gotl.textContent),
        overflow: box.scrollWidth > box.clientWidth + 1,
      };
      // 全部取った状態
      const keep = localStorage.getItem('hs-ach'); const all = {}; window.__game.ACH.forEach(a => { all[a.id] = 1; });
      localStorage.setItem('hs-ach', JSON.stringify(all)); window.__game.renderAch();
      res.allMsg = /ぜんぶ取ったよ/.test(box.textContent) && !box.querySelector('ul.todo') && box.querySelectorAll('li.got').length === window.__game.ACH.length;
      localStorage.setItem('hs-ach', keep); window.__game.renderAch();
      return res;
    });
    check('実績の一覧は、まだのものが上・取ったものは下に2列（取った日の Day つき）、全部取ると「ぜんぶ取ったよ」', achLay.todoFirst && achLay.gotAll && achLay.cols === 2 && achLay.side && achLay.day && !achLay.overflow && achLay.allMsg, JSON.stringify(achLay));
    // まだの実績に進み具合のバー（Day 41）：記録は hs-prog（1回ごとの一番いい値）。前の版の hs-best からも補う。7割からは黄色で「あと少し！」
    const achProg = await page.evaluate(() => {
      const keys = ['hs-ach', 'hs-prog', 'hs-best', 'hs-killsum'], keep = {}; keys.forEach(k => { keep[k] = localStorage.getItem(k); });
      const G = window.__game, box = document.querySelector('#achs'), item = id => { const a = G.ACH.find(x => x.id === id); return [...box.querySelectorAll('ul.todo li')].find(li => li.textContent.includes(a.name)); };
      const bar = li => li && li.querySelector('.pg i') ? { w: parseFloat(li.querySelector('.pg i').style.width), near: li.querySelector('.pg').classList.contains('near'), txt: li.querySelector('.pv').textContent } : null;
      const out = {};
      localStorage.setItem('hs-ach', '{}'); localStorage.removeItem('hs-prog'); localStorage.setItem('hs-killsum', '640');
      localStorage.setItem('hs-best', JSON.stringify({ score: 100, time: 150, level: 12, kills: 200, clear: false, day: 40 }));
      G.renderAch();
      out.k1000 = bar(item('kill1000')); out.min3 = bar(item('min3')); out.lv = bar(item('lv30')); out.clear = bar(item('clear'));
      out.bars = box.querySelectorAll('ul.todo .pg').length; out.overflow = box.scrollWidth > box.clientWidth + 1;
      // 1回遊ぶと hs-prog に一番いい値が残る（前より悪い回では下がらない）
      const run = (t, kills) => ({ t, kills, level: 3, noHit: 0, hitT: 0, weapons: { pulse: 1 }, chainBest: 4, linkBest: 2 });
      G.saveProg(run(95, 320)); const p1 = G.loadProg();
      G.saveProg(run(10, 5)); const p2 = G.loadProg();
      out.p = { t: p1.t, kills: p1.kills, chain: p1.chain, link: p1.link, t2: p2.t, kills2: p2.kills, lv: p2.lv };
      keys.forEach(k => { if (keep[k] == null) localStorage.removeItem(k); else localStorage.setItem(k, keep[k]); });
      G.renderAch();
      return out;
    });
    check('まだの実績に進み具合のバーが出る（合計撃破 640/1000・前の版の記録からも補う・7割から黄色で「あと少し！」）。記録は一番いい回で残る',
      achProg.k1000 && achProg.k1000.w === 64 && /640 \/ 1,000/.test(achProg.k1000.txt) && !achProg.k1000.near &&
      achProg.min3 && achProg.min3.w === 83 && achProg.min3.near && /2:30 \/ 3:00 あと少し！/.test(achProg.min3.txt) &&
      achProg.lv && /Lv12 \/ Lv30/.test(achProg.lv.txt) && achProg.clear === null && achProg.bars >= 8 && !achProg.overflow &&
      achProg.p.t === 150 && achProg.p.kills === 320 && achProg.p.chain === 4 && achProg.p.link === 2 && achProg.p.t2 === 150 && achProg.p.kills2 === 320 && achProg.p.lv === 12,
      JSON.stringify(achProg));
    await page.setViewportSize({ width: 360, height: 740 }); await wait(150);
    await shot(page, '08b_ach_360');
    await page.setViewportSize({ width: 390, height: 844 }); await wait(150);
    await page.click('#b-ach-close');
    const again = await page.evaluate(() => { const g = window.__game; g.start(3, true); g.debug.god(true); g.debug.setTime(301); g.debug.god(false); g.debug.hurt(9999); g.hold(false); return true; });
    await page.waitForFunction(() => window.__game.scene === 'result', null, { timeout: 8000 }).catch(() => {});
    const achAgain = await page.evaluate(() => document.querySelectorAll('#res-ach span').length);
    check('一度取った実績は、もう一度「ゲット」と出ない', again && achAgain === 0, `出た数=${achAgain}`);
    // 結果画面の ★1〜5（Day 32）：タップした数だけ光り、★入りの感想フォームが開く。次の結果画面では消えている
    const rate = await page.evaluate(() => {
      const st = () => [...document.querySelectorAll('#stars button')].map(b => b.classList.contains('on') ? 1 : 0).join('');
      const before = st(); let u = ''; const o = window.open; window.open = x => { u = x; return null; };
      document.querySelector('#stars button[data-n="4"]').click(); window.open = o;
      const r = document.getElementById('res-rate').getBoundingClientRect();
      return { before, after: st(), url: decodeURIComponent(u), msg: document.getElementById('rate-msg').textContent, w: r.width, h: r.height };
    });
    check('結果画面の★をタップすると、その数が光って★入りの感想フォームが開く', rate.before === '00000' && rate.after === '11110' && rate.url.startsWith('https://github.com/tbtb-k/diary/issues/new?') && rate.url.includes('ほしくずサバイバー ★4') && rate.url.includes('★★★★☆（4）') && rate.msg.includes('★4') && rate.w > 200 && rate.h >= 40, `${rate.after} / ${rate.msg}`);
    await wait(250); await shot(page, '07b_rate_390');
    const rate2 = await page.evaluate(() => { const g = window.__game; g.start(3, true); g.debug.hurt(9999); g.hold(false); return true; });
    await page.waitForFunction(() => window.__game.scene === 'result', null, { timeout: 8000 }).catch(() => {});
    const stars2 = await page.evaluate(() => [...document.querySelectorAll('#stars button.on')].length + '/' + document.getElementById('rate-msg').textContent.length);
    check('次の結果画面では★が消えて、また選べる', rate2 && stars2 === '0/0', stars2);
    await wait(450); // 結果画面が出た直後の0.42秒は押せない（Day 56）
    await page.click('#b-home');
    await wait(200);
    const fb = await page.evaluate(() => { let u = ''; const o = window.open; window.open = x => { u = x; return null; }; document.getElementById('b-fb1').click(); window.open = o; return u; });
    check('「感想を送る」で GitHub の感想フォームが開く', fb.startsWith('https://github.com/tbtb-k/diary/issues/new?') && /title=/.test(fb));
    // タイトルの★の声かけ（Day 46）：遊んだあとは出る。結果画面で付けた★を覚えていて、版が変わると「この前は★Nだったね」と聞く
    const tr = async () => page.evaluate(() => {
      const b = document.getElementById('t-rate'), r = b.getBoundingClientRect();
      return { hidden: b.hidden, ask: b.classList.contains('ask'), q: document.getElementById('t-rate-q').textContent,
        st: [...document.querySelectorAll('#t-stars button')].map(x => x.classList.contains('on') ? 1 : 0).join(''), w: r.width, right: r.right, vw: innerWidth };
    });
    const tr1 = await tr();
    check('遊んだあとのタイトルに★の声かけが出て、きょう付けた★（結果画面の★4）が光っている', !tr1.hidden && !tr1.ask && tr1.st === '11110' && tr1.q.includes('★4') && tr1.right <= tr1.vw, `${tr1.st} / ${tr1.q}`);
    await page.evaluate(() => localStorage.setItem('hs-rate', JSON.stringify({ day: 45, n: 3 })));
    await page.reload(); await wait(500);
    const tr2 = await tr();
    await shot(page, '01b_title_rate_390');
    const trTap = await page.evaluate(() => { let u = ''; const o = window.open; window.open = x => { u = x; return null; };
      document.querySelector('#t-stars button[data-n="5"]').click(); window.open = o;
      return { url: decodeURIComponent(u), saved: localStorage.getItem('hs-rate'), msg: document.getElementById('t-rate-msg').textContent }; });
    const tr3 = await tr();
    check('前の版で★を付けていたら「この前（Day 45）は★3だったね」と聞き、タップすると★入りの感想フォームが開いて覚えなおす',
      !tr2.hidden && tr2.ask && tr2.st === '00000' && tr2.q.includes('Day 45') && tr2.q.includes('★3') && tr2.w > 200 && tr2.right <= tr2.vw &&
      trTap.url.includes('ほしくずサバイバー ★5') && trTap.url.includes('★★★★★（5）') && JSON.parse(trTap.saved).n === 5 && trTap.msg.includes('★5') && tr3.st === '11111' && !tr3.ask,
      `${tr2.q} → ${trTap.saved} / ${tr3.st}`);
    await page.evaluate(() => localStorage.removeItem('hs-rate'));
    await page.reload(); await wait(500);
    const tr4 = await tr();
    check('★をまだ付けたことがなければ「この前あそんでみて、どうだった？」', !tr4.hidden && tr4.ask && tr4.st === '00000' && tr4.q.includes('どうだった'), tr4.q);
    await page.setViewportSize({ width: 360, height: 740 }); await wait(150);
    const tr5 = await tr();
    check('360px でも★の声かけがはみ出さない', tr5.right <= tr5.vw && tr5.w > 200, `${Math.round(tr5.right)} / ${tr5.vw}`);
    await shot(page, '01c_title_rate_360');
    await ctx.close();
  };

  // ---- 1b. ボスが出たときの回復（Day 24。ほかのチェックの流れを乱さないよう別のページで） ----
  // ---- 1b. 進化・ほしくず・数字・粒（Day 52 で phone から分けた。前後の場面とつながりがないので、別ページで同時に走らせる） ----
  const evoGems = async () => {
    const { ctx, page } = await open({ width: 390, height: 844 }, { mobile: true, tag: 'evoGems', seenHow: true });
    await page.evaluate(() => { window.__game.start(5, false); window.__game.debug.god(true); });
    await wait(300);
    // 進化の手がかり（Day 22）：カードに「あと何で進化するか」、選ぶと進化するカードは黄色く光る
    const eh = await page.evaluate(() => {
      const d = window.__game.debug, g = window.__game.world(); d.god(true);
      d.give('pulse', 5); d.give('cool', 0);
      const a = d.openLevel(['pulse', 'cool', 'armor']);
      d.give('cool', 1);
      const b = d.openLevel(['pulse', 'power', 'armor']);
      d.give('pulse', 6); d.give('cool', 0);
      const c = d.openLevel(['cool', 'power', 'armor']);
      return { a, b, c };
    });
    await wait(500);
    await shot(page, '04d_evohint_390');
    const ehBox = await page.evaluate(() => { const r = document.querySelector('#choices .choice.evo-now'), e = r && r.querySelector('.evo'); if (!e) return null; const rb = r.getBoundingClientRect(), re = e.getBoundingClientRect(); return { ok: re.right <= rb.right + 0.5 && re.bottom <= rb.bottom + 0.5 && rb.right <= innerWidth }; });
    await page.click('#choices .choice:nth-child(3)'); await wait(200);
    check('カードに進化の手がかりが出て、選ぶと進化するカードは光る',
      /冷却ユニット/.test(eh.a[0].t) && !eh.a[0].now && /進化に必要/.test(eh.a[1].t) && !eh.a[1].now && eh.a[2].t === '' &&
      /これで/.test(eh.b[0].t) && eh.b[0].now && !eh.b[1].now && eh.c[0].now && /パルスストーム/.test(eh.c[0].t) &&
      ehBox && ehBox.ok && (await page.evaluate(() => window.__game.scene)) === 'play',
      `${eh.a[0].t} / ${eh.a[1].t} / ${eh.b[0].t} / ${eh.c[0].t}`);
    await page.evaluate(() => { const d = window.__game.debug; d.give('cool', 0); d.give('pulse', 1); });
    // 進化：パルスLv6＋冷却ユニットで「パルスストーム」
    const ev0 = await page.evaluate(() => { const d = window.__game.debug; d.god(true); d.give('pulse', 6); return window.__game.state().evolved; });
    const ev1 = await page.evaluate(() => { const d = window.__game.debug; d.give('cool', 1); return window.__game.state().evolved; });
    check('パルスLv6＋冷却ユニットで進化する（冷却なしでは進化しない）', ev0 === false && ev1 === true);
    // 出したての敵は射程（380）の外にいるので、自機の近くに置いてから数える（Day 11：待ち時間しだいでNGになることがあった）
    await page.evaluate(() => { const d = window.__game.debug, g = window.__game.world(); d.spawn('drifter', 3); g.enemies.filter(e => !e.dead).slice(-3).forEach((e, i) => { e.x = g.player.x + 160 + i * 20; e.y = g.player.y - 60; }); });
    let eb = 0;
    for (let i = 0; i < 12 && eb < 4; i++) { await wait(150); eb = await page.evaluate(() => window.__game.world().bullets.filter(b => b.evo).length); }
    check('進化後は金色の弾が出る', eb >= 4);
    await page.evaluate(() => { const g = window.__game.world(); g.enemies.forEach(e => { e.dead = true; }); });
    // 進化：オービットLv6＋推進エンジンで「ギャラクシー」（Day 15）。玉が4→6個、輪の上の敵に当たる
    const oe = await page.evaluate(() => {
      const d = window.__game.debug, g = window.__game.world();
      const th = g.passives.thrust || 0; d.give('thrust', 0); d.give('orbit', 6); const s0 = window.__game.state();
      // 前の場面で推進エンジンを選んでいることがあるので、いったん0にしてから確かめる
      d.give('thrust', Math.max(1, th)); const s1 = window.__game.state();
      return { e0: s0.orbEvolved, n0: s0.orbs, e1: s1.orbEvolved, n1: s1.orbs, other: s1.evolved };
    });
    check('オービットLv6＋推進エンジンで進化する（推進なしでは進化しない）', oe.e0 === false && oe.e1 === true && oe.n0 === 4 && oe.n1 === 6 && oe.other === true, `玉 ${oe.n0} → ${oe.n1}`);
    // 輪の上に硬い敵を置き、進化した玉が当たるかを数える（他の武器で倒れないよう、HPを大きくする）
    await page.evaluate(() => { const d = window.__game.debug, g = window.__game.world(); d.spawn('brute', 1); const e = g.enemies[g.enemies.length - 1]; e.hp = e.maxHp = 1e6; e.x = g.player.x + orbitShape(6).R; e.y = g.player.y; e.speed = 0; e.kx = e.ky = 0; window.__orbE = e; });
    await wait(700);
    await shot(page, '04c_galaxy_390');
    const oh = await page.evaluate(() => { const e = window.__orbE; const hit = e.hp < e.maxHp; e.dead = true; return hit; });
    check('進化したオービットの玉が、広がった輪の上の敵に当たる', oh);
    // 進化：ノヴァLv6＋出力アップで「スーパーノヴァ」（Day 29）。輪が1.15倍に広がり、0.3秒あとに1.3倍の金色の輪がもう一度広がる
    const ne0 = await page.evaluate(() => {
      const d = window.__game.debug, g = window.__game.world();
      window.__keepW = Object.assign({}, g.weapons); window.__keepPow = g.passives.power || 0;
      d.give('power', 0); d.give('nova', 6); const s0 = window.__game.state();
      d.give('power', Math.max(1, window.__keepPow)); const s1 = window.__game.state();
      // ほかの武器を止めて、ノヴァだけで当たるかを数える。1つ目の輪の外・2つ目の輪の内がわに動かない硬い敵を置く
      ['pulse', 'orbit', 'chain'].forEach(w => { delete g.weapons[w]; });
      g.enemies.forEach(e => { e.dead = true; });
      d.spawn('brute', 1); const e = g.enemies[g.enemies.length - 1];
      e.hp = e.maxHp = 1e6; e.x = g.player.x + s1.novaR + e.r + 12; e.y = g.player.y; e.spd = 0; e.speed = 0; e.kb = 0; e.kx = e.ky = 0; window.__novaE = e;
      g.novaEcho = null; g.wt.nova = 0.05; window.__echo0 = g.novaEchoes || 0;
      return { e0: s0.novaEvolved, r0: s0.novaR, e1: s1.novaEvolved, r1: s1.novaR, other: s1.evolved && s1.orbEvolved };
    });
    check('ノヴァLv6＋出力アップで進化する（出力なしでは進化しない）・輪が広がる', ne0.e0 === false && ne0.e1 === true && ne0.r1 > ne0.r0 && ne0.other === true, `輪 ${ne0.r0} → ${ne0.r1}`);
    let ne1 = { echoes: 0, hit: false };
    for (let i = 0; i < 10 && !(ne1.echoes > 0 && ne1.hit); i++) {
      await wait(120);
      ne1 = await page.evaluate(() => { const g = window.__game.world(), e = window.__novaE; e.x = g.player.x + window.__game.state().novaR + e.r + 12; e.y = g.player.y; return { echoes: (g.novaEchoes || 0) - window.__echo0, hit: e.hp < e.maxHp }; });
      if (i === 2) await shot(page, '04g_supernova_390');
    }
    check('スーパーノヴァの2つ目の金色の輪が、1つ目の輪の外の敵に当たる', ne1.echoes >= 1 && ne1.hit, `2つ目の輪 ${ne1.echoes}回`);
    // 武器は持っていた形に正確に戻す（give(w, 0) だと持ち物に0の武器が残り、実績「ぜんぶのせ」が取れてしまう）
    await page.evaluate(() => { const g = window.__game.world(); window.__novaE.dead = true; g.weapons = Object.assign({}, window.__keepW); window.__game.debug.give('power', window.__keepPow); g.novaEcho = null; });
    // 進化：スパークLv6＋引力フィールドで「ギガボルト」（Day 36）。跳ぶ距離 125→165、3本目の金色の雷はザコ専用（ボスに落ちず、ボスへも跳ねない）
    const se0 = await page.evaluate(() => {
      const d = window.__game.debug, g = window.__game.world();
      window.__keepW = Object.assign({}, g.weapons); window.__keepMag = g.passives.magnet || 0;
      // 雷のテストの間はレベルアップ画面を出さない（止まると雷が落ちない）
      window.__keepXp = [g.xp, g.xpNeed, g.pendingLevels]; g.xpNeed = 1e9;
      d.give('magnet', 0); d.give('chain', 6); const s0 = window.__game.state();
      d.give('magnet', Math.max(1, window.__keepMag)); const s1 = window.__game.state();
      return { e0: s0.sparkEvolved, e1: s1.sparkEvolved, scene: window.__game.scene };
    });
    check('スパークLv6＋引力フィールドで進化する（引力なしでは進化しない）', se0.e0 === false && se0.e1 === true, `場面=${se0.scene}`);
    // ほかの武器を止め、動かない硬い敵を4体（雷の届く 290px の中、左右に 150px 間隔）置いて、3本の雷が全部に届き、金色の3本目も落ちるかを数える
    const sh = await page.evaluate(() => {
      const d = window.__game.debug, g = window.__game.world();
      ['pulse', 'orbit', 'nova'].forEach(w => { delete g.weapons[w]; });
      g.enemies.forEach(e => { e.dead = true; });
      const es = [];
      for (let i = 0; i < 4; i++) { d.spawn('brute', 1); const e = g.enemies[g.enemies.length - 1]; e.hp = e.maxHp = 1e6; e.x = g.player.x + (i % 2 ? -1 : 1) * (60 + (i >> 1) * 150); e.y = g.player.y - 40; e.spd = 0; e.speed = 0; e.kb = 0; e.kx = e.ky = 0; es.push(e); }
      window.__sparkE = es; window.__giga0 = g.gigaBolts || 0; g.wt.chain = 0.05;
      return true;
    });
    let gb = { all: false, giga: 0 };
    for (let i = 0; i < 10 && !(gb.all && gb.giga > 0); i++) {
      await wait(120);
      gb = await page.evaluate(() => { const g = window.__game.world(); window.__sparkE.forEach((e, i) => { e.x = g.player.x + (i % 2 ? -1 : 1) * (60 + (i >> 1) * 150); e.y = g.player.y - 40; }); return { all: window.__sparkE.every(e => e.hp < e.maxHp), giga: (g.gigaBolts || 0) - window.__giga0 }; });
      if (i === 0) await shot(page, '04j_gigabolt_390');
    }
    check('ギガボルトは雷が3本になり、金色の3本目の雷も落ちる（まわりの4体ぜんぶに当たる）', gb.all && gb.giga >= 1, `金色の雷 ${gb.giga}本`);
    // 3本目の金色の雷はボスに落ちない：近くにボス（の形の動かない敵）しかいないとき、雷は落ちても金色の雷は0本
    await page.evaluate(() => {
      const d = window.__game.debug, g = window.__game.world();
      window.__sparkE.forEach(e => { e.dead = true; }); g.enemies.forEach(e => { e.dead = true; });
      d.spawn('brute', 1); const e = g.enemies[g.enemies.length - 1];
      Object.assign(e, { type: 'boss', hp: 1e6, maxHp: 1e6, x: g.player.x + 80, y: g.player.y - 40, spd: 0, speed: 0, kb: 0, kx: 0, ky: 0, mode: 'chase', ringCd: 99, chargeCd: 99, born: g.t, weak: false, rot: 0, spin: 0 });
      window.__fakeBoss = e; window.__giga0 = g.gigaBolts || 0; g.wt.chain = 0.05;
    });
    let sb = { hit: false, giga: 0 };
    for (let i = 0; i < 8; i++) {
      await wait(150);
      sb = await page.evaluate(() => { const g = window.__game.world(), b = window.__fakeBoss; g.enemies.forEach(o => { if (o !== b) o.dead = true; }); b.x = g.player.x + 80; b.y = g.player.y - 40; return { hit: b.hp < b.maxHp, giga: (g.gigaBolts || 0) - window.__giga0 }; });
    }
    check('ギガボルトの金色の3本目の雷は、ボスには落ちない（ふつうの雷は落ちる）', sb.hit && sb.giga === 0, `金色の雷 ${sb.giga}本`);
    await page.evaluate(() => { window.__fakeBoss.dead = true; });
    await page.evaluate(() => { const g = window.__game.world(); g.weapons = Object.assign({}, window.__keepW); window.__game.debug.give('magnet', window.__keepMag); [g.xp, g.xpNeed, g.pendingLevels] = window.__keepXp; });
    // ほしくずをひろう範囲（Day 11：72→80）
    // 前の場面で引力フィールドを選んでいることがあるので、いったん0にしてから確かめる（Day 18）
    const mr = await page.evaluate(() => { const g = window.__game.world(), m = g.passives.magnet || 0; window.__game.debug.give('magnet', 0); const r = g.st.magnetR; window.__game.debug.give('magnet', m); return r; });
    check('ほしくずをひろう範囲が 80 ある（引力フィールドなし）', Math.abs(mr - 80) < 0.01, `magnetR=${mr}`);
    // ほしくずの音階と光の尾（Day 16）：つづけて拾うほど音が上がり（2オクターブで頭打ち）、10個ごとにキラッ、吸い寄せ中は尾が出る
    const gs = await page.evaluate(() => {
      const d = window.__game.debug, g = window.__game.world();
      const f = []; for (let c = 1; c <= 14; c++) f.push(d.gemFreq(c));
      const up = f.slice(0, 11).every((v, i) => i === 0 || v > f[i - 1]), cap = f[10] === f[13], oct2 = Math.abs(f[10] / f[0] - 4) < 0.01;
      g.gemCombo = 0; g.gemComboT = 0; const ch0 = g.gemChains;
      for (let i = 0; i < 20; i++) d.addXp(0);
      const chains = g.gemChains - ch0;
      g.gems.length = 0; // 経験値0のほしくずで尾だけ確かめる（レベルアップ画面を出さない）
      for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, r = 50 + (i % 4) * 7; g.gems.push({ x: g.player.x + Math.cos(a) * r, y: g.player.y + Math.sin(a) * r, v: 0, mag: false, ms: 0, dead: false }); }
      return { up, cap, oct2, chains, lo: Math.round(f[0]), hi: Math.round(f[10]) };
    });
    await wait(60);
    const trails = await page.evaluate(() => window.__game.debug.trails());
    await shot(page, '04d_gemtrail_390');
    check('ほしくずをつづけて拾うと音が上がり、10個ごとにキラッ、吸い寄せ中は光の尾が出る', gs.up && gs.cap && gs.oct2 && gs.chains === 2 && trails >= 10, `${gs.lo}Hz→${gs.hi}Hz 頭打ち=${gs.cap} キラッ=${gs.chains}回 尾=${trails}本`);
    // ほしくずの一気吸いの和音（Day 37）：ゆっくり拾うと1つずつの音、0.12秒以内に6個以上つづけて拾うと和音（0.22秒に1回まで）。マグネットで吸っても鳴る
    const gch = await page.evaluate(() => {
      const d = window.__game.debug, g = window.__game.world(), t0 = g.t, c0 = g.gemChords;
      g.gemWin = 0; g.gemWinAt = -1; g.gemChordAt = -1;
      for (let i = 0; i < 10; i++) { g.t += 0.2; d.addXp(0); }
      const slow = g.gemChords - c0;
      g.t += 1; const c1 = g.gemChords, w5 = [];
      for (let i = 0; i < 5; i++) { g.t += 0.01; d.addXp(0); } w5.push(g.gemChords - c1);
      d.addXp(0); const at6 = g.gemChords - c1;
      for (let i = 0; i < 34; i++) { g.t += 0.01; d.addXp(0); }
      const fast = g.gemChords - c1;
      g.t = t0; g.gemCombo = 0; g.gemComboT = 0; g.gemWin = 0; g.gemWinAt = -1; g.gemChordAt = -1;
      g.gems.length = 0; const c2 = g.gemChords;
      for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2, r = 70 + (i % 5) * 6; g.gems.push({ x: g.player.x + Math.cos(a) * r, y: g.player.y + Math.sin(a) * r, v: 0, mag: true, ms: 0, dead: false }); }
      return { slow, before6: w5[0], at6, fast, c2 };
    });
    await wait(500);
    const gchMag = await page.evaluate((c2) => window.__game.state().gemChords - c2, gch.c2);
    check('ほしくずを一気に吸うと和音が鳴る（ゆっくり拾うと鳴らない・6個目から・0.22秒に1回まで・マグネットでも鳴る）', gch.slow === 0 && gch.before6 === 0 && gch.at6 === 1 && gch.fast === 2 && gchMag >= 1, `ゆっくり=${gch.slow} 5個=${gch.before6} 6個=${gch.at6} 0.39秒で${gch.fast}回 吸い寄せ=${gchMag}回`);
    // 一気吸いのしめ（Day 44）：0.12秒以内につづけて20個以上拾い、途切れたら1回だけ「ほしくず ×N！」と大きな輪。19個・ゆっくりでは出ない。40個以上は金色
    const gulpRun = (n, gap) => page.evaluate(({ n, gap }) => {
      const g = window.__game.world(), d = window.__game.debug;
      g.gems.length = 0; g.gemWin = 0; g.gemWinAt = -1;
      const u0 = g.gulps;
      for (let i = 0; i < n; i++) { g.t += gap; d.addXp(0); }
      return { u0, mid: g.gulps - u0 };
    }, { n, gap });
    const gulpRead = (u0) => page.evaluate((u0) => { const g = window.__game.world(), L = window.__game.debug.gulpLabel(); return { n: g.gulps - u0, best: g.gulpBest, text: L ? L.text : null, color: L ? L.color : null }; }, u0);
    const gu19 = await gulpRun(19, 0.01); await wait(350); const r19 = await gulpRead(gu19.u0);
    const guSlow = await gulpRun(30, 0.2); await wait(350); const rSlow = await gulpRead(guSlow.u0);
    const gu25 = await gulpRun(25, 0.01); await wait(350); const r25 = await gulpRead(gu25.u0);
    await wait(400);
    const gu45 = await gulpRun(45, 0.01); await page.waitForFunction((u0) => window.__game.world().gulps > u0, gu45.u0, { timeout: 2000 }).catch(() => {}); await wait(80); const r45 = await gulpRead(gu45.u0);
    await shot(page, '04l_gulp_gold_390');
    await wait(600);
    const r45b = await gulpRead(gu45.u0);
    check('ほしくずを20個以上一気に吸いきると、しめに「ほしくず ×N！」が1回だけ出る（19個・ゆっくりでは出ない、40個以上は金色）（Day 44）',
      r19.n === 0 && rSlow.n === 0 && gu25.mid === 0 && r25.n === 1 && r25.text === 'ほしくず ×25！' && r25.color === '#3ef2ff' && r45.n === 1 && r45.text === 'ほしくず ×45！' && r45.color === '#ffd84a' && r45b.n === 1 && r45.best >= 45,
      JSON.stringify({ r19, rSlow, mid25: gu25.mid, r25, r45, after: r45b.n }));
    // ほしくずのコンボ数（Day 23）：4個までは出ず、5個つづけると自機の近くに「×5」、拾わずにいると消える
    const comboAt = (n) => page.evaluate((n) => { const g = window.__game.world(); g.gems.length = 0; g.gemCombo = n - 1; g.gemComboT = 0.6; window.__game.debug.addXp(0); }, n);
    await comboAt(4); await wait(60); await drawn(page); const cb4 = (await page.evaluate(() => window.__game.state())).comboShown;
    await comboAt(5); await wait(60); await drawn(page); const cb5 = (await page.evaluate(() => window.__game.state())).comboShown;
    await comboAt(20); await wait(40); await drawn(page); const cb20 = (await page.evaluate(() => window.__game.state())).comboShown;
    await shot(page, '04e_gemcombo_390');
    await wait(900); const cbOff = await page.evaluate(() => { const s = window.__game.state(); return { shown: s.comboShown, combo: s.gemCombo }; });
    check('ほしくずを5個つづけて拾うと「×5」が出て、拾わずにいると消える（4個までは出ない）', cb4 === 0 && cb5 === 5 && cb20 === 20 && cbOff.shown === 0 && cbOff.combo === 0, `4個=${cb4} 5個=${cb5} 20個=${cb20} 0.9秒後=${cbOff.shown}`);
    // コンボの自己ベスト（Day 30）：これまでの最高（ここでは25）に並んでも出ず、超えた瞬間に「BEST!」。最大コンボはそのプレイで覚える
    await page.evaluate(() => { const g = window.__game.world(); g.comboPrev = 25; g.comboBeatAt = -1; });
    await comboAt(25); await wait(60); await drawn(page); const bb25 = await page.evaluate(() => { const s = window.__game.state(); return { shown: s.comboShown, best: s.comboBestShown }; });
    await comboAt(26); await wait(60); await drawn(page); const bb26 = await page.evaluate(() => { const s = window.__game.state(); return { shown: s.comboShown, best: s.comboBestShown, max: s.comboBest }; });
    await shot(page, '04h_combobest_390');
    await wait(900); const bbOff = (await page.evaluate(() => window.__game.state())).comboBestShown;
    check('コンボがこれまでの最高を超えた瞬間に「BEST!」が出る（並んだだけでは出ない）', bb25.shown === 25 && !bb25.best && bb26.shown === 26 && bb26.best && bb26.max >= 26 && !bbOff, `25個=${bb25.best} 26個=${bb26.best} 最大=${bb26.max} 消えた後=${bbOff}`);
    // ダメージ数字の段（Day 25）：小さいダメージは白11px、15以上はうす黄色13px、30以上は黄色16px。自機が受けるダメージ（ピンク）は変わらない
    const nt = await page.evaluate(() => {
      const d = window.__game.debug; d.god(false); d.fxArrays()[1].length = 0;
      d.hurt(5); const own = d.fxArrays()[1][d.fxArrays()[1].length - 1];
      d.god(true);
      const lo = d.hitOne(8), mid = d.hitOne(20), hi = d.hitOne(45);
      const pick = n => n ? { c: n.color, sz: n.sz, t: n.tier } : null;
      return { lo: pick(lo), mid: pick(mid), hi: pick(hi), own: own ? { c: own.color, t: own.tier, text: own.text } : null };
    });
    await wait(50); await shot(page, '04f_dmgnum_390');
    await page.evaluate(() => { const d = window.__game.debug, g = window.__game.world(); d.god(false); g.player.hp = g.player.maxHp; g.enemies.forEach(e => { if (e.hp > 1e5) e.dead = true; }); });
    check('ダメージの数字が威力で3段に変わる（大きいほど黄色く大きい。自機のダメージはピンクのまま）',
      nt.lo && nt.mid && nt.hi && nt.own && nt.lo.c === '#ffffff' && nt.mid.c === '#fff0a0' && nt.hi.c === '#ffd84a' && nt.lo.sz < nt.mid.sz && nt.mid.sz < nt.hi.sz && nt.own.c === '#ff4fb0' && !nt.own.t,
      JSON.stringify(nt));
    // ダメージの数字は画面の端で切れない（Day 28：字の幅の半分だけ内がわに寄せる）
    const ne = await page.evaluate(() => window.__game.debug.edgeNums());
    await wait(60); await drawn(page);
    const no = await page.evaluate(() => window.__game.state().numOut);
    await shot(page, '04f_edgenum_390');
    check('ダメージの数字は画面の左右の端で切れない（端ぎりぎり・画面の外の敵でも内がわに寄る）', ne === 3 && no <= 0.5, `数字 ${ne} 個／はみ出し ${no}px`);
    await page.evaluate(() => window.__game.debug.stepFx(1.5));
    // 粒の上限と後かたづけ（Day 14：画質が下がると上限も下がる／配列を作り直さない）
    const fx = await page.evaluate(() => {
      const d = window.__game.debug, before = d.fxArrays();
      const full = d.burst(2000), cap1 = window.__game.state().partMax;
      d.setQuality(0.5); d.stepFx(1.5);
      const low = d.burst(2000), cap2 = window.__game.state().partMax;
      const left = d.stepFx(1.5);
      d.setQuality(1);
      const same = d.fxArrays().every((a, i) => a === before[i]);
      return { full, cap1, low, cap2, left, same };
    });
    check('光の粒は上限を超えず、画質が下がると上限も下がり、時間で消える', fx.full <= fx.cap1 && fx.cap1 === 700 && fx.low <= fx.cap2 && fx.cap2 === 350 && fx.left < 20 && fx.same, `上限 ${fx.full}/${fx.cap1} → ${fx.low}/${fx.cap2}、1.5秒後 ${fx.left}、配列そのまま=${fx.same}`);
    // 粒は色と明るさごとにまとめて塗る（Day 21：700粒でも塗る回数はひとけた〜数十回）
    await page.evaluate(() => window.__game.debug.burst(2000));
    await wait(80);
    const pb = await page.evaluate(() => { const s = window.__game.state(); return { parts: s.parts, calls: s.partCalls }; });
    await shot(page, '04e_parts_390');
    check('光の粒は色と明るさごとにまとめて塗られる（たくさんあっても塗る回数が少ない）', pb.parts >= 400 && pb.calls >= 1 && pb.calls <= 40, `粒 ${pb.parts} 個 → 塗った回数 ${pb.calls}`);
    await page.evaluate(() => window.__game.debug.stepFx(1.5));
    await ctx.close();
  };

  // ---- 1c. 装甲（Day 52）：1段ごとに受けるダメージが8%へり、へらした瞬間に六角の盾が光る（装甲なしでは光らない） ----
  const armor = async () => {
    const { ctx, page } = await open({ width: 390, height: 844 }, { mobile: true, tag: 'armor', seenHow: true });
    const am = await page.evaluate(() => {
      const G = window.__game, d = G.debug; G.start(5, true);
      const lost = lv => { d.give('armor', lv); const p = G.world().player; p.hp = p.maxHp; d.hurt(20); return +(p.maxHp - p.hp).toFixed(2); };
      const r = { l0: lost(0), l1: lost(1), l5: lost(5) };
      d.give('armor', 5); const p = G.world().player; r.max = p.maxHp; p.hp = 10; d.hurt(16); r.live = !G.world().over; d.hurt(9); r.dead = G.world().over; // 16→9.6 で生き残り、次で倒れる
      return r;
    });
    check('装甲は1段ごとに受けるダメージを8%へらす（5段で40%。最大HP+20 もそのまま）（Day 52）', am.l0 === 20 && am.l1 === 18.4 && am.l5 === 12 && am.max === 200 && am.live && am.dead, JSON.stringify(am));
    const shield = async lv => {
      await page.evaluate(lv => { const G = window.__game; G.start(5, false); G.debug.setTime(20); G.debug.give('armor', lv); G.debug.hurt(5); }, lv);
      const on = await page.waitForFunction(() => window.__game.state().guardShown, null, { timeout: 250, polling: 'raf' }).then(() => true, () => false);
      return on;
    };
    const s0 = await shield(0), s3 = await shield(3);
    await page.evaluate(() => { const g = window.__game.world(); window.__game.hold(true); g.t = g.hitT + 0.1; g.player.inv = 0; }); await wait(80); await drawn(page);
    await shot(page, '04m_armor_390');
    await page.evaluate(() => { const g = window.__game.world(); g.t = g.hitT + 0.5; }); await wait(80); await drawn(page);
    const off = !(await page.evaluate(() => window.__game.state().guardShown));
    check('装甲がダメージをへらすと六角の盾が光って消える（装甲なしでは光らない）（Day 52）', !s0 && s3 && off, `装甲0=${s0} 装甲3=${s3} 0.5秒後に消える=${off}`);
    await ctx.close();
    // せまい画面（360px）でも、装甲のカードの説明がはみ出さない
    const n = await open({ width: 360, height: 640 }, { mobile: true, tag: 'armor360', seenHow: true });
    await n.page.evaluate(() => { window.__game.start(5, false); window.__game.debug.openLevel(['armor', 'regen', 'pulse']); }); await wait(500);
    const card = await n.page.evaluate(() => { const c = document.querySelector('#choices .choice'), t = c.querySelector('.ds'), a = c.getBoundingClientRect(), b = t.getBoundingClientRect(); return { text: t.textContent, ok: b.right <= a.right && b.bottom <= a.bottom && a.right <= innerWidth }; });
    await shot(n.page, '04n_armor_card_360');
    check('360px でも装甲のカードに「8%へる」が出て、はみ出さない（Day 52）', /8%へる/.test(card.text) && card.ok, card.text);
    await n.ctx.close();
  };

  // ---- オービット（Day 59 で底上げ）：玉の当たる大きさ・強さ・回る速さが、決めた数字どおりか ----
  const orbit = async () => {
    const { ctx, page } = await open({ width: 390, height: 844 }, { mobile: true, tag: 'orbit', seenHow: true });
    const r = await page.evaluate(() => {
      const G = window.__game, out = {};
      // 玉のすぐ外がわに動かない敵を置いて1コマ進める。gap：玉のふちと敵のふちの間（マイナスなら重なっている）
      const touch = (lv, gap) => {
        G.start(5, true); G.debug.god(true); const g = G.world(); g.weapons = { orbit: lv }; g.spawnAcc = -999; g.enemies.length = 0; g.wt.orbitAng = -orbitShape(lv).spin / 60; // 1コマ後に、1つ目の玉がちょうど真右に来る
        G.debug.spawn('brute', 1); const e = g.enemies[0]; Object.assign(e, { x: g.player.x + orbitShape(lv).R + 12 + e.r + gap, y: g.player.y, spd: 0, hp: 1e5, maxHp: 1e5 });
        G.sim(1 / 60, () => [0, 0]); return Math.round((1e5 - e.hp) * 10) / 10;
      };
      out.near = touch(1, -2); out.far = touch(1, 2); out.lv3 = touch(3, -2);
      // Lv1の玉が1秒で回る角度と、同じ敵に当たりつづけたときの1秒あたりの回数
      G.start(5, true); G.debug.god(true); const g = G.world(); g.weapons = { orbit: 1 }; g.spawnAcc = -999; g.enemies.length = 0; const a0 = g.wt.orbitAng; G.sim(1, () => [0, 0]); out.turn = Math.round((g.wt.orbitAng - a0) * 100) / 100;
      out.R = [1, 4].map(L => Math.round(orbitShape(L).R)); return out;
    });
    check('オービットの玉は、見た目の大きさのぶん敵に当たる（少しはなれていれば当たらない）。Lv3で強くなり、輪はLv4で広がる（Day 59）',
      r.near >= 6.7 && r.near <= 8.3 && r.far === 0 && r.lv3 > r.near * 1.05 && r.lv3 <= 11.2 && r.turn === 3 && r.R.join() === '60,78', JSON.stringify(r));
    // 画面：Lv1・Lv4・進化後。玉のうしろに光の尾
    for (const [name, lv, thrust] of [['26_orbit_lv1_390', 1, 0], ['26_orbit_lv4_390', 4, 0], ['26_orbit_evo_390', 6, 1]]) {
      await page.evaluate(([lv, thrust]) => { const G = window.__game; G.start(7, false); G.debug.god(true); G.debug.setTime(100); const g = G.world(); g.xpNeed = 1e9; g.weapons = { orbit: lv }; if (thrust) G.debug.give('thrust', 1); G.debug.spawn('drifter', 26); g.enemies.forEach((e, i) => { const a = i * 2.4, R = 70 + i * 6; e.x = Math.cos(a) * R; e.y = Math.sin(a) * R; e.hp = e.maxHp = 60; }); }, [lv, thrust]);
      await wait(900); await page.evaluate(() => window.__game.hold(true)); await drawn(page); await shot(page, name);
    }
    await ctx.close();
  };

  // ---- レーザー（Day 57）：進む向きと後ろをつらぬく光線。武器は1回に4つまで ----
  const laser = async () => {
    const { ctx, page } = await open({ width: 390, height: 844 }, { mobile: true, tag: 'laser', seenHow: true });
    // 右向きで1回撃つ。敵を [前100, 前250, 後ろ200, 横120, 遠い前400] に置いて、だれに当たったかを見る
    const hit = await page.evaluate(() => {
      const G = window.__game, at = [[100, 0], [250, 0], [-200, 0], [0, 120], [400, 0]];
      const fire = lv => {
        G.start(5, true); G.debug.god(true); const g = G.world(); g.weapons = { laser: lv }; g.spawnAcc = -999; g.enemies.length = 0; g.player.face = 0; g.wt.laser = 0;
        G.debug.spawn('brute', at.length); at.forEach(([x, y], i) => Object.assign(g.enemies[i], { x, y, spd: 0, hp: 1e5, maxHp: 1e5 }));
        G.sim(1 / 60, () => [0, 0]); const s = G.state();
        return { hit: g.enemies.map(e => e.hp < 1e5 ? 1 : 0).join(''), dmg: Math.round((1e5 - g.enemies[0].hp) * 10) / 10, shots: s.laserShots, best: s.laserBest };
      };
      return { l1: fire(1), l5: fire(5), l6: fire(6) };
    });
    check('レーザーは進む向きと後ろの敵を、何体でもつらぬく（横と遠くには当たらない）。Lv5から左右にも出る（Day 57）',
      hit.l1.hit === '11100' && hit.l1.shots === 1 && hit.l1.best === 3 && hit.l5.hit === '11110' && hit.l6.hit === '11110' && hit.l6.dmg > hit.l1.dmg * 1.4, JSON.stringify(hit));
    const boss = await page.evaluate(() => {
      const G = window.__game, D = {};
      for (const [k, deg] of [['near', 25], ['off', 80]]) {
        G.start(5, true); G.debug.god(true); G.debug.setTime(299.99); G.sim(0.05, () => [0, 0]); const g = G.world(), b = g.boss, a = deg * Math.PI / 180;
        g.weapons = { laser: 1 }; g.spawnAcc = -999; g.enemies.length = 0; g.enemies.push(b); b.x = g.player.x + Math.cos(a) * 220; b.y = g.player.y + Math.sin(a) * 220; b.kx = b.ky = 0; g.player.face = 0; g.wt.laser = 0;
        const h = b.hp; G.sim(1 / 60, () => [0, 0]); D[k] = Math.round(h - b.hp);
      }
      return D;
    });
    check('ボスが近いときだけ、レーザーがボスの向きへ少し寄って当たる（大きくずれていれば当たらない）（Day 57）', boss.near > 5 && boss.off === 0, JSON.stringify(boss));
    // 画面：撃つ少し前に細い予告の線、撃った瞬間に光線
    const scene = async (lv, name) => {
      await page.evaluate(lv => { const G = window.__game; G.start(7, false); G.debug.god(true); G.debug.setTime(150); const g = G.world(); g.xpNeed = 1e9; g.weapons = { laser: lv }; g.player.face = -0.6; g.wt.laser = 0.5; G.debug.spawn('drifter', 40); g.enemies.forEach((e, i) => { const a = i * 2.4, R = 70 + i * 6; e.x = Math.cos(a) * R; e.y = Math.sin(a) * R; e.hp = e.maxHp = 60; }); }, lv);
      const aim = await page.waitForFunction(() => window.__game.state().laserAim, null, { timeout: 3000, polling: 'raf' }).then(() => true, () => false);
      const beam = await page.waitForFunction(() => window.__game.state().laserDrawn > 0 && (window.__game.hold(true), true), null, { timeout: 3000, polling: 'raf' }).then(() => true, () => false);
      await page.evaluate(() => { const f = window.__game.debug.fxArrays()[5]; if (f[0]) f[0].life = 0.24; }); await shot(page, name);
      return { aim, beam };
    };
    const s1 = await scene(1, '25_laser_lv1_390'), s6 = await scene(6, '25_laser_lv6_390');
    check('レーザーは、細い予告の線のあとに太い光線が画面に出る（スクリーンショット 25_laser）（Day 57）', s1.aim && s1.beam && s6.aim && s6.beam, JSON.stringify({ s1, s6 }));
    // 武器は4つまで：4つ持っていたら5つ目は出ない。はじめの3択には、まだ持っていない武器がどれも出る
    const roll = await page.evaluate(() => {
      const G = window.__game, seen = w => { const c = {}; G.start(11, true); G.debug.god(true); for (let i = 0; i < 400; i++) { const g = G.world(); g.weapons = Object.assign({}, w); g.passives = {}; g.enemies.length = 0; g.gems.length = 0; g.pendingLevels = 1; G.sim(1 / 60, () => [0, 0], ids => { ids.forEach(id => { c[id] = (c[id] || 0) + 1; }); return 0; }); } return c; };
      const W = Object.keys(G.UPG).filter(id => G.UPG[id].kind === 'w'), one = seen({ pulse: 1 }), full = seen({ pulse: 1, orbit: 1, nova: 1, laser: 1 });
      return { kinds: W.length, one: W.map(id => one[id] || 0), full: W.map(id => full[id] || 0), chain: full.chain || 0 };
    });
    check('武器は1回に4つまで（4つ持ったら5つ目は出ない）。はじめはどの武器も3択に出る（Day 57）', roll.kinds === 5 && roll.one.every(n => n > 20) && roll.chain === 0 && roll.full.filter(n => n > 0).length === 4, JSON.stringify(roll));
    await ctx.close();
    const n = await open({ width: 360, height: 640 }, { mobile: true, tag: 'laser360', seenHow: true });
    const cards = await n.page.evaluate(() => {
      const G = window.__game, out = {};
      for (const [k, w] of [['two', { pulse: 2, nova: 1 }], ['three', { pulse: 2, nova: 1, orbit: 1 }], ['lv5', { pulse: 2, laser: 5 }]]) {
        G.start(5, false); G.world().weapons = w; G.debug.openLevel(['laser', 'chain', 'power']);
        const c = document.querySelector('#choices .choice'), a = c.getBoundingClientRect(), t = c.querySelector('.nm').getBoundingClientRect(), d = c.querySelector('.ds').getBoundingClientRect(), last = [...document.querySelectorAll('#choices .choice')].pop().getBoundingClientRect();
        out[k] = { t: c.querySelector('.nm').textContent, power: document.querySelectorAll('#choices .nm')[2].textContent, d: c.querySelector('.ds').textContent, ok: t.right <= a.right && d.right <= a.right && d.bottom <= a.bottom && a.right <= innerWidth && last.bottom <= innerHeight };
      }
      G.start(5, false); G.world().weapons = { pulse: 2, nova: 1, orbit: 1 }; G.debug.openLevel(['laser', 'chain', 'power']); return out;
    });
    await wait(500); await shot(n.page, '25b_laser_card_360');
    check('360px でもレーザーのカードがはみ出さず、最後の1つを選ぶときは「武器はあと1つ」と出る（Day 57）', Object.values(cards).every(c => c.ok) && !/あと1つ/.test(cards.two.t) && /武器はあと1つ/.test(cards.three.t) && !/あと1つ/.test(cards.three.power), JSON.stringify(cards));
    await n.ctx.close();
  };

  const bossHeal = async () => {
    const { ctx, page } = await open({ width: 390, height: 844 }, { mobile: true, tag: 'bossheal', seenHow: true });
    // ボスが出ると、HPが30回復する（満タンなら回復なし・最大HPは超えない）（Day 24）
    const bh = await page.evaluate(() => {
      const G = window.__game, out = {};
      G.start(5, true); G.debug.setTime(299.5); G.world().player.hp = 40;
      let s = G.sim(1.0, () => [0, 0]); out.low = s.hp; out.boss = s.boss !== null; out.healed = G.world().bossHeal;
      G.start(5, true); G.debug.setTime(299.5);
      s = G.sim(1.0, () => [0, 0]); out.full = s.hp; out.max = s.maxHp; out.fullHealed = G.world().bossHeal;
      return out;
    });
    check('ボスが出ると、HPが30回復する（満タンのときは最大HPを超えない）', bh.boss && bh.healed === 30 && bh.low >= 68 && bh.low <= 70 && bh.full <= bh.max && bh.fullHealed === 0,
      `HP40 → ${bh.low}（回復 ${bh.healed}）／満タン → ${bh.full}/${bh.max}（回復 ${bh.fullHealed}）`);
    // 強いビルドほどボスHPが上がる：Lv24 までは 5400 のまま、Lv25 から1レベルごとに +15%（Day 31 で 12%、Day 45 で 15%）
    const bhp = await page.evaluate(() => {
      const G = window.__game, out = {};
      for (const lv of [20, 24, 25, 36]) {
        G.start(5, true); G.world().level = lv; G.debug.setTime(299.5);
        G.sim(1.0, () => [0, 0]);
        out[lv] = G.world().boss ? Math.round(G.world().boss.maxHp) : null;
      }
      return out;
    });
    check('ボスHPは Lv24 までそのまま、Lv25 から1レベルごとに +15%', bhp[20] === 5400 && bhp[24] === 5400 && bhp[25] === 6210 && bhp[36] === 15120,
      `Lv20=${bhp[20]} Lv24=${bhp[24]} Lv25=${bhp[25]} Lv36=${bhp[36]}`);
    // ボス戦中もザコが1秒に3体ずつ出る（Day 38。強いビルドで画面がからっぽにならないように）
    const bsp = await page.evaluate(() => {
      const G = window.__game;
      G.start(5, true); G.debug.god(true); G.debug.setTime(299.5);
      G.sim(1.0, () => [0, 0]);
      const boss = G.world().boss !== null, b0 = G.world().bossSpawns;
      G.world().boss.hp = 1e9; // 10秒のあいだにボスが倒れないように
      G.sim(10, () => [0, 0]);
      const n = G.world().bossSpawns - b0, bomb = G.world().enemies.filter(e => e.type === 'bomber' && !e.pack).length;
      G.debug.god(false);
      return { boss, n, bomb };
    });
    check('ボス戦中もザコが1秒に3体ずつ出る（ドカンは出ない）', bsp.boss && bsp.n >= 29 && bsp.n <= 31 && bsp.bomb === 0, `10秒で ${bsp.n}体／ドカン ${bsp.bomb}`);
    // 演出のスクリーンショット（ふつうの時間の流れで）
    await page.evaluate(() => { window.__game.start(7, false); window.__game.debug.give('nova', 3); window.__game.debug.setTime(299.85); window.__game.world().player.hp = 35; });
    await wait(450);
    await shot(page, '06a_bossheal_390');
    await ctx.close();
  };

  // ---- 1c. ボスの回転ビーム（Day 47。HPが半分を切ると、予告のあと2本の光線が回る） ----
  const beam = async () => {
    const { ctx, page } = await open({ width: 390, height: 844 }, { mobile: true, tag: 'beam', seenHow: true });
    // 場面づくり：ボスを出して、自機の右 dist のところに置く（ボスは倒れないHP、輪の弾と突進はお休み）
    const setup = (half, dist) => page.evaluate(([half, dist]) => {
      const G = window.__game;
      G.start(5, true); G.debug.setTime(299.5); G.sim(1.0, () => [0, 0]);
      const W = G.world(), B = W.boss, p = W.player;
      W.enemies = W.enemies.filter(e => e === B); W.ebullets.length = 0; p.hp = p.maxHp; p.inv = 0;
      Object.assign(B, { maxHp: 1e6, hp: half ? 4e5 : 9e5, x: p.x + dist, y: p.y, mode: 'chase', ringCd: 99, chargeCd: 99, beamCd: half ? 0 : null, kx: 0, ky: 0 });
      return { boss: !!B };
    }, [half, dist]);
    // HPが半分より多いうちは撃たない
    await setup(false, 200);
    const b0 = await page.evaluate(() => { const G = window.__game; G.debug.god(true); const s = G.sim(12, () => [0, 0]); G.debug.god(false); return s; });
    check('ボスのHPが半分より多いうちは、回転ビームを撃たない', b0.beams === 0, `12秒で ${b0.beams}回`);
    // 半分を切ると、まず予告（ボスが止まる）→ 1.1秒後に本番。動かないと当たる
    await setup(true, 200);
    const b1 = await page.evaluate(() => {
      const G = window.__game, B = G.world().boss;
      let s = G.sim(0.1, () => [0, 0]); const tele = s.bossMode, bx = B.x;
      s = G.sim(0.9, () => [0, 0]); const still = s.bossMode === 'beamT' && Math.abs(B.x - bx) < 1 && s.beams === 0;
      s = G.sim(0.3, () => [0, 0]); const fired = s.bossMode === 'beam' && s.beams === 1;
      const hp0 = G.world().player.hp; s = G.sim(3.0, () => [0, 0]);
      return { tele, still, fired, hits: s.beamHits, lost: Math.round(hp0 - s.hp), back: s.bossMode };
    });
    check('HPが半分を切ると、予告（ボスが止まる）のあと回転ビームを撃つ', b1.tele === 'beamT' && b1.still && b1.fired && b1.back === 'chase', `予告=${b1.tele} 止まる=${b1.still} 本番=${b1.fired} そのあと=${b1.back}`);
    check('回転ビームは、動かずにいると当たる（1回 14）', b1.hits >= 1 && b1.lost >= 14, `当たり ${b1.hits}回／HP-${b1.lost}`);
    // 予告を見てはなれれば、よけられる
    await setup(true, 200);
    const b2 = await page.evaluate(() => {
      const G = window.__game, W = G.world();
      const s = G.sim(4.5, g => { const B = g.boss, p = g.player, dx = p.x - B.x, dy = p.y - B.y, d = Math.hypot(dx, dy) || 1; return [dx / d, dy / d]; });
      return { beams: s.beams, hits: s.beamHits, d: Math.round(Math.hypot(W.player.x - W.boss.x, W.player.y - W.boss.y)) };
    });
    check('回転ビームは、予告を見てはなれればよけられる', b2.beams === 1 && b2.hits === 0, `撃った ${b2.beams}回／当たり ${b2.hits}回／きょり ${b2.d}`);
    // 見た目（ふつうの時間の流れで）：予告の扇形と、本番の光線
    await page.evaluate(() => { const G = window.__game; G.start(5, false); G.debug.god(true); G.debug.give('pulse', 3); G.debug.setTime(299.9); });
    await page.waitForFunction(() => window.__game.world().boss, null, { timeout: 5000 });
    await page.evaluate(() => { const W = window.__game.world(), B = W.boss, p = W.player; Object.assign(B, { maxHp: 1e6, hp: 4e5, x: p.x + 150, y: p.y - 60, mode: 'chase', ringCd: 99, chargeCd: 99, beamCd: 0 }); });
    await page.waitForFunction(() => window.__game.state().bossMode === 'beamT', null, { timeout: 3000 }).catch(() => {});
    await wait(450);
    await shot(page, '06d_boss_beam_tele_390');
    await page.waitForFunction(() => window.__game.state().bossMode === 'beam', null, { timeout: 3000 }).catch(() => {});
    await wait(700);
    const bm = await page.evaluate(() => window.__game.state().bossMode);
    check('回転ビームの本番が画面に出る（スクリーンショット 06e）', bm === 'beam', bm);
    await shot(page, '06e_boss_beam_390');
    await ctx.close();
  };

  // ---- 1d. BGM（Day 51）：時間で楽器がふえ、ボス戦で曲が変わる。3択ではこもった小さな音、一時停止・曲OFF・音OFF では止まる ----
  const bgm = async () => {
    const { ctx, page } = await open({ width: 360, height: 640 }, { mobile: true, tag: 'bgm', dpr: 1, seenHow: true });
    const st = () => page.evaluate(() => window.__game.debug.bgm());
    const until = (f, arg) => page.waitForFunction(f, arg, { timeout: 8000 }).then(() => true, () => false);
    const mode = m => until(x => { const b = window.__game.debug.bgm(); return b.mode === x && (x !== 'off' || b.gain < 0.01); }, m);
    const quiet = async () => { const a = (await st()).notes; await wait(500); return (await st()).notes === a; };
    const t0 = await st();
    await page.click('#b-start');
    await page.evaluate(() => window.__game.debug.god(true));
    const played = await until(() => { const b = window.__game.debug.bgm(); return b.mode === 'play' && b.notes > 3 && b.gain > 0.3; });
    check('「あそぶ」でBGMが鳴りはじめる（タイトルでは鳴らない）', t0.notes === 0 && played, JSON.stringify(await st()));
    const seen = [];
    for (const [t, want] of [[61, 1], [151, 2], [241, 3], [299.9, 4]]) {
      await page.evaluate(t => { const g = window.__game.world(); g.enemies.length = 0; g.gems.length = 0; window.__game.debug.setTime(t); }, t);
      seen.push([want, await until(w => { const G = window.__game; if (G.scene === 'levelup') { const c = document.querySelector('#choices .choice'); if (c) c.click(); } return G.debug.bgm().stage === w; }, want)]);
    }
    check('BGMは 1:00・2:30・4:00 で楽器がふえ、ボス戦で曲が変わる', seen.every(x => x[1]), JSON.stringify(seen));
    await until(() => { const c = document.querySelector('#choices .choice'); if (window.__game.scene === 'levelup' && c) c.click(); return window.__game.scene === 'play'; });
    await page.evaluate(() => window.__game.debug.openLevel(['pulse', 'power', 'armor']));
    const soft = await until(() => { const b = window.__game.debug.bgm(); return b.mode === 'soft' && b.gain > 0.2 && b.gain < 0.4; });
    await wait(450);
    await page.evaluate(() => { const g = window.__game.world(); g.enemies.length = 0; g.gems.length = 0; g.pendingLevels = 1; });
    await page.click('#choices .choice');
    const back = await mode('play');
    await page.evaluate(() => document.getElementById('b-pause').click());
    const pOff = await mode('off') && await quiet();
    check('3択のあいだは小さくなり、選ぶともどる。一時停止で止まる', soft && back && pOff, JSON.stringify({ soft, back, pOff }));
    await shot(page, '15b_pause_360');
    const fit = await page.evaluate(() => [...document.querySelectorAll('#pause .btn')].every(b => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && b.scrollWidth <= b.clientWidth; }));
    await page.click('#b-bgm'); await page.click('#b-resume');
    const off = await quiet() && await page.evaluate(() => ({ t: document.getElementById('b-bgm').textContent, bgm: localStorage.getItem('hs-bgm'), snd: window.__game.debug.snd.Snd.on }));
    await page.evaluate(() => document.getElementById('b-bgm').click());
    const again = await mode('play');
    await page.evaluate(() => document.getElementById('b-snd2').click());
    const sndOff = await mode('off') && await quiet();
    check('一時停止の「曲」で曲だけ止められて、設定が残る。音OFFでも止まる', fit && off && off.t === '曲：OFF' && off.bgm === 'false' && off.snd === true && again && sndOff, JSON.stringify({ fit, off, again, sndOff }));
    await ctx.close();
  };

  // ---- 1e. 武器ごとのダメージの割合（結果画面の帯。Day 53） ----
  const dmgShare = async () => {
    const { ctx, page } = await open({ width: 360, height: 640 }, { mobile: true, tag: 'share', seenHow: true });
    // 武器を1つずつ持たせ、HPのわかっている敵を1体だけ置いて倒す → その武器に、あまりを除いたHPぶんだけ付く
    const one = await page.evaluate(() => {
      const G = window.__game, out = {};
      for (const id of ['pulse', 'orbit', 'nova', 'chain', 'laser']) {
        G.start(5, true); G.debug.god(true);
        const g = G.world(); g.weapons = { [id]: 1 }; g.wt.pulse = g.wt.nova = g.wt.chain = g.wt.laser = 0; g.player.face = 0; g.spawnAcc = -999;
        G.debug.spawn('drifter', 1); const e = g.enemies[g.enemies.length - 1]; g.enemies.length = 0; g.enemies.push(e);
        e.x = g.player.x + 54; e.y = g.player.y; e.spd = 0; e.hp = 5;
        G.sim(0.3, () => [0, 0]);
        out[id] = { dead: e.dead, d: Object.fromEntries(Object.entries(g.dealt).map(([k, v]) => [k, +v.toFixed(3)])) };
      }
      return out;
    });
    check('敵にあたえたダメージが、出した武器ごとに記録される（あまったぶんは数えない）（Day 53）', Object.entries(one).every(([id, x]) => x.dead && Object.keys(x.d).length === 1 && x.d[id] === 5), JSON.stringify(one));
    // 倒れたあとの演出の時間は sim で早送りして、すぐ結果画面へ
    const play = async (weapons, passives, dealt) => {
      await page.evaluate(([w, p, d]) => { const G = window.__game; G.start(7, true); for (const k in w) G.debug.give(k, w[k]); for (const k in p) G.debug.give(k, p[k]); G.debug.hurt(9999); G.sim(6); G.world().dealt = d; G.hold(false); }, [weapons, passives, dealt]);
      await page.waitForFunction(() => window.__game.scene === 'result', null, { timeout: 8000 }).catch(() => {});
      await drawn(page);
      return page.evaluate(() => {
        const box = document.getElementById('res-share'), bar = box.querySelector('.bar');
        if (!bar) return { shown: box.getBoundingClientRect().height > 0 };
        const R = bar.getBoundingClientRect(), seg = [...bar.children].map(n => { const r = n.getBoundingClientRect(); return { w: Math.round(r.width), t: n.title, x: n.textContent, cut: n.scrollWidth > n.clientWidth }; });
        let u = ''; const o = window.open; window.open = x => { u = x; return null; }; document.getElementById('b-fb2').click(); window.open = o;
        return { shown: true, top: box.querySelector('b').textContent, seg, sum: seg.reduce((a, x) => a + +x.t.match(/(\d+)%/)[1], 0), fit: R.left >= 0 && R.right <= innerWidth, body: (new URL(u).searchParams.get('body').match(/ダメージの割合：.*/) || [''])[0] };
      });
    };
    const four = await play({ pulse: 3, orbit: 1, nova: 6, chain: 2 }, { power: 1 }, { chain: 1400, nova: 5200, pulse: 3100, orbit: 300 });
    await page.evaluate(() => document.getElementById('res-share').scrollIntoView({ block: 'center' }));
    await shot(page, '14b_result_share_360');
    check('結果画面に武器ごとのダメージの割合が帯で出る（並びはいつも同じ・広さが割合どおり・進化した名前・文字が切れない・感想フォームにも入る）（Day 53）',
      four.shown && four.top === 'スーパーノヴァ' && four.fit && four.seg.map(x => x.t).join('/') === 'パルスショット 31%/オービット 3%/スーパーノヴァ 52%/スパーク 14%' && four.seg.map(x => x.x).join('/') === '31%//52%/' && four.seg[2].w > four.seg[0].w && four.seg[0].w > four.seg[3].w && four.seg[3].w > four.seg[1].w && four.seg.every(x => !x.cut) && four.body.includes('スーパーノヴァ 52%'), JSON.stringify(four));
    const three = await play({ pulse: 1, orbit: 1, nova: 1 }, {}, { pulse: 100, orbit: 100, nova: 100 });
    const alone = await play({ pulse: 2, nova: 1 }, {}, { pulse: 500 });
    const zero = await play({ pulse: 1 }, {}, {});
    check('割合の合計はいつも100%で、使った武器が1つ以下なら帯は出ない（Day 53）', four.sum === 100 && three.sum === 100 && three.seg.length === 3 && !alone.shown && !zero.shown, JSON.stringify({ four: four.sum, three: three.seg && three.seg.map(x => x.t), alone, zero }));
    await ctx.close();
  };

  // ---- 2. 小さいスマホ（360×640）とパソコン（1280×720）の見た目 ----
  const looks = vp => async () => {
    const { ctx, page } = await open({ width: vp.width, height: vp.height }, { mobile: vp.mobile, tag: vp.tag, dpr: vp.dpr, seenHow: true });
    await wait(500);
    await shot(page, `11_title_${vp.tag}`);
    await page.evaluate(() => { window.__game.start(7, false); window.__game.debug.god(true); window.__game.debug.give('orbit', 3); window.__game.debug.give('chain', 2); window.__game.debug.spawn('drifter', 40); window.__game.debug.gems(60); });
    await wait(1500);
    await shot(page, `12_play_${vp.tag}`);
    await page.evaluate(() => window.__game.debug.addXp(30));
    await wait(700);
    await shot(page, `13_levelup_${vp.tag}`);
    await page.evaluate(() => { window.__game.world().pendingLevels = 1; });
    await wait(450);
    await page.click('#choices .choice');
    await page.evaluate(() => { window.__game.debug.god(false); window.__game.debug.hurt(9999); });
    await page.waitForFunction(() => window.__game.scene === 'result', null, { timeout: 8000 }).catch(() => {});
    await wait(400);
    await shot(page, `14_result_${vp.tag}`);
    // 横はみ出しの確認
    const overflow = await page.evaluate(() => [...document.querySelectorAll('.screen:not([hidden]) *')].filter(n => { const r = n.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).map(n => n.className || n.tagName).slice(0, 5));
    check(`${vp.tag}: 画面の横に文字や部品がはみ出していない`, overflow.length === 0, overflow.join(', '));
    await ctx.close();
  };

  // ---- 3. バランス（自動操作で何秒生き延びるか） ----
  const balance = async () => {
    const { ctx, page } = await open({ width: 390, height: 844 }, { mobile: true, tag: 'sim', dpr: 1, seenHow: true });
    for (const bot of ['idle', 'smart']) {
      for (const seed of SEEDS) {
        const t0 = Date.now();
        const r = await page.evaluate(([bot, seed]) => {
          window.__game.start(seed, true);
          const s = window.__game.sim(460, window.__bots[bot], window.__bots.choose);
          return s;
        }, [bot, seed]);
        const row = { bot, seed, time: r.t, clear: r.clear, over: r.over, level: r.level, kills: r.kills, score: r.score, boss: r.boss, weapons: r.weapons, passives: r.passives, ms: Date.now() - t0 };
        report.sims.push(row);
        console.log(`   sim ${bot.padEnd(5)} seed${seed}: ${row.clear ? 'CLEAR' : row.over ? 'dead ' : 'alive'} ${String(row.time).padStart(6)}s  Lv${row.level}  kills ${row.kills}  boss ${row.boss}  (${row.ms}ms)`);
      }
    }
    const idle = report.sims.filter(s => s.bot === 'idle'), smart = report.sims.filter(s => s.bot === 'smart');
    const avg = a => a.reduce((x, s) => x + s.time, 0) / a.length;
    report.balance = { idleAvg: Math.round(avg(idle)), smartAvg: Math.round(avg(smart)), smartClears: smart.filter(s => s.clear).length };
    console.log(`   平均：何もしない ${report.balance.idleAvg}s ／ 自動操作 ${report.balance.smartAvg}s（クリア ${report.balance.smartClears}/${smart.length}）`);
    check('何もしないと3分以内に倒される（立っているだけで勝てない）', idle.every(s => !s.clear && s.time < 180), `平均 ${report.balance.idleAvg}s`);
    // ボス戦の長さ（ボスは 5:00 に出る）。design.md の目安 40〜90 秒（Day 11 で追加）
    const bossLen = smart.filter(s => s.clear).map(s => Math.round(s.time - 300));
    check('ボス戦の長さが 40〜90 秒（自動操作でクリアした回）', bossLen.every(x => x >= 40 && x <= 90), bossLen.map(x => x + 's').join(' / '));
    check('自動操作なら平均2分半以上もつ（理不尽に難しくない）', report.balance.smartAvg >= 150, `平均 ${report.balance.smartAvg}s`);

    await ctx.close();
  };

  // ---- 5. localStorage が使えない環境でも最後まで遊べる ----
  // 今日のステージ（Day 54）：日付で決まる・タイトルと開始の札に出る・敵の混ざり方と空の色が変わる
  const stageLook = async () => {
    const { ctx, page } = await open({ width: 360, height: 740 }, { mobile: true, tag: 'stage', seenHow: true, stage: 'today' });
    const dt = await page.evaluate(() => {
      const f = window.__game.stageFor, at = (i, h = 12) => f(new Date(2026, 11, 24 + i, h, 1)), ids = Array.from({ length: 366 }, (_, i) => at(i));
      return { xmas: [ids[0], ids[1], ids[365]], ny: ids.map((s, i) => s === 'newyear' ? i : -1).filter(i => i >= 0), five: [...new Set(ids.slice(2, 7))].length, change: ids.every((s, i) => !i || s !== ids[i - 1] || s === 'xmas' || s === 'newyear'),
        sameDay: ids.every((s, i) => at(i, 0) === s && at(i, 23) === s), known: ids.every(s => window.__game.STAGES[s]), next: ids.slice(1, 8).join(',') };
    });
    check('今日のステージは日付で決まり、同じ日はいつも同じ・次の日は変わる・5日で5つ・12/24と25は雪ふる聖夜（Day 54）',
      dt.xmas.every(x => x === 'xmas') && dt.five === 5 && dt.change && dt.sameDay && dt.known, JSON.stringify(dt));
    check('1/1〜1/3 の3日間だけ、お正月のステージ「初日の出」になる（Day 61）', dt.ny.join() === '8,9,10', dt.ny.join('・')); // 12/24 を0として数えた日
    const ti = await page.evaluate(() => {
      const G = window.__game, st = G.STAGES[G.stageFor(new Date())], n = document.getElementById('t-stage'), r = n.getBoundingClientRect(), b = document.getElementById('b-start').getBoundingClientRect();
      const txt = n.textContent; document.getElementById('b-start').click(); const g = G.state(), ban = document.getElementById('banner').textContent;
      return { txt, ok: txt.includes(st.name) && txt.includes(st.d), fit: r.left >= 0 && r.right <= innerWidth && n.scrollWidth <= n.clientWidth && r.bottom <= b.top, startY: Math.round(b.bottom), same: G.STAGES[g.stage] === st, ban, banOk: ban.includes(st.name) };
    });
    check('タイトルの「あそぶ」の上に今日のステージが出て、はじまりの札にも名前が出る。360px でもはみ出さない（Day 54）', ti.ok && ti.fit && ti.same && ti.banOk && ti.startY < 640, JSON.stringify(ti));
    // 敵の混ざり方：主役の敵が「いつもの星空」より1.4倍以上ふえる。ボス戦中のドカンは、どのステージでも出ない
    const mx = await page.evaluate(() => {
      const G = window.__game, out = {}, main = { comet: ['darter'], jelly: ['splitter'], heavy: ['brute'], bomb: ['bomber'], newyear: ['splitter', 'bomber'], xmas: ['shooter', 'bomber'] };
      const at = id => { window.__hsStage = id; G.start(5, true); return G.debug.pick(200, 6000); }, base = at('sky');
      for (const id in main) { const m = at(id); out[id] = main[id].map(k => +(m[k] / base[k]).toFixed(2)); }
      window.__hsStage = 'bomb'; G.start(5, true); G.debug.setTime(299.9); G.sim(1, null); out.bossBomb = G.world().boss ? (G.debug.pick(310, 3000).bomber || 0) : -1;
      return out;
    });
    check('ステージごとに、主役の敵がいつもの1.4倍以上ふえる。ボス戦中はどのステージでもドカンが出ない（Day 54）',
      ['comet', 'jelly', 'heavy', 'bomb', 'newyear', 'xmas'].every(k => mx[k].every(v => v >= 1.4)) && mx.bossBomb === 0, JSON.stringify(mx));
    // 空の色（とクリスマスの雪）を、ステージごとに目で見るためのスクリーンショット。色がちゃんと変わったかは画面の左上あたりの点で確かめる
    const seen = {};
    for (const id of ['sky', 'comet', 'jelly', 'heavy', 'bomb', 'newyear', 'xmas']) {
      await page.evaluate(id => { window.__hsStage = id; const G = window.__game; G.start(11, true); G.debug.god(true); G.debug.give('orbit', 3); G.debug.give('chain', 2); G.debug.setTime(110); G.sim(26, window.__bots.smart, window.__bots.choose); G.world().xpNeed = 1e9; G.hold(false); }, id); // xpNeed：見ているあいだに3択が開かないように
      await wait(350);
      if (id === 'xmas') await wait(2000); // はじまりの札が消えてから、雪を見る
      await shot(page, `22_stage_${id}_360`);
      seen[id] = await page.evaluate(() => { const c = document.getElementById('cv'), x = c.getContext('2d'), d = x.getImageData(0, Math.round(c.height * 0.12), 60, 60).data, s = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) s[k] += d[i + k]; return s.map(v => Math.round(v / (d.length / 4))).join('-'); });
    }
    check('ステージごとに空の色が変わる（7つとも別の色）（Day 54）', new Set(Object.values(seen)).size === 7, JSON.stringify(seen));
    // 感想フォームにもステージの名前が入る
    await page.evaluate(() => { const G = window.__game; G.debug.god(false); G.debug.hurt(9999); });
    await page.waitForFunction(() => window.__game.scene === 'result', null, { timeout: 8000 }).catch(() => {});
    const fb = await page.evaluate(() => { let u = ''; const o = window.open; window.open = x => { u = x; return null; }; document.getElementById('b-fb2').click(); window.open = o; return decodeURIComponent(u); });
    check('感想フォームに、遊んだステージの名前が入る（Day 54）', fb.includes('ステージ：雪ふる聖夜'), (fb.match(/ステージ：.*/) || [''])[0]);
    await ctx.close();
  };
  // どのステージも、ボットでむずかしすぎず・立っているだけでは勝てない（Day 54）
  const stageSim = async () => {
    const { ctx, page } = await open({ width: 390, height: 844 }, { mobile: true, tag: 'stagesim', dpr: 1, seenHow: true });
    const rows = [];
    for (const id of ['comet', 'jelly', 'heavy', 'bomb', 'newyear', 'xmas']) rows.push(await page.evaluate(id => {
      window.__hsStage = id; const G = window.__game, B = window.__bots; G.start(1, true); const a = G.sim(460, B.idle, B.choose); G.start(1, true); const b = G.sim(460, B.smart, B.choose);
      return { id, idle: Math.round(a.t), idleClear: a.clear, t: Math.round(b.t), clear: b.clear, lv: b.level };
    }, id));
    report.stages = rows;
    check('日がわりの6つのステージも、何もしないと3分以内に倒され、自動操作なら2分半以上もつ（Day 54）', rows.every(r => !r.idleClear && r.idle < 180 && r.t >= 150), rows.map(r => `${r.id} ${r.idle}s/${r.t}s${r.clear ? 'クリア' : ''} Lv${r.lv}`).join('・'));
    await ctx.close();
  };
  // お正月のステージ「初日の出」（Day 61）：朝日が 5:00 に向けてのぼる・ぷるぷるがおもちの姿になる（強さは同じ）・太陽の上でも敵が見える
  const newYear = async () => {
    const { ctx, page } = await open({ width: 390, height: 664 }, { mobile: true, tag: 'newyear', seenHow: true, stage: 'newyear' });
    await drawn(page); await shot(page, '28_newyear_title_390');
    const go = async (stage, t) => { await page.evaluate(([stage, t]) => { window.__hsStage = stage; const G = window.__game; G.start(4, true); G.debug.god(true); G.world().xpNeed = 1e9; G.world().spawnAcc = -1e9; G.debug.setTime(t); }, [stage, t]); await drawn(page); return page.evaluate(() => window.__game.state().sunUp); };
    const up = []; for (const t of [0, 60, 150, 240, 299]) up.push(+(await go('newyear', t)).toFixed(2));
    const off = await go('sky', 299);
    check('お正月のステージでは、朝日が 0:00 から 5:00 に向けてのぼる。ほかのステージでは出ない（Day 61）', up[0] < 0.01 && up[4] > 0.98 && up.every((v, i) => !i || v > up[i - 1]) && off === 0, `${up.join('→')}／星空 ${off}`);
    // 同じ場所にぷるぷるを1体置いて、上のほうの色をくらべる（かがみもちには、オレンジのみかんがのっている）
    const look = async (stage, type) => { await go(stage, 30); return page.evaluate(async type => {
      const G = window.__game, g = G.world(); G.debug.spawn(type); const e = g.enemies[g.enemies.length - 1]; e.x = g.player.x; e.y = g.player.y - 110; e.spd = 0;
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const c = document.getElementById('cv'), k = c.width / innerWidth, d = c.getContext('2d').getImageData(Math.round(c.width / 2 - 60 * k), Math.round(c.height / 2 - 190 * k), Math.round(120 * k), Math.round(140 * k)).data; let mikan = 0, body = 0;
      for (let i = 0; i < d.length; i += 4) { if (d[i] > 225 && d[i + 1] > 120 && d[i + 1] < 185 && d[i + 2] < 110) mikan++; }
      const q = c.getContext('2d').getImageData(Math.round(c.width / 2), Math.round(c.height / 2 - 110 * k * innerWidth / G.debug.viewMin), 1, 1).data; body = Math.min(q[0], q[1], q[2]); // 敵のまん中の明るさ（おもちは白っぽく詰まっている。ぷるぷるは中がすけて暗い）
      return { mikan, body, hp: +e.hp.toFixed(1), r: e.r, dmg: e.dmg };
    }, type); };
    const m = { ny: await look('newyear', 'splitter'), sky: await look('sky', 'splitter'), nyMini: await look('newyear', 'mini'), skyMini: await look('sky', 'mini') };
    check('お正月のステージでは、ぷるぷるがみかんつきのおもちの姿になる。強さと大きさは同じ（Day 61）',
      m.ny.mikan > 30 && m.sky.mikan === 0 && m.nyMini.mikan === 0 && m.ny.body > 150 && m.nyMini.body > 150 && m.sky.body < 110 && m.skyMini.body < 110 && ['hp', 'r', 'dmg'].every(k => m.ny[k] === m.sky[k]), JSON.stringify(m));
    // のぼりきった太陽の上に、いろいろな敵と弾を置いて、目で見るためのスクリーンショット
    await go('newyear', 296);
    await page.evaluate(() => { const G = window.__game, g = G.world(); ['drifter', 'darter', 'brute', 'shooter', 'splitter', 'bomber', 'mini', 'bomber'].forEach((id, i) => { G.debug.spawn(id); const e = g.enemies[g.enemies.length - 1]; e.x = g.player.x + (i % 4 - 1.5) * 46; e.y = g.player.y + 175 + (i >> 2) * 48; e.spd = 0; }); document.getElementById('hint').hidden = true; }); // 操作の案内は、太陽にかさなるのでかくす
    await wait(2300); await drawn(page); await shot(page, '28_newyear_sun_390');
    await ctx.close();
  };
  // 機体えらび（Day 55）：タイトルでえらぶ・覚えている・はじめの武器とHPと速さがちがう・どの機体でも勝負になる
  const ships = async () => {
    const { ctx, page } = await open({ width: 360, height: 640 }, { mobile: true, tag: 'ships', seenHow: true });
    const look = () => page.evaluate(() => {
      const all = [...document.querySelectorAll('#ships .ship')], on = all.filter(b => b.getAttribute('aria-checked') === 'true'), b = document.getElementById('b-start').getBoundingClientRect();
      const fit = all.every(o => { const r = o.getBoundingClientRect(), t = o.querySelector('b').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && t.left >= r.left && t.right <= r.right && r.height >= 44; });
      return { n: all.length, on: on.map(o => o.dataset.ship).join(), fit, d: document.getElementById('ship-d').textContent, startBottom: Math.round(b.bottom), h: innerHeight };
    });
    await wait(400);
    const s0 = await look(), begin = async () => { await page.click('#b-start'); await wait(150); return page.evaluate(() => { const s = window.__game.state(), p = window.__game.world().player; return { ship: s.ship, w: s.weapons, hp: s.hp, max: s.maxHp, spd: Math.round(p.speed) }; }); };
    const home = () => page.evaluate(() => { document.getElementById('b-pause').click(); document.getElementById('b-quit').click(); });
    const p0 = await begin(); await home();
    await page.click('[data-ship=flare]'); const s1 = await look(); await shot(page, '23_ship_flare_360'); const p1 = await begin(); await home();
    await page.click('[data-ship=thunder]'); const s2 = await look(); await shot(page, '23_ship_thunder_360'); const p2 = await begin(); await home();
    await page.click('[data-ship=saturn]'); const s5 = await look(); await shot(page, '23_ship_saturn_360'); const p5 = await begin(); await home();
    await page.setViewportSize({ width: 320, height: 640 }); const s6 = await look(); await page.setViewportSize({ width: 360, height: 640 }); // いちばん細いスマホでも4枚がはみ出さない
    await page.click('[data-ship=thunder]'); await begin();
    check('タイトルで機体を4つからえらべる（はじめはスター号）。360×640 でもはみ出さず、「あそぶ」がスクロールなしで見える（Day 55・62）',
      s0.n === 4 && s0.on === 'star' && s1.on === 'flare' && s2.on === 'thunder' && s5.on === 'saturn' && new Set([s0, s1, s2, s5].map(s => s.d)).size === 4 && [s0, s1, s2, s5].every(s => s.fit && s.startBottom <= s.h) && s6.fit, JSON.stringify([s0, s1, s2, s5, s6]));
    check('機体ごとに、はじめの武器・HP・速さがちがう（スター号は今までと同じ パルスLv1・HP100・速さ150）（Day 55・62）',
      JSON.stringify(p0) === JSON.stringify({ ship: 'star', w: { pulse: 1 }, hp: 100, max: 100, spd: 150 }) && JSON.stringify(p1) === JSON.stringify({ ship: 'flare', w: { nova: 2 }, hp: 100, max: 100, spd: 150 }) && JSON.stringify(p2) === JSON.stringify({ ship: 'thunder', w: { chain: 2 }, hp: 80, max: 80, spd: 165 }) && JSON.stringify(p5) === JSON.stringify({ ship: 'saturn', w: { orbit: 3 }, hp: 80, max: 80, spd: 150 }), JSON.stringify([p0, p1, p2, p5]));
    // 装甲・回復はその機体の最大HPが元になる。「もう1回」も読み込み直しも同じ機体。感想フォームにも入る。知らない名前が残っていたらスター号
    const hp = await page.evaluate(() => { const d = window.__game.debug; d.give('armor', 1); const m = window.__game.state().maxHp; d.hurt(9999); return m; });
    await page.waitForFunction(() => window.__game.scene === 'result', null, { timeout: 8000 }).catch(() => {});
    await page.evaluate(() => { window.__opened = ''; window.open = u => { window.__opened = u; }; document.getElementById('b-fb2').click(); });
    const fb = decodeURIComponent(await page.evaluate(() => window.__opened));
    await wait(450); await page.click('#b-retry'); await wait(150); // 出た直後の0.42秒は押せない（Day 56）
    const again = await page.evaluate(() => window.__game.state().ship);
    await page.reload({ waitUntil: 'load' }); await page.waitForFunction(() => window.__game); const s3 = await look();
    await page.evaluate(() => localStorage.setItem('hs-ship', '"toString"'));
    await page.reload({ waitUntil: 'load' }); await page.waitForFunction(() => window.__game); const s4 = await look(), p4 = await begin();
    check('えらんだ機体は「もう1回」でも読み込み直しても同じで、感想フォームにも入る。知らない名前が残っていてもスター号で遊べる（Day 55）',
      hp === 100 && fb.includes('機体：サンダー号') && again === 'thunder' && s3.on === 'thunder' && s4.on === 'star' && p4.ship === 'star', JSON.stringify({ hp, fb: (fb.match(/機体：.*/) || [''])[0], again, reload: s3.on, unknown: s4.on }));
    // 見た目：遊んでいるときの自機（機体ごとに1枚）
    for (const id of ['star', 'flare', 'thunder', 'saturn']) {
      await page.evaluate(id => { const G = window.__game; G.start(3, true, id); G.debug.god(true); G.sim(20, () => [0.7, -0.7], () => 0); G.hold(false); }, id);
      await wait(700); await shot(page, `23_ship_play_${id}_360`);
    }
    await ctx.close();
  };
  // 機体ごとに別のページで（同時に走らせる。Day 62）。サターン号は「敵のそばで戦う機体」なので、クリアの数は near（そばまで寄る動き）で数え、にげつづける smart では平均の秒数だけを見る
  report.ships = [];
  const shipSim = (id, name, day, near) => ({ async ['shipSim_' + id]() {
    const { ctx, page } = await open({ width: 390, height: 844 }, { mobile: true, tag: 'shipsim-' + id, dpr: 1, seenHow: true });
    const r = await page.evaluate(([id, near]) => {
      const G = window.__game, B = window.__bots, run = (bot, s) => { G.start(s, true, id); return G.sim(460, bot, B.choose); }, all = bot => [1, 2, 3, 4].map(s => run(bot, s));
      const idle = all(B.idle), smart = all(B.smart), best = near ? all(B.near) : smart;
      const avg = a => Math.round(a.reduce((x, y) => x + y.t, 0) / a.length), clear = a => a.filter(x => x.clear);
      return { id, idle: avg(idle), idleMax: Math.round(Math.max(...idle.map(x => x.t))), smart: avg(smart), smartClear: clear(smart).length, clear: clear(best).length, boss: clear(best).map(x => Math.round(x.t - 300)) };
    }, [id, near]);
    report.ships.push(r);
    check(`${name}も、何もしないと3分以内に倒され、自動操作なら平均2分半以上・${near ? '敵のそばで戦えば' : ''}4回中2回以上クリア（Day ${day}）`, r.idleMax < 180 && r.smart >= 150 && r.clear >= 2, `${r.idle}s/${r.smart}s クリア${r.clear}/4 ボス戦${r.boss.join('・')}秒${near ? `（にげつづける動きだとクリア${r.smartClear}/4）` : ''}`);
    await ctx.close();
  } })['shipSim_' + id];
  // 結果画面の「もう1回」（Day 56）：スマホのブラウザで実際に見える広さ（390×664・360×640）で、スクロールなしで押せる。出た直後のうっかりタップは効かない
  const resultView = async () => {
    const { ctx, page } = await open({ width: 390, height: 664 }, { mobile: true, tag: 'resultview', seenHow: true });
    // fresh：実績がいくつもまとめて取れる回（いちばん長くなる）／ふだんの回（実績はもう取ってある・自己ベストではない）
    const finish = async (fresh, tapAtOnce) => {
      await page.evaluate(([fresh, tap]) => {
        const G = window.__game, d = G.debug, all = {}; G.ACH.forEach(a => { if (a.id !== 'lv30') all[a.id] = 40; });
        if (fresh) { localStorage.removeItem('hs-ach'); localStorage.removeItem('hs-best'); }
        else { localStorage.setItem('hs-ach', JSON.stringify(all)); localStorage.setItem('hs-best', JSON.stringify({ score: 99999, time: 340, level: 20, kills: 900, clear: true, day: 40 })); }
        G.start(3, true); const w = { pulse: 6, orbit: 3, nova: 4, chain: 2, power: 2, cool: 1, armor: 1, regen: 1 }; for (const k in w) d.give(k, w[k]);
        d.setTime(200); const g = G.world(); g.kills = 612; g.level = 17; g.comboBest = 64; g.chainBest = 6; g.linkBest = 3; g.chests = 1;
        d.hurt(9999); G.sim(6); g.dealt = { pulse: 400, orbit: 50, nova: 300, chain: 200 }; G.hold(false);
        window.__tap = null;
        if (tap) (function f() { if (G.scene === 'result') { document.getElementById('b-retry').click(); window.__tap = G.scene; } else requestAnimationFrame(f); })();
      }, [fresh, tapAtOnce]);
      await page.waitForFunction(() => window.__game.scene === 'result', null, { timeout: 8000 }).catch(() => {});
      await wait(500);
    };
    const look = () => page.evaluate(() => {
      const R = id => document.getElementById(id).getBoundingClientRect(), sc = document.getElementById('res-scroll'), foot = R('res-foot');
      const hit = id => { const r = R(id), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth && r.height >= 44 && !!e && e.id === id; };
      const top0 = sc.scrollTop, stars = R('stars'), y = Math.round(R('b-retry').top), o = { retry: hit('b-retry'), home: hit('b-home'), y, top0, ach: document.querySelectorAll('#res-ach span').length, starsSeen: stars.top >= 0 && stars.bottom <= foot.top, long: sc.scrollHeight > sc.clientHeight + 40, best: document.getElementById('r-best').textContent };
      sc.scrollTop = 1e6; o.endSeen = R('b-fb2').bottom <= foot.top && R('b-fb2').top >= 0; o.same = Math.round(R('b-retry').top) === y; // いちばん下まで見られて、ボタンは動かない
      return o;
    });
    const out = {};
    for (const [w, h] of [[390, 664], [360, 640]]) {
      await page.setViewportSize({ width: w, height: h });
      await finish(true); await shot(page, `24_result_long_${w}`); out[`long${w}`] = await look();
      await finish(false); await shot(page, `24_result_usual_${w}`); out[`usual${w}`] = await look();
    }
    const v = Object.values(out), long = [out.long390, out.long360], usual = [out.usual390, out.usual360];
    check('結果画面の「もう1回」「タイトルへ」は、実績がたくさん取れた回でもスクロールなしで押せる。中身は最後まで見られて、ボタンの場所は動かない（Day 56）',
      v.every(o => o.retry && o.home && o.endSeen && o.same && o.top0 === 0) && long.every(o => o.ach >= 8 && o.long), JSON.stringify(out));
    check('ふだんの回は★もスクロールなしで見える。自己ベストなら「NEW RECORD!」、そうでなければベストの点が出る（Day 56）',
      usual.every(o => o.starsSeen && o.ach === 0 && /ベスト 99,999/.test(o.best) && !/NEW/.test(o.best)) && long.every(o => /NEW RECORD!/.test(o.best) && !/ベスト/.test(o.best)), v.map(o => o.best).join(' / '));
    await finish(false, true);
    const g0 = await page.evaluate(() => ({ tap: window.__tap, scene: window.__game.scene }));
    await page.click('#b-retry'); await wait(150);
    const g1 = await page.evaluate(() => window.__game.scene);
    check('結果画面が出た瞬間の「もう1回」は効かず（うっかり防止）、0.42秒たてば押せる（Day 56）', g0.tap === 'result' && g0.scene === 'result' && g1 === 'play', JSON.stringify({ g0, g1 }));
    await ctx.close();
  };
  // タイトルの引き算（Day 60）：はじめての人には説明の2行、遊んだことのある人にはその場所に「きょうの更新」。スマホのブラウザで見える広さ（390×664・360×640）で、更新も★もスクロールなしで見える
  const titleView = async () => {
    const { ctx, page } = await open({ width: 360, height: 640 }, { mobile: true, tag: 'titleView', seenHow: true });
    const look = () => page.evaluate(() => {
      const R = id => document.getElementById(id).getBoundingClientRect(), seen = id => { const r = R(id), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.height > 0 && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth && !!e && !!e.closest('#' + id); };
      const nb = document.querySelector('#t-news b'), o = { lead: seen('t-lead'), news: seen('t-news'), hist: seen('b-hist'), start: seen('b-start'), ach: seen('b-ach'), best: seen('best'), stars: seen('t-stars'), fb: R('b-fb1').height > 0, achH: R('b-ach').height, wide: document.getElementById('title').scrollWidth > innerWidth,
        titleOk: nb.textContent === PATCH_NOTES[0].title, line1: nb.getBoundingClientRect().height < 14 * 1.4 * 1.5, startTop: Math.round(R('b-start').top) };
      return o; });
    await wait(300); const n0 = await look(); await shot(page, '27_title_new_360');
    // 1回遊んでタイトルへもどると（読み込み直さなくても）、説明が消えて「きょうの更新」に変わる
    await page.evaluate(() => { const G = window.__game; G.start(3, true); G.debug.hurt(9999); G.sim(6); G.hold(false); });
    await page.waitForFunction(() => window.__game.scene === 'result', null, { timeout: 8000 }).catch(() => {});
    await wait(500); await page.click('#b-home'); await wait(200);
    const n1 = await look();
    check('はじめての人のタイトルには説明の2行が、1回でも遊んだ人にはその場所に「きょうの更新」が出る。「あそぶ」の場所は変わらない（Day 60）',
      n0.lead && !n0.news && n0.hist && n0.start && n0.ach && !n0.wide && !n1.lead && n1.news && !n1.hist && n1.start && n1.titleOk && !n1.wide && Math.abs(n0.startTop - n1.startTop) <= 12, JSON.stringify({ n0, n1 }));
    // 記録の数字が大きくても、更新・あそぶ・ベスト・実績・★がスクロールなしで見える。更新の題名は 360px でも1行
    const out = {};
    for (const rate of [null, { day: 45, n: 3 }]) for (const [w, h] of [[390, 664], [360, 640]]) {
      await page.evaluate(r => { localStorage.setItem('hs-best', JSON.stringify({ score: 114215, time: 343, level: 38, kills: 2500, clear: true, day: 50 })); localStorage.setItem('hs-runs', '1280'); localStorage.setItem('hs-clears', '230'); if (r) localStorage.setItem('hs-rate', JSON.stringify(r)); else localStorage.removeItem('hs-rate'); }, rate);
      await page.setViewportSize({ width: w, height: h }); await page.reload(); await page.waitForFunction(() => window.__game); await wait(300);
      out[`${rate ? 'rated' : 'yet'}${w}`] = await look(); await shot(page, `27_title_${rate ? 'rated' : 'yet'}_${w}`);
    }
    check('遊んだことのある人のタイトルは、390×664・360×640 でも「きょうの更新」「あそぶ」「ベスト」「実績」★がスクロールなしで見える。更新の題名は1行（Day 60）',
      Object.values(out).every(o => o.news && o.start && o.best && o.ach && o.achH >= 44 && o.stars && o.fb && o.titleOk && o.line1 && !o.wide), JSON.stringify(out));
    // タップで「これまでの更新」のいちばん上（きょうの中身と「試してほしいこと」）。下まで見てとじても、次はまた上から
    await page.click('#t-news'); await wait(200); await shot(page, '27_title_history_360');
    const hi = await page.evaluate(() => { const h = document.getElementById('history'), a = h.querySelectorAll('.panel'), t = a[0].textContent, r = a[0].getBoundingClientRect(), n = PATCH_NOTES[0];
      const o = { open: !h.hidden, top: h.scrollTop, first: t.includes(n.title) && n.items.every(x => t.includes(x)) && (!n.ask || t.includes(n.ask)) && r.top >= 0 && r.top < innerHeight / 2, asks: h.querySelectorAll('.ask').length, all: a.length === PATCH_NOTES.length }; h.scrollTop = 1e6; o.down = h.scrollTop; return o; });
    await page.click('#b-hist-close'); await wait(100); await page.click('#t-news'); await wait(100);
    const hi2 = await page.evaluate(() => { const o = { top: document.getElementById('history').scrollTop }; document.getElementById('b-hist-close').click(); o.back = !document.getElementById('title').hidden; return o; });
    check('「きょうの更新」をタップすると、きょうのくわしい中身と「試してほしいこと」が、いつもいちばん上から見られる（Day 60）', hi.open && hi.top === 0 && hi.first && hi.asks === 1 && hi.all && hi.down > 500 && hi2.top === 0 && hi2.back, JSON.stringify({ hi, hi2 }));
    await ctx.close();
  };
  // なめらかな描画（Day 58）：画面の書きかわりを1コマずつ進めて、実際に描かれた位置が毎コマ同じだけ動くかを計る
  const smooth = async () => {
    const { ctx: bctx, page } = await open({ width: 390, height: 844 }, { mobile: true, tag: 'smooth', dpr: 1, seenHow: true, stepFrames: true });
    const r = await page.evaluate(() => {
      const G = window.__game, out = {}; let now = 1000;
      // 描かれた場所（世界の座標）を記録する。SPR・ctx・OX・K はゲームの中の値
      let cur = {}; const draw = ctx.drawImage.bind(ctx);
      ctx.drawImage = (s, ...a) => { const x = (ctx.getTransform().e - OX) / K; if (s === SPR.player.c) cur.p = x; if (s === SPR.brute.c) cur.e = x; if (s === SPR.bullet.c) cur.b = x; if (s === SPR.orb.c && cur.o == null) cur.o = x; return draw(s, ...a); };
      const step = (hz, i, t0) => { cur = {}; window.__raf(Math.floor(t0 + i * 1000 / hz)); return cur; }; // iPhone と同じく、時刻は1ミリ秒きざみ
      const begin = () => { G.start(3, false); const g = G.world(); g.god = true; g.nextRush = 1e9; g.spawnAcc = -1e9; g.weapons = {}; g.enemies.length = 0; botMove = [1, 0]; now += 1000; window.__raf(now); return g; };
      const count = d => { const m = d.reduce((a, x) => a + x, 0) / d.length; return { m: +m.toFixed(2), stop: d.filter(x => Math.abs(x) < Math.abs(m) * 0.5).length, jump: d.filter(x => Math.abs(x) > Math.abs(m) * 1.5).length }; };
      const diff = (rec, k) => rec.slice(1).map((c, i) => c[k] - rec[i][k]);
      for (const [name, hz, slow] of [['60', 60], ['90', 90], ['120', 120], ['slow', 60, true]]) {
        const g = begin(), p = g.player; G.debug.spawn('brute', 1); const e = g.enemies[0]; e.x = 240; e.y = 0; e.kx = e.ky = 0;
        g.bullets.push({ x: 0, y: 60, vx: 90, vy: 0, r: 4, dmg: 1, life: 99, pierce: 0, dead: false }); // ゆっくりの弾（画面に長くいるように）
        const rec = []; let exact = true;
        for (let i = 1; i <= hz; i++) { if (slow) g.slow = 1; rec.push(step(hz, i, now)); const k = p.x / 2.5; if (Math.abs(k - Math.round(k)) > 1e-6) exact = false; } // 描いたあとは、計算どおりの位置（1回 2.5 ずつ）にもどっている
        now += 1000;
        out[name] = { p: count(diff(rec, 'p').slice(5)), e: count(diff(rec.filter(c => c.e != null), 'e').slice(5)), b: count(diff(rec.filter(c => c.b != null), 'b').slice(5)), exact };
      }
      // オービットの玉も、毎コマ同じだけ回る（真横のあたりで上下が切りかわるので、輪の中の横の位置から角度を出す）
      { const g = begin(); G.debug.give('orbit', 1); const R = orbitShape(1).R, rec = []; for (let i = 1; i <= 40; i++) rec.push(Math.acos(clamp((step(60, i, now).o - cur.p) / R, -1, 1))); now += 1000; out.orbit = count(rec.slice(1).map((a, i) => Math.abs(a - rec[i])).slice(5, 35)); }
      // 遠くへ置き直された敵は、あいだ（画面のまん中あたり）を通って見えない
      { const g = begin(); botMove = [0, 0]; G.debug.spawn('brute', 1); const e = g.enemies[0]; e.x = 60; e.y = 100; e.spd = 0; for (let i = 1; i <= 3; i++) step(120, i, now); e.kx = -180 * 60; const seen = []; for (let i = 4; i <= 12; i++) { seen.push(Math.round(step(120, i, now).e)); if (e.x !== 60) e.kx = 0; } now += 1000; out.warp = seen; }
      // 一時停止をはさんでも、もどったときに後ろへ動いて見えない
      { const g = begin(); const rec = []; let i = 1; for (; i <= 41; i++) rec.push(step(120, i, now).p); document.getElementById('b-pause').click(); const a = step(120, i++, now).p; for (let j = 0; j < 9; j++) step(120, i++, now); const b = cur.p; document.getElementById('b-resume').click(); for (let j = 0; j < 20; j++) rec.push(step(120, i++, now).p); now += 1000; const d = rec.slice(1).map((x, k) => x - rec[k]); out.pause = { still: Math.abs(a - b) < 0.01, back: d.filter(x => x < -0.01).length, max: +Math.max(...d).toFixed(2), scene: G.scene }; }
      delete ctx.drawImage; botMove = null;
      return out;
    });
    const even = o => o.stop === 0 && o.jump === 0;
    check('自機・敵・弾・オービットが、画面の書きかわり（60・90・120回／秒、スロー中）ごとに同じだけ動いて描かれる。「止まって、とぶ」コマがない（Day 58）',
      ['60', '90', '120', 'slow'].every(k => even(r[k].p) && even(r[k].e) && even(r[k].b)) && Math.abs(r['60'].p.m - 2.5) < 0.05 && Math.abs(r['120'].p.m - 1.25) < 0.05 && Math.abs(r.slow.p.m - 0.75) < 0.05 && even(r.orbit) && r.orbit.m > 0, JSON.stringify(r));
    check('描いたあとは計算どおりの位置にもどる（強さや当たりは変わらない）・置き直された敵はあいだを通らない・一時停止からもどっても後ろへ動かない（Day 58）',
      ['60', '90', '120', 'slow'].every(k => r[k].exact) && r.warp.every(x => x === 60 || x === -120) && r.warp[r.warp.length - 1] === -120 && r.pause.still && r.pause.back === 0 && r.pause.max < 2 && r.pause.scene === 'play', JSON.stringify({ warp: r.warp, pause: r.pause }));
    await bctx.close();
  };
  const noStorage = async () => {
    const { ctx, page } = await open({ width: 390, height: 844 }, { mobile: true, tag: 'nostorage', dpr: 1, noStorage: true });
    await page.click('#b-start');
    await page.click('#b-how-ok');
    await page.evaluate(() => window.__game.debug.hurt(9999));
    await page.waitForFunction(() => window.__game.scene === 'result', null, { timeout: 8000 }).catch(() => {});
    check('保存できない環境でも結果画面まで進む', await visible(page, 'result'));
    await ctx.close();
  };

  // ---- 4. 重さ（敵が上限まで出た場面で描画） ----
  const heavy = async () => {
    const { ctx, page } = await open({ width: 390, height: 844 }, { mobile: true, tag: 'heavy', dpr: 1, seenHow: true, stage: 'xmas' }); // 雪が降るぶん、いちばん描くものが多いステージで計る（Day 54）
    await wait(300); await shot(page, '01d_title_xmas_390');
    await page.evaluate(() => { window.__game.start(9, false); window.__game.world().xpNeed = 1e9; window.__game.debug.god(true); window.__game.debug.setTime(240); ['pulse', 'orbit', 'nova', 'chain', 'laser'].forEach(w => window.__game.debug.give(w, 6)); window.__game.debug.spawn('drifter', 220); window.__game.debug.spawn('brute', 40); window.__game.debug.gems(300); });
    const perf = await page.evaluate(() => new Promise(res => {
      const ts = []; let last = performance.now();
      function f(now) { ts.push(now - last); last = now; if (ts.length < 120) requestAnimationFrame(f); else res(ts); }
      requestAnimationFrame(f);
    }));
    perf.sort((a, b) => a - b);
    report.perf = { medianFrameMs: +perf[60].toFixed(1), p95FrameMs: +perf[114].toFixed(1), enemies: (await page.evaluate(() => window.__game.state())).enemies };
    console.log(`   重さ：1フレームの中央値 ${report.perf.medianFrameMs}ms / 95% ${report.perf.p95FrameMs}ms（敵 ${report.perf.enemies}体、ヘッドレス環境なので目安）`);
    await shot(page, '21_heavy_390');
    await ctx.close();
  };

  // それぞれ別のページなので同時に走らせる（Day 51）。重さだけは、ほかの影響を受けないよう最後に1つで計る
  // 列は3本まで（Day 52：4本にすると描画が追いつかず、短い待ち時間のチェックが NG になった）
  // 長いものから順に置き、空いた列が次を取る（Day 53）
  const look360 = looks({ width: 360, height: 640, mobile: true, tag: '360' }), look1280 = looks({ width: 1280, height: 720, mobile: false, tag: '1280', dpr: 1 });
  const jobs = [phone, bgm, evoGems, balance, stageSim, shipSim('flare', 'フレア号', 55), shipSim('thunder', 'サンダー号', 55), shipSim('saturn', 'サターン号', 62, true), stageLook, newYear, ships, look1280, look360, resultView, titleView, smooth, noStorage, armor, laser, orbit, beam, dmgShare, bossHeal];
  const took = [], t0 = Date.now();
  await Promise.all([1, 2, 3].map(async () => { while (jobs.length) { const f = jobs.shift(), t = Date.now(); await f(); took.push([f.name || 'look', t - t0, Date.now() - t]); } }));
  report.took = took; console.log('   かかった時間（はじまり+長さ）：' + took.sort((a, b) => b[2] - a[2]).map(([n, a, d]) => `${n} ${(a / 1000).toFixed(0)}+${(d / 1000).toFixed(1)}s`).join('・'));
  await heavy();

  await browser.close();
  const size = fs.statSync(FILE).size;
  report.sizeKB = Math.round(size / 1024);
  check('ファイルの大きさが 400KB 以下', size <= 400 * 1024, `${report.sizeKB}KB`);
  check('エラーが0件', errors.length === 0, errors.slice(0, 5).join(' | '));
  report.checks = checks; report.errors = errors; report.screenshots = shots.map(f => path.relative(process.cwd(), f));
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
  const ng = checks.filter(c => !c.ok);
  console.log(`\n${ng.length ? 'NG' : 'ALL OK'}：チェック ${checks.length - ng.length}/${checks.length}　スクリーンショット ${shots.length}枚 → ${path.relative(process.cwd(), OUT)}/`);
  process.exit(ng.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
