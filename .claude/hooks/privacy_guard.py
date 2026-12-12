#!/usr/bin/env python3
"""情報ガード：公開する直前に、個人情報の「形」をしたものを見つけて止める。

このリポジトリ（と GitHub Pages のサイト）は公開されています。GitHub に上げた時点で
世界中から見え、履歴にも残ります。だから「上げる直前」に確かめます。

見つけるもの（リストなしで、形でわかるもの）:
  - メールアドレス（noreply・example.com などのダミーは除く）
  - 電話番号（日本の固定・携帯・+81、郵便番号つきの住所の先頭）
  - 秘密のキー（GitHub・Anthropic・AWS・Slack のトークン、秘密鍵）

使い方:
  （自動）Claude Code の PreToolUse フック（.claude/settings.json）から呼ばれる。
          git push の前に「まだ上げていないコミット」の追加行・コミットメッセージ・作者のメールを、
          GitHub へ書き込むコマンド（gh api など）の前にそのコマンドの文面を確かめ、
          見つかったら止める（終了コード 2）。
  python3 .claude/hooks/privacy_guard.py scan [ファイル …]   いまのファイルを確かめる（省略時は git の全ファイル）
  python3 .claude/hooks/privacy_guard.py outgoing            まだ上げていないコミットを確かめる
  python3 .claude/hooks/privacy_guard.py mask < 文           見つかったものを伏せ字にして出す

ほかのスクリプトからは find_all(text) / mask(text) を使う（office.py が依頼の本文に使う）。
"""
import json
import os
import re
import subprocess
import sys

# ---- 見つけ方 --------------------------------------------------------------

EMAIL = re.compile(r"(?<![A-Za-z0-9._%+\-])[A-Za-z0-9._%+\-]+@[A-Za-z0-9\-]+(?:\.[A-Za-z0-9\-]+)*\.([A-Za-z]{2,})(?![A-Za-z0-9\-])")
# ファイル名（logo@2x.png など）は除く
FILE_EXT = {"png", "jpg", "jpeg", "gif", "svg", "webp", "avif", "ico", "css", "js", "mjs", "cjs", "json",
            "html", "htm", "ts", "tsx", "map", "woff", "woff2", "ttf", "otf", "mp3", "mp4", "wav", "pdf", "md", "txt"}
SAFE_DOMAINS = ("example.com", "example.org", "example.net", "example.jp", "example.co.jp")
SAFE_TLDS = {"example", "test", "invalid", "localhost", "local"}

PHONE_PATTERNS = [
    re.compile(r"(?<![\d\-])0\d{1,4}-\d{1,4}-\d{3,4}(?![\d\-])"),          # 03-XXXX-XXXX / 090-XXXX-XXXX
    re.compile(r"(?<![\d\-])0\d{1,4}\(\d{1,4}\)\d{3,4}(?!\d)"),            # 03(XXXX)XXXX
    re.compile(r"(?<!\d)0[789]0\d{8}(?!\d)"),                              # 090XXXXXXXX
    re.compile(r"(?<![\w+])\+81[\s\-]?\(?0?\d{1,4}\)?[\s\-]?\d{1,4}[\s\-]?\d{4}(?!\d)"),  # +81-90-XXXX-XXXX
    re.compile(r"〒\s?\d{3}-?\d{4}"),                                       # 〒XXX-XXXX
]

SECRET_PATTERNS = [
    re.compile(r"\bgh[pousr]_[A-Za-z0-9]{36,}\b"),
    re.compile(r"\bgithub_pat_[A-Za-z0-9_]{40,}\b"),
    re.compile(r"\bsk-ant-[A-Za-z0-9_\-]{20,}"),
    re.compile(r"\bAKIA[0-9A-Z]{16}\b"),
    re.compile(r"\bxox[abposr]-[A-Za-z0-9\-]{10,}"),
    re.compile(r"-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----"),
]

KIND_JA = {"email": "メールアドレス", "phone": "電話番号・住所", "secret": "秘密のキー"}
MASK_JA = {"email": "［メールアドレス］", "phone": "［電話番号］", "secret": "［秘密のキー］"}


def safe_email(addr, tld):
    a = addr.lower()
    dom = a.rsplit("@", 1)[1]
    if tld.lower() in FILE_EXT or tld.lower() in SAFE_TLDS:
        return True
    if "noreply" in a or "no-reply" in a:
        return True
    if dom in SAFE_DOMAINS or dom.endswith(tuple("." + d for d in SAFE_DOMAINS)):
        return True
    if a == "git@github.com":
        return True
    return False


