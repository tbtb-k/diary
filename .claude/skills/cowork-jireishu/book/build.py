#!/usr/bin/env python3
"""Copilot Cowork 活用事例集を組み立てる。

使い方（リポジトリの直下で）:
  python3 .claude/skills/cowork-jireishu/book/build.py

材料（すべてこのフォルダ）:
  content.json   … 事例20件と5つの力の文章（いちばんよく直すところ）
  pages/*.html   … 表紙・はじめに・早見表など、事例以外のページ
  style.css      … 見た目
  app.js         … 画面での動き（絞り込み・コピー）
  icons.svg      … アイコン
  illust.py      … 事例の場面のイメージ図と、表紙の絵（SVG をうめこむ）
できあがり:
  pages/books/jirei_copilot-cowork-katsuyou-jireishu.html（PDF は pdf.js で作る）
  pages/ の直下ではなく books/ に置くのは、サイトのトップページの一覧に出さないため（トップページは pages/ の直下だけを並べる）

文章の中で使える書き方: **太字**、[[黄色のマーカー]]
ページの中で使える置きかえ: {{VERSION}} {{EDITION}} {{EDITION_EN}} {{ASOF}} {{UPDATED}}
  {{P:ページのid}}（そのページの番号） {{ICON:名前}}（アイコン） {{TOTAL}} {{COVER_ILLUST}}（表紙の絵）
"""
import html
import json
import pathlib
import re
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.dont_write_bytecode = True  # __pycache__ を作らない（リポジトリに入れないため）
import illust  # noqa: E402
ROOT = HERE.parents[3]
C = json.loads((HERE / "content.json").read_text(encoding="utf-8"))
META = C["meta"]
POWERS = {p["id"]: p for p in C["powers"]}
CASES = sorted(C["cases"], key=lambda c: c["no"])

FRONT = ["00_cover.html", "01_intro.html", "02_powers.html", "03_toc.html", "04_howto.html"]  # 事例が見開き（左が偶数ページ）で始まるよう、前のページは5枚
BACK = ["90_hayami.html", "91_tips.html", "92_tools.html", "93_before.html", "935_faq.html", "94_worksheet.html", "95_glossary.html"]


def esc(s):
    return html.escape(str(s), quote=True)


def md(s):
    """文章の中の **太字** と [[マーカー]] を HTML にする（ほかはエスケープ）。"""
    t = esc(s)
    t = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", t)
    t = re.sub(r"\[\[(.+?)\]\]", r"<mark>\1</mark>", t)
    return t


def icon(name, cls="ic"):
    return f'<svg class="{cls}" aria-hidden="true"><use href="#i-{esc(name)}"/></svg>'


def case_id(c):
    return f"case-{c['no']:02d}"


