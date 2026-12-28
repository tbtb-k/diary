"""機能ページの「出力イメージ」（画面の見本）を HTML にする部品。build.py から使う。

どの見本も本物の画面の写しではなく、説明のための図。社名・人名・URL は入れない（人は「Aさん」など）。
種類（output.kind）と、content の書き方：
  chat     … ask, reply, bullets[], cites[], chips[], badge
  doc      … ask, reply, app, file, blocks[[h|p|li|t, 文字 or 行数]]
  sheet    … ask, reply, app, file, cols[], rows[[]], foot[]
  slides   … ask, reply, file, slides[{t, s?, b[]?, chart[]?}]
  image    … ask, reply, tiles[{art, label}], tools[]
  list     … ask?, reply?, head, items[{ic, t, s, m, hl?}], chips[]
  panel    … ask?, reply?, title, ic, fields[{type, label, ...}], buttons[]
  html     … ask, code[], preview{title, cards[[k,v]], rows[[]]}
  chart    … ask, reply, title, labels[], values[], unit, hl
  mindmap  … center, branches[[枝, [葉...]]]
  split    … win{type, app, title, ...}, ask, reply, bullets[]
  phone    … rec{title, time}, sum{title, bullets[]}
  appblock … （App Blocks 専用）
  report   … （Researcher 専用）
"""
import html
import re
import sys


def esc(s):
    return html.escape(str(s), quote=True)


def md(s):
    """文章の中の **太字** と [[マーカー]] を HTML にする（ほかはエスケープ）。"""
    t = esc(s)
    t = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", t)
    t = re.sub(r"\[\[(.+?)\]\]", r"<mark>\1</mark>", t)
    t = re.sub(r"→ No\.(\d+)", lambda m: f'→&nbsp;<a class="xref" href="#f-{int(m.group(1)):02d}">No.{int(m.group(1)):02d}</a>', t)
    return t


def mb(s):
    """吹き出しと注記の文。「ください。」「です。」などの文の終わりが、途中で折れて次の行に残らないようにする。"""
    return re.sub(r"(?:ください|ました|ません|でした|です|ます)。", lambda m: f'<span class="nw">{m.group(0)}</span>', md(s))


def icon(name, cls="ic"):
    return f'<svg class="{cls}" aria-hidden="true"><use href="#i-{esc(name)}"/></svg>'


NOTE = "画面はイメージです。実際の表示とは異なります。"


def note(o):
    return f'<p class="ox-note">{mb(o.get("note", "") + NOTE)}</p>'


def you(text):
    return f'<div class="ox-you"><p>{mb(text)}</p></div>'


def cp(o, compact=False):
    """Copilot の吹き出し。reply・bullets・cites・chips を持てる。"""
    parts = [f'<p class="ox-who">{icon("spark")}Copilot'
             + (f'<span class="ox-badge">{esc(o["badge"])}</span>' if o.get("badge") else "") + "</p>"]
    if o.get("reply"):
        parts.append(f"<p>{mb(o['reply'])}</p>")
    if o.get("bullets"):
        parts.append('<ul class="ox-ul">' + "".join(f"<li>{md(b)}</li>" for b in o["bullets"]) + "</ul>")
    if o.get("draft"):
        parts.append(f'<p class="ox-draft"><b>{esc(o["draft"][0])}</b>{mb(o["draft"][1])}</p>')
    if o.get("images"):
        parts.append('<div class="ox-imgs">' + "".join(
            f'<figure class="im">{art(i["art"])}<figcaption>{md(i["label"])}</figcaption></figure>' for i in o["images"]) + "</div>")
    if o.get("cites"):
        parts.append('<p class="ox-cites">' + "".join(
            f'<span><b class="num">{i}</b>{esc(c)}</span>' for i, c in enumerate(o["cites"], 1)) + "</p>")
    if o.get("chips"):
        parts.append('<p class="ox-chips">' + "".join(f"<span>{md(c)}</span>" for c in o["chips"]) + "</p>")
    return f'<div class="ox-cp{" sm" if compact else ""}">{"".join(parts)}</div>'


def files(o):
    if not o.get("files"):
        return ""
    return '<p class="ox-files">' + "".join(f"<span>{icon('doc')}{esc(f)}</span>" for f in o["files"]) + "</p>"


def chat_col(o):
    """左の細い列：依頼と短い返事。"""
    out = [files(o)]
    if o.get("ask"):
        out.append(you(o["ask"]))
    if o.get("reply") or o.get("bullets") or o.get("chips"):
        out.append(cp(o, compact=True))
    return f'<div class="ox-chat">{"".join(out)}</div>'


def chat_stack(o):
    """上に横長で置く会話：依頼（右）と返事（左）。"""
    out = [files(o)]
    if o.get("ask"):
        out.append(you(o["ask"]))
    if o.get("reply") or o.get("bullets") or o.get("chips"):
        out.append(cp(o))
    return f'<div class="ox-chat">{"".join(out)}</div>'


