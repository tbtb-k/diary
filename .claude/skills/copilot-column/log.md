# Copilot ちょいワザ通信 記録帳

毎号の公開記録・ネタ帳・実行メモです。号数は「前号の番号＋1」です（試作号が No.00）。
`check.py` と `candidates.py` はこのファイルの「紹介済み」の表を読みます。**英語の機能名は「」で囲み、MC／RM 番号は表の ID 列に書いてください**（同じ機能の2回目の紹介を防ぐため）。

## 紹介済み

| No. | 号 | 機能（日本語の見出し／英語の機能名） | ID | ファイル | メモ |
|---|---|---|---|---|---|
| 00 | 2026/12/02号 | チャットの中に「動く道具」を作れる／「App Blocks in M365 Copilot」 | MC1545695 RM577743 | `pages/column_20261202.html` | 試作号。会話の中で作り、完成形の見本にした。同日、事務局コラムの素材キットの形に作り替えた |
| 01 | 2026/12/03号 | いつもの資料のデザインで新しい資料を作れる／「Reference an attached PowerPoint deck’s style when creating a new presentation in PowerPoint」 | RM555878 RM555879 RM555880 | `pages/column_20261203.html` | MC 番号は見つからず。ロードマップは「Launched・GA June CY2026」（Agent Mode in PowerPoint と記載）。日本語の添付ボタン名は未確認のため一般的な書き方にした。見本（.demo）なし |

| 02 | 2026/12/10号 | アンケートの見直しも集計も、チャットで頼める／「Copilot chat pane available in Microsoft Forms」 | RM553136 | `pages/column_20261210.html` | MC 番号は見つからず。ロードマップは「Launched・GA May CY2026」（Surveys Agent and Copilot Chat in Microsoft Forms）。日本語対応ははっきりせず（FAQ は「さまざまな言語」）。見本（.demo）なし |
| 03 | 2026/12/17号 | Copilot が変えたところを、あとから確かめる／「See Copilot usage in show changes pane」「Navigate to your workbook changes directly from the Copilot chat pane response」 | — | `pages/column_20261217.html` | MC・RM 番号は見つからず（release notes 2026-09-23・2026-11-04 更新分）。日本語の画面の言葉は日本語サポート記事の「レビュー」タブ→「変更の表示」。Copilot の印の日本語表記は未確認のため一般的な書き方にした。見本（.demo）なし |
| 04 | 2026/12/24号 | 対面の会話を、スマホで録音して要約に／「Record in the Microsoft 365 Copilot mobile app」「Capture voice notes in the Microsoft 365 Copilot mobile app」 | MC1437679 RM498640 | `pages/column_20261224.html` | GA は2026年8月下旬〜9月下旬（ロードマップは Launched）、release notes は 2026-12-15 更新分。既定でオン（管理者は Intune でオフにできる）。録音の文字起こしの対応言語は記載なし。日本語のボタン名は日本語サポート記事と release notes の「録音」「開始」「停止」（機械翻訳で「録画」「記録」も混じる）。見本（.demo）なし |
| 05 | 2026/12/31号 | Teams のメッセージを、送る前に整える／「New inline experience to rewrite and adjust your messages with Copilot in Teams」「Write with Copilot」 | MC1584671 | `pages/column_20261231.html` | GA は2026年12月中旬〜下旬に展開（12/8 発表）。RM 番号は見つからず、release notes にもまだ載っていない。日本語サポート記事はボタン名の訳が「Copilot で書く」「Copilot で執筆」などと揺れている。直し方を文章で入力する場所は、発表にくわしい説明なし。見本（.demo）なし |
<!-- 新しい号はこの上に1行ずつ足す（例：| 01 | 2026/12/03号 | 見出し／「English title」 | MC1234567 | `pages/column_20261203.html` | メモ | ） -->

## ネタ帳

候補になりそうだが、まだ紹介していない機能です。使ったら消し、新しく見つけたら足します。「待ち」は、まだ GA の展開が終わっていない・条件を満たしていないものです。

