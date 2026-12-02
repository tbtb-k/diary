"""Copilot ちょいワザ通信の号（pages/column_YYYYMMDD.html）を公開前にチェックする。

使い方: python3 .claude/skills/copilot-column/check.py pages/column_YYYYMMDD.html
すべて OK なら終了コード 0、どれか NG なら 1。WARN は公開を止めない注意です。
"""
import html
import html.parser
import pathlib
import re
import sys

SKILL = pathlib.Path(__file__).resolve().parent
VOID = {"meta", "br", "hr", "img", "input", "link", "wbr", "source", "area", "col", "base"}
SECTIONS = [
    ("info", "まずは基本情報"), ("what", "ひとことで言うと"), ("scenes", "こんなときに便利"),
    ("steps", "使い方"), ("prompts", "そのまま使える頼み方の例"), ("tips", "うまく使うコツと注意点"),
    ("notfound", "うまく出てこないときは"), ("challenge", "今週の5分チャレンジ"),
    ("post", "社内で紹介するときの文"), ("sources", "出典"),
]
INFO_ROWS = ["使える場所", "使える人", "提供状況", "管理者の設定", "日本語"]
SITE = "https://tbtb-k.github.io/diary/pages/"


class Balance(html.parser.HTMLParser):
    def __init__(self):
        super().__init__()
        self.stack, self.errors, self.ids = [], [], []

    def handle_starttag(self, tag, attrs):
        for k, v in attrs:
            if k == "id":
                self.ids.append(v)
        if tag not in VOID:
            self.stack.append((tag, self.getpos()[0]))

    def handle_endtag(self, tag):
        if tag in VOID:
            return
        if not self.stack or self.stack[-1][0] != tag:
            opened = self.stack[-1] if self.stack else None
            self.errors.append(f"{self.getpos()[0]}行目: </{tag}> の前に閉じていないタグ {opened}")
            for i in range(len(self.stack) - 1, -1, -1):
                if self.stack[i][0] == tag:
                    del self.stack[i:]
                    break
        else:
            self.stack.pop()


def section(s, sid):
    m = re.search(rf'<section class="sec[^"]*" id="{sid}"[^>]*>', s)
    if not m:
        return ""
    end = s.find("</section>", m.end())
    return s[m.start(): end if end != -1 else len(s)]


def plain(s):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s))).strip()


