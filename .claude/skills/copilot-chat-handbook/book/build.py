#!/usr/bin/env python3
"""Microsoft Copilot Chat 機能ハンドブックを組み立てる。

使い方（リポジトリの直下で）:
  python3 .claude/skills/copilot-chat-handbook/book/build.py

材料（すべてこのフォルダ）:
  content.json   … 表紙の情報・章・50機能の一覧（outline）・機能ページの本文（features）
  pages/*.html   … 表紙など、機能ページ以外のページ
  style.css      … 見た目（基調は紺 #1b365d と黄 #FFCD00。Copilot Cowork 活用事例集と同じ系統）
  app.js         … 画面での動き（章・ライセンスでの絞り込み、プロンプトのコピー、印刷）
  icons.svg      … アイコン（自作。Microsoft のロゴは使わない）
できあがり:
  pages/books/<meta.html>（pages/ の直下ではなく books/ に置き、サイトのトップページの一覧には出さない）

文章の中で使える書き方: **太字**、[[黄色のマーカー]]（プロンプト例では「書きかえる所」）
ページの中で使える置きかえ: {{TITLE}} {{TITLE_PRE}} {{TITLE_NAME}} {{TITLE_JP}} {{SUBTITLE}} {{EYEBROW}}
  {{VERSION}} {{EDITION}} {{EDITION_EN}} {{ASOF}} {{UPDATED}} {{TOTAL}} {{COUNT}} {{CHAPTERS_COVER}} {{ICON:名前}}
"""
import html
import json
import pathlib
import re
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.dont_write_bytecode = True
ROOT = HERE.parents[3]
C = json.loads((HERE / "content.json").read_text(encoding="utf-8"))
META = C["meta"]
CHAPTERS = {c["id"]: c for c in C["chapters"]}
OUTLINE = {no: (ch, t) for no, ch, t in C["outline"]}
FEATURES = sorted(C["features"], key=lambda f: f["no"])

FRONT = ["00_cover.html"]
BACK = []


def esc(s):
    return html.escape(str(s), quote=True)


def md(s):
    """文章の中の **太字** と [[マーカー]] を HTML にする（ほかはエスケープ）。"""
    t = esc(s)
    t = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", t)
    t = re.sub(r"\[\[(.+?)\]\]", r"<mark>\1</mark>", t)
    t = re.sub(r"→ No\.(\d+)", lambda m: f'→ <a class="xref" href="#f-{int(m.group(1)):02d}">No.{int(m.group(1)):02d}</a>', t)
    return t


def icon(name, cls="ic"):
    return f'<svg class="{cls}" aria-hidden="true"><use href="#i-{esc(name)}"/></svg>'


def fid(no):
    return f"f-{no:02d}"


# ---------- 対象ライセンス（2段） ----------
def render_license(f):
    """上の段：Copilot Chat (Basic)・M365 Copilot (Basic)（Chat の機能は2つの Basic で同じ）。下の段：M365 Copilot (Premium)。"""
    tier = f["tier"]
    basic_names = "".join(f"<span>{esc(n)}</span>" for n in C["tiers"]["basic"]["names"])
    prem_names = "".join(f"<span>{esc(n)}</span>" for n in C["tiers"]["premium"]["names"])
    if tier == "basic":
        b_state, b_txt = "on", "利用可"
    elif tier == "basic-partial":
        b_state, b_txt = "part", "一部利用可"
    else:
        b_state, b_txt = "off", "対象外"
    note = f'<p class="lic-note">{md(f["tier_note"])}</p>' if f.get("tier_note") else ""
    return f"""<div class="lic" aria-label="対象ライセンス">
      <p class="lic-h">{icon('key')}対象ライセンス</p>
      <div class="lic-row {b_state}"><p class="lic-n">{basic_names}</p><p class="lic-v"><i></i>{b_txt}</p></div>
      <div class="lic-row on"><p class="lic-n">{prem_names}</p><p class="lic-v"><i></i>利用可</p></div>
      {note}
    </div>"""


def render_where(f):
    items = "".join(f'<li>{icon(C["places"][w][0])}{esc(C["places"][w][1])}</li>' for w in f["where"])
    return f'<div class="where"><p class="where-h">利用できる場所</p><ul>{items}</ul></div>'


