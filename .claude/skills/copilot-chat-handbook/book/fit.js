// 機能ページの「出力イメージ」を、ページの余白に合わせて少し大きく表示する倍率を決める。
// 使い方（リポジトリの直下で）:
//   python3 .claude/skills/copilot-chat-handbook/book/build.py
//   node .claude/skills/copilot-chat-handbook/book/fit.js     … fit.json を書く
//   python3 .claude/skills/copilot-chat-handbook/book/build.py … fit.json の倍率で組み直す
// 倍率は 1.00〜MAX。下の「ポイント・注意事項」との間に KEEP px 以上の余白を残す。
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');
const MAX = 1.22, KEEP = 22;
const HERE = __dirname;
const C = JSON.parse(fs.readFileSync(path.join(HERE, 'content.json'), 'utf8'));
const html = path.resolve(HERE, '../../../../pages', C.meta.dir || '', C.meta.html);
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 900 } });
  await p.goto('file://' + html);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(800);
  const res = await p.evaluate(({ MAX, KEEP }) => {
    const st = document.createElement('style');
    st.textContent = '.f-foot{margin-top:10px !important}.feat>.sp{display:none !important}';
    document.head.appendChild(st);
    const out = {};
    for (const s of document.querySelectorAll('.sheet.feat')) {
      const ox = s.querySelector('.f-out > .ox');
      const kids = [...s.children].filter(c => !c.classList.contains('folio'));
      const slack = () => s.getBoundingClientRect().bottom - 34 - kids[kids.length - 1].getBoundingClientRect().bottom;
      ox.style.zoom = 1;
      if (slack() < KEEP + 4) { out[s.id] = 1; continue; }
      let lo = 1, hi = MAX;
      for (let i = 0; i < 10; i++) {
        const mid = (lo + hi) / 2;
        ox.style.zoom = mid;
        if (slack() >= KEEP) lo = mid; else hi = mid;
      }
      out[s.id] = Math.floor(lo * 100) / 100;
      ox.style.zoom = 1;
    }
    return out;
  }, { MAX, KEEP });
  fs.writeFileSync(path.join(HERE, 'fit.json'), JSON.stringify(res, null, 1) + '\n');
  const v = Object.values(res);
  console.log(`OK: fit.json（${v.length} ページ・倍率 ${Math.min(...v).toFixed(2)}〜${Math.max(...v).toFixed(2)}）`);
  await b.close();
})();