# ---------- 事例ページ ----------
def render_case(c):
    """事例のページ。content.json に "more" がある事例は、見開き2ページ（左：わかる／右：やってみる）にする。"""
    p = POWERS[c["power"]]
    two = bool(c.get("more"))
    tags = "".join(f'<span class="tag">{esc(d)}</span>' for d in [c["dept_label"]])
    if c["ready"] == "admin":
        ready = f'<span class="ready admin">{icon("key")}管理者の設定が必要</span>'
    else:
        ready = f'<span class="ready today">{icon("check")}Cowork があればすぐ試せる</span>'
    top = f"""<header class="c-top">
    <span class="c-power"><span class="d">{icon(p['icon'])}</span><span class="k">POWER {p['id']}</span><b>{esc(p['name'])}</b></span>
    <span class="c-tags">{tags}{ready}</span>
  </header>"""

    def steps(lst):
        return "".join(f"<li>{icon('user')}{md(x)}</li>" for x in lst)

    ch, cw = c["chat"], c["cowork"]
    chat_unit = f'<span class="unit">{esc(ch["unit"])}</span>' if ch.get("unit") else ""
    cw_unit = f'<span class="unit">{esc(cw["unit"])}</span>' if cw.get("unit") else ""
    flow = []
    for i, n in enumerate(c["flow"], 1):
        you = n.get("you")
        flow.append(
            f'<li class="{"you" if you else ""}"><span class="dot"><span class="s">{i}</span>{icon(n["icon"])}</span>'
            f'<span class="nl">{md(n["label"])}</span>'
            + (f'<span class="nt">{esc(you)}</span>' if you else "")
            + "</li>"
        )
    outs = "".join(f"<li>{icon(o['icon'])}<span>{md(o['label'])}</span></li>" for o in c["outputs"])
    uses = "".join(f"<span>{esc(u)}</span>" for u in c["uses"])
    cautions = "".join(f"<li><span>{md(x)}</span></li>" for x in c["cautions"])
    attrs = f'data-power="{c["power"]}" data-depts="{esc(" ".join(c["depts"]))}"'
    prompt = f"""<div class="c-prompt">
    <p class="lbl"><span>{icon('message')}そのまま使える頼み方</span><button class="copy" type="button">{icon('copy')}<span>コピー</span></button></p>
    <blockquote>{md(c['prompt'])}</blockquote>
    <p class="ph">{"黄色の部分を、自分の仕事に合わせて書きかえます。" if two else "○○・△△ などは、自分の仕事の内容に書きかえてください。"}</p>{render_variations(c) if two else ""}
  </div>"""
    next_box = f'<div class="c-box next"><p class="lbl">{icon("arrow")}もう一歩</p><p>{md(c["next"])}</p></div>'
    if two:
        middle = render_persona(c)
        bottom = f"""<div class="c-bottom two">
    <div class="c-box warn"><p class="lbl">{icon('alert')}ここに注意</p><ul>{cautions}</ul></div>
    {next_box}
  </div>"""
    else:
        middle = ""
        bottom = f"""{prompt}
  <div class="c-bottom">
    <div class="c-box out"><p class="lbl">{icon('spark')}できあがるもの</p><ul>{outs}</ul></div>
    <div class="c-box warn"><p class="lbl">{icon('alert')}ここに注意</p><ul>{cautions}</ul></div>
    {next_box}
  </div>"""
    page_a = f"""
<section class="sheet case{" two" if two else ""}" id="{case_id(c)}" {attrs} aria-label="事例{c['no']:02d} {esc(c['title'])}">
  {top}
  <div class="c-head">
    <div class="c-no num">{c['no']:02d}</div>
    <div>
      <h2 class="c-title"><span class="ol">{c['no']:02d}　</span>{md(c['title'])}</h2>
      <p class="c-lead">{md(c['lead'])}</p>
    </div>
  </div>
  <div class="c-scene"><div class="sx"><span class="q">こんな場面、ありませんか</span><p>{md(c['scene'])}</p></div>{illust.scene_svg(c['no'])}</div>
  {middle}
  <div class="c-compare">
    <div class="cmp chat">
      <div class="cmp-h"><span class="who">Copilot Chat だと</span><span class="cnt"><i>あなたの作業</i><b>{len(ch['you'])}<small>つ</small></b></span></div>
      <p class="cmp-can">{md(ch['can'])}。<span class="nw">でも、そこから先は――</span></p>
      {chat_unit}
      <ul class="ysteps">{steps(ch['you'])}</ul>
    </div>
    <div class="cmp-arrow">{icon('arrow')}</div>
    <div class="cmp cw">
      <div class="cmp-h"><span class="who">Copilot Cowork なら</span><span class="cnt"><i>あなたの作業</i><b>{len(cw['you'])}<small>つ</small></b></span></div>
      <p class="cmp-can">あいだの作業は、Cowork が進めます。<span class="nw">あなたの出番は――</span></p>
      {cw_unit}
      <ul class="ysteps">{steps(cw['you'])}</ul>
    </div>
  </div>
  <div class="c-flow">
    <p class="lbl"><span>{icon('route')}Cowork の動き</span><span class="uses"><i>使うもの</i>{uses}</span></p>
    <ol class="flow">{''.join(flow)}</ol>
  </div>
  {bottom}
</section>"""
    if not two:
        return page_a
    m = c["more"]
    page_b = f"""
<section class="sheet case-more" id="{case_id(c)}-2" {attrs} aria-label="事例{c['no']:02d} やってみる">
  <div class="m-head">
    <div class="m-no num">{c['no']:02d}</div>
    <div><p class="m-eye">TRY IT ・ 事例{c['no']:02d}のつづき</p><h3 class="m-title">やってみる</h3><p class="m-sub">{md(c['title'])}</p></div>
  </div>
  <div class="m-grid">
    <div class="m-talk">
      <p class="lbl"><span>{icon('chat')}Cowork とのやりとり</span><span class="img-note">イメージ</span></p>
      <ol class="talk">{render_dialogue(m['dialogue'])}</ol>
      <p class="m-note">やりとりのイメージです。実際の画面やことばとはちがいます。</p>
    </div>
    <div class="m-sample">
      <p class="lbl"><span>{icon('spark')}できあがりの見本</span></p>
      {render_sample(m['sample'])}
    </div>
  </div>
  {prompt}
  <div class="m-bottom">
    <div class="c-box prep"><p class="lbl">{icon('check')}準備するもの</p><ul>{''.join(f'<li><span>{md(x)}</span></li>' for x in m['prep'])}</ul></div>
    <div class="c-box trbl"><p class="lbl">{icon('alert')}うまくいかないときは</p><dl>{''.join(f'<div><dt>{md(q)}</dt><dd>{md(a)}</dd></div>' for q, a in m['trouble'])}</dl></div>
  </div>
</section>"""
    return page_a + page_b