# ---------- 出力イメージ ----------
def render_output(o):
    kind = o["kind"]
    if kind == "appblock":
        return render_appblock(o)
    if kind == "report":
        return render_report(o)
    sys.exit(f"知らない出力イメージの種類 {kind}")


def render_appblock(o):
    rows = "".join(
        f'<div class="ab-in"><span class="k">{esc(k)}</span><span class="sl"><i style="width:{p}%"></i><b style="left:{p}%"></b></span>'
        f'<span class="v num">{esc(v)}<small>{esc(u)}</small></span></div>'
        for k, v, u, p in o["inputs"]
    )
    res = "".join(
        f'<div class="ab-r"><span class="k">{esc(k)}</span><span class="bar"><i style="width:{p}%"></i></span><span class="v num">{esc(v)}<small>円</small></span></div>'
        for k, v, p in o["results"]
    )
    tk, tv = o["total"]
    return f"""<div class="ox ox-app">
      <div class="ox-chat">
        <div class="ox-you"><p>{md(o['ask'])}</p></div>
        <div class="ox-cp"><p class="ox-who">{icon('spark')}Copilot</p><p>{md(o['reply'])}</p></div>
      </div>
      <div class="ab">
        <p class="ab-t">{icon('app')}{esc(o['app_title'])}<span class="ab-tag">App Block</span></p>
        <div class="ab-g">
          <div class="ab-ins">{rows}</div>
          <div class="ab-out">{res}<div class="ab-tot"><span>{esc(tk)}</span><b class="num">{esc(tv)}<small>円</small></b></div></div>
        </div>
      </div>
      <p class="ox-note">{md(o['note'])}画面はイメージです。実際の表示とは異なります。</p>
    </div>"""


def render_report(o):
    meta = "".join(f"<span>{esc(m)}</span>" for m in o["meta"])
    secs = []
    for i, (h, lines, cites) in enumerate(o["sections"]):
        ln = "".join(f'<i style="width:{w}%"></i>' for w in [96, 88, 72, 90, 64][:lines])
        ct = "".join(f'<sup class="num">{c}</sup>' for c in cites)
        chart = ""
        if i == 0 and o.get("chart"):
            chart = '<div class="rp-chart">' + "".join(f'<span style="height:{v}%"></span>' for v in o["chart"]) + "</div>"
        secs.append(f'<div class="rp-sec"><p class="rp-h">{esc(h)}{ct}</p><div class="rp-ln">{ln}</div>{chart}</div>')
    ex = "".join(f'<span class="chip">{esc(e)}</span>' for e in o["exports"])
    return f"""<div class="ox ox-rep">
      <div class="rp">
        <div class="rp-top"><p class="rp-k">{icon('doc')}Researcher のレポート</p><p class="rp-meta">{meta}</p></div>
        <p class="rp-title">{esc(o['title'])}</p>
        <div class="rp-body">{''.join(secs)}</div>
        <div class="rp-src"><span class="lb">{icon('quote')}出典</span><span class="num">[1] 会議資料　[2] Web 記事　[3] メール　[4] Web 記事 …</span></div>
      </div>
      <div class="rp-ex"><p class="lb">{icon('download')}書き出しの形式</p><div class="chips">{ex}</div></div>
      <p class="ox-note">{md(o['note'])}画面はイメージです。実際の表示とは異なります。</p>
    </div>"""