def win(app_icon, app, file, body, cls=""):
    f = f'<span class="fn">{esc(file)}</span>' if file else ""
    return (f'<div class="win {cls}"><p class="win-t">{icon(app_icon)}<span class="app">{esc(app)}</span>{f}'
            f'<span class="dots"><i></i><i></i><i></i></span></p><div class="win-b">{body}</div></div>')


def lines(n, widths=(96, 90, 78, 92, 70, 85, 60)):
    return '<div class="ln">' + "".join(f'<i style="width:{widths[i % len(widths)]}%"></i>' for i in range(n)) + "</div>"


APP_ICON = {"Word": "doc", "Excel": "sheet", "PowerPoint": "slides", "Pages": "doc", "PDF": "doc",
            "Outlook": "mail", "Teams": "meeting", "Edge": "web", "Copilot": "spark", "Notebooks": "book",
            "画面の共有": "monitor", "Windows": "monitor", "SharePoint": "list"}


# ---------- 種類ごと ----------
def k_chat(o):
    body = [files(o)]
    if o.get("ask"):
        body.append(you(o["ask"]))
    body.append(cp(o))
    if o.get("ask2"):
        body.append(you(o["ask2"]))
        body.append(cp(o["reply2"]))
    return f'<div class="ox ox-c"><div class="ox-chat">{"".join(body)}</div>{note(o)}</div>'


def blocks(bl):
    """文書やメールの本文：[種類（t・h・p・li・meta）, 文字 か 行の数] の並び。"""
    out = []
    for kind, v in bl:
        if kind == "t":
            out.append(f'<p class="d-t">{md(v)}</p>')
        elif kind == "h":
            out.append(f'<p class="d-h">{md(v)}</p>')
        elif kind == "p" and isinstance(v, int):
            out.append(lines(v))
        elif kind == "p":
            out.append(f'<p class="d-p">{md(v)}</p>')
        elif kind == "li":
            out.append(f'<p class="d-li">{md(v)}</p>')
        elif kind == "meta":
            out.append(f'<p class="d-meta">{md(v)}</p>')
    return "".join(out)


def k_doc(o):
    app = o.get("app", "Word")
    return (f'<div class="ox ox-pair">{chat_col(o)}{win(APP_ICON.get(app, "doc"), app, o.get("file"), blocks(o["blocks"]), "w-doc")}'
            f'{note(o)}</div>')


def is_num(v):
    return bool(re.fullmatch(r"[−\-+]?[\d,.]+(%|円|件|名|h|時間|日|pt)?", str(v)))


def table(cols, rows, foot=None):
    th = "".join(f'<th{" class=r" if i and all(is_num(r[i]) for r in rows) else ""}>{esc(c)}</th>' for i, c in enumerate(cols))
    tr = "".join("<tr>" + "".join(f'<td class="{"r num" if is_num(v) else ""}">{md(v)}</td>' for v in r) + "</tr>" for r in rows)
    tf = ""
    if foot:
        tf = "<tfoot><tr>" + "".join(f'<td class="{"r num" if is_num(v) else ""}">{md(v)}</td>' for v in foot) + "</tr></tfoot>"
    return f'<table class="sh"><thead><tr>{th}</tr></thead><tbody>{tr}</tbody>{tf}</table>'


def k_sheet(o):
    t = table(o["cols"], o["rows"], o.get("foot"))
    app = o.get("app", "Excel")
    return f'<div class="ox ox-pair">{chat_col(o)}{win(APP_ICON.get(app, "sheet"), app, o.get("file"), t, "w-sheet")}{note(o)}</div>'


def k_slides(o):
    sl = []
    for i, s in enumerate(o["slides"]):
        if i == 0:
            sl.append(f'<div class="sl first"><p class="sl-t">{md(s["t"])}</p><p class="sl-s">{md(s.get("s", ""))}</p></div>')
            continue
        inner = ""
        if s.get("b"):
            inner = '<ul>' + "".join(f"<li>{md(b)}</li>" for b in s["b"]) + "</ul>"
        if s.get("chart"):
            inner += '<div class="sl-ch">' + "".join(f'<span style="height:{v}%"></span>' for v in s["chart"]) + "</div>"
        sl.append(f'<div class="sl"><p class="sl-t">{md(s["t"])}</p>{inner}<span class="sl-n num">{s.get("n", i + 1)}</span></div>')
    body = f'<div class="sl-row">{"".join(sl)}</div>'
    if o.get("layout") == "stack":
        return f'<div class="ox ox-stack">{chat_stack(o)}{win("slides", "PowerPoint", o.get("file"), body, "w-slides")}{note(o)}</div>'
    return f'<div class="ox ox-pair">{chat_col(o)}{win("slides", "PowerPoint", o.get("file"), body, "w-slides")}{note(o)}</div>'