def hm(minutes):
    h, mm = divmod(minutes, 60)
    return (f"{h}時間" if h else "") + (f"{mm}分" if mm else "")


def render_persona(c):
    """左ページの「○○さんの場合・かかる時間」。人物は1行にして、時間の棒は横いっぱいに使う。"""
    m = c["more"]
    ps, t = m["persona"], m["time"]
    tb = sum(x for _, x in t["before"])
    ta = sum(x for _, x in t["after"])

    per = f'（{esc(t["per"])}）' if t.get("per") else ""  # 「毎朝」「1件あたり」など

    def row(cls, label, lst, total, width, note=""):
        items = "".join(f"<li><span>{md(s)}</span><b>{x}分</b></li>" for s, x in lst)
        nt = f'<li class="tm-aside">{md(note)}</li>' if note else ""
        return (f'<div class="tm-row {cls}"><span class="tm-l">{label}</span>'
                f'<span class="tm-track"><span class="tm-bar" style="width:{width:.1f}%" title="{label}：約{hm(total)}"></span></span>'
                f'<b class="tm-t">約{hm(total)}</b><ul>{items}{nt}</ul></div>')

    return f"""<div class="c-persona">
    <div class="ps">{illust.avatar_svg()}<p class="ps-t"><b class="ps-name">{esc(ps['name'])}の場合</b><span class="ps-role">{esc(ps['role'])}</span><span class="ps-note">{md(ps['note'])}</span></p>
      <p class="lbl"><span>{icon('clock')}かかる時間{per}</span><span class="img-note">目安（モデルケース）</span></p></div>
    {row("before", "いつもの手順", t["before"], tb, 100)}
    {row("after", "Cowork に頼むと", t["after"], ta, max(ta / tb * 100, 3), t.get("note", ""))}
  </div>"""


