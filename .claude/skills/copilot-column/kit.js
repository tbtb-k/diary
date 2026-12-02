// Copilot に渡す文（ページの JavaScript が data-kit の節から組み立てる文）を表示し、長さを確かめる。
// 使い方: node .claude/skills/copilot-column/kit.js pages/column_YYYYMMDD.html
// 終了コード: 0 = OK、1 = NG（6,000 字を超える・見出しが欠けている・ページのエラー）
const { chromium } = require('playwright');
const path = require('path');
const HEADS = ['【Copilot への指示】', '【形式】', '【素材】', '◆ まずは基本情報', '◆ ひとことで言うと', '◆ こんなときに便利',
  '◆ 使い方は3ステップ', '◆ そのまま使える頼み方の例', '◆ うまく使うコツと注意点', '◆ うまく出てこないときは', '◆ 今週の5分チャレンジ', '◆ 出典'];
(async () => {
  const file = path.resolve(process.argv[2] || '');
  const b = await chromium.launch();
  const p = await b.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + file);
  const t = await p.textContent('#kit-text');
  await b.close();
  console.log(t);
  const ng = [];
  if (t.length > 6000) ng.push(`長すぎます（${t.length} 字。6,000 字以内）`);
  for (const h of HEADS) if (!t.includes(h)) ng.push(`見出し「${h}」がありません`);
  if (errs.length) ng.push('ページのエラー: ' + errs.join(' / '));
  if (/\[object|undefined|null/.test(t)) ng.push('組み立てに失敗した文字（undefined など）があります');
  console.log(`---- ${t.length} 字`);
  ng.forEach(x => console.log('NG  ' + x));
  if (!ng.length) console.log('OK');
  process.exit(ng.length ? 1 : 0);
})();