# 画像の見本（抽象的な絵。実在のものは描かない）
ART = {
    "skyline": '<rect width="120" height="90" fill="#cfdcec"/><circle cx="92" cy="22" r="10" fill="#FFCD00"/>'
               '<rect x="8" y="40" width="18" height="50" fill="#2c4b78"/><rect x="30" y="28" width="22" height="62" fill="#1b365d"/>'
               '<rect x="56" y="48" width="16" height="42" fill="#9fb1c9"/><rect x="76" y="34" width="20" height="56" fill="#2c4b78"/>'
               '<rect x="99" y="52" width="15" height="38" fill="#1b365d"/><rect x="0" y="84" width="120" height="6" fill="#0f2240"/>',
    # 夕暮れの街並み（No.23 の3案。No.37 のライブラリでも同じ絵を使う）
    "dusk_city": '<rect width="120" height="90" fill="#2c4b78"/><rect y="38" width="120" height="16" fill="#9fb1c9"/><rect y="54" width="120" height="36" fill="#ffdd4d"/>'
                 '<circle cx="60" cy="58" r="13" fill="#FFCD00"/><circle cx="60" cy="58" r="18" fill="#FFCD00" opacity=".35"/>'
                 '<path d="M0 80V52h14V40h12v18h8V46h12v34zM74 80V44h12v12h8V36h12v16h14v28z" fill="#1b365d"/><rect y="72" width="120" height="18" fill="#0f2240"/>'
                 '<path d="M4 57h3v3H4zM17 45h3v3h-3zM17 52h3v3h-3zM37 51h3v3h-3zM37 58h3v3h-3zM77 49h3v3h-3zM77 56h3v3h-3zM97 41h3v3h-3zM97 48h3v3h-3zM110 58h3v3h-3z" fill="#FFCD00"/>',
    "dusk_river": '<rect width="120" height="90" fill="#1b365d"/><rect y="34" width="120" height="14" fill="#2c4b78"/><rect y="48" width="120" height="8" fill="#ffdd4d"/>'
                  '<path d="M8 56V38h12v18zM22 56V30h14v26zM38 56V42h10v14zM74 56V34h12v22zM88 56V26h12v30zM102 56V40h12v16z" fill="#0f2240"/>'
                  '<path d="M48 56a12 12 0 0 1 24 0z" fill="#FFCD00"/><rect y="56" width="120" height="34" fill="#2c4b78"/>'
                  '<path d="M46 61h28v2H46zM50 66h20v2H50zM54 71h12v2H54z" fill="#FFCD00"/><path d="M8 60h28v2H8zM76 60h36v2H76zM16 67h18v2H16zM84 67h22v2H84z" fill="#9fb1c9" opacity=".6"/>'
                  '<path d="M26 35h3v3h-3zM26 42h3v3h-3zM92 31h3v3h-3zM92 38h3v3h-3zM78 40h3v3h-3zM12 44h3v3h-3z" fill="#FFCD00"/>',
    "dusk_snow": '<rect width="120" height="90" fill="#2c4b78"/><rect y="44" width="120" height="14" fill="#ffefa6"/><circle cx="92" cy="50" r="9" fill="#FFCD00"/>'
                 '<path d="M10 76V54l11-9 11 9v22zM38 76V46l13-11 13 11v30zM72 76V56l10-8 10 8v20z" fill="#1b365d"/>'
                 '<path d="m7 55 14-12 14 12-3 2-11-9-11 9zM35 47l16-14 16 14-3 2-13-11-13 11zM69 57l13-11 13 11-3 2-10-8-10 8z" fill="#fff"/>'
                 '<path d="M0 74c20-6 40 4 60 0s40-6 60 0v16H0z" fill="#e7edf5"/><path d="M18 60h6v6h-6zM48 54h6v6h-6zM48 64h6v6h-6zM79 62h6v6h-6z" fill="#FFCD00"/>'
                 '<g fill="#fff"><circle cx="14" cy="22" r="1.6"/><circle cx="34" cy="32" r="1.4"/><circle cx="58" cy="24" r="1.6"/><circle cx="76" cy="34" r="1.4"/><circle cx="104" cy="26" r="1.6"/><circle cx="108" cy="62" r="1.4"/><circle cx="24" cy="38" r="1.2"/><circle cx="88" cy="23" r="1.2"/></g>',
    # 健康イベントのポスター（No.25。会社の配色＝紺と黄。日時・会場・申し込み方法を入れる）
    "fair_a": '<rect width="120" height="90" fill="#e7edf5"/><rect x="29" y="3" width="62" height="84" fill="#fff"/><rect x="29" y="3" width="62" height="25" fill="#1b365d"/>'
              '<rect x="34" y="8" width="13" height="2" fill="#FFCD00"/><text x="34" y="20.5" font-size="8.2" font-weight="700" fill="#fff">健康イベント</text>'
              '<g font-size="4.6" font-weight="700" fill="#1b365d"><rect x="34" y="34" width="14" height="9" fill="#FFCD00"/><text x="36.4" y="40.2">日時</text><text x="51" y="40.4">1月22日 15:00</text>'
              '<rect x="34" y="47" width="14" height="9" fill="#FFCD00"/><text x="36.4" y="53.2">会場</text><text x="51" y="53.4">本社 1階ホール</text>'
              '<rect x="34" y="60" width="14" height="9" fill="#FFCD00"/><text x="36.4" y="66.2">申込</text><text x="51" y="66.4">社内サイトから</text></g><rect x="29" y="77" width="62" height="10" fill="#1b365d"/><rect x="34" y="81" width="22" height="2" fill="#9fb1c9"/>',
    "fair_b": '<rect width="120" height="90" fill="#e7edf5"/><rect x="29" y="3" width="62" height="84" fill="#1b365d"/><rect x="29" y="3" width="4" height="84" fill="#FFCD00"/>'
              '<text x="38" y="18" font-size="11.5" font-weight="700" fill="#fff">健康</text><text x="38" y="32" font-size="11.5" font-weight="700" fill="#FFCD00">イベント</text>'
              '<rect x="38" y="42" width="47" height="39" fill="#fff"/><g font-size="4.1" font-weight="700" fill="#1b365d"><text x="41" y="50.5">日時　1月22日 15:00</text><text x="41" y="62.5">会場　本社 1階ホール</text><text x="41" y="74.5">申込　社内サイトから</text></g>'
              '<path d="M41 54.5h41M41 66.5h41" stroke="#d5deea" stroke-width=".7"/>',
    "desk": '<rect width="120" height="90" fill="#f3f6fa"/><rect x="0" y="62" width="120" height="28" fill="#d5deea"/>'
            '<rect x="28" y="26" width="52" height="34" rx="2" fill="#1b365d"/><rect x="32" y="30" width="44" height="26" fill="#9fb1c9"/>'
            '<rect x="22" y="60" width="64" height="4" fill="#2c4b78"/><rect x="90" y="46" width="12" height="16" rx="2" fill="#FFCD00"/>'
            '<path d="M14 62V40c0-6 10-6 10 0v22" fill="#7d8a9e"/>',
    "leaf": '<rect width="120" height="90" fill="#fffbea"/><circle cx="60" cy="45" r="30" fill="#ffefa6"/>'
            '<path d="M40 62c0-22 18-36 40-36-2 22-18 38-40 36z" fill="#2c4b78"/><path d="M40 62 70 34" stroke="#fff" stroke-width="2"/>',
    # leaf の背景を明るい灰色に変え、絵を左に寄せて右に文字の余白を作ったもの（No.24 の「編集した画像」）
    "leaf_edit": '<rect width="120" height="90" fill="#e4e8ee"/><circle cx="34" cy="45" r="24" fill="#ffefa6"/>'
                 '<path d="M18 58.6c0-17.6 14.4-28.8 32-28.8-1.6 17.6-14.4 30.4-32 28.8z" fill="#2c4b78"/><path d="M18 58.6 42 36.2" stroke="#fff" stroke-width="1.6"/>'
                 '<rect x="67" y="24" width="44" height="42" rx="2" fill="none" stroke="#7d8a9e" stroke-width=".8" stroke-dasharray="2.5 2"/>',
    "wave": '<rect width="120" height="90" fill="#1b365d"/><path d="M0 60c20-12 40 12 60 0s40-12 60 0v30H0z" fill="#2c4b78"/>'
            '<path d="M0 70c20-10 40 10 60 0s40-10 60 0v20H0z" fill="#9fb1c9"/><circle cx="30" cy="26" r="9" fill="#FFCD00"/>',
    "poster": '<rect width="120" height="90" fill="#1b365d"/><rect x="0" y="0" width="8" height="90" fill="#FFCD00"/>'
              '<rect x="18" y="14" width="70" height="8" fill="#fff"/><rect x="18" y="27" width="52" height="5" fill="#9fb1c9"/>'
              '<rect x="18" y="58" width="40" height="14" rx="2" fill="#FFCD00"/><circle cx="96" cy="60" r="14" fill="#2c4b78"/>',
    "icons": '<rect width="120" height="90" fill="#fff"/><rect x="14" y="20" width="24" height="24" rx="6" fill="#1b365d"/>'
             '<rect x="48" y="20" width="24" height="24" rx="12" fill="#FFCD00"/><rect x="82" y="20" width="24" height="24" rx="6" fill="#9fb1c9"/>'
             '<rect x="14" y="54" width="24" height="5" fill="#d5deea"/><rect x="48" y="54" width="24" height="5" fill="#d5deea"/><rect x="82" y="54" width="24" height="5" fill="#d5deea"/>',
    "infographic": '<rect width="120" height="90" fill="#f3f6fa"/><rect x="10" y="10" width="60" height="7" fill="#1b365d"/>'
                   '<circle cx="28" cy="50" r="17" fill="none" stroke="#d5deea" stroke-width="8"/>'
                   '<path d="M28 33a17 17 0 0 1 16 22" fill="none" stroke="#FFCD00" stroke-width="8"/>'
                   '<rect x="60" y="36" width="50" height="6" fill="#2c4b78"/><rect x="60" y="48" width="36" height="6" fill="#9fb1c9"/><rect x="60" y="60" width="44" height="6" fill="#9fb1c9"/>',
    "scatter": '<rect width="120" height="90" fill="#1b365d"/><path d="M40 62c0-22 18-36 40-36-2 22-18 38-40 36z" fill="#2c4b78" opacity=".5"/>'
               + "".join(f'<rect x="{x}" y="{y}" width="{s}" height="{s}" fill="{c}"/>' for x, y, s, c in [
                   (44, 50, 5, "#FFCD00"), (52, 42, 4, "#9fb1c9"), (60, 36, 6, "#fff"), (70, 30, 4, "#FFCD00"), (78, 26, 3, "#9fb1c9"),
                   (50, 58, 3, "#fff"), (66, 46, 5, "#FFCD00"), (84, 36, 4, "#fff"), (92, 22, 3, "#FFCD00"), (40, 40, 3, "#9fb1c9"),
                   (74, 52, 3, "#9fb1c9"), (88, 48, 5, "#fff")]),
    "brand": '<rect width="120" height="90" fill="#fff"/><rect x="0" y="0" width="120" height="22" fill="#1b365d"/>'
             '<rect x="8" y="8" width="30" height="6" fill="#FFCD00"/><rect x="10" y="32" width="64" height="7" fill="#1b365d"/>'
             '<rect x="10" y="45" width="48" height="4" fill="#9fb1c9"/><rect x="10" y="53" width="56" height="4" fill="#9fb1c9"/>'
             '<rect x="80" y="32" width="30" height="40" fill="#FFCD00"/><rect x="0" y="82" width="120" height="8" fill="#1b365d"/>',
    "photo": '<rect width="120" height="90" fill="#d5deea"/><rect x="12" y="12" width="96" height="66" fill="#fff"/>'
             '<rect x="18" y="18" width="84" height="40" fill="#9fb1c9"/><path d="M18 58 46 34l18 16 12-10 26 18z" fill="#2c4b78"/>'
             '<rect x="18" y="63" width="50" height="4" fill="#1b365d"/><rect x="18" y="70" width="34" height="3" fill="#9fb1c9"/>',
}


