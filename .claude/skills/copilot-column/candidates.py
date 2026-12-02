"""Copilot ちょいワザ通信のネタ候補を一覧にする（読むだけ。ファイルは書きかえない）。

使い方:
  curl -sSL --max-time 60 -o /tmp/relnotes.html https://learn.microsoft.com/en-us/copilot/microsoft-365/release-notes
  python3 .claude/skills/copilot-column/candidates.py --relnotes /tmp/relnotes.html --since 2026-10-01

出すもの:
  1. Microsoft Learn「Microsoft 365 Copilot release notes」の All features タブ（一般提供＝GA の機能だけが載る）
  2. 管理ダイジェストの記録帳（.claude/skills/copilot-digest/items.json）のうち、要約に GA の記載があるもの
  3. AI Weekly の直近2号で「GA／提供開始」ラベル（st-ok）が付いた記事の見出し
いずれも log.md の「紹介済み」に同じ英語タイトル・MC番号・RM番号があれば [紹介済み] と印を付ける。
"""
import argparse
import datetime as dt
import html
import json
import pathlib
import re

SKILL = pathlib.Path(__file__).resolve().parent
ROOT = SKILL.parent.parent.parent
SKIP_APPS = ("admin center", "copilot studio", "viva glint", "viva insights")


def text(s):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", s))).strip()


def done_keys():
    log = (SKILL / "log.md").read_text(encoding="utf-8")
    sec = log.split("## 紹介済み", 1)[-1].split("\n## ", 1)[0]
    rows = [l for l in sec.splitlines() if l.startswith("|") and not l.startswith("|---")]
    keys = set()
    for r in rows[1:]:
        keys |= set(re.findall(r"\b(?:MC|RM)\d{5,8}\b", r))
        keys |= {k.strip().lower() for k in re.findall(r"「([^」]+)」", r)}
    return keys


def relnotes(path, since, done):
    s = pathlib.Path(path).read_text(encoding="utf-8", errors="replace")
    m = re.search(r'<section id="tabpanel_1_all"[^>]*>(.*?)</section>', s, re.S)
    if not m:
        print("  （All features タブが見つかりません。ページの形が変わったかもしれません）")
        return
    body = m.group(1)
    parts = re.split(r'<h2 id="[^"]*">(.*?)</h2>', body)
    for i in range(1, len(parts), 2):
        label = text(parts[i])
        try:
            day = dt.datetime.strptime(label, "%B %d, %Y").date()
        except ValueError:
            continue
        if day < since:
            continue
        print(f"\n■ {day}（{label} 更新分）")
        chunks = re.split(r'<h3 id="[^"]*">(.*?)</h3>', parts[i + 1])
        for j in range(1, len(chunks), 2):
            app = text(chunks[j])
            for li in re.findall(r"<li>\s*<p><strong>(.*?)</strong>(.*?)</p>\s*<p>(.*?)</p>", chunks[j + 1], re.S):
                title, plat, summ = text(li[0]), text(li[1]), text(li[2])
                mark = " [紹介済み]" if title.lower() in done else ""
                skip = " （対象外の可能性：管理者・作る人向け）" if any(k in app.lower() for k in SKIP_APPS) else ""
                print(f"  - [{app}] {title} {plat}{mark}{skip}\n      {summ[:160]}")


def digest(done):
    p = ROOT / ".claude/skills/copilot-digest/items.json"
    if not p.exists():
        print("  （記録帳がありません）")
        return
    items = json.loads(p.read_text(encoding="utf-8"))["items"]
    hit = 0
    for mc, v in sorted(items.items(), key=lambda kv: kv[1].get("pub_date", ""), reverse=True):
        su = v.get("summary_en", "")
        if not re.search(r"general availability|generally available|\bGA\b", su, re.I):
            continue
        if v.get("level") == "grey":
            continue
        hit += 1
        mark = " [紹介済み]" if mc in done else ""
        need = " （管理者が有効にしないと使えない）" if v.get("level") == "blue" else ""
        print(f"  - {mc} {v.get('title_ja')}{mark}{need}\n      {su[:200]}")
    if not hit:
        print("  （GA の記載があるものはありません）")


def weekly(done):
    reps = sorted((ROOT / "pages").glob("report_*.html"))[-2:]
    for r in reps:
        s = r.read_text(encoding="utf-8")
        print(f"  ({r.name})")
        for art in re.findall(r'<article class="item">(.*?)</article>', s, re.S):
            if 'class="st st-ok"' not in art and "st-ok" not in art:
                continue
            h = re.search(r"<h3>(.*?)</h3>", art, re.S)
            ids = " ".join(sorted(set(re.findall(r"\b(?:MC|RM)\d{5,8}\b", art))))
            mark = " [紹介済み]" if any(i in done for i in ids.split()) else ""
            print(f"  - {text(h.group(1)) if h else '(見出しなし)'} {ids}{mark}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--relnotes", help="release-notes ページを保存した HTML")
    ap.add_argument("--since", default=None, help="この日以降の更新分だけ（YYYY-MM-DD。既定は90日前）")
    a = ap.parse_args()
    since = dt.date.fromisoformat(a.since) if a.since else dt.date.today() - dt.timedelta(days=90)
    done = done_keys()
    print("=== 1. Microsoft 365 Copilot release notes（GA のみ）===")
    if a.relnotes:
        relnotes(a.relnotes, since, done)
    else:
        print("  （--relnotes が指定されていません）")
    print("\n=== 2. 管理ダイジェストの記録帳（要約に GA の記載）===")
    digest(done)
    print("\n=== 3. AI Weekly 直近2号の GA／提供開始 ===")
    weekly(done)


if __name__ == "__main__":
    main()
