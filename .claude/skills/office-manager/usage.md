# 使用量と「もし従量課金だったら」の料金を、オフィスに載せる（持ち主との会話で）

持ち主がアプリ（Claude Code のデスクトップ・スマホ・Web）で話している会話で、「使用量をオフィスに載せて」「料金メーターを更新して」と頼まれたときの手順です。AI社員オフィスの「使用量メーター」（`pages/office_ai-shain.html#meters`）に出ます。

毎週水曜 18:40（19:00 の「今週」のリセットの直前）と日曜 21:41 には、持ち主に頼まれて入れた定期タスク「使用量メーターの更新（毎週水曜の夕方）」「使用量メーターの更新（毎週日曜の夜）」が、持ち主との会話あてに届き、その会話がこの手順を行います（その会話は道具が使えるため）。

- **使う道具**：claude-code-remote の MCP ツール `get_session`・`list_events`・`list_triggers`・`list_sessions`。持ち主と話している会話では使えますが、**定期実行（オフィス管理エージェントなど）では使えません**。そのため、この手順は定期実行では行いません。
- 道具が見つからないときは、ここで止めて、持ち主に「オフィスの『使用量メーター』の『使用量を伝える』から、設定画面の数字を送ってください（次の見回りで載ります）」と伝えます。

## 数字の意味

| オフィスに出すもの | どこから | 意味 |
|---|---|---|
| 今週 | この会話の最新の `rate_limit_event` の `unifiedWindows.seven_day.utilization`（0〜1） | 設定 → 使用量 の「今週」と同じ数字。アカウント全体（チャットも含む）の分 |
| 現在のセッション | 同じく `unifiedWindows.five_hour.utilization` | 設定 → 使用量 の「現在のセッション」 |
| リセット | それぞれの `resetsAt`（UNIX 秒） | 設定画面の「〇時（曜日）にリセット」 |
| もし従量課金だったら | `get_session` の `external_metadata.usage.cost_usd` | その会話（定期実行の1回も1つの会話）を、API の料金表で払ったらいくらか。Claude Code が実際のトークン数から計算したもの。Pro は定額なので、実際に請求される金額ではない |

（2026/12/6 に、この会話の記録のトークン数 × API の料金表で計算しなおし、`cost_usd` と 1〜2% の差で合うことを確かめています。）

## 手順

### 1. 準備

```bash
cd <diary のチェックアウト>
git fetch origin main
git checkout -B office-usage origin/main
```

### 2. 使用量（今週・現在のセッション）

1. `get_session`（`session_id` なし）で、この会話の `id` を見ます。
2. `list_events`（`session_id` はその `id`、`kinds` は `["rate_limit_event"]`、`limit` は 100）を呼び、いちばん新しい（`data` の最後の）イベントの `rate_limit_info.unifiedWindows` を見ます。見つからず `has_more` が true なら、`before_id` に `first_id` を入れて、もう1回だけ呼びます。それでもなければ、使用量は飛ばして、報告にそう書きます。
3. 記録します（`utilization` は 100 倍して整数に）。

   ```bash
   python3 .claude/skills/office-manager/office.py usage set --week <seven_day ×100> --session <five_hour ×100> \
     --week-reset <seven_day.resetsAt> --session-reset <five_hour.resetsAt> --src chat
   ```

   今週が 70% 以上なら、自動で節約モードになります（今週の分がリセットされるまで）。

### 3. 料金：エージェント（定期実行）

1. `list_triggers`（`enabled` true、`limit` 100）で、動いている定期タスクごとの `last_run.session_id` を集めます（`cse_…` の ID のままで使えます）。結果が大きいと途中で切れるので、`next_cursor` があれば `cursor` に入れて続きも読みます。名前から ID を決めます。どれにも当てはまらないもの・止めてあるものは飛ばします。

   | 定期タスクの名前にある言葉 | ID |
   |---|---|
   | 「ほしくず」「ゲーム改良」 | `game` |
   | 「管理ダイジェスト」 | `digest` |
   | 「エージェント事例」「事例」 | `jirei` |
   | 「AI Weekly」 | `news` |
   | 「ちょいワザ」 | `column` |
   | 「パーティー」 | `party` |
   | 「オフィス管理」 | `manager` |
   | 「改善提案」 | `kaizen` |
   | 「地図係」 | `map` |

2. 記録ずみかを確かめます：`python3 .claude/skills/office-manager/office.py cost known <ID1> <ID2> …`（`new`・`open`・`final` が出る）。
3. `final` 以外のものだけ、`get_session`（その `session_id`）で `external_metadata.usage.cost_usd` と `created_at` を見て、記録します。終わっている回（`session_status` が `SESSION_STATUS_IDLE`）には `--final` を付けます。

   ```bash
   python3 .claude/skills/office-manager/office.py cost add --who <ID> --key <session_id> --at <created_at> --usd <cost_usd> --final
   ```

見えるのは、定期タスクごとに「最新の1回」だけです。ページは「各エージェントの記録の平均 × 今月の出勤回数」で、今月の分を見積もります。

### 4. 料金：持ち主との会話（`chat`）

1. `list_sessions`（`mine` true、`limit` 100）で、今月（日本時間の1日から）に始まった会話を集めます。`origin` が `scheduled_trigger` のものは 3. で数えるので飛ばします。`created_at` が今月より前のものが出るまで、`after_id` に `last_id` を入れて続きを読みます。
2. `cost known` で確かめ、`final` 以外のものだけ `get_session` で `cost_usd` を見て記録します。`--final` は、`session_status` が `SESSION_STATUS_IDLE` で、`updated_at` が12時間以上前のものだけに付けます。**この会話そのもの**は、まだ増えるので `--final` を付けません。

   ```bash
   python3 .claude/skills/office-manager/office.py cost add --who chat --key <id> --at <created_at> --usd <cost_usd>
   ```

- diary は公開リポジトリです。**会話の題名・中身は、どこにも書きません**。連絡帳に残るのは、ID から作った見分け用の短い文字・始まった日時・金額だけです（`office.py` が ID をそのまま残さないようにしています）。
- `get_session` を1回呼ぶたびに、この会話の使用量も少し増えます。`final` のものは呼びなおしません。

### 5. 確かめて公開する

```bash
python3 .claude/skills/office-manager/office.py check
python3 .claude/skills/office-manager/office.py cost show
git add office.json
git commit -m "オフィス：使用量と料金メーターを更新"     # 末尾の署名は、その会話の決まりに従う
git fetch origin main && git merge --no-edit origin/main
git push origin HEAD:main
```

- 変えるのは `office.json` だけです。持ち主は、この更新を main へ直接 push することを許可しています（プルリクエストは作らない・force push はしない）。
- マージで `office.json` がぶつかったら、`git checkout --theirs office.json` で main の側を取り、2.〜4. の `usage set`・`cost add` をもう一度実行してから（同じ ID は上書きされるだけ）、コミットします。
- 1ドル何円で換算するかは `office.py cost yen N` で変えられます（最初は 150 円）。持ち主に頼まれたときだけ変えます。

### 6. 報告する

持ち主に、短く伝えます。

```
使用量メーターを更新したよ！（M/D HH:MM 時点）
・今週：n%（M/D HH:MM にリセット）／現在のセッション：n%
・もし従量課金だったら：今月これまで 約 $X（約 Y 円）、このペースだと1か月 約 $Z
・オフィス：https://tbtb-k.github.io/diary/pages/office_ai-shain.html#meters
```