# ---------- 機能ページ ----------
def render_feature(f):
    ch = CHAPTERS[f["chapter"]]
    total = len(C["outline"])
    scenes = "".join(f'<li><span class="tag">{esc(d)}</span><span>{md(t)}</span></li>' for d, t in f["scenes"])
    steps = "".join(f'<li><span class="n num">{i}</span><span>{md(s)}</span></li>' for i, s in enumerate(f["steps"], 1))
    points = "".join(f"<li>{md(x)}</li>" for x in f["points"])
    cautions = "".join(f"<li>{md(x)}</li>" for x in f["cautions"])
    rel = "".join(
        f'<a href="#{fid(n)}"><span class="num">No.{n:02d}</span>{esc(OUTLINE[n][1])}</a>' for n in f["related"]
    )
    tier_attr = "basic" if f["tier"] in ("basic", "basic-partial") else "premium"
    return f"""
<section class="sheet feat" id="{fid(f['no'])}" data-chapter="{ch['id']}" data-tier="{tier_attr}" aria-label="No.{f['no']:02d} {esc(f['name'])}">
  <header class="f-top">
    <p class="f-ch"><span class="d">{icon(ch['icon'])}</span><span class="k num">CHAPTER {ch['id']:02d}</span><b>{esc(ch['name'])}</b></p>
    <p class="f-pos num"><span class="st">{esc(f['status'])}・{esc(META['asof'])}時点</span><span>No.{f['no']:02d}<span class="of"> / {total}</span></span></p>
  </header>
  <div class="f-head">
    <div class="f-main">
      <div class="f-no num">{f['no']:02d}</div>
      <div class="f-tt">
        <p class="f-name">{esc(f['name'])}</p>
        <h2 class="f-title">{md(f['title'])}</h2>
        <p class="f-lead">{md(f['lead'])}</p>
      </div>
    </div>
    <div class="f-side">
      {render_license(f)}
      {render_where(f)}
    </div>
  </div>
  <div class="f-two">
    <div class="f-box scene"><p class="lbl">{icon('user')}活用場面</p><ul>{scenes}</ul></div>
    <div class="f-box how"><p class="lbl">{icon('steps')}利用方法</p><ol>{steps}</ol></div>
  </div>
  <div class="f-prompt">
    <p class="lbl"><span>{icon('message')}プロンプト例</span><button class="copy" type="button">{icon('copy')}<span>コピー</span></button></p>
    <blockquote>{md(f['prompt'])}</blockquote>
    <p class="ph">黄色の部分を、業務の内容に合わせて書き換えてください。</p>
  </div>
  <div class="f-out">
    <p class="lbl">{icon('spark')}出力イメージ</p>
    {render_output(f['output'])}
  </div>
  <div class="f-two f-notes">
    <div class="f-box tip"><p class="lbl">{icon('check')}ポイント</p><ul>{points}</ul></div>
    <div class="f-box warn"><p class="lbl">{icon('alert')}注意事項</p><ul>{cautions}</ul></div>
  </div>
  <div class="f-foot">
    <p class="f-rel"><span class="lb">{icon('route')}関連機能</span>{rel}</p>
  </div>
</section>"""


# ---------- 自動で作る部分 ----------
def render_chapters_cover():
    out = []
    for c in C["chapters"]:
        nos = [no for no, ch, _ in C["outline"] if ch == c["id"]]
        out.append(
            f'<li><span class="n num">{c["id"]:02d}</span><b>{esc(c["name"])}</b>'
            f'<span class="r num">No.{min(nos):02d}–{max(nos):02d}</span></li>'
        )
    return "\n".join(out)


def topbar():
    chs = "".join(
        f'<option value="{c["id"]}">第{c["id"]}章 {esc(c["name"])}</option>' for c in C["chapters"]
    )
    return f"""<nav class="topbar" aria-label="冊子の操作">
  <a class="tb-brand" href="#cover"><span class="mk">{icon('chat')}</span>{esc(META['title'])}<span class="ver">v{esc(META['version'])}</span></a>
  <div class="tb-filters" role="group" aria-label="機能の絞り込み">
    <span class="tb-lbl">対象ライセンス</span>
    <button class="chip-btn" type="button" data-tier-btn="all" aria-pressed="true">すべて</button>
    <button class="chip-btn" type="button" data-tier-btn="basic" aria-pressed="false">Basic で利用可</button>
    <button class="chip-btn" type="button" data-tier-btn="premium" aria-pressed="false">Premium のみ</button>
    <span class="tb-lbl">章</span>
    <select class="tb-select" id="ch-select" aria-label="章で絞り込む"><option value="all">すべての章</option>{chs}</select>
  </div>
  <div class="tb-actions">
    <button class="tb-btn ghost" type="button" id="print-btn">{icon('print')}印刷</button>
  </div>
</nav>
<div class="filter-status" id="filter-status" role="status"><span>条件に合う機能 <b id="filter-count">0</b> 件</span><button type="button" id="filter-reset">すべてのページを表示</button></div>"""


