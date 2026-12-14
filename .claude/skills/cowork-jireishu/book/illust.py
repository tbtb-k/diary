"""事例ページの「こんな場面」のイメージ図と、表紙の絵（SVG）。

build.py から読みこんで、HTML に直接うめこみます（画像ファイルは使わない）。
- 色は冊子と同じ紺 #1b365d と黄 #FFCD00 が基本。ほかは薄い紺と、注意の赤を少しだけ。
- 文字は数字と記号だけ（日本語は本文に書く）。人は顔のない、上半身だけのシルエット。
- 事例の図は viewBox 220×120。SCENES[事例の番号]() で SVG の中身を返します。

図を直したら、python3 illust.py で一覧（スクラッチ用の HTML）を出して見比べられます。
"""

N, N6, N3, N15, N1, N05 = "#1b365d", "#2c4b78", "#9fb1c9", "#d5deea", "#e7edf5", "#f3f6fa"
W, Y, Y3, Y15, Y05 = "#ffffff", "#FFCD00", "#ffdd4d", "#ffefa6", "#fff6cf"
A = "#a8432b"
SW = 2


def f(v):
    return f"{v:g}"


def rr(x, y, w, h, r=4, fill=W, stroke=N, sw=SW, extra=""):
    st = f' stroke="{stroke}" stroke-width="{f(sw)}"' if stroke else ""
    return f'<rect x="{f(x)}" y="{f(y)}" width="{f(w)}" height="{f(h)}" rx="{f(r)}" fill="{fill}"{st}{extra}/>'


def ln(x1, y1, x2, y2, stroke=N, sw=SW, dash=None, cap="round"):
    d = f' stroke-dasharray="{dash}"' if dash else ""
    return (f'<line x1="{f(x1)}" y1="{f(y1)}" x2="{f(x2)}" y2="{f(y2)}" stroke="{stroke}" '
            f'stroke-width="{f(sw)}" stroke-linecap="{cap}"{d}/>')


def ci(cx, cy, r, fill=W, stroke=N, sw=SW):
    st = f' stroke="{stroke}" stroke-width="{f(sw)}"' if stroke else ""
    return f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(r)}" fill="{fill}"{st}/>'


def pa(d, fill="none", stroke=N, sw=SW, extra=""):
    st = f' stroke="{stroke}" stroke-width="{f(sw)}" stroke-linecap="round" stroke-linejoin="round"' if stroke else ""
    return f'<path d="{d}" fill="{fill}"{st}{extra}/>'


def tx(x, y, s, size=10, fill=N, weight=800, anchor="middle"):
    return (f'<text x="{f(x)}" y="{f(y)}" font-size="{f(size)}" font-weight="{weight}" fill="{fill}" '
            f'text-anchor="{anchor}" dominant-baseline="central">{s}</text>')


def g(inner, x=0, y=0, s=1, rot=0):
    t = f"translate({f(x)} {f(y)})"
    if rot:
        t += f" rotate({f(rot)})"
    if s != 1:
        t += f" scale({f(s)})"
    return f'<g transform="{t}">{inner}</g>'


# ---------- 部品 ----------
def bg(blobs=((70, 64, 50),), dots=True):
    """うしろの淡い丸と、小さな飾り。"""
    out = "".join(ci(x, y, r, N1, None) for x, y, r in blobs)
    if dots:
        out += ci(206, 16, 3, Y, None) + ci(14, 104, 2.4, N3, None) + ci(196, 106, 2, N3, None)
    return out


def person(x, y, s=1, shirt=N, hair=N, tilt=0):
    """顔のない上半身。(x, y) は頭の中心。"""
    body = pa(f"M{-17},{34} C{-17},{20} {-10},{13} 0,{13} C{10},{13} {17},{20} {17},{34} Z", shirt, None)
    collar = pa("M-5,13 L0,20 L5,13", "none", W, 1.6)
    head = ci(0, 0, 9.5, W, N, SW)
    hairp = pa("M-9.6,-1 A9.6,9.6 0 0 1 9.6,-1 Q4,-6 -2,-4.2 Q-6,-3 -9.6,-1 Z", hair, None)
    return g(body + collar + head + hairp, x, y, s, tilt)


