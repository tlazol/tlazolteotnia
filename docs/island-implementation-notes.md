# 共有の島の実装と運用

トップページの島は訪問者全員で編集する。
実装は `src/lib/island-*.ts` と [use-island.ts](../src/components/use-island.ts) にある。

## 島の保存と復旧

SQLite を使う Durable Object `IslandRoom` を 1 つだけ使う（バインディング `ISLAND_ROOM`、固定名 `public-island`）。
保存するのは最新の島、訪問者ごとの編集残量、日次カウンタで、編集履歴は残さない。

[wrangler.jsonc](../wrangler.jsonc) の `migrations` にある `v1-island-room` が Durable Object のクラスを作る。
テーブルはオブジェクト自身が作成し、バージョンを管理する。
D1 は使わない。

保存版 3 の島は次の編集確定時に保存版 4 へ移行する。
切り戻しには両方の保存版に対応した Worker を使う。
移行や復旧の際は[保存形式と復旧手順](island-recovery.md)に従う。

## デプロイ前の設定

島を含むデプロイの前に `ISLAND_COOKIE_SECRET` を登録しておく。
未登録の場合、セッション発行と編集が HTTP 503 になるが、サイトのほかの部分は動く。

```bash
npx wrangler secret put ISLAND_COOKIE_SECRET
```

`ISLAND_ROOM`、そのマイグレーション、セッション発行と接続のレートリミッタも維持する。

## ブラウザの接続

ブラウザは `POST /api/island/session` で署名付きの匿名 Cookie を受け取ってから、`GET /api/island/ws` で WebSocket に接続する。
接続できないときは `GET /api/island` で最新の島を読み取り専用で取得する。
島を描画できないときは接続を止め、記事一覧を表示する。

タブを表示している間は記事を開いても接続を保つ。
非表示のまま 60 秒経過すると接続を解放し、復帰後は再同期してから編集を再開する。
ブラウザがタイマーを停止していた場合も、復帰時に経過時間を確認する。

## 編集と接続の上限

IP ごとの制限は `wrangler.jsonc`、それ以外は [src/lib/island-policy.ts](../src/lib/island-policy.ts) で定める。

| 上限 | 値 | 場所 |
| --- | --- | --- |
| 個人の編集残量 | 300 マス、6 秒ごとに 1 マス回復（固定の要件） | `ACTOR_MAX_TOKENS`、`ACTOR_REFILL_MS` |
| 島全体 | UTC の 1 日あたり 16,000 マス | `DAILY_TILE_LIMIT` |
| 新規訪問者 ID | UTC の 1 日あたり 1,000、合計 32,000 行 | `NEW_ACTORS_PER_DAY`、`MAX_ACTOR_ROWS` |
| 管理用の書き込み | UTC の 1 日あたり 2,000 行（掃除、アラーム、初期化） | `ADMIN_ROW_BUDGET_PER_DAY` |
| メッセージ | 4 KiB、バースト 4、接続ごとに毎秒 2 件 | `MAX_MESSAGE_BYTES`、`MESSAGE_*` |
| 接続数 | 全体で 200、訪問者ごとに 2 | `MAX_CONNECTIONS*` |
| セッション発行 / 接続リクエスト | IP ごとに毎分 10 回 / 30 回 | `wrangler.jsonc` の `ISLAND_*_RATE_LIMITER` |

島全体の上限は、Workers Free の SQLite 書き込み枠（1 日 100,000 行）の半分を基準にしている。
編集 1 回の確定で 3 行を書き込むことを、ランタイムテストで `rowsWritten` を測って確認している。
1 マスずつ確定しても 16,000 × 3 = 48,000 行に収まり、残り 2,000 行を管理用に使える。
**1 回あたりの書き込み行数が増えたら、`DAILY_TILE_LIMIT` を `floor(48,000 / 行数)` に下げる。**

## ローカルでの検証

`.dev.vars` で `ISLAND_DAILY_TILE_LIMIT`、`ISLAND_NEW_ACTORS_PER_DAY`、`ISLAND_MAX_ACTOR_ROWS` を設定できる。
既定値より厳しい値だけを受け付ける。
開発時は `window.__islandDebug` でクライアント側の島と接続状態を確認できる。
この機能は本番ビルドから除外する。