def render_dialogue(turns):
    """右ページの「Cowork とのやりとり」（イメージ）。
    who: you（あなた）／cw（Cowork）／sys（「翌朝 8:30」のような時間の区切り）
    cw の kind: say（ふつうの返事。buttons も付けられる）／status（進みぐあい）／ask（選択肢で質問）
                approve（送る前の確認。preview と icon）／card（設定の確認カード。title・rows・buttons）"""
    out = []

    def btns(lst):
        if not lst:
            return ""
        return '<div class="btns">' + "".join(f'<span class="b{" pri" if i == 0 else ""}">{esc(b)}</span>' for i, b in enumerate(lst)) + "</div>"

    for t in turns:
        if t["who"] == "you":
            out.append(f'<li class="t-you"><p>{md(t["text"])}</p></li>')
            continue
        if t["who"] == "sys":
            out.append(f'<li class="t-sys"><span>{md(t["text"])}</span></li>')
            continue
        kind = t.get("kind", "say")
        who = f'<span class="who">{icon("send")}Cowork</span>'
        if kind == "status":
            items = "".join(f"<li>{icon('check')}<span>{md(x)}</span></li>" for x in t["items"])
            out.append(f'<li class="t-cw st">{who}<ul>{items}</ul></li>')
        elif kind == "ask":
            opts = "".join(f'<li class="{"on" if i == t.get("picked") else ""}"><i></i>{md(o)}</li>' for i, o in enumerate(t.get("options", [])))
            opts = f'<ul class="opts">{opts}</ul>' if opts else ""
            out.append(f'<li class="t-cw qa">{who}<p>{md(t["text"])}</p>{opts}{btns(t.get("buttons"))}</li>')
        elif kind == "approve":
            out.append(f'<li class="t-cw ap">{who}<p>{md(t["text"])}</p><div class="pv">{icon(t.get("icon", "calendar"))}<span>{md(t["preview"])}</span></div>{btns(t.get("buttons"))}</li>')
        elif kind == "card":
            rows = "".join(f"<div><dt>{esc(k)}</dt><dd>{md(v)}</dd></div>" for k, v in t["rows"])
            text = f'<p>{md(t["text"])}</p>' if t.get("text") else ""
            out.append(f'<li class="t-cw ap cd">{who}{text}<div class="cdb"><p class="cd-t">{icon(t.get("icon", "clock"))}{md(t["title"])}</p><dl>{rows}</dl></div>{btns(t.get("buttons"))}</li>')
        else:
            out.append(f'<li class="t-cw">{who}<p>{md(t["text"])}</p>{btns(t.get("buttons"))}</li>')
    return "".join(out)


def render_sample(s):
    """右ページの「できあがりの見本」。label 以外はどれも省ける。
    icon（見出しのアイコン）／fields（[項目, 中身] の表）／body_title と body（本文の行。numbered:false で番号なしの文章）
    table（{"head": [...], "rows": [[...], ...]}）／note（小さな注記）
    extra_title と extra（2つめの見本。extra_kind:"post" なら Teams の投稿のような文章、ふだんは [左, 右] の一覧）"""
    parts = [f'<p class="smp-k">{icon(s.get("icon", "doc"))}{esc(s["label"])}</p>']
    if s.get("fields"):
        parts.append("<dl>" + "".join(f"<div><dt>{esc(k)}</dt><dd>{md(v)}</dd></div>" for k, v in s["fields"]) + "</dl>")
    if s.get("body"):
        if s.get("body_title"):
            parts.append(f'<p class="smp-bt">{esc(s["body_title"])}</p>')
        if s.get("numbered", True):
            parts.append("<ol>" + "".join(f"<li>{md(x)}</li>" for x in s["body"]) + "</ol>")
        else:
            parts.append('<div class="smp-p">' + "".join(f"<p>{md(x)}</p>" for x in s["body"]) + "</div>")
    if s.get("table"):
        t = s["table"]
        head = "".join(f"<th>{esc(h)}</th>" for h in t["head"])
        rows = "".join("<tr>" + "".join(f"<td>{md(x)}</td>" for x in r) + "</tr>" for r in t["rows"])
        parts.append(f'<table class="smp-tb"><thead><tr>{head}</tr></thead><tbody>{rows}</tbody></table>')
    if s.get("note"):
        parts.append(f'<p class="smp-n">{md(s["note"])}</p>')
    out = '<div class="smp">' + "".join(parts) + "</div>"
    if s.get("extra"):
        ex_ic = icon(s.get("extra_icon", "list"))
        if s.get("extra_kind") == "post":
            body = "".join(f"<p>{md(x)}</p>" for x in s["extra"])
            out += f'<div class="smp2 post"><p class="smp-k">{ex_ic}{esc(s["extra_title"])}</p><div class="pst">{body}</div></div>'
        else:
            items = "".join(f"<li><b>{esc(a)}</b><span>{md(b)}</span></li>" for a, b in s["extra"])
            out += f'<div class="smp2"><p class="smp-k">{ex_ic}{esc(s["extra_title"])}</p><ul>{items}</ul></div>'
    return out