def laptop(x, y, w=46, h=30, screen=W, inner=""):
    out = rr(x, y, w, h, 3, screen)
    out += inner
    out += pa(f"M{f(x - 6)},{f(y + h + 2)} L{f(x + w + 6)},{f(y + h + 2)} L{f(x + w + 2)},{f(y + h + 7)} L{f(x - 2)},{f(y + h + 7)} Z", N15, N, SW)
    return out


def envelope(x, y, w=30, h=20, fill=W, flap=N):
    return rr(x, y, w, h, 2.5, fill) + pa(f"M{f(x + 2)},{f(y + 3)} L{f(x + w / 2)},{f(y + h * 0.58)} L{f(x + w - 2)},{f(y + 3)}", "none", flap, 1.8)


def doc(x, y, w=26, h=34, lines=4, fill=W, accent=None):
    c = 7
    out = pa(f"M{f(x)},{f(y + 3)} Q{f(x)},{f(y)} {f(x + 3)},{f(y)} L{f(x + w - c)},{f(y)} L{f(x + w)},{f(y + c)} "
             f"L{f(x + w)},{f(y + h - 3)} Q{f(x + w)},{f(y + h)} {f(x + w - 3)},{f(y + h)} L{f(x + 3)},{f(y + h)} "
             f"Q{f(x)},{f(y + h)} {f(x)},{f(y + h - 3)} Z", fill, N, SW)
    out += pa(f"M{f(x + w - c)},{f(y)} L{f(x + w - c)},{f(y + c)} L{f(x + w)},{f(y + c)}", N1, N, 1.6)
    for i in range(lines):
        ly = y + 12 + i * 6
        if ly > y + h - 5:
            break
        ww = (w - 10) * (0.62 if i == lines - 1 else 1)
        out += ln(x + 5, ly, x + 5 + ww, ly, accent if (accent and i == 0) else N3, 2.2)
    return out


def calendar(x, y, w=60, h=50, cols=5, rows=3, marks=(), header=N):
    out = rr(x, y, w, h, 4)
    out += pa(f"M{f(x)},{f(y + 13)} L{f(x)},{f(y + 4)} Q{f(x)},{f(y)} {f(x + 4)},{f(y)} L{f(x + w - 4)},{f(y)} "
              f"Q{f(x + w)},{f(y)} {f(x + w)},{f(y + 4)} L{f(x + w)},{f(y + 13)} Z", header, N, SW)
    out += ln(x + 14, y - 4, x + 14, y + 5, N, 2.4) + ln(x + w - 14, y - 4, x + w - 14, y + 5, N, 2.4)
    cw, chh = (w - 10) / cols, (h - 20) / rows
    for r in range(rows):
        for cc in range(cols):
            cx, cy = x + 5 + cc * cw, y + 16 + r * chh
            fill = marks[r * cols + cc] if r * cols + cc < len(marks) else None
            out += rr(cx + 1, cy + 1, cw - 2, chh - 2, 1.5, fill or N05, None)
    return out


def clock(cx, cy, r=12, hh=3, mm=0, face=W):
    import math
    out = ci(cx, cy, r, face)
    a_m = math.radians(mm * 6 - 90)
    a_h = math.radians((hh % 12 + mm / 60) * 30 - 90)
    out += ln(cx, cy, cx + math.cos(a_h) * r * 0.5, cy + math.sin(a_h) * r * 0.5, N, 2.2)
    out += ln(cx, cy, cx + math.cos(a_m) * r * 0.75, cy + math.sin(a_m) * r * 0.75, N, 1.8)
    out += ci(cx, cy, 1.6, N, None)
    return out


def bubble(x, y, w, h, fill=W, tail="left", inner=""):
    if tail == "left":
        t = f"M{f(x + 8)},{f(y + h)} L{f(x + 4)},{f(y + h + 7)} L{f(x + 15)},{f(y + h)}"
    elif tail == "right":
        t = f"M{f(x + w - 15)},{f(y + h)} L{f(x + w - 4)},{f(y + h + 7)} L{f(x + w - 8)},{f(y + h)}"
    else:
        t = ""
    out = rr(x, y, w, h, min(h / 2, 8), fill)
    if t:
        out += pa(t + " Z", fill, N, SW) + ln(x + 9, y + h, x + 14, y + h, fill, 2.6)
    return out + inner


def qmark(x, y, r=7, fill=W, ch="?", col=N):
    return ci(x, y, r, fill) + tx(x, y + 0.5, ch, r * 1.45, col)


