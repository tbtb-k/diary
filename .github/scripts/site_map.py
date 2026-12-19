#!/usr/bin/env python3
"""サイトの地図（トップページの「Map」）の材料 map.json を作る。

地図は2つの材料でできている。
  1. 意味（どの星座に入るか・ひとことメモ）… AI（地図係）が各ページを読んで書く。
     .claude/skills/site-map/notes.json に保存。ページが「新しく増えた」ときと「題名が変わった」ときだけ要る。
  2. つながり（線）… 本文の言葉がどれくらい似ているかを、このスクリプトが機械的に計算する。
     AI は使わないので、ページが変わるたびに何度計算してもタダ。

AI がまだ読んでいない新しいページも、すぐ地図に出す。いちばん似ているページの星座に
「仮置き」（auto）しておき、次に AI が読んだときに正式に決まる。

使い方（リポジトリのどこからでも）:
  python3 .github/scripts/site_map.py build            map.json を作り直す（GitHub Actions が push のたびに実行）
  python3 .github/scripts/site_map.py todo             AI が読む必要のあるページ（新しい・題名が変わった）を出す
  python3 .github/scripts/site_map.py text <ページ>     AI が読む用に、ページの中身をぎゅっと縮めて出す
  python3 .github/scripts/site_map.py set <ページ> --topic <星座ID> --memo "ひとことメモ"
      （メモのあるページは --topic か --memo の片方だけでも直せる）
  python3 .github/scripts/site_map.py check            notes.json と map.json の形を確かめる
"""
import hashlib
import json
import math
import pathlib
import re
import sys
import unicodedata
from datetime import datetime, timezone
from html.parser import HTMLParser

ROOT = pathlib.Path(__file__).resolve().parents[2]
PAGES = ROOT / "pages"
INDEX = ROOT / "index.html"
DATES = ROOT / "dates.json"
NOTES = ROOT / ".claude" / "skills" / "site-map" / "notes.json"
OUT = ROOT / "map.json"

MEMO_MAX = 40          # ひとことメモの長さの上限（文字）
TOPIC_MAX = 10         # 星座の数の上限（多すぎると地図が読めなくなる）
NEIGHBORS = 3          # 1ページから結ぶ線の数（似ている順）
MIN_SIM = 0.08         # これより似ていなければ線を結ばない（いちばん似ている1本は別扱い）
BODY_CHARS = 30000     # 似ているかを測るのに使う本文の長さ


# ---- ページの一覧 ------------------------------------------------------------

def hidden_hashes():
    """トップページで隠しているページ（index.html の HIDDEN）。地図にも出さない。"""
    src = INDEX.read_text(encoding="utf-8")
    m = re.search(r"const HIDDEN = new Set\(\[([\s\S]*?)\]\)", src)
    return set(re.findall(r"[0-9a-f]{16}", m.group(1))) if m else set()


def page_files():
    hidden = hidden_hashes()
    out = []
    for p in sorted(PAGES.iterdir()):
        if p.is_file() and p.suffix.lower() in (".html", ".htm"):
            if hashlib.sha256(p.name.encode()).hexdigest()[:16] not in hidden:
                out.append(p)
    return out


# ---- ページの中身を取り出す ------------------------------------------------------

