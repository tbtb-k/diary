#!/usr/bin/env python3
"""校閲パックを作る（校閲エージェントに渡す、ページの中身の要約版）。

HTML から本文の文字とリンクだけを取り出し、リンクに [L1] のような番号を付け、
リンク先が開けるかを機械で確かめた結果（AI を使わない）を添える。
校閲エージェントは、HTML 全体ではなくこのパックを読むので、使用量が少なくてすむ。

使い方（リポジトリの直下で）:
  python3 .claude/skills/reviewer/pack.py pages/report_YYYYMMDD.html --kind news > /tmp/review/pack.md
  python3 .claude/skills/reviewer/pack.py pages/jirei_YYYYMMDD-*.html --kind jirei > /tmp/review/pack.md
  python3 .claude/skills/reviewer/pack.py pages/report_YYYYMMDD.html --brief --no-linkcheck   （編集会議の資料用：見出しだけ）

  --kind     news | column | digest | jirei | research（パックの先頭に書くだけ）
  --brief    記事ごとの見出し・日付・状態・最初の出典だけ（AI Weekly 向け）
  --no-linkcheck  リンクを確かめない
  --max N    本文の最大文字数（既定 26000。超えた分は省く）
"""
import html, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from html.parser import HTMLParser
from urllib.parse import urlparse

SKIP = {"script", "style", "svg", "noscript", "template", "textarea", "button", "select"}
BLOCK = {"p", "div", "li", "tr", "dt", "dd", "br", "section", "article", "header", "footer", "blockquote",
         "figcaption", "table", "ul", "ol", "pre", "h1", "h2", "h3", "h4", "h5", "h6", "dl", "aside", "main", "summary"}
HEAD = {"h1": "# ", "h2": "## ", "h3": "### ", "h4": "#### "}
NO_FETCH = ("mc.merill.net",)   # ほかの手順書で「記事ページを読みに行かない」と決めているサイト


class Text(HTMLParser):
    def __init__(self, links):
        super().__init__(convert_charrefs=True)
        self.links, self.out, self.skip, self.href = links, [], 0, []
        self.title, self.desc, self.in_title = "", "", False
        self.items, self.cur = [], None      # --brief 用：<article class="item">

    def num(self, url):
        if url not in self.links:
            self.links[url] = len(self.links) + 1
        return self.links[url]

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag in SKIP:
            self.skip += 1
            return
        if self.skip:
            return
        if tag == "title":
            self.in_title = True
        if tag == "meta" and a.get("name") == "description":
            self.desc = a.get("content", "")
        if tag in BLOCK:
            self.out.append("\n")
        if tag in HEAD:
            self.out.append(HEAD[tag])
        if tag == "li":
            self.out.append("- ")
        if tag == "dt":
            self.out.append("【")
        if tag in ("td", "th"):
            self.out.append(" | ")
        if tag == "a":
            h = a.get("href") or ""
            self.href.append(h if h.startswith("http") else "")
        if tag == "article" and "item" in (a.get("class") or "").split():
            self.cur = {"h": "", "date": "", "st": "", "link": None, "_in": None}
        if self.cur is not None:
            cls = (a.get("class") or "").split()
            if tag == "h3":
                self.cur["_in"] = "h"
            elif tag == "time":
                self.cur["date"] = a.get("datetime", "")
            elif tag == "span" and "st" in cls:
                self.cur["_in"] = "st"
            elif tag == "a" and self.cur["link"] is None and (a.get("href") or "").startswith("http"):
                self.cur["link"] = self.num(a["href"])

    def handle_endtag(self, tag):
        if tag in SKIP:
            self.skip = max(0, self.skip - 1)
            return
        if self.skip:
            return
        if tag == "title":
            self.in_title = False
        if tag == "a" and self.href:
            h = self.href.pop()
            if h:
                self.out.append(f"[L{self.num(h)}]")
        if tag == "dt":
            self.out.append("】")
        if tag in BLOCK:
            self.out.append("\n")
        if self.cur is not None:
            if tag in ("h3", "span"):
                self.cur["_in"] = None
            if tag == "article":
                self.items.append(self.cur)
                self.cur = None

    def handle_data(self, data):
        if self.in_title:
            self.title += data
        if self.skip:
            return
        self.out.append(data)
        if self.cur is not None and self.cur["_in"]:
            self.cur[self.cur["_in"]] += data

    def text(self):
        t = "".join(self.out)
        lines = [re.sub(r"[ \t　]+", " ", ln).strip() for ln in t.split("\n")]
        out, blank = [], 0
        for ln in lines:
            if ln in ("", "-", "|"):
                blank += 1
                continue
            if blank and out:
                out.append("")
            blank = 0
            out.append(ln)
        return "\n".join(out)