def phone_ok(s):
    """電話番号らしいか（日付などの数字の並びと、0000 を入れたダミーの番号ははじく）"""
    groups = re.findall(r"\d+", s)
    if any(g == "0000" for g in groups[1:]):
        return False  # 03-0000-1234、〒105-0000 のような見本用の番号
    if s.startswith("〒") or s.startswith("+81"):
        return True
    n = len(re.sub(r"\D", "", s))
    return 10 <= n <= 11


def find_all(text):
    """[(種類, 見つかった文字, 開始位置)] を返す"""
    out = []
    for m in EMAIL.finditer(text):
        if not safe_email(m.group(0), m.group(1)):
            out.append(("email", m.group(0), m.start()))
    for p in PHONE_PATTERNS:
        for m in p.finditer(text):
            if phone_ok(m.group(0)):
                out.append(("phone", m.group(0), m.start()))
    for p in SECRET_PATTERNS:
        for m in p.finditer(text):
            out.append(("secret", m.group(0), m.start()))
    # 重なりを除く（先に見つかった長いほうを残す）
    out.sort(key=lambda x: (x[2], -len(x[1])))
    res, end = [], -1
    for k, s, i in out:
        if i >= end:
            res.append((k, s, i))
            end = i + len(s)
    return res


def mask(text):
    """見つかったものを［メールアドレス］などに置きかえる"""
    if not text:
        return text
    hits = find_all(text)
    for k, s, i in sorted(hits, key=lambda x: -x[2]):
        text = text[:i] + MASK_JA[k] + text[i + len(s):]
    return text


def peek(s):
    """知らせるときに中身をそのまま見せないよう、先頭だけ残して伏せる"""
    return s[:2] + "…" + ("（" + str(len(s)) + "文字）")


# ---- git まわり --------------------------------------------------------------

GIT_DIR = None  # push するリポジトリの場所（コマンドの cd / git -C から決める）


def git(*args):
    pre = ["-C", GIT_DIR] if GIT_DIR else []
    r = subprocess.run(["git", *pre, *args], capture_output=True)
    return r.returncode, r.stdout.decode("utf-8", "replace")


def push_dir(cmd, base):
    """push の前にある cd や git -C から、push するフォルダを推し量る"""
    m = PUSH_CMD.search(cmd)
    head = cmd[:m.start()] if m else cmd
    d = base
    for c in re.finditer(r"(?:^|[;&|(]\s*|\s)cd\s+(\"[^\"]+\"|'[^']+'|[^\s;&|)]+)", head):
        t = c.group(1).strip("\"'")
        t = os.path.expanduser(t)
        d = t if os.path.isabs(t) else os.path.join(d or os.getcwd(), t)
    g = re.search(r"\bgit\s+-C\s+(\"[^\"]+\"|'[^']+'|\S+)[^|;&\n]*\bpush\b", cmd)
    if g:
        t = os.path.expanduser(g.group(1).strip("\"'"))
        d = t if os.path.isabs(t) else os.path.join(d or os.getcwd(), t)
    return d if d and os.path.isdir(d) else None


def outgoing_commits():
    code, out = git("rev-list", "--max-count=300", "HEAD", "--branches", "--not", "--remotes")
    return [c for c in out.split() if c] if code == 0 else []


def scan_commit(c):
    found = []
    _, meta = git("show", "-s", "--format=%ae%n%ce%n%B", c)
    lines = meta.split("\n")
    short = c[:8]
    for who, addr in (("作者", lines[0] if lines else ""), ("コミットした人", lines[1] if len(lines) > 1 else "")):
        for k, s, _ in find_all(addr):
            found.append((f"コミット {short} の{who}", k, s))
    for k, s, _ in find_all("\n".join(lines[2:])):
        found.append((f"コミット {short} のメッセージ", k, s))
    _, diff = git("show", "--format=", "-p", "--no-color", "--no-ext-diff", "--unified=0", c)
    path, lineno = "?", 0
    for ln in diff.split("\n"):
        if ln.startswith("+++ "):
            path = ln[6:] if ln.startswith("+++ b/") else ln[4:]
            continue
        if ln.startswith("@@"):
            m = re.search(r"\+(\d+)", ln)
            lineno = int(m.group(1)) if m else 0
            continue
        if ln.startswith("+"):
            for k, s, _ in find_all(ln[1:]):
                found.append((f"{path}:{lineno}（コミット {short}）", k, s))
            lineno += 1
    return found