def badge(x, y, s, fill=A, col=W, h=13):
    w = max(h, 6 + len(s) * 6.4)
    return rr(x - w / 2, y - h / 2, w, h, h / 2, fill, W, 1.6) + tx(x, y + 0.5, s, 9, col, 800)


def check(x, y, r=8, fill=Y):
    return ci(x, y, r, fill) + pa(f"M{f(x - r * .42)},{f(y + r * .02)} L{f(x - r * .08)},{f(y + r * .36)} L{f(x + r * .45)},{f(y - r * .3)}", "none", N, 2.2)


def spark(x, y, s=5, fill=Y):
    return pa(f"M{f(x)},{f(y - s)} Q{f(x + s * .22)},{f(y - s * .22)} {f(x + s)},{f(y)} Q{f(x + s * .22)},{f(y + s * .22)} {f(x)},{f(y + s)} "
              f"Q{f(x - s * .22)},{f(y + s * .22)} {f(x - s)},{f(y)} Q{f(x - s * .22)},{f(y - s * .22)} {f(x)},{f(y - s)} Z", fill, None)


def sweat(x, y, s=1):
    return pa(f"M{f(x)},{f(y)} Q{f(x + 4 * s)},{f(y + 6 * s)} {f(x)},{f(y + 8 * s)} Q{f(x - 4 * s)},{f(y + 6 * s)} {f(x)},{f(y)} Z", W, N, 1.6)


def arrow(x1, y1, x2, y2, dash="4 4", col=N):
    import math
    a = math.atan2(y2 - y1, x2 - x1)
    hx, hy = x2 - math.cos(a) * 1, y2 - math.sin(a) * 1
    l1 = (hx - math.cos(a - 0.5) * 7, hy - math.sin(a - 0.5) * 7)
    l2 = (hx - math.cos(a + 0.5) * 7, hy - math.sin(a + 0.5) * 7)
    return ln(x1, y1, x2, y2, col, 2, dash) + pa(f"M{f(l1[0])},{f(l1[1])} L{f(hx)},{f(hy)} L{f(l2[0])},{f(l2[1])}", "none", col, 2)


def sheet(x, y, w=50, h=40, rows=4, cols=3, hl=()):
    out = rr(x, y, w, h, 3)
    out += pa(f"M{f(x)},{f(y + 9)} L{f(x)},{f(y + 3)} Q{f(x)},{f(y)} {f(x + 3)},{f(y)} L{f(x + w - 3)},{f(y)} Q{f(x + w)},{f(y)} {f(x + w)},{f(y + 3)} L{f(x + w)},{f(y + 9)} Z", N1, N, SW)
    rh = (h - 9) / rows
    for i in range(1, rows):
        out += ln(x + 2, y + 9 + i * rh, x + w - 2, y + 9 + i * rh, N15, 1.4)
    for j in range(1, cols):
        out += ln(x + j * w / cols, y + 10, x + j * w / cols, y + h - 2, N15, 1.4)
    for (r, c) in hl:
        out += rr(x + c * w / cols + 2, y + 9 + r * rh + 2, w / cols - 4, rh - 4, 1.5, Y15, None)
    return out


def bars(x, y, w, h, vals=(0.45, 0.7, 0.55, 0.9), hi=3):
    out = ""
    bw = w / (len(vals) * 1.6)
    for i, v in enumerate(vals):
        bx = x + i * bw * 1.6 + bw * 0.3
        out += rr(bx, y + h - h * v, bw, h * v, 1.2, Y if i == hi else N3, None)
    return out + ln(x, y + h, x + w, y + h, N, 1.6)


def slide(x, y, w=56, h=36, inner=None):
    out = rr(x, y, w, h, 3)
    out += ln(x + 6, y + 7, x + w * 0.5, y + 7, N, 2.4)
    out += inner if inner is not None else bars(x + 7, y + 12, w - 14, h - 17)
    return out


def browser(x, y, w=70, h=48, head=N1, inner=""):
    out = rr(x, y, w, h, 4)
    out += pa(f"M{f(x)},{f(y + 11)} L{f(x)},{f(y + 4)} Q{f(x)},{f(y)} {f(x + 4)},{f(y)} L{f(x + w - 4)},{f(y)} Q{f(x + w)},{f(y)} {f(x + w)},{f(y + 4)} L{f(x + w)},{f(y + 11)} Z", head, N, SW)
    for i, c in enumerate((A, Y, N3)):
        out += ci(x + 6 + i * 5.5, y + 5.6, 1.7, c, None)
    return out + inner