def art(key):
    return f'<svg viewBox="0 0 120 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true">{ART[key]}</svg>'


def k_image(o):
    tiles = "".join(f'<figure class="im">{art(t["art"])}<figcaption>{md(t["label"])}</figcaption></figure>' for t in o["tiles"])
    tools = ""
    if o.get("tools"):
        tools = '<p class="im-tools">' + "".join(f"<span>{md(t)}</span>" for t in o["tools"]) + "</p>"
    n = len(o["tiles"])
    head = f'<p class="ls-h im-h">{icon("image")}{md(o["head"])}</p>' if o.get("head") else ""
    wide = " wide" if o.get("ratio") == "wide" else ""
    grid = f'<div class="im-wrap">{head}<div class="im-row{wide}" style="grid-template-columns:repeat({n},1fr)">{tiles}</div>{tools}</div>'
    if not (o.get("ask") or o.get("reply")):
        return f'<div class="ox">{grid}{note(o)}</div>'
    if o.get("layout") == "stack":
        return f'<div class="ox ox-stack">{chat_stack(o)}{grid}{note(o)}</div>'
    return f'<div class="ox ox-pair">{chat_col(o)}{grid}{note(o)}</div>'


def list_box(o):
    rows = []
    for it in o["items"]:
        m = f'<span class="m num">{md(it["m"])}</span>' if it.get("m") else ""
        rows.append(f'<li class="{"hl" if it.get("hl") else ""}"><span class="ic-b">{icon(it.get("ic", "doc"))}</span>'
                    f'<span class="tx"><b>{md(it["t"])}</b><small>{md(it.get("s", ""))}</small></span>{m}</li>')
    head = f'<p class="ls-h">{icon(o.get("head_ic", "list"))}{md(o["head"])}</p>' if o.get("head") else ""
    chips = ""
    if o.get("list_chips"):
        chips = '<p class="ox-chips ls-chips">' + "".join(f"<span>{md(c)}</span>" for c in o["list_chips"]) + "</p>"
    return f'<div class="ls">{head}<ul>{"".join(rows)}</ul>{chips}</div>'