- 「SharePoint list agent」（release notes 2026-11-04 更新分・Web）：言葉で頼むと SharePoint リストを作ってくれる
- 「Web Link as a Reference in Copilot Notebooks」（release notes 2026-10-27 更新分・Web）：ノートブック（ワークスペース）の参照に Web のリンクを足せる。ワークスペースの話とまとめて
- 「Planner: Planner Agent chat in Basic Plans」（release notes 2026-12-01 更新分）：Planner の基本プランで、チャットに「今週期限のタスクは？」と聞ける。要：日本語・対象ライセンスの確認
- 「Attach and reference an image when creating a presentation with Copilot in PowerPoint」（release notes 2026-10-27 更新分・Windows／Web／Mac、RM555890 RM555881 RM555882）：画像を添付して資料作りに使える。今号と同じ PowerPoint なので、少しあけてから
- 「Regenerate response for alternative answers」（release notes 2026-10-06 更新分・Web）：返事を「もう一度」作り直したり、モデルを変えたりできる
- MC1559632 Copilot ワークスペースが会話の記憶を保持する（GA の記載あり。ワークスペースの GA（MC1559638）とあわせて紹介すると分かりやすい）
- MC1239927 Teams 通訳エージェントの「逐次通訳」（GA。ただし管理者が有効にしないと使えない → 有効になっている前提の書き方はしない。紹介するなら「管理者の設定が必要」と明記）
- 待ち：MC1562277 Teams のチャネル全体を対象に Copilot に質問・要約できる（2026年12月にパブリックプレビュー。GA の告知が出たら候補）
- 待ち：MC1593033 Excel の「Review edits」（Copilot の返事ごとに変更を見直し・取り消し。GA、2026年12月中旬〜2027年1月下旬に展開。No.03 の続きなので、展開完了後かつ8週間あけてから）
- 待ち：「Researcher Output Formats」（release notes 2026-12-15 更新分・Web、RM546246）：調べものエージェントの報告を PowerPoint・PDF・インフォグラフィック・音声の概要に書き出せる。ただし MC1584662 で、書き出しの画面が2027年1月から変わる予定 → 新しい画面の展開が終わってから
- 「Triage your inbox on-the-go with Copilot voice for Outlook mobile」（release notes 2026-12-15 更新分・Android／iOS）：未読メールの要約を声で聞き、フラグ・既読・返信の下書きまで。要：日本語対応・対象ライセンスの確認。No.04 と同じモバイルなので、少しあけてから
- 「Add Search results as references to your Copilot Workspaces in the Microsoft 365 Copilot app」（release notes 2026-12-15 更新分・Web）：検索結果の「…」からワークスペースの参照に足せる。ワークスペースの話とまとめて
- 待ち：MC1605705 PowerPoint の資料から Copilot でナレーション付きの動画を作れる（GA、2026年12月下旬〜2027年1月中旬に展開。Copilot のライセンスと Clipchamp が必要）。展開が終わったら有力候補
- 「Create live custom list views with Copilot」（release notes 2026-12-15 更新分・Web）：SharePoint のリストやライブラリを、言葉で頼んでダッシュボードやタイムラインの形で見られる
- 「Reference files saved in SharePoint libraries and OneDrive folders when creating a presentation with Copilot in PowerPoint」（release notes 2026-10-06 更新分・Windows／Mac／Web、RM555894 RM555895 RM555897）：ファイル名を書くだけで、添付せずに資料づくりの材料にできる
- 待ち：MC1559641 OneNote の新しい Copilot（2027年1月 GA 予定）

- 「Additional Outlook triage actions in Copilot」（release notes 2026-09-23 更新分・Outlook 全版）：削除・移動・分類・ルール作成をチャットで頼める。ただしサポート記事では「現在は英語のみ」→ 日本語対応の告知が出たら候補
- 「Find meetings based on topics and keywords」（release notes 2026-09-23 更新分・RM559110）：会議の本文・チャット・文字起こしから会議を探せる（直近2か月）