def main():
    front = [(f, (HERE / "pages" / f).read_text(encoding="utf-8")) for f in FRONT]
    back = [(f, (HERE / "pages" / f).read_text(encoding="utf-8")) for f in BACK]
    order_ids = [re.search(r'<section class="sheet[^"]*" id="([^"]+)"', t).group(1) for _, t in front]
    order_ids += [fid(f["no"]) for f in FEATURES]
    order_ids += [re.search(r'<section class="sheet[^"]*" id="([^"]+)"', t).group(1) for _, t in back]
    pages = {pid: i + 1 for i, pid in enumerate(order_ids)}
    total = len(order_ids)

    body = "\n".join([t for _, t in front] + [render_feature(f) for f in FEATURES] + [t for _, t in back])
    body = body.replace("{{CHAPTERS_COVER}}", render_chapters_cover())

    def rep(m):
        key = m.group(1)
        if key.startswith("ICON:"):
            return icon(key[5:])
        vals = {
            "TITLE": META["title"], "TITLE_PRE": META["title_pre"], "TITLE_NAME": META["title_name"],
            "TITLE_JP": META["title_jp"], "SUBTITLE": META["subtitle"], "EYEBROW": META["eyebrow"],
            "VERSION": META["version"], "EDITION": META["edition"], "EDITION_EN": META["edition_en"],
            "ASOF": META["asof"], "UPDATED": META["updated"], "TOTAL": str(total), "COUNT": str(len(C["outline"])),
        }
        if key in vals:
            return esc(vals[key])
        sys.exit(f"知らない置きかえ {{{{{key}}}}} があります")

    body = re.sub(r"\{\{([A-Z_]+(?::[^}]+)?)\}\}", rep, body)

    # 機能ページの関連機能のうち、まだページがないものはリンクにしない（試作のあいだ）
    have = {fid(f["no"]) for f in FEATURES}
    body = re.sub(r'<a( class="xref")? href="#(f-\d\d)">(.*?)</a>',
                  lambda m: m.group(0) if m.group(2) in have else f'<span class="nolink{" xref" if m.group(1) else ""}">{m.group(3)}</span>', body)

    # 表紙以外のページの下に、冊子名とページ番号を入れる
    def add_folio(m):
        sec = m.group(0)
        pid = re.search(r'id="([^"]+)"', sec).group(1)
        if pid == "cover":
            return sec
        n = pages[pid]
        folio = (
            f'<footer class="folio"><span>{esc(META["title"])}</span><span>{esc(META["edition"])} ・ v{esc(META["version"])}</span>'
            f'<span class="pg">{n:02d} <span>/ {total}</span></span></footer>'
        )
        return sec[: -len("</section>")] + folio + "</section>"

    body = re.sub(r'<section class="sheet[^"]*" id="[^"]+".*?</section>', add_folio, body, flags=re.S)

    css = (HERE / "style.css").read_text(encoding="utf-8")
    js = (HERE / "app.js").read_text(encoding="utf-8")
    svg = (HERE / "icons.svg").read_text(encoding="utf-8")
    desc = f"Microsoft Copilot の Chat で使える{len(C['outline'])}の機能を、対象ライセンス・活用場面・利用方法・プロンプト例とあわせて紹介するハンドブック。"
    proto = '<p class="proto">試作版：表紙と機能ページ2件のみ</p>' if META.get("prototype") else ""
    out = f"""<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(META['title'])}</title>
<meta name="description" content="{esc(desc)}">
<meta name="generator" content="copilot-chat-handbook/build.py v{esc(META['version'])}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;700;900&family=Zen+Kaku+Gothic+New:wght@500;700;900&family=Outfit:wght@500;600;700;800&display=swap" rel="stylesheet">
<style>
{css}
</style>
</head>
<body>
{svg}
{topbar()}
{proto}
<main class="book">
{body}
</main>
<script>
{js}
</script>
</body>
</html>
"""
    dest = ROOT / "pages" / META.get("dir", "") / META["html"]
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(out, encoding="utf-8")
    print(f"OK: {dest.relative_to(ROOT)}（{total} ページ・機能ページ {len(FEATURES)} 件・v{META['version']}）")


if __name__ == "__main__":
    main()
