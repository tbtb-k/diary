# AI Weekly 記録帳

毎号の公開記録と、実行で気づいたことのメモです。号数は「前号の番号＋1」です（試作号が No.00）。

## 発行済み

| No. | 号 | 対象期間 | ファイル | メモ |
|---|---|---|---|---|
| 00 | 2026/09/23号 | 09/16–09/22 | `pages/report_20260923.html` | 試作号。完成形の見本 |
| 01 | 2026/09/30号 | 09/23–09/29 | `pages/report_20260930.html` | 旧ルーティン作成。サイトへは手作業でアップ |
| 02 | 2026/10/07号 | 09/30–10/06 | `pages/report_20261007.html` | 旧ルーティン作成（Artifact のみ）。2026-11-17 にサイトへ追加 |
| 03 | 2026/10/14号 | 10/07–10/13 | `pages/report_20261014.html` | 同上 |
| 04 | 2026/10/21号 | 10/14–10/20 | `pages/report_20261021.html` | 同上 |
| 05 | 2026/10/28号 | 10/21–10/27 | `pages/report_20261028.html` | 同上 |
| 06 | 2026/11/04号 | 10/28–11/03 | `pages/report_20261104.html` | 同上 |
| 07 | 2026/11/11号 | 11/04–11/10 | `pages/report_20261111.html` | 同上 |
| 08 | 2026/11/18号 | 11/11–11/17 | `pages/report_20261118.html` | Ignite 初日（11/17）と M365 大規模障害（11/12–13）の週。本文 約8,700字 |
| 09 | 2026/11/25号 | 11/18–11/24 | `pages/report_20261125.html` | Ignite 後半（Copilot Studio ブログ 11/18）、ワークフロー新部品、GPT-6.2 Sol。Anthropic 上場。本文 約9,600字 |
| 10 | 2026/12/02号 | 11/25–12/01 | `pages/report_20261202.html` | Ignite 後の静かな週。Purview の Teams 用保持ポリシーが Copilot 対象外に（MC1481313）、Insights Agent GA、Agent Framework の不正パッケージ。本文 約8,500字 |
| 11 | 2026/12/09号 | 12/02–12/08 | `pages/report_20261209.html` | Cowork の社外メール送信の管理設定（MC1583195）、Brand Kit、Copilot Studio の資格情報まわり2機能が Cancelled、年明けへの延期多数。Anthropic・OpenAI の暗号の共同声明。本文 約11,000字（出典含む） |

| 12 | 2026/12/16号 | 12/09–12/15 | `pages/report_20261216.html` | Copilot Code の GA 展開開始（MC1587361）、Cowork のブラウザ操作が既定でオン（MC1585902）、利用状況レポートの数え方変更、予約プロンプト終了が 1/25 に。GPT-6.3 Astra、Gemini エージェント。本文 約11,500字（出典含む）。校閲2回 |
| 13 | 2026/12/20号 | 12/13–12/19 | `pages/report_20261220.html` | 日曜に実行（PR作成の webhook から起動）。Grok が Frontier 外へ・SpaceXSI 設定が 1/21 に既定オン（MC1595002）、Mistral Large 4（MC1595000）、GPT-6.3 Astra が Copilot に、Copilot Studio のトリガー GA（MC1595428）、plugin registry GA。本文 約12,400字（出典除く）。校閲2回 |
| 14 | 2026/12/23号 | 12/16–12/22 | `pages/report_20261223.html` | 前号と4日重なるため、未掲載のニュースと続報だけを収録。Claude Opus 5.6／Sonnet 5.6 が Copilot に（Opus はデータ保持の対象）、MAI Work Flash（MC1601982）、Teams ワークフローに Copilot（MC1602122）、Entra のサービスプリンシパルのポリシー（MC1602078）、クラシック版 Outlook 2035年まで（MC1594989）、GPT-Ada。本文 約11,500字（出典除く）。校閲1回 |
| 15 | 2026/12/30号 | 12/23–12/29 | `pages/report_20261230.html` | 年末の静かな週。Copilot Credits の前払いパックが 1/1 から25％値上げ、CopilotのOpus 5.6 のデータ保持の扱いが Learn で確定（12/23更新）、SharePoint のAIワークフロー（MC1603746）、PowerPoint から動画（MC1605705）、Copilotforce プレビュー（MC1603749）、Cowork DLP の正式告知（MC1606436）。Gemini 4 のコード流出、九州電力の事例。用語はフェデレーション型コネクター。本文 約11,900字（出典除く）。校閲2回 |

<!-- 新しい号はこの上に1行ずつ足す（例：| 08 | 2026/11/18号 | 11/11–11/17 | `pages/report_20261118.html` | Ignite 週 | ） -->