def field(x, y, w, h=7, fill=N05, stroke=N3):
    return rr(x, y, w, h, 2, fill, stroke, 1.3)


def folder(x, y, w=34, h=24, fill=Y15):
    return pa(f"M{f(x)},{f(y + 4)} Q{f(x)},{f(y)} {f(x + 4)},{f(y)} L{f(x + 11)},{f(y)} L{f(x + 14)},{f(y + 4)} L{f(x + w - 3)},{f(y + 4)} "
              f"Q{f(x + w)},{f(y + 4)} {f(x + w)},{f(y + 7)} L{f(x + w)},{f(y + h - 3)} Q{f(x + w)},{f(y + h)} {f(x + w - 3)},{f(y + h)} "
              f"L{f(x + 3)},{f(y + h)} Q{f(x)},{f(y + h)} {f(x)},{f(y + h - 3)} Z", fill, N, SW)


def phone(x, y, w=26, h=44, inner=""):
    return rr(x, y, w, h, 5) + rr(x + 3, y + 6, w - 6, h - 12, 2, N05, None) + ln(x + w / 2 - 3, y + 3, x + w / 2 + 3, y + 3, N, 1.6) + inner


def sun(cx, cy, r=9):
    import math
    out = ""
    for i in range(8):
        a = math.radians(i * 45)
        out += ln(cx + math.cos(a) * (r + 3), cy + math.sin(a) * (r + 3), cx + math.cos(a) * (r + 7), cy + math.sin(a) * (r + 7), Y, 2.4)
    return out + ci(cx, cy, r, Y, N, SW)


def cup(x, y):
    return (pa(f"M{f(x)},{f(y)} L{f(x + 16)},{f(y)} L{f(x + 14)},{f(y + 16)} Q{f(x + 13.5)},{f(y + 18)} {f(x + 11.5)},{f(y + 18)} "
               f"L{f(x + 4.5)},{f(y + 18)} Q{f(x + 2.5)},{f(y + 18)} {f(x + 2)},{f(y + 16)} Z", W, N, SW)
            + pa(f"M{f(x + 15.5)},{f(y + 4)} Q{f(x + 22)},{f(y + 4)} {f(x + 21)},{f(y + 9)} Q{f(x + 20)},{f(y + 12)} {f(x + 14.6)},{f(y + 11)}", "none", N, 1.8)
            + pa(f"M{f(x + 6)},{f(y - 4)} q2,-3 0,-6 M{f(x + 10.5)},{f(y - 4)} q2,-3 0,-6", "none", N3, 1.6))


def suitcase(x, y, w=34, h=26):
    return (rr(x + w / 2 - 7, y - 6, 14, 8, 3, "none", N, SW) + rr(x, y, w, h, 4, Y) + ln(x + 9, y + 2, x + 9, y + h - 2, N, 1.8)
            + ln(x + w - 9, y + 2, x + w - 9, y + h - 2, N, 1.8))


def building(x, y, w=40, h=56):
    out = rr(x, y, w, h, 2, W)
    for r in range(4):
        for c in range(3):
            out += rr(x + 6 + c * 11, y + 7 + r * 11, 6, 6, 1, Y15 if (r + c) % 3 == 0 else N1, None)
    return out + rr(x + w / 2 - 5, y + h - 10, 10, 10, 1, N, None)


def magnifier(x, y, r=9):
    return ln(x + r * .7, y + r * .7, x + r * 1.6, y + r * 1.6, N, 3.4) + ci(x, y, r, Y05, N, SW)


def headset(x, y):
    """person の頭 (x, y) にかぶせるヘッドセット。"""
    return pa(f"M{f(x - 10.5)},{f(y + 1)} A10.5,10.5 0 0 1 {f(x + 10.5)},{f(y + 1)}", "none", N, 2.2) + rr(x - 13, y - 2, 5, 8, 2, Y, N, 1.6) + pa(f"M{f(x - 10.5)},{f(y + 5)} Q{f(x - 9)},{f(y + 12)} {f(x - 2)},{f(y + 12)}", "none", N, 1.6)