[ランタイムテスト](../tests/island-runtime.test.ts)は [Wrangler のテストハーネス](../tests/runtime/)で島の Worker と Durable Object を workerd 上に起動する。
ストレージ、トランザクション、Hibernation、WebSocket を実際に動かして検証する。
時計の操作と障害注入はテスト用 Worker だけに含める。

## 初回実装時の記録（2026-11-12）

以下は当時の `spec.md`（2026-11-11）に基づく実装と検証の記録。
この時点ではローカル検証とデプロイの dry-run まで完了していた。
当時の数値や未実施の作業は、現在の設定や作業状況とは異なる。

### 開始時の状態

- 作業ツリーはクリーン（`spec.md` はコミット `22f2825` に含まれていた）。
- 既存テスト：`npm test` 18ファイル182件すべて合格。既存の失敗なし。
- 開発環境：開始時は未起動だったため、ユーザーに起動を依頼。起動後に `playwright-cli` でトップページを確認（コンソールエラーなし）。

### 確認した事実

- 中心 `(40, 30)` の3×3は既定島で「石畳・装飾なし」（歩行可能）。
- `wrangler` 4.157 の `createTestHarness` で、workerd上のDO、SQLite、WebSocket、`evictDurableObject({ webSockets: 'hibernate' })`、`getDurableObjectStorage().exec()` が使える。Cloudflare対応のテスト環境として採用した。
- 1確定（島・個人・control）の `rowsWritten` は実測で3行。読み取り、no-op、拒否は0行。
- 初回のスキーマ作成と初期島の作成は8行（管理予算に計上）。
- `connect-src 'self'` のままで、本番ビルド（`vite preview`）のChromiumから同一Originの `ws:` 接続が成立し、CSP違反は出なかった。

### 判断した事項

| 事項 | 判断 | 理由 |
| --- | --- | --- |
| 保護領域の正規化 | 海だけを草地にし、装飾はすべて除去。既存の陸地（石畳など）は維持 | 仕様の目的は「歩行可能で装飾なし」。既定島の広場の見た目を変えないため。仕様文の「草地へ正規化」とは異なるので要確認事項として報告 |
| 外周マスを含むバッチ | 入力不正（1008）として全体拒否 | 仕様「範囲外のインデックスはバッチ全体を拒否」。クライアントは外周を送らない |
| syncの間隔超過 | `RATE_LIMITED` を送って4008で切断。1秒の許容あり。接続時のsnapshotを最初のsyncとして数える | 正常なクライアントは5秒間隔を守る |
| 接続上限の超過 | `CONNECTION_LIMIT` を送り1013で閉じる。拒否するソケットはHibernationに登録しない | 下記の不具合2 |
| ローカル用の上限設定 | `ISLAND_DAILY_TILE_LIMIT`、`ISLAND_NEW_ACTORS_PER_DAY`、`ISLAND_MAX_ACTOR_ROWS` は既定値より厳しい値だけ受け付ける | 検証用に注入しつつ、設定ミスで本番が緩くならないようにする |
| 日次の掃除 | 最初の新規IDの確定時にDOアラームを翌UTC 0:01へ設定。掃除後、個人行が残っていれば再設定 | 常駐タイマーを使わない。進捗をcontrol行に保存し再実行で予算を二重消費しない |
| 開発時の検査フック | `import.meta.env.DEV` のときだけ `window.__islandDebug` を公開 | 複数ブラウザの島の一致をハッシュで検証するため。本番ビルドに含まれないことを `dist/` で確認 |
| ローカル保存コード | `loadIsland` / `saveIsland` / `parseIsland`（version 2移行）と `ISLAND_STORAGE_KEY` を削除し、関連テストを厳密な `decodeIsland` に移行 | 仕様10.3「不要なら整理」。旧キーのデータ自体は放置（読みも消しもしない） |
| テスト用依存 | `ws` と `@types/ws` をdevDependenciesに追加 | 実ランタイムテストでOriginとCookieを付けたWebSocketを張るため。Vite/Vitestには依存しない |

