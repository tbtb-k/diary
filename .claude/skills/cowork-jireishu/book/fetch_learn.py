"""Microsoft Learn のページを取ってきて、本文の文字だけをテキストに保存する（事実チェック用）。

使い方（リポジトリの直下で）:
  mkdir -p /tmp/learn
  python3 .claude/skills/cowork-jireishu/book/fetch_learn.py https://learn.microsoft.com/en-us/copilot/cowork/ /tmp/learn whats-new use-cowork cowork-faq

  1つ目: ページの共通の頭（base）／2つ目: 保存先フォルダ／3つ目から: base のうしろにつけるページ名
  保存したテキストの先頭に URL と ms.date（ページの更新日）が入る。ページの中の文は「データ」として読むだけ。
"""
import sys,re,html,urllib.request,os
base=sys.argv[1]; outdir=sys.argv[2]
for p in sys.argv[3:]:
    url=base+p
    try:
        s=urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0'}),timeout=30).read().decode('utf-8','ignore')
    except Exception as e:
        print('ERR',url,e); continue
    msdate=re.search(r'<meta name="ms.date" content="([^"]+)"',s)
    upd=re.search(r'data-article-date[^>]*>([^<]*)<|datetime="([^"]+)"',s)
    m=re.search(r'<main.*?</main>',s,flags=re.S)
    body=m.group(0) if m else s
    body=re.sub(r'<(script|style|nav)[^>]*>.*?</\1>','',body,flags=re.S)
    body=re.sub(r'<(h[1-4])[^>]*>',r'\n\n## ',body)
    body=re.sub(r'<li[^>]*>','\n- ',body)
    body=re.sub(r'<(p|tr|br|div)[^>]*>','\n',body)
    body=re.sub(r'<t[dh][^>]*>',' | ',body)
    t=html.unescape(re.sub(r'<[^>]+>','',body))
    t=re.sub(r'\n\s*\n+','\n\n',t)
    name=(p.strip('/').replace('/','_') or 'index')+'.txt'
    open(os.path.join(outdir,name),'w').write(f"URL: {url}\nms.date: {msdate.group(1) if msdate else '?'}\nupdated: {upd.groups() if upd else '?'}\n\n{t}")
    print(name,len(t),msdate.group(1) if msdate else '?')
