// AI社員オフィス（pages/office_ai-shain.html）の通しチェック。
// リポジトリの直下で：node .claude/skills/office-manager/check.js [画像の保存先フォルダ]
// ページをブラウザで開いて、エラーが出ないこと・依頼ボード・名簿・会話・朝会・会議室・使用量メーター・改善提案ボードが動くことを確かめ、
// パソコン幅とスマホ幅のスクリーンショットを撮る（画像は自分の目で見て確かめる）。
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const OUT = path.resolve(process.argv[2] || '/tmp/office-check');
fs.mkdirSync(OUT, { recursive:true });
const TYPES = { '.html':'text/html; charset=utf-8', '.json':'application/json', '.svg':'image/svg+xml', '.png':'image/png', '.js':'text/javascript' };

async function run(b, name, viewport){
  const p = await b.newPage({ viewport, deviceScaleFactor:1 });
  const errs = [];
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  p.on('console', m => { if(m.type() === 'error' && !/api\.github\.com|Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
  await p.route('http://site.test/**', route => {
    const u = new URL(route.request().url());
    const f = path.join(ROOT, decodeURIComponent(u.pathname));
    if(!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return route.fulfill({ status:404, body:'not found' });
    route.fulfill({ status:200, body:fs.readFileSync(f), headers:{ 'content-type':TYPES[path.extname(f)] || 'application/octet-stream' } });
  });
  await p.goto('http://site.test/pages/office_ai-shain.html', { waitUntil:'load' });
  await p.waitForTimeout(4000);
  const info = await p.evaluate(() => ({
    roster:document.querySelectorAll('#roster li').length,
    staff:STAFF.length,
    reqs:document.querySelectorAll('#reqs li').length,
    reqsText:document.getElementById('reqs').innerText.slice(0, 300),
    office:!!office, officeFailed,
    summary:typeof window.officeSummary === 'function' && !!window.officeSummary().staff.length,
    talksBox:!!document.getElementById('tlist') && document.getElementById('tlist').children.length > 0,
    talks:talks.length,
    meters:!!document.getElementById('usage') && document.getElementById('usage').children.length > 0 && !!document.getElementById('cost') && document.getElementById('cost').children.length > 0,
    ideas:!!document.getElementById('ilist') && document.getElementById('ilist').children.length > 0 && !/読み込み中/.test(document.getElementById('ilist').innerText),
    budget:!document.getElementById('budget').hidden && /\d+\s*\/\s*\d+/.test(document.getElementById('budget').innerText),
  }));
  await p.screenshot({ path:path.join(OUT, name + '_full.png'), fullPage:true });
  await p.locator('.map-card').screenshot({ path:path.join(OUT, name + '_map.png') });
  await p.click('#roster button[data-id="manager"]');
  await p.waitForTimeout(900);
  await p.click('#talk-chips button:has-text("依頼の状況は？")');
  await p.waitForTimeout(1400);
  const talk = await p.evaluate(() => document.getElementById('talk-log').innerText.slice(-300));
  await p.locator('#talk').screenshot({ path:path.join(OUT, name + '_talk.png') });
  await p.keyboard.press('Escape');
  await p.click('#meet-btn');
  await p.waitForTimeout(800);
  const meetingOpen = await p.evaluate(() => !document.getElementById('talk').hidden);
  await p.click('#talk-chips button:has-text("解散")');
  await p.locator('#order').screenshot({ path:path.join(OUT, name + '_order.png') });
  await p.locator('#talks').screenshot({ path:path.join(OUT, name + '_talks.png') });
  await p.locator('#meters').screenshot({ path:path.join(OUT, name + '_meters.png') });
  await p.locator('#ideas').screenshot({ path:path.join(OUT, name + '_ideas.png') });
  let replayOk = true;
  if(info.talks){
    await p.click('#tlist .tbtn >> nth=0');
    await p.waitForTimeout(2600);
    replayOk = await p.evaluate(() => !document.getElementById('talk').hidden && document.querySelectorAll('#talk-log .msg').length >= 2);
    await p.keyboard.press('Escape');
  }
  await p.close();
  const ng = [];
  if(errs.length) ng.push(...errs);
  if(info.roster !== info.staff) ng.push(`名簿の人数 ${info.roster} が STAFF の ${info.staff} 人と合いません`);
  if(!info.office) ng.push('office.json を読めませんでした（形が壊れていないか、python3 .claude/skills/office-manager/office.py check で確かめる）');
  if(!info.reqs) ng.push('依頼ボードが空です');
  if(!info.summary) ng.push('officeSummary（トップページの窓が読む値）が動きません');
  if(!/依頼/.test(talk)) ng.push('オフィス管理エージェントが「依頼の状況は？」に答えませんでした');
  if(!meetingOpen) ng.push('朝会が開きませんでした');
  if(!info.talksBox) ng.push('会議室（やりとりの記録）が表示されていません');
  if(!info.budget) ng.push('会議室の「今週のサブエージェント」の回数が表示されていません（office.json の budget を確かめる）');
  if(!info.meters) ng.push('使用量メーター（#usage・#cost）が表示されていません（office.json の usage・cost を確かめる）');
  if(!info.ideas) ng.push('改善提案ボード（#ilist）が表示されていません（office.json の ideas を確かめる）');
  if(!replayOk) ng.push('会議室の「▶ 会議室で再生」で記録が再生されませんでした');
  return { name, ng, info, talk };
}

(async () => {
  const b = await chromium.launch();
  const res = [await run(b, 'desktop', { width:1360, height:900 }), await run(b, 'phone', { width:390, height:844 })];
  await b.close();
  res.forEach(r => console.log(`${r.ng.length ? 'NG' : 'OK'} ${r.name}：名簿 ${r.info.roster} 人・依頼ボード ${r.info.reqs} 行・会議室の記録 ${r.info.talks} 件` + (r.ng.length ? '\n  - ' + r.ng.join('\n  - ') : '')));
  console.log(`スクリーンショット：${OUT}`);
  process.exit(res.some(r => r.ng.length) ? 1 : 0);
})();