def receipt(x, y, w=22, h=30, rot=0):
    zz = "".join(f" L{f(x + w - i * w / 5 - w / 10)},{f(y + h + (3 if i % 2 == 0 else 0))}" for i in range(5))
    d = f"M{f(x)},{f(y)} L{f(x + w)},{f(y)} L{f(x + w)},{f(y + h)}{zz} L{f(x)},{f(y + h)} Z"
    inner = pa(d, W, N, SW) + ln(x + 5, y + 7, x + w - 5, y + 7, N3, 2) + ln(x + 5, y + 13, x + w - 8, y + 13, N3, 2) + tx(x + w / 2, y + h - 7, "¥", 9, N)
    return f'<g transform="rotate({f(rot)} {f(x + w / 2)} {f(y + h / 2)})">{inner}</g>' if rot else inner


def at_mark(x, y, r=11):
    return ci(x, y, r, Y) + tx(x, y + 0.5, "@", r * 1.3, N, 800)


def megaphone(x, y):
    return (pa(f"M{f(x)},{f(y + 4)} L{f(x + 8)},{f(y + 4)} L{f(x + 24)},{f(y - 4)} L{f(x + 24)},{f(y + 22)} L{f(x + 8)},{f(y + 14)} L{f(x)},{f(y + 14)} Z", Y, N, SW)
            + pa(f"M{f(x + 4)},{f(y + 14)} L{f(x + 7)},{f(y + 22)} L{f(x + 12)},{f(y + 22)} L{f(x + 10)},{f(y + 15)}", W, N, 1.8)
            + pa(f"M{f(x + 29)},{f(y + 3)} q4,6 0,12 M{f(x + 33)},{f(y - 1)} q7,10 0,20", "none", N, 1.8))


def loop_arrow(cx, cy, r=9):
    return (pa(f"M{f(cx + r)},{f(cy)} A{f(r)},{f(r)} 0 1 1 {f(cx)},{f(cy - r)}", "none", N, 2)
            + pa(f"M{f(cx - 4)},{f(cy - r - 4)} L{f(cx)},{f(cy - r)} L{f(cx - 4)},{f(cy - r + 4)}", "none", N, 2))


def chatwin(x, y, w=44, h=34, lines=2):
    out = rr(x, y, w, h, 4) + ci(x + 8, y + 9, 3.4, N3, None) + ln(x + 15, y + 9, x + w - 8, y + 9, N3, 2)
    out += ci(x + 8, y + 21, 3.4, Y, None) + ln(x + 15, y + 21, x + w - 14, y + 21, N3, 2)
    return out


# ---------- 20の場面 ----------
def s01():
    x, y, w, h = 84, 24, 92, 74
    cw, chh = (w - 10) / 5, (h - 20) / 3
    out = bg(((80, 60, 52),)) + person(38, 54, 1.05) + sweat(54, 42) + calendar(x, y, w, h, 5, 3)
    for n, (c, r) in enumerate(((0, 0), (2, 1), (3, 1), (4, 2)), 1):
        bx, by = x + 5 + c * cw, y + 16 + r * chh
        out += rr(bx + 1, by + 1, cw - 2, chh - 2, 2, Y if n == 1 else N15, N, 1.4) + tx(bx + cw / 2, by + chh / 2 + 0.5, str(n), 9, N)
    out += arrow(x + 5 + cw, y + 25, x + 5 + 2 * cw + 1, y + 16 + chh + 6, "2 3")
    return out + clock(190, 30, 11, 4, 0) + qmark(24, 30, 7)


def s02():
    return (bg(((70, 62, 50),)) + person(36, 56) + doc(66, 28, 34, 44, 5, accent=Y) + ln(78, 54, 92, 54, Y, 3)
            + arrow(108, 50, 132, 34) + arrow(108, 56, 132, 74)
            + envelope(140, 20, 40, 27) + chatwin(140, 62, 46, 34) + spark(196, 52, 6))


def s03():
    out = bg(((76, 62, 50),)) + person(36, 58) + suitcase(56, 80, 28, 20)
    for i in range(5):
        out += envelope(100 + i * 3, 86 - i * 13, 46, 24)
    out += badge(156, 30, "200", A) + qmark(186, 66, 8, Y, "!")
    return out