def k_list(o):
    if o.get("ask") or o.get("reply"):
        return f'<div class="ox ox-pair">{chat_col(o)}{list_box(o)}{note(o)}</div>'
    return f'<div class="ox">{list_box(o)}{note(o)}</div>'


def field(f):
    t = f["type"]
    lab = f'<p class="pf-l">{md(f["label"])}</p>' if f.get("label") else ""
    if t == "options":
        ops = "".join(
            f'<li class="{"on" if on else ""}"><i></i><span><b>{md(name)}</b>{f"<small>{md(sub)}</small>" if sub else ""}</span></li>'
            for name, on, sub in f["opts"])
        return f'<div class="pf">{lab}<ul class="pf-op">{ops}</ul></div>'
    if t == "text":
        return f'<div class="pf">{lab}<p class="pf-in">{md(f["value"])}</p></div>'
    if t == "area":
        return f'<div class="pf">{lab}<p class="pf-in area">{md(f["value"])}</p></div>'
    if t == "select":
        return f'<div class="pf">{lab}<p class="pf-in sel">{md(f["value"])}<span class="cv"></span></p></div>'
    if t == "toggle":
        return f'<div class="pf tg"><p class="pf-l">{md(f["label"])}</p><span class="sw{" on" if f.get("on") else ""}"><i></i></span></div>'
    if t == "chips":
        return f'<div class="pf">{lab}<p class="pf-ch">' + "".join(f"<span>{md(c)}</span>" for c in f["items"]) + "</p></div>"
    if t == "files":
        return f'<div class="pf">{lab}<p class="pf-ch files">' + "".join(f"<span>{icon(ic)}{md(c)}</span>" for ic, c in f["items"]) + "</p></div>"
    sys.exit(f"知らない入力欄の種類 {t}")