def render_variations(c):
    vs = c["more"].get("variations") or []
    if not vs:
        return ""
    cards = "".join(f'<div class="var"><span class="tag">{esc(v["dept"])}</span><p>{md(v["text"])}</p></div>' for v in vs)
    return f'\n    <div class="vars"><p class="vl">{icon("route")}こんなふうにも頼めます</p><div class="var-g">{cards}</div></div>'


# ---------- 自動で作る部分 ----------
def render_powers_cover():
    return "\n".join(
        f'<div class="cv-pw"><span class="d">{icon(p["icon"])}</span><b>{esc(p["name"])}</b><span>{esc(p["sub"])}</span></div>'
        for p in C["powers"]
    )


def render_powers(pages):
    rows = []
    for p in C["powers"]:
        cs = [c for c in CASES if c["power"] == p["id"]]
        links = "".join(
            f'<a href="#{case_id(c)}"><span class="num">{c["no"]:02d}</span><span>{esc(short_title(c))}</span></a>' for c in cs
        )
        rows.append(
            f"""<div class="pw-row">
  <div class="pw-ic">{icon(p['icon'])}<span class="n">{p['id']}</span></div>
  <div><p class="pw-name">{esc(p['name'])}<small>{esc(p['sub'])}</small></p><p class="pw-desc">{md(p['desc'])}</p>
  <p class="pw-chat"><span class="c">Chat だと</span>{md(p['chat'])}</p></div>
  <div class="pw-cases">{links}</div>
</div>"""
        )
    return "\n".join(rows)


def short_title(c):
    t = c.get("short") or c["title"]
    return t


def render_toc(pages):
    out = []
    for p in C["powers"]:
        cs = [c for c in CASES if c["power"] == p["id"]]
        badge = '<span class="badge-admin">設定が必要</span>'
        items = "".join(
            f'<a href="#{case_id(c)}"><span class="num n">{c["no"]:02d}</span>'
            f'<span class="t">{esc(c["title"])}{badge if c["ready"] == "admin" else ""}'
            f'<small>{esc(c["dept_label"])}</small></span><span class="p">p.{pages[case_id(c)]}</span></a>'
            for c in cs
        )
        out.append(
            f'<div class="toc-grp"><h3><span class="d">{icon(p["icon"])}</span>力{p["id"]}　{esc(p["name"])}<span class="ol">　</span><small>{esc(p["sub"])}</small></h3>{items}</div>'
        )
    return "\n".join(out)


def render_hayami(pages):
    rows = []
    for c in CASES:
        p = POWERS[c["power"]]
        ready = '<span class="badge-admin">設定が必要</span>' if c["ready"] == "admin" else "すぐ試せる"
        rows.append(
            f'<tr><td class="n">{c["no"]:02d}</td><td class="t"><a href="#{case_id(c)}">{esc(c["title"])}</a></td>'
            f'<td class="d">{esc(c["dept_label"])}</td>'
            f'<td class="p"><span class="pp"><i>{icon(p["icon"])}</i>{esc(p["name"])}</span></td>'
            f'<td class="w"><s>{len(c["chat"]["you"])}</s> → {len(c["cowork"]["you"])}</td>'
            f'<td class="r">{ready}</td></tr>'
        )
    return (
        '<table class="hy"><thead><tr><th>No.</th><th>事例</th><th>部署</th><th>力</th><th>あなたの作業</th><th>準備</th></tr></thead><tbody>'
        + "".join(rows)
        + "</tbody></table>"
    )