def s04():
    return (bg(((72, 60, 50),), False) + person(34, 56) + calendar(70, 18, 70, 84, 1, 1, (N05,))
            + rr(80, 46, 44, 13, 3, N15, N, 1.6) + rr(88, 52, 44, 13, 3, Y15, N, 1.6) + rr(96, 58, 44, 13, 3, Y, N, 1.6)
            + qmark(158, 44, 8, W, "!", A) + clock(172, 82, 13, 9, 0) + spark(196, 26, 5))


def s05():
    return (bg(((86, 62, 54),)) + person(30, 58, 0.95) + building(62, 26, 40, 60) + magnifier(112, 40, 11)
            + doc(140, 40, 26, 34, 4) + doc(150, 50, 26, 34, 4, accent=Y) + mailmini(184, 26) + qmark(66, 18, 7))


def mailmini(x, y):
    return envelope(x - 14, y - 9, 28, 19)


def s06():
    return (bg(((80, 62, 52),)) + person(30, 58, 0.95) + sheet(58, 34, 50, 44, 4, 3, ((1, 2), (2, 1)))
            + arrow(112, 56, 130, 56) + slide(134, 32, 62, 42) + loop_arrow(186, 92, 9) + tx(165, 93, "×12", 9, N, 800))


def s07():
    out = bg(((80, 62, 52),)) + person(36, 58) + spark(58, 24, 6) + badge(36, 30, "NEW", Y, N)
    out += rr(72, 22, 58, 76, 5)
    for i in range(4):
        yy = 34 + i * 16
        out += (check(84, yy, 6) if i != 2 else ci(84, yy, 6, W, A, 1.8)) + ln(95, yy, 120, yy, N3, 2.2)
    out += qmark(132, 66, 7, W, "!", A) + envelope(150, 26, 40, 26) + calendarmini(156, 66)
    return out


def calendarmini(x, y):
    return calendar(x, y, 38, 32, 3, 2, (None, Y))


def s08():
    return (bg(((78, 62, 52),)) + person(30, 62, 0.95) + sweat(46, 48) + megaphone(52, 18)
            + rr(98, 18, 70, 46, 4) + bars(108, 28, 50, 28) + ln(133, 64, 133, 74, N, 2) + ln(118, 82, 133, 74, N, 2) + ln(148, 82, 133, 74, N, 2)
            + envelope(176, 26, 32, 21) + chatwin(172, 60, 38, 30) + spark(92, 94, 5))


def s09():
    return (bg(((80, 64, 52),)) + sun(196, 24, 9) + person(36, 58) + cup(58, 84)
            + envelope(86, 28, 36, 24) + calendar(132, 24, 38, 34, 3, 2, (None, Y)) + chatwin(110, 66, 44, 32)
            + arrow(124, 40, 130, 40, "2 3") + arrow(146, 62, 140, 66, "2 3") + clock(176, 84, 12, 8, 30))


def s10():
    return (bg(((74, 62, 52),)) + person(36, 58) + bubble(50, 12, 34, 22, W, "left", tx(67, 23, "?", 14, N))
            + calendar(96, 30, 52, 46, 5, 2, (None, None, None, None, Y)) + tx(122, 37, "FRI", 8, W)
            + doc(160, 34, 30, 40, 5, accent=Y) + clock(190, 90, 11, 5, 0) + arrow(150, 88, 112, 88, "3 4"))


def s11():
    out = bg(((84, 62, 52),)) + person(30, 60, 0.95)
    out += rr(66, 36, 54, 40, 3, W) + rr(72, 42, 20, 14, 2, N15, None) + ln(97, 44, 114, 44, N3, 2) + ln(97, 50, 112, 50, N3, 2) + ln(72, 62, 114, 62, N3, 2) + ln(72, 68, 104, 68, N3, 2)
    out += rr(60, 30, 54, 40, 3, W) + rr(66, 36, 20, 14, 2, Y15, None) + ln(91, 38, 108, 38, N3, 2) + ln(91, 44, 106, 44, N3, 2) + ln(66, 56, 108, 56, N3, 2) + ln(66, 62, 98, 62, N3, 2)
    out += megaphone(132, 26) + badge(178, 70, "NEW", Y, N) + calendarmini(150, 78) + qmark(198, 92, 7, W, "!", A)
    return out