## 続けて追いかける話題

前号の「来週以降の注目予定」に入れたものから、続報が出たら本編で拾うものです。号を出すたびに、終わったものは消し、新しいものを足します。

- 11/20 M365 大規模障害の最終版の事後レポート（MO1550821／EX1550543）→ 3号続けて信頼できる出典で本文を読めず未掲載。読めたら拾う
- Copilot Code の GA は 12/16号で掲載（MC1587361、標準 12月中旬〜／Deferred 2027/1中旬〜）。Autopilot の米国以外への展開時期（MC1557730）は未確認
- Copilot を M365 なしで単体購入できる件（12/1 開始と一部報道）→ 公式発表を確認できたら拾う
- Microsoft Agent Framework（Python）のリポジトリ再公開
- Copilot Studio ワークフローの文書を渡す機能（MC1561859、12/3 GA 予定）と Python 手順（MC1561862、12/1 GA 予定）が実際に GA したか → 12/09号では確認できず本文から外した
- 利用上限後に Copilot Credits でモデルを使い続ける機能（MC1557754）と従量課金モデル（MC1519122）の GA 状況。Teams 会議 AI ポリシー（MC1532253、GA は2027年1月）
- Copilot Studio の資格情報まわり2機能（RM566997／RM566873）が Cancelled → 代わりの機能が出るか
- 12月中旬 Cowork の Brand Kit をメニューから選択（MC1579701）
- 12月中旬〜下旬 Cowork の社外メール送信の管理設定 GA（MC1583195）、「出典付きでコピー」GA（MC1568700）、アプリ内ブラウザの新しいタブ（MC1574669）、SharePoint のエージェントのヒートマップ GA（MC1577171）
- 12月 生成UI の GA（RM581864）、Copilot Studio のエージェントアカウントのパブリックプレビュー、Teams チャネルの Copilot プレビュー（MC1562277）、Workspaces GA（MC1559638）
- 2027/1/25 Power Platform 版のスケジュールされたプロンプトが終了（MC1550533、12/14更新で 12/31 から変更。新しい仕組みは 12/16〜展開）
- CopilotのClaude Opus 5.6 のデータ保持は 12/30号で解決（Learn 12/23更新）。追加料金の有無だけ未確認
- 2027/1/1 Copilot Credits の前払いパック値上げ後の動き（日本円の価格、従量課金の単価が変わるか、AI Flex Plan）、1/4〜2月末 Dynamics 365 エージェントの消費量の変動化
- 2027/1上旬〜下旬 SharePoint のAIワークフロー（MC1603746、1回あたりのクレジット数）、1月中旬まで PowerPoint から動画（MC1605705、日本語ナレーションの対応）
- 2027/1/29 Copilot Studio の読み方の登録 GA（MC1609301）、1/30 目標 Copilotforce GA（MC1603749）、1月下旬 Teams の Event Highlights（MC1605704）
- 2027/1中旬 Learning Agent の個人向けの提案と通知（MC1556094／MC1556093）、法務向けプラグインの展開完了（MC1509799）
- 2027/1下旬〜3月中旬 SMTP AUTH 基本認証の無効化（MC1603745）、2月〜3月 Power Automate for desktop のMCPサーバー（RM582581）
- MAI Work Flash の北米以外への展開（MC1601982）、GPT-Ada の一般向けモデルへの反映
- 2027/1/21 の週 Entra の「Block high-risk service principals」ポリシーが自動でオン（MC1602078、12/22 の週にレポート専用で作成）
- 2027/1中旬〜 Teams ワークフローの欄を AI で埋める機能（MC1602135）、1月下旬〜2月下旬 Teams ワークフローに Copilot（MC1602122、RM582104）
- 2027/1中旬〜 Outlook の会議準備カード（MC1596388）、Copilot デスクトップアプリと Edge の同期（MC1562269、2月末まで）、Audio Overview 強化と音声会話の言語設定の展開完了（MC1492959／MC1575962）
- 2027/1 Cowork の DLP プレビュー（RM580459 は MC1606436 で正式告知、1月中旬〜2月上旬・GA 3月上旬／RM582559 GA 2月）、2月 Edge の閲覧データの活用（RM583238）、エージェントの費用と成果の比較 プレビュー2月・GA4月（RM583100）
- 2027/4 Facilitator の続けて話しかける機能（MC1574663、12/21更新で延期）
- 2027/1下旬 Microsoft のポスト量子暗号の移行ロードマップ。Notta の攻撃の調査の最終結果（12/23 の公表では漏えいは確認されず、調査継続）
- 2027/1 ようこそメールの選択肢削除（MC1575964）、Work IQ API のコネクター対応（MC1538999）、アプリ内ブラウズが既定でオン（MC1560922、対応期限 1/3）、OneNote の新しい Copilot GA（MC1559641）、1月中旬〜 Teams 用の古い保持ポリシーが Copilot 対象外に（MC1481313）、エージェント向け Purview DLP プレビュー（RM582697）、Chat から別モードへの案内の Deferred 展開（MC1536065）
- 2027/1末 Copilot ダッシュボードの日単位の書き出し GA（MC1222978）、Copilot Pages の OneDrive 保存の展開完了（MC1449182）
- 12/15〜21 利用状況レポートの「ライセンスあり」の数え方変更（MC1593018、ダッシュボードは 1/15 まで）
- 12/15〜 Cowork のブラウザ操作が既定でオン（Frontier）→ GA 2027/1/21〜（MC1585902）。Edge の Skills Recorder プレビュー 12月・GA 2027/3（RM582978）
- 2027/1中旬〜 Teams の電話参加者への Copilot の明示的な同意（MC1593027）。SharePoint の HTML レポート既定デザインとモデル選択の GA（RM583106・RM582729、2027/1）
- 2027/1/21 Grok の SpaceXSI 設定が未設定の組織で既定オン（MC1595002）。Mistral Large 4 の Cowork Frontier 展開完了（12月末、MC1595000）。GPT-6.3 Astra の Copilot Chat（Frontier）の展開状況
- 12月末 PowerPoint の plugin registry GA 完了。Workspaces のスキルとプラグイン GA（2027/1中旬、MC1596389）、Workspaces のエージェント選択廃止の GA 時期（MC1550540、未定）
- Work IQ メモリーのエージェント向け GA（2027/1、MC1539004）、Researcher の読み方・書き出し変更（2027/1、MC1584662）、Edge のタブごとの会話（2027/1、RM583361）
- 2027/1/1 Power Apps Premium 値上げ（MC1592076）、2027/2/1〜 Copilot Managed Runtime の auto-claim（MC1598761）
- Targeted release の終了日（12/15 リリースノートで Frontier への移行を案内、日付は未発表）
- 2027/3 Agent 365 の他社エージェントの見守り GA（MC1480873）

