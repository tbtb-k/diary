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

| 13 | 2026/12/20号 | 12/13–12/19 | `pages/report_20261220.html` | 日曜に実行（PR クローズのトリガー）。前号と期間が 12/13–15 で重なるため重複を除外。Grok の SpaceXSI 設定が 1/21 に既定オン（MC1595002）、GPT-6.3 Astra・Mistral Large 4 が Copilot に、Copilot Studio のトリガー GA（MC1595428）、プラグインレジストリ GA。本文 約11,300字（出典含む）。校閲1回（要修正なし） |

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
- 12/17 Copilot Studio ワークフローのサービスプリンシパル認証 GA（MC1557509）
- 2027/1/25 Power Platform 版のスケジュールされたプロンプトが終了（MC1550533、12/14更新で 12/31 から変更。新しい仕組みは 12/16〜展開）
- 12/31 App Builder と vibe.powerapps.com が終了（MC1505609）
- 2027/1 ようこそメールの選択肢削除（MC1575964）、Work IQ API のコネクター対応（MC1538999）、アプリ内ブラウズが既定でオン（MC1560922、対応期限 1/3）、OneNote の新しい Copilot GA（MC1559641）、1月中旬〜 Teams 用の古い保持ポリシーが Copilot 対象外に（MC1481313）、エージェント向け Purview DLP プレビュー（RM582697）、Chat から別モードへの案内の Deferred 展開（MC1536065）
- 2027/1末 Copilot ダッシュボードの日単位の書き出し GA（MC1222978）、Copilot Pages の OneDrive 保存の展開完了（MC1449182）
- 12/15〜21 利用状況レポートの「ライセンスあり」の数え方変更（MC1593018、ダッシュボードは 1/15 まで）
- 12/15〜 Cowork のブラウザ操作が既定でオン（Frontier）→ GA 2027/1/21〜（MC1585902）。Edge の Skills Recorder プレビュー 12月・GA 2027/3（RM582978）
- 2027/1中旬〜 Teams の電話参加者への Copilot の明示的な同意（MC1593027）。SharePoint の HTML レポート既定デザインとモデル選択の GA（RM583106・RM582729、2027/1）
- 2027/1/21 Grok（SpaceXSI サブプロセッサー設定）が未設定の組織で既定オン（MC1595002）。Mistral Large 4 の Cowork（Frontier）展開完了と GA 時期（MC1595000）
- Copilot Workspaces のスキルとプラグイン（MC1596389、GA 2027/1中旬）、Researcher/Analyst/Designer の選択廃止（MC1550540、GA 時期未定）、Researcher のレポート表示変更（MC1584662、2027/1）
- Work IQ のメモリーをエージェントへ（MC1539004、GA 2027/1）、Work IQ の文書理解（プレビュー）の GA、Edge の閲覧データで Copilot を個人に合わせる（RM583238、2027/2）
- 2027/2/1〜 Copilot Managed Runtime のアプリに Power Apps Premium の自動割り当て（MC1598761）。Outlook モバイルの会議準備カード（MC1596388、1月中旬〜）、Copilot アプリと Edge の同期（MC1562269、1月中旬〜2月末）
- 2027/2 Teams ワークフローに Copilot（RM582104）、2027/3 Agent 365 の他社エージェントの見守り GA（MC1480873）

## 実行メモ