def s12():
    return (bg(((80, 62, 52),)) + person(30, 60, 0.95) + sweat(46, 46)
            + sheet(58, 26, 46, 40, 4, 3, ((0, 1), (2, 2))) + arrow(108, 46, 122, 46)
            + slide(126, 22, 58, 40, bars(133, 34, 44, 22, (0.5, 0.8, 0.4, 0.65), 1)) + qmark(170, 82, 9, Y, "?")
            + clock(76, 92, 11, 11, 45))


def s13():
    return (bg(((70, 64, 52),)) + person(34, 58) + rr(12, 76, 20, 16, 3, Y, N, SW)
            + phone(64, 34, 28, 48, envelope(69, 50, 18, 13)) + badge(90, 36, "1", A)
            + building(126, 30, 36, 56) + pa("M100,56 q10,-14 20,-4", "none", N3, 2, ' stroke-dasharray="3 3"')
            + clock(188, 40, 12, 2, 40) + qmark(186, 76, 7, W, "?"))


def s14():
    return (bg(((80, 62, 52),)) + person(36, 58) + calendar(66, 28, 44, 50, 2, 3, (N15, N15, Y15, N15, N15, N15))
            + bubble(124, 26, 66, 30, W, "left", at_mark(138, 41, 9) + ln(152, 37, 180, 37, N3, 2.2) + ln(152, 45, 172, 45, N3, 2.2))
            + qmark(194, 22, 7, W, "!", A) + clock(150, 86, 12, 5, 0) + spark(184, 84, 6))


def s15():
    return (bg(((74, 62, 52),)) + person(36, 58) + headset(36, 58)
            + bubble(74, 18, 30, 22, W, "left", tx(89, 29, "?", 13, N)) + bubble(110, 34, 30, 22, Y15, "left", tx(125, 45, "?", 13, N))
            + bubble(146, 18, 30, 22, W, "left", tx(161, 29, "?", 13, N))
            + rr(86, 72, 46, 28, 3, Y) + ln(109, 74, 109, 98, N, 1.8) + ln(92, 80, 104, 80, N, 1.6) + ln(114, 80, 126, 80, N, 1.6)
            + laptop(150, 64, 40, 26))


def s16():
    out = bg(((76, 62, 52),)) + person(30, 60, 0.95)
    for i in range(3):
        out += envelope(58 + i * 4, 70 - i * 12, 34, 22, W if i < 2 else Y15)
    out += arrow(102, 50, 120, 50) + sheet(124, 26, 66, 52, 5, 3, ((3, 0), (3, 1), (3, 2))) + badge(168, 90, "100", A) + clock(196, 90, 10, 3, 0)
    return out


def s17():
    return (bg(((74, 62, 52),)) + person(32, 58, 0.95) + suitcase(10, 84, 26, 20)
            + receipt(60, 26, 22, 30, -8) + receipt(76, 40, 22, 30, 6)
            + browser(116, 24, 80, 62, N1, field(124, 40, 50) + field(124, 52, 50) + field(124, 64, 30) + rr(160, 64, 28, 8, 3, Y, None) + tx(184, 33, "¥", 8, N))
            + arrow(102, 56, 112, 56, "2 3") + clock(108, 96, 10, 0, 30))


def s18():
    out = bg(((76, 62, 52),)) + person(28, 60, 0.92)
    out += browser(54, 18, 52, 38, N15, field(60, 30, 40) + field(60, 41, 24))
    out += browser(74, 44, 52, 38, Y15, field(80, 56, 20) + field(104, 56, 16) + field(80, 67, 40))
    out += browser(96, 70, 52, 38, N1, field(102, 82, 40) + field(102, 93, 30))
    out += arrow(152, 58, 164, 58) + sheet(168, 34, 42, 46, 5, 2, ((1, 1), (2, 1), (3, 1)))
    return out


def s19():
    out = bg(((78, 62, 52),)) + person(30, 60, 0.95)
    out += rr(58, 20, 46, 80, 4)
    for i in range(7):
        yy = 30 + i * 10
        out += ci(66, yy, 2.6, N3 if i else Y, None) + ln(72, yy, 96, yy, N3, 2)
    out += badge(94, 18, "40", N, Y) + arrow(110, 58, 124, 58)
    out += browser(128, 26, 76, 60, N1, field(136, 40, 60) + field(136, 52, 60) + rr(166, 68, 30, 9, 3, Y, None))
    return out