def panel_box(o):
    fields = "".join(field(f) for f in o["fields"])
    cols = " two" if o.get("cols") == 2 else ""
    btn = ""
    if o.get("buttons"):
        btn = '<p class="pn-btn">' + "".join(
            f'<span class="{"pri" if i == len(o["buttons"]) - 1 else ""}">{md(b)}</span>' for i, b in enumerate(o["buttons"])) + "</p>"
    return (f'<div class="pn"><p class="pn-t">{icon(o.get("ic", "sliders"))}{md(o["title"])}</p>'
            f'<div class="pn-f{cols}">{fields}</div>{btn}</div>')


def k_panel(o):
    if o.get("ask") or o.get("reply"):
        return f'<div class="ox ox-pair">{chat_col(o)}{panel_box(o)}{note(o)}</div>'
    return f'<div class="ox">{panel_box(o)}{note(o)}</div>'


def k_html(o):
    def hl(line):
        s = esc(line)
        s = re.sub(r"(&lt;/?)([a-z0-9]+)", r'\1<span class="tg">\2</span>', s)
        s = re.sub(r"(&quot;.*?&quot;)", r'<span class="st">\1</span>', s)
        return s
    code = "".join(f'<span class="cl"><span class="ln num">{i}</span>{hl(l)}</span>' for i, l in enumerate(o["code"], 1))
    pv = o["preview"]
    cards = "".join(f'<div class="pv-c"><small>{esc(k)}</small><b class="num">{esc(v)}</b></div>' for k, v in pv.get("cards", []))
    tb = table(pv["cols"], pv["rows"]) if pv.get("rows") else ""
    prev = f'<p class="pv-h">{esc(pv["title"])}</p><div class="pv-cards">{cards}</div>{tb}'
    return (f'<div class="ox ox-html"><div class="ox-chat">{you(o["ask"])}</div>'
            f'<div class="hx">{win("code", "HTML", o.get("file"), f"<pre class=code>{code}</pre>", "w-code")}'
            f'{win("web", o.get("pv_label", "ブラウザーで表示"), None, prev, "w-pv")}</div>{note(o)}</div>')


def k_chart(o):
    mx = max(o["values"]) or 1
    bars = "".join(
        f'<div class="cb{" hl" if i == o.get("hl") else ""}"><span class="v num">{v:,}</span><i style="height:{round(v / mx * 100)}%"></i><span class="k">{esc(k)}</span></div>'
        for i, (k, v) in enumerate(zip(o["labels"], o["values"])))
    body = f'<p class="ch-t">{md(o["title"])}<small>{esc(o.get("unit", ""))}</small></p><div class="ch-bars">{bars}</div>'
    return f'<div class="ox ox-pair">{chat_col(o)}{win("chart", "グラフ", o.get("file"), body, "w-chart")}{note(o)}</div>'