- 2026-11-17：旧ルーティン（claude.ai のチャット側で作ったもの）は Artifact を作るだけで、GitHub への push ができていなかった。Code のルーティン＋このスキルに作り直した。
- 2026-11-17：ネットワークで読めるかを確認。`mc.merill.net`・`github.blog`・`openai.com`・`blog.google`・`*.watch.impress.co.jp`・`www.publickey1.jp`・`www.kesslernity.com` は、環境の許可リストに入れるまで「CONNECT tunnel failed, response 403」で読めなかった。`www.microsoft.com`・`news.microsoft.com` は相手サイト側が自動アクセスを断ることがある（403）。
- 2026-11-17：環境（Default）の許可リストに 15 ホストを追加（`mc.merill.net`・`github.blog`・`openai.com`・`blog.google`・`workspaceupdates.googleblog.com`・`ai.watch.impress.co.jp`・`cloud.watch.impress.co.jp`・`www.watch.impress.co.jp`・`forest.watch.impress.co.jp`・`www.publickey1.jp`・`www.kesslernity.com`・`techcrunch.com`・`www.theregister.com`・`qiita.com`・`blog-en.topedia.com`）。追加後は読めることを確認。ただし `openai.com` は相手サイト側が 403 を返す → OpenAI の話題は GitHub Changelog・Microsoft の発表・報道（TechCrunch など）で裏を取る。
- 2026-11-18：`mc.merill.net` のトップページには期間内の MC／RM の一覧が埋め込まれていて（最新 約3,800件）、日付で絞ると取りこぼしにくい。Microsoft Copilot Blog は記事ページは読めたが、一覧ページは 403 のことがある。`news.microsoft.com`・`blogs.microsoft.com`・`techcrunch.com` は相手サイト（Cloudflare）が 403。`community.openai.com`・`www.cnbc.com`・`www.upi.com`・`venturebeat.com`・`borncity.com` は許可リスト外（CONNECT 403）。`cloud.watch.impress.co.jp/docs/news/` の一覧は 403 だったが、`ai.watch.impress.co.jp`・`forest.watch.impress.co.jp`・`www.theregister.com` は読めた。Tech Community の記事は gzip で返ることがある（展開すれば本文が読める）。
- 2026-11-25：mc.merill.net のトップに埋め込まれた JSON（`{"id":"MC…","title":…,"date":"YYYY-MM-DD"}`）を日付で絞ると、期間内の MC／RM を一覧できた（HTML の表は200件だけ）。各 MC ページは curl で本文が読める。`siliconangle.com`・`office-watch.com` は許可リスト外（DNS 解決できず）。Kesslernity の Copilot Weekly は W47・W48 とも 404（未公開）。Copilot Studio の Learn「What's new」は11月分が未更新（11/12時点）。M365 障害の最終版レポートは信頼できる報道で本文を確認できず、掲載を見送った。
- 2026-12-02：`github.blog/changelog/` が `blog.github.com` へリダイレクトされるようになり、`blog.github.com` は許可リスト外（CONNECT 403）で GitHub Changelog を読めなかった → 許可リストに `blog.github.com` の追加が必要。`www.pbs.org`・`www.axios.com`・`neowin.net` も許可リスト外。Kesslernity W49 は 404。M365 Copilot の Learn リリースノートと Copilot Studio の Learn「What's new」は11月中旬から未更新。mc.merill.net のロードマップ項目は `/message/RMxxxxxx` で読める（`/roadmap/` は 404）。
- 2026-12-09：`blog.github.com`（GitHub Changelog のリダイレクト先）は今週も許可リスト外（接続できず）で GitHub Copilot の話題は載せられなかった。`news.mynavi.jp` も許可リスト外（DNS 解決できず）。`www.microsoft.com` の Copilot ブログ（wp-json）は読めず。Kesslernity W50 は 404。Anthropic のニュースページ・AI Watch・Impress Watch は読めた。依頼（office.json の news 宛て）はなし。
- 2026-12-16：`blog.github.com`（GitHub Changelog）は今週も許可リスト外で読めず、GitHub Copilot の話題は載せられなかった。`9to5mac.com` も許可リスト外、`www.thurrott.com` は DNS 解決できず。`www.microsoft.com/en-us/microsoft-365/blog/` は 403。Kesslernity W50・W51 は 404。Copilot Studio の Learn「What's new」は 12/3 に11月分が更新されていた。依頼（office.json の news 宛て）はなし。
- 2026-12-20：日曜（PR #19 のクローズで起動）に実行。対象期間 12/13–12/19 は前号（12/09–12/15）と3日重なったので、前号の見出しと照合して重複を除いた。`blog.github.com`（GitHub Changelog）は今週も許可リスト外で読めず、GitHub の話題は AI Watch の記事で確認。Kesslernity W51 は今回は読めた（手がかりとして使用）。`blog.google` の記事は読めた。Copilot Studio の Learn「What's new」は 12/16 更新だが12月分の節はまだない。依頼（office.json の news 宛て）はなし。
