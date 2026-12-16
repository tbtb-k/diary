# Microsoft Copilot Chat 機能ハンドブック（作り方）

冊子：`pages/books/kinou_copilot-chat-handbook.html` と `.pdf`（トップページからはリンクしない。URL を知っている人だけが開ける）。

- `book/content.json` … 題名・版・章・対象ライセンスの表示など
- `book/features/ch1.json`〜`ch9.json` … 機能ページ50件の本文と出力イメージの中身
- `book/pages/` … 前後のページ（はじめに・ライセンスの見方・目次・逆引き・コツ・用語集）
- `book/mocks.py` … 出力イメージ（画面の見本）を組み立てる部品
- `sources.md` … 対象ライセンスと一般提供（GA）を確かめた根拠

## 組み立て（リポジトリの直下で）

```bash
python3 .claude/skills/copilot-chat-handbook/book/build.py
NODE_PATH=$(npm root -g) node .claude/skills/copilot-chat-handbook/book/fit.js
python3 .claude/skills/copilot-chat-handbook/book/build.py
NODE_PATH=$(npm root -g) node .claude/skills/copilot-chat-handbook/book/check.js
NODE_PATH=$(npm root -g) node .claude/skills/copilot-chat-handbook/book/pdf.js
python3 .claude/hooks/privacy_guard.py scan
```

fit.js は、出力イメージがページの空きにちょうど収まる倍率を測って `fit.json` に書く。本文を変えたら、もう一度 fit.js から通す。