def k_mindmap(o):
    br = o["branches"]
    left, right = br[: (len(br) + 1) // 2], br[(len(br) + 1) // 2:]
    W, H = 640, 146 if o.get("reply") else 200  # 下に会話を置くときは、図の上下の余白を詰める
    cx, cy = W / 2, H / 2
    parts = []

    def side(items, sgn):
        n = len(items)
        for i, (b, leaves) in enumerate(items):
            by = H * (i + 1) / (n + 1)
            bx = cx + sgn * 150
            parts.append(f'<path d="M{cx + sgn * 62} {cy} C{cx + sgn * 100} {cy} {bx - sgn * 60} {by} {bx - sgn * 52} {by}" class="mm-l"/>')
            parts.append(f'<rect x="{bx - 52}" y="{by - 13}" width="104" height="26" rx="13" class="mm-b"/>'
                         f'<text x="{bx}" y="{by + 4}" class="mm-bt">{esc(b)}</text>')
            m = len(leaves)
            for j, lf in enumerate(leaves):
                ly = by + (j - (m - 1) / 2) * 22
                lx = bx + sgn * 120
                parts.append(f'<path d="M{bx + sgn * 52} {by} C{bx + sgn * 70} {by} {lx - sgn * 52} {ly} {lx - sgn * 46} {ly}" class="mm-l thin"/>')
                anchor = "start" if sgn > 0 else "end"
                parts.append(f'<text x="{lx - sgn * 42}" y="{ly + 3.5}" text-anchor="{anchor}" class="mm-lt">{esc(lf)}</text>')

    side(left, -1)
    side(right, 1)
    parts.append(f'<rect x="{cx - 62}" y="{cy - 18}" width="124" height="36" rx="5" class="mm-c"/>'
                 f'<text x="{cx}" y="{cy + 5}" class="mm-ct">{esc(o["center"])}</text>')
    svg = f'<svg class="mm" viewBox="0 0 {W} {H}" role="img" aria-label="マインドマップの見本">{"".join(parts)}</svg>'
    # スマホ幅では図の文字が小さくなりすぎるので、同じ内容を縦に並べた形に切りかえる（style.css の .mm-m）
    rows = "".join(f'<li><b>{esc(b)}</b><span>{"".join(f"<i>{esc(lf)}</i>" for lf in leaves)}</span></li>' for b, leaves in br)
    small = f'<div class="mm-m" aria-hidden="true"><p>{esc(o["center"])}</p><ul>{rows}</ul></div>'
    box = win("book", "Workspaces", o.get("file"), svg + small, "w-mm")
    if o.get("ask") or o.get("reply"):
        return f'<div class="ox ox-stack">{box}{chat_stack(o)}{note(o)}</div>'
    return f'<div class="ox">{box}{note(o)}</div>'


def win_body(w):
    t = w["type"]
    if t == "mail":
        att = "".join(f'<span class="att">{icon("doc")}{esc(a)}</span>' for a in w.get("att", []))
        return (f'<p class="m-from"><span class="av">{esc(w["from"][0])}</span><b>{esc(w["from"])}</b><small>{esc(w.get("time", ""))}</small></p>'
                f'<p class="m-sub">{md(w["title"])}</p>{blocks(w["body"]) if w.get("body") else lines(w.get("lines", 5))}{f"<p class=m-att>{att}</p>" if att else ""}')
    if t in ("doc", "pdf", "web"):
        tag = {"doc": "", "pdf": '<span class="pdf">PDF</span>', "web": '<span class="pdf web">Web ページ</span>'}[t]
        extra = ""
        if w.get("chart"):
            extra = '<div class="sl-ch big">' + "".join(f'<span style="height:{v}%"></span>' for v in w["chart"]) + "</div>"
        if w.get("body"):
            return f'<p class="d-t">{tag}{md(w["title"])}</p>{blocks(w["body"])}'
        return f'<p class="d-t">{tag}{md(w["title"])}</p>{lines(w.get("lines", 6))}{extra}{lines(w.get("lines2", 0)) if w.get("lines2") else ""}'
    if t == "meeting":
        tiles = "".join(f'<span class="vt"><i>{esc(p)}</i></span>' for p in w["people"])
        tr = "".join(f'<p class="tr"><b>{esc(n)}</b>{md(x)}</p>' for n, x in w.get("transcript", []))
        return f'<p class="d-t">{md(w["title"])}<span class="live">会議中</span></p><div class="vg">{tiles}</div>{tr}'
    if t == "teamschat":
        msgs = "".join(f'<p class="tc"><span class="av">{esc(n[0])}</span><span><b>{esc(n)}</b>{md(x)}</span></p>' for n, x in w["msgs"])
        return f'<p class="d-t">{md(w["title"])}</p>{msgs}'
    if t == "screen" and w.get("dialog"):
        # 画面に出たエラーの表示を、点線の囲みで撮影しているところ（No.49）
        d = w["dialog"]
        btn = "".join(f"<i>{esc(b)}</i>" for b in d.get("buttons", []))
        return (f'<div class="scr err">{lines(3)}<div class="scr-sel"><span>{esc(w.get("sel", "選択した範囲"))}</span>'
                f'<div class="dlg"><p class="dlg-t">{icon("alert")}{esc(d["title"])}</p><p class="dlg-x">{esc(d["text"])}</p><p class="dlg-b">{btn}</p></div>'
                f'</div>{lines(2)}</div>')
    if t == "screen":
        return (f'<div class="scr"><div class="scr-a">{lines(3)}<div class="sl-ch big">' +
                "".join(f'<span style="height:{v}%"></span>' for v in w.get("chart", [40, 70, 55, 85])) +
                f'</div></div><div class="scr-sel"><span>{esc(w.get("sel", "選択した範囲"))}</span></div></div>')
    if t == "cal":
        rows = "".join(f'<p class="cal-r{" hl" if hl else ""}"><span class="num">{esc(a)}</span><b>{md(b)}</b></p>' for a, b, hl in w["rows"])
        return f'<p class="d-t">{md(w["title"])}</p>{rows}'
    sys.exit(f"知らない画面の種類 {t}")


def k_split(o):
    w = o["win"]
    app = w.get("app", "Outlook")
    left = win(APP_ICON.get(app, "doc"), app, w.get("file"), win_body(w), "w-sp")
    pane = [files(o)]
    if o.get("ask"):
        pane.append(you(o["ask"]))
    pane.append(cp(o, compact=True))
    side = f'<div class="cpane"><p class="cpane-t">{icon("spark")}{esc(o.get("pane", "Copilot"))}</p><div class="ox-chat">{"".join(pane)}</div></div>'
    return f'<div class="ox ox-split">{left}{side}{note(o)}</div>'


def k_phone(o):
    r, s = o["rec"], o["sum"]
    wave = "".join(f'<i style="height:{h}%"></i>' for h in [30, 55, 80, 45, 95, 60, 35, 70, 50, 85, 40, 65, 30, 75, 55, 90, 45, 60, 35, 50])
    p1 = (f'<div class="phn"><p class="ph-bar"><span class="num">9:41</span></p><p class="ph-k">{icon("mic")}{esc(r["title"])}</p>'
          f'<p class="ph-time num">{esc(r["time"])}</p><div class="wave">{wave}</div><p class="ph-stop"><span></span></p></div>')
    bl = "".join(f"<li>{md(b)}</li>" for b in s["bullets"])
    p2 = (f'<div class="phn"><p class="ph-bar"><span class="num">9:58</span></p><p class="ph-k">{icon("spark")}Copilot</p>'
          f'<p class="ph-st">{md(s["title"])}</p><ul class="ox-ul">{bl}</ul></div>')
    side = f'<div class="ph-side">{chat_col(o)}</div>' if o.get("ask") or o.get("reply") else ""
    return f'<div class="ox ox-phone">{p1}{p2}{side}{note(o)}</div>'


def k_appblock(o):
    rows = "".join(
        f'<div class="ab-in"><span class="k">{esc(k)}</span><span class="sl2"><i style="width:{p}%"></i><b style="left:{p}%"></b></span>'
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
        {you(o['ask'])}
        <div class="ox-cp"><p class="ox-who">{icon('spark')}Copilot</p><p>{md(o['reply'])}</p></div>
      </div>
      <div class="ab">
        <p class="ab-t">{icon('app')}{esc(o['app_title'])}<span class="ab-tag">App Block</span></p>
        <div class="ab-g">
          <div class="ab-ins">{rows}</div>
          <div class="ab-out">{res}<div class="ab-tot"><span>{esc(tk)}</span><b class="num">{esc(tv)}<small>円</small></b></div></div>
        </div>
      </div>
      {note(o)}
    </div>"""


def k_report(o):
    meta = "".join(f"<span>{esc(m)}</span>" for m in o["meta"])
    secs = []
    for i, (h, n, cites) in enumerate(o["sections"]):
        # n … 文字ならその文、並びなら箇条書き、数なら灰色の線の本数
        if isinstance(n, str):
            body = f'<p class="d-p">{md(n)}</p>'
        elif isinstance(n, list):
            body = "".join(f'<p class="d-li">{md(x)}</p>' for x in n)
        else:
            body = '<div class="rp-ln">' + "".join(f'<i style="width:{w}%"></i>' for w in [96, 88, 72, 90, 64][:n]) + "</div>"
        ct = "".join(f'<sup class="num">{c}</sup>' for c in cites)
        chart = ""
        if i == 0 and o.get("chart"):
            chart = '<div class="rp-chart">' + "".join(f'<span style="height:{v}%"></span>' for v in o["chart"]) + "</div>"
        secs.append(f'<div class="rp-sec"><p class="rp-h">{esc(h)}{ct}</p>{body}{chart}</div>')
    ex = "".join(f'<span class="chip">{esc(e)}</span>' for e in o["exports"])
    src = o.get("src", "[1] 会議資料　[2] Web 記事　[3] メール　[4] Web 記事 …")
    return f"""<div class="ox ox-rep">
      <div class="rp">
        <div class="rp-top"><p class="rp-k">{icon('doc')}{esc(o.get('kicker', 'Researcher のレポート'))}</p><p class="rp-meta">{meta}</p></div>
        <p class="rp-title">{esc(o['title'])}</p>
        <div class="rp-body">{''.join(secs)}</div>
        <div class="rp-src"><span class="lb">{icon('quote')}出典</span><span class="num">{esc(src)}</span></div>
      </div>
      <div class="rp-ex"><p class="lb">{icon(o.get('ex_icon', 'download'))}{esc(o.get('ex_title', '書き出しの形式'))}</p><div class="chips">{ex}</div></div>
      {note(o)}
    </div>"""


KINDS = {k[2:]: v for k, v in globals().items() if k.startswith("k_")}


def render_output(o):
    fn = KINDS.get(o["kind"])
    if not fn:
        sys.exit(f"知らない出力イメージの種類 {o['kind']}")
    return fn(o)