class Extract(HTMLParser):
    SKIP = {"script", "style", "noscript", "svg", "template", "math", "canvas"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.title, self.desc = "", ""
        self.heads, self.body = [], []
        self._skip, self._in_title, self._head_tag = 0, False, None
        self._head_buf = []

    def handle_starttag(self, tag, attrs):
        if tag in self.SKIP:
            self._skip += 1
        elif tag == "title":
            self._in_title = True
        elif tag == "meta":
            a = dict(attrs)
            if (a.get("name") or "").lower() == "description" and a.get("content"):
                self.desc = a["content"].strip()
        elif tag in ("h1", "h2", "h3") and not self._skip:
            self._head_tag, self._head_buf = tag, []

    def handle_endtag(self, tag):
        if tag in self.SKIP and self._skip:
            self._skip -= 1
        elif tag == "title":
            self._in_title = False
        elif tag == self._head_tag:
            t = clean("".join(self._head_buf))
            if t:
                self.heads.append(t)
            self._head_tag = None

    def handle_data(self, data):
        if self._in_title:
            self.title += data
        elif not self._skip:
            self.body.append(data)
            if self._head_tag:
                self._head_buf.append(data)


def clean(s):
    return re.sub(r"\s+", " ", unicodedata.normalize("NFKC", s)).strip()


def read_page(path):
    ex = Extract()
    try:
        ex.feed(path.read_text(encoding="utf-8", errors="replace"))
    except Exception:
        pass
    title = clean(ex.title) or path.stem
    return {"title": title, "desc": clean(ex.desc), "heads": ex.heads, "body": clean(" ".join(ex.body))}


# ---- 似ているかを測る（AI は使わない） ----------------------------------------------

KANJI_KATA = re.compile(r"[\u4e00-\u9fff\u30a0-\u30ffー]")
JP_RUN = re.compile(r"[\u3040-\u30ff\u4e00-\u9fffー]+")
KATA_WORD = re.compile(r"[\u30a0-\u30ffー]{3,}")
ASCII_WORD = re.compile(r"[a-z][a-z0-9+#.\-]{1,}")
STOP = {"the", "and", "for", "with", "from", "this", "that", "html", "https", "http", "www", "com"}


def tokens(text):
    text = text.lower()
    out = [w.strip(".-") for w in ASCII_WORD.findall(text)]
    out = [w for w in out if len(w) >= 2 and w not in STOP]
    out += KATA_WORD.findall(text)
    for run in JP_RUN.findall(text):
        # 2文字ずつ区切る。ひらがなだけの組（「して」「ます」）は意味が薄いので使わない
        out += [run[i:i + 2] for i in range(len(run) - 1) if KANJI_KATA.search(run[i:i + 2])]
    return out


def vectors(pages):
    docs = []
    for pg in pages:
        tf = {}
        for weight, text in ((4, pg["title"]), (2, " ".join(pg["heads"][:40]) + " " + pg["desc"]), (1, pg["body"][:BODY_CHARS])):
            for t in tokens(text):
                tf[t] = tf.get(t, 0) + weight
        docs.append(tf)
    n = len(docs)
    df = {}
    for tf in docs:
        for t in tf:
            df[t] = df.get(t, 0) + 1
    vecs = []
    for tf in docs:
        v = {}
        for t, c in tf.items():
            d = df[t]
            if d < 2 or d > n * 0.5:      # 1ページにしかない言葉・どこにでもある言葉は、つながりの手がかりにならない
                continue
            v[t] = (1 + math.log(c)) * math.log(n / d)
        norm = math.sqrt(sum(x * x for x in v.values())) or 1.0
        vecs.append({t: x / norm for t, x in v.items()})
    return vecs


def similarity(vecs):
    n = len(vecs)
    sims = [[0.0] * n for _ in range(n)]
    for i in range(n):
        a = vecs[i]
        for j in range(i + 1, n):
            b = vecs[j]
            if len(a) > len(b):
                s = sum(x * a.get(t, 0.0) for t, x in b.items())
            else:
                s = sum(x * b.get(t, 0.0) for t, x in a.items())
            sims[i][j] = sims[j][i] = s
    return sims


# ---- notes.json（AI が書く意味のメモ） -------------------------------------------

def load_notes():
    if not NOTES.exists():
        return {"topics": [], "pages": {}}
    return json.loads(NOTES.read_text(encoding="utf-8"))


def save_notes(notes):
    notes["pages"] = dict(sorted(notes["pages"].items()))
    NOTES.write_text(json.dumps(notes, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def load_dates():
    try:
        d = json.loads(DATES.read_text(encoding="utf-8"))
        return d if isinstance(d, dict) else {}
    except Exception:
        return {}


# ---- コマンド ----------------------------------------------------------------

def build():
    files = page_files()
    pages = [read_page(p) for p in files]
    notes = load_notes()
    topics = notes["topics"]
    tids = {t["id"] for t in topics}
    dates = load_dates()

    sims = similarity(vectors(pages))
    n = len(files)

    # 線：各ページから似ている順に最大3本。いちばん似ている1本は、少し低くても結ぶ（ひとりぼっちの星を作らない）
    links = {}
    for i in range(n):
        order = sorted(range(n), key=lambda j: -sims[i][j])
        picked = [j for j in order if j != i and sims[i][j] >= MIN_SIM][:NEIGHBORS]
        if not picked and n > 1:
            best = next(j for j in order if j != i)
            if sims[i][best] > 0.02:
                picked = [best]
        for j in picked:
            key = (min(i, j), max(i, j))
            links[key] = max(links.get(key, 0), sims[i][j])

    # dates.json にまだない（できたばかりの）ページは、前の map.json に書いた日時か、いまの日時を「追加日」にする
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    prev_added = {}
    if OUT.exists():
        try:
            prev_added = {nd["f"]: nd["a"] for nd in json.loads(OUT.read_text(encoding="utf-8"))["nodes"] if nd.get("a")}
        except Exception:
            pass

    nodes = []
    for i, (p, pg) in enumerate(zip(files, pages)):
        note = notes["pages"].get(p.name)
        node = {"f": p.name, "t": pg["title"]}
        if note and note.get("topic") in tids:
            node["c"] = note["topic"]
            node["m"] = note.get("memo", "")
        else:
            # まだ AI が読んでいない：いちばん似ている「読んだページ」の星座に仮置きする
            best, best_s = None, 0.0
            for j, q in enumerate(files):
                qn = notes["pages"].get(q.name)
                if j != i and qn and qn.get("topic") in tids and sims[i][j] > best_s:
                    best, best_s = qn["topic"], sims[i][j]
            node["c"] = best or (topics[0]["id"] if topics else "other")
            node["m"] = pg["desc"][:MEMO_MAX] if pg["desc"] else ""
            node["auto"] = 1
        node["a"] = dates.get(p.name) or prev_added.get(p.name) or now
        nodes.append(node)

    count = {}
    for nd in nodes:
        count[nd["c"]] = count.get(nd["c"], 0) + 1
    out_topics = [{"id": t["id"], "name": t["name"], "desc": t.get("desc", ""), "n": count.get(t["id"], 0)}
                  for t in topics if count.get(t["id"])]
    if not topics and nodes:
        out_topics = [{"id": "other", "name": "ページ", "desc": "", "n": len(nodes)}]

    data = {
        "v": 1,
        "built": now,
        "read": sum(1 for nd in nodes if not nd.get("auto")),
        "topics": out_topics,
        "nodes": nodes,
        "links": [[i, j, round(w, 3)] for (i, j), w in sorted(links.items())],
    }
    # 中身が同じなら書きかえない（日時だけ変わったコミットを作らないため）
    if OUT.exists():
        try:
            old = json.loads(OUT.read_text(encoding="utf-8"))
            if {k: v for k, v in old.items() if k != "built"} == {k: v for k, v in data.items() if k != "built"}:
                print(f"map.json: 変更なし（{len(nodes)} ページ）")
                return
        except Exception:
            pass
    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"map.json: {len(nodes)} ページ・線 {len(links)} 本・星座 {len(out_topics)} 個"
          f"（AI が読んだもの {data['read']}・仮置き {len(nodes) - data['read']}）")


def todo():
    notes = load_notes()
    files = page_files()
    names = {p.name for p in files}
    new, renamed = [], []
    for p in files:
        note = notes["pages"].get(p.name)
        if not note:
            new.append(p.name)
        elif note.get("title") != read_page(p)["title"]:
            renamed.append(p.name)
    gone = sorted(set(notes["pages"]) - names)
    if not (new or renamed or gone):
        print("なし：すべてのページを読みずみです")
        return
    for name in new:
        print(f"新しい      pages/{name}")
    for name in renamed:
        print(f"題名が変化  pages/{name}")
    for name in gone:
        print(f"なくなった  {name}（notes.json から消す：python3 .github/scripts/site_map.py drop {name}）")
    print(f"合計 {len(new) + len(renamed)} ページを読みます")


def text(arg, chars=1500):
    p = (ROOT / arg) if (ROOT / arg).exists() else PAGES / pathlib.Path(arg).name
    pg = read_page(p)
    print(f"ファイル: {p.name}")
    print(f"題名: {pg['title']}")
    if pg["desc"]:
        print(f"説明: {pg['desc']}")
    if pg["heads"]:
        print("見出し: " + " / ".join(pg["heads"][:25]))
    print("本文: " + pg["body"][:chars])


def set_note(args):
    name = pathlib.Path(args[0]).name
    opts = {}
    it = iter(args[1:])
    for a in it:
        if a in ("--topic", "--memo"):
            opts[a[2:]] = next(it, "")
    p = PAGES / name
    if not p.exists():
        sys.exit(f"pages/{name} がありません")
    notes = load_notes()
    tids = {t["id"] for t in notes["topics"]}
    old = notes["pages"].get(name, {})
    # すでにメモのあるページは、片方だけ（星座だけ・メモだけ）直してもよい
    topic = opts.get("topic") or old.get("topic")
    if topic not in tids:
        sys.exit(f"--topic は {sorted(tids)} のどれか（新しい星座は notes.json の topics に足してから）")
    memo = clean(opts["memo"]) if "memo" in opts else old.get("memo", "")
    if not memo or len(memo) > MEMO_MAX:
        sys.exit(f"--memo は 1〜{MEMO_MAX} 文字（いま {len(memo)} 文字）")
    notes["pages"][name] = {"topic": topic, "memo": memo, "title": read_page(p)["title"]}
    save_notes(notes)
    print(f"OK {name} → {topic}「{memo}」")


def drop(name):
    notes = load_notes()
    if notes["pages"].pop(pathlib.Path(name).name, None) is None:
        sys.exit(f"{name} は notes.json にありません")
    save_notes(notes)
    print(f"OK {name} を notes.json から消しました")


def check():
    problems = []
    notes = load_notes()
    ids = [t.get("id") for t in notes.get("topics", [])]
    if len(ids) != len(set(ids)):
        problems.append("星座の ID が重なっています")
    if len(ids) > TOPIC_MAX:
        problems.append(f"星座が {len(ids)} 個あります（{TOPIC_MAX} 個まで）")
    for t in notes.get("topics", []):
        if not re.fullmatch(r"[a-z][a-z0-9-]{1,20}", t.get("id", "")):
            problems.append(f"星座の ID「{t.get('id')}」は英小文字・数字・- で")
        if not t.get("name") or len(t["name"]) > 16:
            problems.append(f"星座「{t.get('id')}」の名前は 1〜16 文字で")
        if len(t.get("desc", "")) > 60:
            problems.append(f"星座「{t.get('id')}」の説明は 60 文字まで")
    for name, nt in notes.get("pages", {}).items():
        if nt.get("topic") not in ids:
            problems.append(f"{name}: 星座「{nt.get('topic')}」がありません")
        if not nt.get("memo") or len(nt["memo"]) > MEMO_MAX:
            problems.append(f"{name}: メモは 1〜{MEMO_MAX} 文字で")
    if OUT.exists():
        try:
            d = json.loads(OUT.read_text(encoding="utf-8"))
            assert isinstance(d.get("nodes"), list) and isinstance(d.get("links"), list)
            for i, j, w in d["links"]:
                assert 0 <= i < len(d["nodes"]) and 0 <= j < len(d["nodes"])
        except Exception as e:
            problems.append(f"map.json の形がおかしい（{e}）")
    if problems:
        print("NG")
        for p in problems:
            print("  - " + p)
        sys.exit(1)
    print(f"OK（星座 {len(ids)} 個・メモ {len(notes.get('pages', {}))} 件）")


def main():
    args = sys.argv[1:] or ["build"]
    cmd = args[0]
    if cmd == "build":
        build()
    elif cmd == "todo":
        todo()
    elif cmd == "text" and len(args) >= 2:
        chars = int(args[args.index("--chars") + 1]) if "--chars" in args else 1500
        text(args[1], chars)
    elif cmd == "set" and len(args) >= 2:
        set_note(args[1:])
    elif cmd == "drop" and len(args) == 2:
        drop(args[1])
    elif cmd == "check":
        check()
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    main()