def check(path):
    ng, warn = [], []
    p = pathlib.Path(path)
    s = p.read_text(encoding="utf-8")

    m = re.fullmatch(r"column_(\d{4})(\d{2})(\d{2})\.html", p.name)
    if not m:
        return [f"ファイル名が column_YYYYMMDD.html の形ではありません（{p.name}）"], warn
    y, mo, d = m.groups()
    date_label = f"{y}/{mo}/{d}号"
    url = SITE + p.name

    # 完全版の形
    if not s.startswith("<!doctype html>"):
        ng.append("先頭が <!doctype html> ではありません")
    for need in ('<html lang="ja">', '<meta charset="utf-8">',
                 '<meta name="viewport" content="width=device-width, initial-scale=1">'):
        if need not in s:
            ng.append(f"{need} がありません")
    st = re.search(r"<style>\s*(.*?)</style>", s, re.S)
    if not st or not st.group(1).startswith("body{margin:0}"):
        ng.append("<style> の先頭が body{margin:0} ではありません")
    if "prefers-color-scheme: dark" not in s or ':root[data-theme="dark"]' not in s:
        ng.append("ダークモードの指定がありません")

    # 外部読み込みなし（インラインの <script> は可）
    ext = re.findall(r"<(?:link|img|iframe|object|embed)\b[^>]*>|<script\b[^>]*\bsrc=|@import|url\(\s*['\"]?https?:", s, re.I)
    if ext:
        ng.append(f"外部読み込み・画像があります: {ext[:3]}")
    after_style = s.split("</style>", 1)[-1]
    for bad in ("{{", "}}", "TODO", "XXX", "claude:viewport", "〇〇〇"):
        if bad in after_style:
            ng.append(f"本文に {bad} が残っています")

    # HTML の閉じ忘れ・id の重複
    b = Balance()
    b.feed(s)
    b.close()
    ng += b.errors[:5]
    if b.stack:
        ng.append(f"閉じていないタグがあります: {b.stack[-3:]}")
    dup = sorted({i for i in b.ids if b.ids.count(i) > 1})
    if dup:
        ng.append(f"id が重複しています: {dup}")

    # 号数・日付
    t = re.search(r"<title>(.*?)</title>", s)
    tm = re.fullmatch(r"Copilot ちょいワザ通信 No\.(\d{2,})｜(.+)", t.group(1)) if t else None
    if not tm:
        ng.append(f"<title> が「Copilot ちょいワザ通信 No.xx｜機能名」の形ではありません（{t.group(1) if t else 'なし'}）")
    no = tm.group(1) if tm else None
    mast = re.search(r'<span class="no">No\.(\d+)</span>', s)
    foot = re.search(r"Copilot ちょいワザ通信 No\.(\d+)｜", s.split('<footer class="foot">', 1)[-1])
    nos = {"<title>": no, "表紙": mast.group(1) if mast else None, "フッター": foot.group(1) if foot else None}
    for k, v in nos.items():
        if v is None:
            ng.append(f"{k}の号数（No.xx）が見つかりません")
    if len({v for v in nos.values() if v}) > 1:
        ng.append(f"号数がそろっていません: {nos}")
    if f'<p class="issue">{date_label}</p>' not in s:
        ng.append(f'表紙の号の日付 <p class="issue">{date_label}</p> がありません')
    if no and no != "00" and "試作号" in s:
        ng.append("試作号ではないのに「試作号」の文字が残っています")
    desc = re.search(r'<meta name="description" content="([^"]+)">', s)
    if not desc:
        ng.append('<meta name="description"> がありません')
    elif date_label not in desc.group(1) or (no and f"No.{no}" not in desc.group(1)):
        ng.append(f"description に「{date_label}・No.{no}」が入っていません")
    if not re.search(r'<h1 class="feature">.+?</h1>', s, re.S):
        ng.append('見出し <h1 class="feature"> がありません')

    # 節がそろっているか
    for sid, label in SECTIONS:
        if not section(s, sid):
            ng.append(f"「{label}」の節（id=\"{sid}\"）がありません")

    # 基本情報
    info = section(s, "info")
    dts = [plain(x) for x in re.findall(r"<dt>(.*?)</dt>", info, re.S)]
    if dts != INFO_ROWS:
        ng.append(f"基本情報の項目が {INFO_ROWS} ではありません（{dts}）")
    status = re.search(r"<dt>提供状況</dt><dd>(.*?)</dd>", info, re.S)
    if not status or 'class="st st-ga"' not in status.group(1):
        ng.append("提供状況に「一般提供（GA）」のラベル（st st-ga）がありません。GA の機能だけを紹介します")
    elif re.search(r"プレビュー|Frontier|先行", plain(status.group(1))):
        ng.append("提供状況にプレビュー・Frontier・先行の文字があります。GA の機能だけを紹介します")
    ids = sorted(set(re.findall(r"\b(?:MC|RM)\d{5,8}\b", info)))
    if not ids and "release notes" not in plain(section(s, "sources")).lower():
        ng.append("基本情報に MC／RM 番号がなく、出典に release notes もありません")

    # 使い道・手順
    n_sc = section(s, "scenes").count('class="card scene"')
    if not 2 <= n_sc <= 4:
        ng.append(f"「こんなときに便利」が {n_sc} 件です（3件が目安）")
    n_st = len(re.findall(r"<li>", section(s, "steps")))
    if not 2 <= n_st <= 5:
        ng.append(f"使い方の手順が {n_st} 個です（3個が目安）")
    elif n_st != 3:
        warn.append(f"使い方の手順が {n_st} 個です（見出しの「3ステップ」と合っているか確認）")

    # コピーボタンと中身
    targets = re.findall(r'<button class="copy" type="button" data-target="([^"]+)">コピー</button>', s)
    for tg in targets:
        if tg not in b.ids:
            ng.append(f"コピーボタンの先（id=\"{tg}\"）が見つかりません")
    pr = section(s, "prompts")
    n_pr = pr.count('<div class="prompt">')
    n_btn = len(re.findall(r'class="copy"', pr))
    if n_pr != 3 or n_btn != 3:
        ng.append(f"頼み方の例は3つ（コピーボタンつき）にします（例 {n_pr} 個・ボタン {n_btn} 個）")
    for i, txt in enumerate(re.findall(r'<pre class="ptext" id="p\d+">(.*?)</pre>', pr, re.S), 1):
        if len(plain(txt)) < 30:
            warn.append(f"頼み方の例 {i} が短すぎます（{len(plain(txt))} 字）")

    # 投稿用の文
    post = re.search(r'<pre class="ptext" id="post-text">(.*?)</pre>', s, re.S)
    if not post:
        ng.append('投稿用の文（<pre class="ptext" id="post-text">）がありません')
    else:
        pt = html.unescape(post.group(1))
        if no and not pt.startswith(f"【Copilot ちょいワザ通信 No.{no}】"):
            ng.append(f"投稿用の文が「【Copilot ちょいワザ通信 No.{no}】」で始まっていません")
        if url not in pt:
            ng.append(f"投稿用の文にこの号の URL（{url}）がありません")
        n = len(re.sub(r"\s+", "", pt.replace(url, "")))
        if not 120 <= n <= 450:
            ng.append(f"投稿用の文が {n} 字です（URL を除いて 150〜350 字が目安）")
        elif not 150 <= n <= 350:
            warn.append(f"投稿用の文が {n} 字です（目安 150〜350 字）")

    # 出典
    src = section(s, "sources")
    links = re.findall(r'<li><a href="(https://[^"]+)">', src)
    if not links:
        ng.append("出典にリンクがありません")
    elif len(links) < 2:
        warn.append("出典が1件だけです（MC／ロードマップ／Learn／サポート記事から2件以上が目安）")

    # 長さ
    body = s.split("<body>", 1)[-1].split("<script>", 1)[0]
    n_body = len(re.sub(r"\s+", "", plain(body)))
    if n_body > 6000:
        warn.append(f"本文が {n_body} 字です（目安 2,500〜4,500 字＝4分前後）")
    elif n_body < 1500:
        warn.append(f"本文が {n_body} 字で短めです")

    # 同じ機能の2回目の紹介を防ぐ（log.md の「紹介済み」と照合）
    log = SKILL / "log.md"
    if log.exists() and ids:
        lt = log.read_text(encoding="utf-8").split("## 紹介済み", 1)[-1].split("\n## ", 1)[0]
        for row in lt.splitlines():
            if not row.startswith("|") or p.name in row:
                continue
            hit = [i for i in ids if re.search(rf"\b{i}\b", row)]
            if hit:
                ng.append(f"{', '.join(hit)} は紹介済みです: {row.strip()[:80]}")

    return ng, warn


def main(paths):
    bad = False
    for path in paths:
        ng, warn = check(path)
        print(f"== {path}")
        for x in ng:
            print(f"  NG   {x}")
        for x in warn:
            print(f"  WARN {x}")
        if not ng:
            print("  OK")
        bad |= bool(ng)
    return 1 if bad else 0


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(2)
    sys.exit(main(sys.argv[1:]))