def check(url):
    host = urlparse(url).hostname or ""
    if any(host == h or host.endswith("." + h) for h in NO_FETCH):
        return "確かめていない（このサイトは自動で読みに行かない決まり）"
    code, err = "000", ""
    for args in (["-I"], ["-r", "0-2047"]):
        r = subprocess.run(["curl", "-sS", "-L", "-o", "/dev/null", "--max-time", "12", "-w", "%{http_code}", *args, url],
                           capture_output=True, text=True)
        code, err = (r.stdout.strip() or "000"), r.stderr.strip()
        if code.startswith(("2", "3")) or code in ("404", "410"):
            break
    if code.startswith(("2", "3")):
        return f"OK（{code}）"
    if code in ("404", "410"):
        return f"リンク切れ（{code}）"
    if code in ("401", "403", "429", "999"):
        return f"確かめられず（サイトが自動アクセスを断った・{code}）"
    if code.startswith("5"):
        return f"相手のサーバーの不調（{code}）"
    if "CONNECT" in err or "403" in err:
        return "確かめられず（この作業環境のネットワークからは届かない）"
    return "確かめられず（時間切れ・つながらない）"


def main(argv):
    files = [a for a in argv if not a.startswith("--") and a.endswith(".html")]
    if not files:
        sys.exit(__doc__)
    kind = argv[argv.index("--kind") + 1] if "--kind" in argv else "?"
    mx = int(argv[argv.index("--max") + 1]) if "--max" in argv else 26000
    brief, linkcheck = "--brief" in argv, "--no-linkcheck" not in argv
    links, out = {}, []
    stamp = datetime.now(timezone(timedelta(hours=9))).strftime("%Y-%m-%d %H:%M")
    out.append(f"# {'見出しまとめ' if brief else '校閲パック'}（種類：{kind}・作成 {stamp}）")
    budget = mx
    for f in files:
        p = Text(links)
        p.feed(open(f, encoding="utf-8").read())
        out += ["", f"## ファイル：{f}", f"タイトル：{html.unescape(p.title).strip()}"]
        if p.desc:
            out.append(f"説明：{p.desc}")
        if brief:
            if p.items:
                for it in p.items:
                    ln = f"- {it['date'] or '日付なし'}｜{re.sub(r'\s+', ' ', it['h']).strip()}"
                    if it["st"].strip():
                        ln += f"（{re.sub(r'\s+', ' ', it['st']).strip()}）"
                    if it["link"]:
                        ln += f" [L{it['link']}]"
                    out.append(ln)
            else:
                out += [ln for ln in p.text().split("\n") if ln.startswith(("# ", "## ", "### "))]
            continue
        body = p.text()
        if len(body) > budget:
            body = body[:max(0, budget)] + "\n\n（長いので、ここから先は省きました。続きは元のファイルを grep で確かめてください）"
        budget -= len(body)
        out += ["", body]
    url_of = {n: u for u, n in links.items()}
    out += ["", "## リンク（番号・URL" + ("・機械で確かめた結果）" if linkcheck else "）")]
    nums = sorted(url_of)
    if brief:
        used = {int(n) for n in re.findall(r"\[L(\d+)\]", "\n".join(out))}
        nums = [n for n in nums if n in used]
    res = {}
    if linkcheck and nums:
        with ThreadPoolExecutor(8) as ex:
            res = dict(zip(nums, ex.map(lambda n: check(url_of[n]), nums)))
    for n in nums:
        out.append(f"L{n} {url_of[n]}" + (f" → {res[n]}" if n in res else ""))
    if linkcheck:
        c = lambda w: sum(1 for v in res.values() if v.startswith(w))
        out += ["", f"## 機械チェックのまとめ", f"リンク {len(nums)} 本：OK {c('OK')}・リンク切れ {c('リンク切れ')}・確かめられず／確かめていない {c('確かめ')}・サーバー不調 {c('相手')}"]
    print("\n".join(out))


if __name__ == "__main__":
    main(sys.argv[1:])