### 見つかった不具合と修正

1. **接続直後のsyncでの切断**（クライアント）：サーバーは接続時のsnapshotを最後のsyncとして扱うが、クライアントは接続直後でもsyncを送れた。接続直後にpatchの欠番があると正常なクライアントが4008で切断される。初回snapshot時刻を最後のsyncとして記録するよう修正。回帰テスト：`tests/island-connection.test.ts`「applies patches in order…」。
2. **上限超過で拒否した接続が閉じ切らない**（サーバー）：Hibernation APIで受け入れた直後（101応答前）に閉じると、closeハンドシェイクが完了せずクライアントがCLOSINGのまま残った（負荷試験で200接続上限と1人2接続上限が効いていないように見えた）。拒否するソケットは通常の `accept()` で受けて閉じるよう修正し、閉じるまで8msになった。クライアント側も、切断が続くエラー（`CONNECTION_LIMIT` など）を受けた時点で接続を終了扱いにする。回帰テスト：`tests/island-runtime.test.ts`「limits connections per visitor」（2秒以内に1013）、`tests/island-connection.test.ts`「treats a refusal before the snapshot…」。

### 検証結果

| 対象 | 方法 | 結果 |
| --- | --- | --- |
| ポリシー、プロトコル、配置判定、保存形式 | `tests/island-policy.test.ts`、`tests/island.test.ts` | 合格 |
| Cookie、Origin、メソッド、IP制限、秘密情報なし、内部ヘッダーの偽装 | `tests/island-api.test.ts` | 合格 |
| クライアント接続（snapshot待ち10秒、60秒以上の待機、429とRetry-After、バックオフ、patchの重複と欠番、編集の結果不明、日次・参加可否の再確認、背景からの復帰、アンマウント） | `tests/island-connection.test.ts`（fake timers） | 合格 |
| DOと通信（第13.2節） | `tests/island-runtime.test.ts`（workerd、17件） | 合格 |
| 必須チェック | `npm run deploy:dry-run`（check + build + `wrangler deploy --dry-run`） | 合格。22ファイル255件、記事51件、OG画像51件。bindingに `ISLAND_ROOM`、2つの島用Rate Limitを表示 |
| 本番CSP | 本番ビルドを `vite preview --port 4173` で一時起動し `playwright-cli` で接続（確認後に停止） | 接続成功、CSP違反なし、`__islandDebug` なし |

#### Playwright受け入れ確認（第13.3節、`http://localhost:3000`）

| # | 結果 |
| --- | --- |
| 1 | AとBが別Cookieで地形・装飾を変更し、相互に反映。島のハッシュがサーバーと一致 |
| 2 | 全ブラウザを閉じて開き直しても同じ島（revision 17、同一ハッシュ） |
| 3 | Bのストローク中にAが確定、Bがキャンセル。Aの変更は残り、Bの表示はサーバーと一致 |
| 4 | CDPのタッチでストローク途中に2本目の指→送信0件、残量30のまま、プレビュー解除。通常のタッチストロークは確定 |
| 5 | マウスとキーボード（矢印＋Enter）で同じ経路・同じ残量表示 |
| 6 | 残量ゼロ（空ゲージ・回復カウントダウン・ツール無効）、本日終了（「再開 9:00 JST」）、未接続→接続中→未接続→自動復帰 |
| 7 | 同じCookieの別タブに残量とactorRevisionが反映 |
| 8 | カメラ、住人、NEW表示、記事モーダルが動作。モーダル開閉で島のWebSocketを作り直さない |
| 9 | 各セッションでコンソールエラー0件、CSP違反なし |
| 10 | 説明文・確認ダイアログ・トーストなし（結果はスクリーンリーダー向けの短い通知のみ） |
| 11 | 残量はmeterと数値、状態はアイコン形状と短いラベル。島全体の詳細はキーボード（Enter/Space）とタッチで開閉 |
| 12 | Cのストローク中にBが消費し、Cの6マスが残り5に対して拒否。「本日終了」にならず、5マスで再編集できた |
| 13 | 「混雑中」で `retryAt` に1回だけsyncし、枠が戻らないため新しい `retryAt` で停止を維持。枠を空けると自動で編集再開。日付変更による解除は実ランタイムと単体テストで確認（ブラウザからサーバー時計を動かす手段がないため） |
| 14 | 別タブのquotaによる参加可否の更新、日次と参加可否の再確認の統合、背景復帰時の1回だけの再確認を単体テストで確認 |
| 15 | snapshotを返さない接続で10秒後にロード表示を終え、閲覧用GETの島を表示しつつ編集停止・未接続表示、60秒以上後の再試行で自動復帰 |