def s20():
    out = bg(((76, 62, 52),), False) + person(30, 60, 0.95) + doc(56, 24, 34, 46, 6, accent=Y)
    out += arrow(96, 48, 110, 48)
    out += browser(114, 14, 94, 92, N1)
    for i, (w, n) in enumerate(((44, "50"), (56, "200"), (34, "30"), (50, "100"))):
        yy = 32 + i * 17
        out += field(122, yy, w, 9) + tx(122 + w + 8, yy + 4.5, n, 7.5, N, 800)
    return out + qmark(102, 92, 7, W, "?")


def avatar_svg():
    """「Aさんの場合」の小さな人物。"""
    return f'<svg class="ps-av" viewBox="-30 -22 60 60" aria-hidden="true">{ci(0, 6, 27, N1, None)}{person(0, -3, 0.95)}</svg>'


SCENES = {i: globals()[f"s{i:02d}"] for i in range(1, 21)}


def scene_svg(no, label=""):
    aria = f' role="img" aria-label="{label}"' if label else ' aria-hidden="true"'
    return f'<svg class="c-illust" viewBox="0 0 220 120"{aria}>{SCENES[no]()}</svg>'


# ---------- 表紙の絵 ----------
def cover_svg():
    """表紙の右上。紺の地に、仕事のカードが Cowork（まん中）に集まって、完了になる絵。"""
    import math
    out = ""
    cx, cy = 150, 150
    out += ci(cx, cy, 118, "none", "rgba(255,205,0,.28)", 1.2) + ci(cx, cy, 78, "none", "rgba(255,255,255,.18)", 1.2)
    items = [  # (角度, 種類)
        (-150, "mail"), (-90, "cal"), (-30, "chat"), (30, "doc"), (90, "web"), (150, "sheet")]
    for ang, kind in items:
        a = math.radians(ang)
        x, y = cx + math.cos(a) * 118, cy + math.sin(a) * 118
        out += ln(cx + math.cos(a) * 46, cy + math.sin(a) * 46, x - math.cos(a) * 26, y - math.sin(a) * 26, "rgba(255,255,255,.45)", 1.6, "3 5")
        out += rr(x - 24, y - 20, 48, 40, 10, W, None)
        if kind == "mail":
            out += envelope(x - 13, y - 9, 26, 18)
        elif kind == "cal":
            out += calendar(x - 13, y - 11, 26, 23, 3, 2, (None, Y), N)
        elif kind == "chat":
            out += bubble(x - 14, y - 11, 28, 17, Y15, "left") + ln(x - 8, y - 3, x + 8, y - 3, N, 2)
        elif kind == "doc":
            out += doc(x - 9, y - 13, 18, 25, 3, accent=Y)
        elif kind == "web":
            out += browser(x - 15, y - 11, 30, 22, N1, field(x - 10, y + 2, 20, 5))
        elif kind == "sheet":
            out += sheet(x - 14, y - 11, 28, 22, 3, 3, ((1, 2),))
    # まん中：頼んだら、終わっている
    out += ci(cx, cy, 46, Y, None)
    out += pa(f"M{cx - 18},{cy + 1} L{cx - 5},{cy + 14} L{cx + 20},{cy - 13}", "none", N, 7)
    for (sx, sy, s) in ((262, 40, 9), (40, 262, 7), (276, 252, 5), (24, 60, 5)):
        out += spark(sx, sy, s, Y)
    return f'<svg class="cv-illust" viewBox="0 0 300 300" aria-hidden="true">{out}</svg>'


if __name__ == "__main__":
    import os, sys
    outdir = sys.argv[1] if len(sys.argv) > 1 else "."
    cells = "".join(f'<figure><div class="b">{scene_svg(i)}</div><figcaption>{i:02d}</figcaption></figure>' for i in SCENES)
    html = f"""<!doctype html><meta charset="utf-8"><style>
body{{font-family:Outfit,'Noto Sans JP',sans-serif;background:#fff;margin:16px}}
.grid{{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}}
figure{{margin:0}} .b{{background:{N05};border-radius:12px;padding:8px}}
svg.c-illust{{width:100%;display:block}} figcaption{{font-size:12px;color:{N}}}
.cv{{background:{N};width:300px;border-radius:12px;padding:10px;margin-top:16px}} .cv svg{{width:100%;display:block}}
</style><div class="grid">{cells}</div><div class="cv">{cover_svg()}</div>"""
    p = os.path.join(outdir, "illust_preview.html")
    open(p, "w").write(html)
    print(p)