## 実行メモ

- 2026-12-02：持ち主の希望で、ページを「そのまま読ませるコラム」から「社内の Copilot に渡すと決まった形式の事務局コラムができる素材キット」に変えた。社内投稿用の文（#post）はなくし、事務局コラムの作り方（#howto）・Copilot への指示（#instructions。正本は instructions.html）・素材の区切り（#material）を足した。仕事用の Copilot Chat は .html／.htm の添付に対応（Microsoft サポート「File formats supported by Microsoft Copilot」で確認）。貼り付けの文字数の上限は公式の記載が見つからなかったので、Copilot に渡す文は 6,000 字以内にしている（試作号は約3,600字）。

- 2026-12-02：情報源の確認。`learn.microsoft.com/en-us/copilot/microsoft-365/release-notes`（GA の機能だけが載り、各機能に「Try this」の手順がある）と `mc.merill.net/rss.xml` は読めた。mc.merill.net の記事ページは1件ずつなら読めた（続けて読むと 403 になることがあるので、必要な2〜3件だけ読む）。`supersimple365.com`・`mwpro.co.uk`・`m365admin.handsontek.net` は環境の許可リスト外（CONNECT 403／DNS 解決できず）。`microsoft.github.io/mwkorea/`（韓国マイクロソフトのモダンワークチームの週刊解説）は読めた。

- 2026-12-03：No.01 は PowerPoint のスタイル参照。mc.merill.net の RM555878／RM555879 は読めた（2件だけ）。support.microsoft.com の「Create a new presentation with Copilot in PowerPoint」には既存資料の添付の手順・ボタン名の記載がなく、日本語の画面の言葉は確かめられなかった。

- 2026-12-10：No.02 は Forms の Copilot チャット。Outlook のトリアージ（削除・移動など）は日本語未対応（サポート記事に「英語のみ」）のため見送り。mc.merill.net は RM553136 の1件だけ読めた。編集会議のおすすめ・持ち主の依頼はなし。校閲の要修正1件（招待の下書き）は release notes とサポート記事に記載があるため見送り。

- 2026-12-17：No.03 は Excel の Copilot の変更の確かめ方。会議のおすすめ p20261216-1：見送り（MC1593033 Review edits は展開完了が2027年1月下旬で「2週間以内」の条件外。関連する GA 済みの「変更の表示」の Copilot 表示と返事の中のリンクを紹介し、Review edits はネタ帳の待ちへ）。持ち主の依頼はなし。mc.merill.net は MC1593033 の1件だけ読めた。校閲の要修正2件（展開中の Review edits の1文、release notes の「だけ」）を直した。

- 2026-12-24：No.04 はモバイルアプリの「録音」。持ち主の依頼・編集会議のおすすめはなし。サポート記事「Get started with Record in Microsoft Copilot」（en-us／ja-jp とも curl で読めた）に手順・制限・保存先・同意の注意がそろっていた。mc.merill.net は MC1437679 の1件だけ読めた。ロードマップは `www.microsoft.com/releasecommunications/api/v2/m365/<番号>` で状態と更新日を確かめられる。サポート記事の公開日はページの `ms.date` でわかる。校閲は要修正なし（提案2件を反映、日付の提案1件は `ms.date` で確認ずみのため見送り）。

- 2026-12-31：No.05 は Teams の「Write with Copilot」。会議のおすすめ p20261230-1：見送り（MC1605705 は展開完了が2027年1月中旬で「2週間以内」と言い切れないため、ネタ帳の待ちへ）。持ち主の依頼はなし。mc.merill.net は MC1584671 の1件だけ読めた。校閲は要修正なし（提案2件を反映。日付と訳語の提案1件は、記事の `ms.date` と日本語版の本文で確認ずみのため見送り）。Teams の Copilot の FAQ（サポート記事）は 2024-09-30 版のままで古い。
