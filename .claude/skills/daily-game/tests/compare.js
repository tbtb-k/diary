// ほしくずサバイバーのバランスくらべ（合否はつけない。水曜のバランス調整や、強化を足した日に使う。Day 52）
// 使い方（リポジトリのルートで）:
//   node .claude/skills/daily-game/tests/compare.js [ボット] [種の範囲] [選び方,選び方,…] [ゲームのHTML] [ステージ,ステージ,…] [機体,機体,…]
//   ボット：human（ふつうの人役・はじめの値）／smart／near（smart より敵のそばで戦う。Day 62）／idle
//   選び方：taste（好み・はじめの値）／default（playtest と同じ）／first:armor（出たら必ず選ぶ）／give:armor（はじめから2段持つ）
//   ステージ（Day 54）：sky（いつもの星空・はじめの値）／comet／jelly／heavy／bomb／newyear／xmas／all（全部）
//   機体（Day 55）：star（スター号・はじめの値）／flare／thunder／saturn／all（全部）
//   例）装甲とナノリペアを24回ずつ：compare.js human 1-24 taste,give:armor,give:regen
// 4つのページで同時に回す。human は24回で15〜20秒ほど。1分で終わるくらいの回数に分けて使う
const { chromium } = require('playwright');
const path = require('path');
const { BOTS } = require('./bots.js');
const [, , bot = 'human', range = '1-12', picks = 'taste', file = 'pages/game_hoshikuzu-survivor.html', st = 'sky', sh = 'star'] = process.argv;
const stages = st === 'all' ? ['sky', 'comet', 'jelly', 'heavy', 'bomb', 'newyear', 'xmas'] : st.split(',');
const ships = sh === 'all' ? ['star', 'flare', 'thunder', 'saturn'] : sh.split(',');
const [from, to] = range.split('-').map(Number);

(async () => {
  const t0 = Date.now(), jobs = [], rows = [];
  for (const ship of ships) for (const stage of stages) for (const pick of picks.split(',')) for (let seed = from; seed <= (to || from); seed++) jobs.push([bot, seed, pick, stage, ship]);
  const browser = await chromium.launch();
  await Promise.all([0, 1, 2, 3].map(async () => {
    const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage();
    await page.goto('file://' + path.resolve(file), { waitUntil: 'load' });
    await page.waitForFunction(() => window.__game);
    await page.addScriptTag({ content: BOTS });
    while (jobs.length) {
      rows.push(await page.evaluate(([bot, seed, pick, stage, ship]) => {
        window.__hsStage = stage;
        const G = window.__game, B = window.__bots, [kind, id] = pick.split(':'), taste = B.taste(seed);
        G.start(seed, true, ship);
        if (kind === 'give') { G.debug.give(id, 2); const p = G.world().player; p.hp = p.maxHp; }
        const choose = kind === 'default' ? B.choose : kind === 'first' ? (ids, g) => ids.includes(id) ? ids.indexOf(id) : taste(ids, g) : taste;
        const s = G.sim(460, bot === 'human' ? B.human(seed) : B[bot], choose);
        return { ship, stage, pick, seed, t: s.t, clear: s.clear, lv: s.level, evo: [s.evolved, s.orbEvolved, s.novaEvolved, s.sparkEvolved].filter(Boolean).length, dealt: G.world().dealt || {} };
      }, jobs.shift()));
    }
  }));
  await browser.close();
  for (const ship of ships) for (const stage of stages) for (const pick of picks.split(',')) {
    const r = rows.filter(x => x.pick === pick && x.stage === stage && x.ship === ship).sort((a, b) => a.seed - b.seed), c = r.filter(x => x.clear), avg = k => r.reduce((a, x) => a + x[k], 0) / r.length;
    // 武器ごとのダメージの割合（その武器でダメージを出した回だけの平均）と、進化した数の平均（Day 57）
    const share = {}; for (const x of r) { const sum = Object.values(x.dealt).reduce((a, v) => a + v, 0) || 1; for (const k in x.dealt) (share[k] = share[k] || []).push(x.dealt[k] / sum * 100); }
    const shares = Object.keys(share).sort().map(k => `${k} ${(share[k].reduce((a, v) => a + v, 0) / share[k].length).toFixed(0)}%(${share[k].length}回)`).join(' ');
    console.log(`${bot} ${ship.padEnd(7)} ${stage.padEnd(6)} ${pick.padEnd(12)} 平均 ${avg('t').toFixed(0)}秒  クリア ${c.length}/${r.length}  Lv${avg('lv').toFixed(1)}  ボス戦 ${c.map(x => Math.round(x.t - 300)).join('・') || '-'}秒  倒れた ${r.filter(x => !x.clear).map(x => Math.round(x.t)).join('・') || '-'}秒\n      進化 平均${avg('evo').toFixed(2)}こ  割合 ${shares}`);
  }
  console.log(`（${((Date.now() - t0) / 1000).toFixed(0)}秒で計測）`);
})().catch(e => { console.error(e); process.exit(1); });