def topbar():
    pw = "".join(
        f'<button class="chip-btn" type="button" data-power-btn="{p["id"]}" aria-pressed="false">{icon(p["icon"])}{esc(p["name"])}</button>'
        for p in C["powers"]
    )
    used = []
    for c in CASES:
        for d in c["depts"]:
            if d not in used:
                used.append(d)
    order = [d for d in C["depts"] if d in used] + [d for d in used if d not in C["depts"]]
    opts = "".join(f'<option value="{esc(d)}">{esc(d)}</option>' for d in order)
    return f"""<nav class="topbar" aria-label="冊子の操作">
  <a class="tb-brand" href="#cover"><span class="mk">{icon('send')}</span>Copilot Cowork 活用事例集<span class="ver">v{esc(META['version'])}</span></a>
  <div class="tb-filters" role="group" aria-label="事例の絞り込み">
    <span class="tb-lbl">力で探す</span>
    <button class="chip-btn" type="button" data-power-btn="all" aria-pressed="true">すべて</button>
    {pw}
    <span class="tb-lbl">部署</span>
    <select class="tb-select" id="dept-select" aria-label="部署で絞り込む"><option value="all">すべての部署</option>{opts}</select>
  </div>
  <div class="tb-actions">
    <a class="tb-btn primary" href="{esc(META['pdf'])}" download>{icon('download')}PDF</a>
    <button class="tb-btn ghost" type="button" id="print-btn">{icon('print')}印刷</button>
  </div>
</nav>
<div class="filter-status" id="filter-status" role="status"><span>条件に合う事例 <b id="filter-count">20</b> 件</span><button type="button" id="filter-reset">すべてのページを表示</button></div>"""


def main():
    # 1) ページの並びと番号を決める
    front = [(f, (HERE / "pages" / f).read_text(encoding="utf-8")) for f in FRONT]
    back = [(f, (HERE / "pages" / f).read_text(encoding="utf-8")) for f in BACK]
    order_ids = []
    for _, t in front:
        order_ids.append(re.search(r'<section class="sheet[^"]*" id="([^"]+)"', t).group(1))
    for c in CASES:
        order_ids.append(case_id(c))
        if c.get("more"):
            order_ids.append(case_id(c) + "-2")
    for _, t in back:
        order_ids.append(re.search(r'<section class="sheet[^"]*" id="([^"]+)"', t).group(1))
    pages = {pid: i + 1 for i, pid in enumerate(order_ids)}
    total = len(order_ids)

    # 2) 中身を組む
    sheets = [t for _, t in front] + [render_case(c) for c in CASES] + [t for _, t in back]
    body = "\n".join(sheets)
    body = body.replace("{{POWERS_COVER}}", render_powers_cover())
    body = body.replace("{{COVER_ILLUST}}", illust.cover_svg())
    body = body.replace("{{POWERS}}", render_powers(pages))
    body = body.replace("{{TOC}}", render_toc(pages))
    body = body.replace("{{HAYAMI}}", render_hayami(pages))

    def rep(m):
        key = m.group(1)
        if key.startswith("P:"):
            pid = key[2:]
            if pid not in pages:
                sys.exit(f"ページ {pid} が見つかりません（{{{{P:{pid}}}}}）")
            return str(pages[pid])
        if key.startswith("ICON:"):
            return icon(key[5:])
        vals = {
            "VERSION": META["version"], "EDITION": META["edition"], "EDITION_EN": META["edition_en"],
            "ASOF": META["asof"], "UPDATED": META["updated"], "TOTAL": str(total),
        }
        if key in vals:
            return esc(vals[key])
        sys.exit(f"知らない置きかえ {{{{{key}}}}} があります")

    body = re.sub(r"\{\{([A-Z_]+(?::[^}]+)?)\}\}", rep, body)

    # 3) 表紙以外のページの下に、冊子名とページ番号を入れる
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
    desc = "Copilot Chat では届かなかった20の仕事を、Copilot Cowork に任せる活用事例集（モデルケース）。HTML と PDF。"
    out = f"""<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(META['title'])}</title>
<meta name="description" content="{esc(desc)}">
<meta name="generator" content="cowork-jireishu/build.py v{esc(META['version'])}">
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
    print(f"OK: {dest.relative_to(ROOT)}（{total} ページ・事例 {len(CASES)} 件・v{META['version']}）")


if __name__ == "__main__":
    main()