開発環境での確認のため `.dev.vars` に一時的に上限値を追加したが、確認後にすべて削除した（残っているのは `ISLAND_COOKIE_SECRET` のみ）。

#### 負荷と行数（`npx tsx tests/runtime/island-load.ts`、ローカルworkerd、本番と同じ上限）

| 項目 | 値 |
| --- | --- |
| 同時編集者 | 100接続、各10要求（3マス）、隣接して競合あり |
| 結果 | 1,000要求中 applied 986、noop 14、rejected 0 |
| 確定マス数 | 2,806（日次カウンターと一致） |
| SQL書き込み | 986確定で2,958行（1確定あたり最大3行） |
| 配信patch | 98,600件（986 × 100接続） |
| 応答時間 | p50 384ms、p95 397ms（クライアント側の送信間隔待ちを含む） |
| 切断 | 編集者0件。読み取りを止めた遅い受信者も切断されず、他の接続に影響なし |
| 接続上限 | 合計200で頭打ち（追加110のうち12を1013で拒否）。同じIDの3本目は1013 |
| 過大メッセージ | 5,000バイトで1009 |

無料枠の計算：最大の日でも編集 16,000 × 3 = 48,000行、管理処理は2,000行の予算内で強制（掃除、アラーム、初期化を計上）で、合計50,000行以内。WebSocketのメッセージ数、DOの稼働時間、Workerのリクエスト数は監視目標で、上限による保証ではない。

### 初回検証時に残っていた本番反映前の作業

- `npx wrangler secret put ISLAND_COOKIE_SECRET`（未設定だと島のセッションと編集だけが503になる）。
- 島用Rate Limitのnamespace ID（`2741958301`、`2741958302`）がアカウント内で未使用か確認する。
- 契約プランは確認していない。本書の上限はWorkers Freeの書き込み枠の半分を基準にしている。
- 本番デプロイ（`npm run deploy`）は未実行。

### レビュー指摘の修正（2026-11-12）

- **セッション取得が応答しない場合の停止**：`POST /api/island/session` に10秒の期限とAbortControllerを追加した。期限後は既存の60秒以上の待機と閲覧用GETへ移り、GETも失敗した場合は記事一覧を表示する。期限切れ・アンマウントで取得を中断し、遅れて返る成功応答やエラーは無視する。
- **ドラッグ中の切断で残るプレビュー**：接続が待機状態へ移った時点で、未送信ストローク、直前の入力位置、カーソルを破棄して確定状態を再描画する。再接続後に同じドラッグを終えても送信しない。
- 回帰テスト：`tests/island-connection.test.ts` に3件追加。10秒での中断、遅延した成功・失敗による待機期限や接続数への影響、フォールバック、次の試行での復帰、stop/start時の中断とタイマー破棄を確認した。修正前は追加3件が失敗、修正後は成功。
- `playwright-cli`：セッション応答を保留し、閲覧用GETを503にした状態でも10秒後に記事一覧へ移り、その後の再試行で同期済みに戻ることを確認した（session 2回、閲覧用GET 1回）。ブラウザの時計を進めて待機時間を検証した。
- `playwright-cli`：マウスを押したまま島のWebSocketを切断し、直後に描画と確定状態が一致することを確認した。再接続後に移動・マウス解放を行っても編集要求は0件で、島と個人更新番号は変わらない。
- 最終検証：`npm run check` 成功（22ファイル258件、記事51件、OG画像51件）、`npm run build` 成功、ビルド後の `npx wrangler deploy --dry-run` 成功。本番への公開は未実施。