def report(found, head):
    lines = [head]
    for where, k, s in found[:30]:
        lines.append(f"  - {where}：{KIND_JA[k]} {peek(s)}")
    if len(found) > 30:
        lines.append(f"  …ほか {len(found) - 30} 件")
    return "\n".join(lines)


FIX_PUSH = """
直し方：
  1. 見つかったものを消すか、伏せてください（例：［メールアドレス］、03-XXXX-XXXX、A社）。
     公開してよいもの（ニュースの出典にある会社の代表番号など）でも、なくて困らないなら消してください。
  2. まだ上げていないコミットに入っているので、新しいコミットで消すだけでは履歴に残って公開されます。
     直したあと、まとめ直してください：
       git reset --soft "$(git merge-base HEAD origin/main)" && git commit -m "（元のメッセージ）"
     作者のメールが原因なら、git config user.email を noreply のアドレスにしてからコミットし直してください。
  3. そのあと、もう一度 push してください。
このガードを外す・--no-verify を付ける・フックを書きかえる、などで回避しないでください。"""

FIX_CMD = """
直し方：コマンドの文面から、見つかったものを消すか伏せて（例：［メールアドレス］）、もう一度実行してください。
GitHub の Issue・コメントは公開されます。このガードを外したり回避したりしないでください。"""

PUBLISH_CMD = re.compile(
    r"\bgh\s+(api|issue|pr|release|gist|repo)\b|api\.github\.com|uploads\.github\.com"
    r"|office\.py\s+(comment|retitle|close)\b")
PUSH_CMD = re.compile(r"\bgit\b[^|;&\n]*\bpush\b")


def hook():
    try:
        data = json.load(sys.stdin)
    except Exception:
        return 0
    if data.get("tool_name") != "Bash":
        return 0
    cmd = (data.get("tool_input") or {}).get("command") or ""
    msgs = []
    if PUSH_CMD.search(cmd):
        global GIT_DIR
        GIT_DIR = push_dir(cmd, data.get("cwd") or os.getcwd())
        found = []
        for c in outgoing_commits():
            found += scan_commit(c)
        if found:
            msgs.append(report(found, "【情報ガード】push を止めました。まだ公開していないコミットに、個人情報の形をしたものがあります。") + FIX_PUSH)
    if PUBLISH_CMD.search(cmd):
        hits = find_all(cmd)
        if hits:
            msgs.append(report([("コマンドの文面", k, s) for k, s, _ in hits],
                               "【情報ガード】GitHub への書き込みを止めました。文面に個人情報の形をしたものがあります。") + FIX_CMD)
    if msgs:
        print("\n\n".join(msgs), file=sys.stderr)
        return 2
    return 0


def scan_files(paths):
    if not paths:
        _, out = git("ls-files")
        paths = [p for p in out.split("\n") if p]
    found = []
    for p in paths:
        try:
            with open(p, "rb") as f:
                raw = f.read()
        except OSError:
            continue
        if b"\0" in raw[:8000]:
            continue  # 画像・PDF などは見ない
        for n, ln in enumerate(raw.decode("utf-8", "replace").split("\n"), 1):
            for k, s, _ in find_all(ln):
                found.append((f"{p}:{n}", k, s))
    return found


def main(argv):
    cmd = argv[0] if argv else "hook"
    if cmd == "hook":
        try:
            return hook()
        except Exception as e:  # ガード自身の故障で仕事全体を止めない
            print(f"情報ガードの確認でエラー（確認できませんでした）：{e}", file=sys.stderr)
            return 1
    if cmd == "scan":
        found = scan_files(argv[1:])
        print(report(found, f"見つかった数：{len(found)}") if found else "OK（見つかりませんでした）")
        return 1 if found else 0
    if cmd == "outgoing":
        found = []
        for c in outgoing_commits():
            found += scan_commit(c)
        print(report(found, f"見つかった数：{len(found)}") if found else "OK（まだ上げていないコミットに見つかりませんでした）")
        return 1 if found else 0
    if cmd == "mask":
        sys.stdout.write(mask(sys.stdin.read()))
        return 0
    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