## 実行メモ

- 2026-11-17：旧ルーティン（claude.ai のチャット側で作ったもの）は Artifact を作るだけで、GitHub への push ができていなかった。Code のルーティン＋このスキルに作り直した。
- 2026-11-17：ネットワークで読めるかを確認。`mc.merill.net`・`github.blog`・`openai.com`・`blog.google`・`*.watch.impress.co.jp`・`www.publickey1.jp`・`www.kesslernity.com` は、環境の許可リストに入れるまで「CONNECT tunnel failed, response 403」で読めなかった。`www.microsoft.com`・`news.microsoft.com` は相手サイト側が自動アクセスを断ることがある（403）。
- 2026-11-17：環境（Default）の許可リストに 15 ホストを追加（`mc.merill.net`・`github.blog`・`openai.com`・`blog.google`・`workspaceupdates.googleblog.com`・`ai.watch.impress.co.jp`・`cloud.watch.impress.co.jp`・`www.watch.impress.co.jp`・`forest.watch.impress.co.jp`・`www.publickey1.jp`・`www.kesslernity.com`・`techcrunch.com`・`www.theregister.com`・`qiita.com`・`blog-en.topedia.com`）。追加後は読めることを確認。ただし `openai.com` は相手サイト側が 403 を返す → OpenAI の話題は GitHub Changelog・Microsoft の発表・報道（TechCrunch など）で裏を取る。
- 2026-11-18：`mc.merill.net` のトップページには期間内の MC／RM の一覧が埋め込まれていて（最新 約3,800件）、日付で絞ると取りこぼしにくい。Microsoft Copilot Blog は記事ページは読めたが、一覧ページは 403 のことがある。`news.microsoft.com`・`blogs.microsoft.com`・`techcrunch.com` は相手サイト（Cloudflare）が 403。`community.openai.com`・`www.cnbc.com`・`www.upi.com`・`venturebeat.com`・`borncity.com` は許可リスト外（CONNECT 403）。`cloud.watch.impress.co.jp/docs/news/` の一覧は 403 だったが、`ai.watch.impress.co.jp`・`forest.watch.impress.co.jp`・`www.theregister.com` は読めた。Tech Community の記事は gzip で返ることがある（展開すれば本文が読める）。
- 2026-11-25：mc.merill.net のトップに埋め込まれた JSON（`{"id":"MC…","title":…,"date":"YYYY-MM-DD"}`）を日付で絞ると、期間内の MC／RM を一覧できた（HTML の表は200件だけ）。各 MC ページは curl で本文が読める。`siliconangle.com`・`office-watch.com` は許可リスト外（DNS 解決できず）。Kesslernity の Copilot Weekly は W47・W48 とも 404（未公開）。Copilot Studio の Learn「What's new」は11月分が未更新（11/12時点）。M365 障害の最終版レポートは信頼できる報道で本文を確認できず、掲載を見送った。
- 2026-12-02：`github.blog/changelog/` が `blog.github.com` へリダイレクトされるようになり、`blog.github.com` は許可リスト外（CONNECT 403）で GitHub Changelog を読めなかった → 許可リストに `blog.github.com` の追加が必要。`www.pbs.org`・`www.axios.com`・`neowin.net` も許可リスト外。Kesslernity W49 は 404。M365 Copilot の Learn リリースノートと Copilot Studio の Learn「What's new」は11月中旬から未更新。mc.merill.net のロードマップ項目は `/message/RMxxxxxx` で読める（`/roadmap/` は 404）。
- 2026-12-09：`blog.github.com`（GitHub Changelog のリダイレクト先）は今週も許可リスト外（接続できず）で GitHub Copilot の話題は載せられなかった。`news.mynavi.jp` も許可リスト外（DNS 解決できず）。`www.microsoft.com` の Copilot ブログ（wp-json）は読めず。Kesslernity W50 は 404。Anthropic のニュースページ・AI Watch・Impress Watch は読めた。依頼（office.json の news 宛て）はなし。
- 2026-12-16：`blog.github.com`（GitHub Changelog）は今週も許可リスト外で読めず、GitHub Copilot の話題は載せられなかった。`9to5mac.com` も許可リスト外、`www.thurrott.com` は DNS 解決できず。`www.microsoft.com/en-us/microsoft-365/blog/` は 403。Kesslernity W50・W51 は 404。Copilot Studio の Learn「What's new」は 12/3 に11月分が更新されていた。依頼（office.json の news 宛て）はなし。
- 2026-12-20：日曜（12/20 22時台 JST）に PR 作成の webhook から起動したため、対象期間は 12/13–12/19 で前号（12/09–12/15）と3日重なった。重なった日の未掲載ニュースだけ拾った。`blog.github.com` は今週も許可リスト外（GitHub の話題は AI Watch で裏取り）、`www.aichatdaily.com` は DNS 解決できず。Kesslernity は W51（12/6–18 の2週分）が読めた。Copilot Studio の Learn「What's new」は12月分なし。リリースノートは日付の見出しごとに項目の位置を確かめること（エージェントノードを 12/15 と取り違え、校閲で指摘）。依頼（office.json の news 宛て）はなし。
- 2026-12-23：前号（12/20 日曜号）と対象期間が4日重なった。`blog.github.com`（GitHub Changelog）と `docs.github.com` は今週も許可リスト外で読めず、GitHub Copilot 単独の話題は載せていない（Foundry のブログで「GitHub Copilot でも使える」ことだけ確認）。`news.yahoo.co.jp`・`www.sbbit.jp`・`windowsforum.com`・`megachangelog.com` も許可リスト外。Kesslernity W52 は 404。`cloud.watch`・`www.watch.impress.co.jp` の個別記事と `www.itmedia.co.jp`、`blog.google` は読めた。Copilot のリリースノートは 12/15 が最新、Copilot Studio の「What's new」は12月分なし。依頼（office.json の news 宛て）はなし。
- 2026-12-30：`blog.github.com`・`docs.github.com` は今週も許可リスト外で、GitHub Copilot 単独の話題は載せていない（Opus 5.6 の扱いだけキーマンズネットで確認）。`help.openai.com`・`www.techtarget.com`・`www.directionsonmicrosoft.com`・`www.aguidetocloud.com`・`k-tai.watch.impress.co.jp`・`deepmind.google`・`www.notta.ai`・`www.avepoint.com` も許可リスト外。`www.microsoft.com` は 403。`openai.com/news/` の一覧は読めるようになった。`kn.itmedia.co.jp`（キーマンズネット）は本文が読め、月曜の「AIニュースダイジェスト」が手がかりに便利。`www.itmedia.co.jp/enterprise/` は文字コードが Shift_JIS（cp932 で開く）。Partner Center の月別の告知（learn.microsoft.com/en-us/partner-center/announcements/2026-december）は料金の変更の一次情報になる。Kesslernity は W52・W53 とも 404。リリースノートは 12/15、Copilot Studio の「What's new」は11月分が最新。依頼（office.json の news 宛て）はなし。
