# AGENTS.md

## 本番環境

- 本番環境: https://0rga.org/
- TanStack Start で作り、Cloudflare Workers にデプロイしている。
- Cloudflare の設定、カスタムドメイン、Durable Object のマイグレーションは `wrangler.jsonc` にある。
- **`main` へのマージで自動デプロイされる。** Cloudflare の Git 連携が `main` の変更を検知してビルドとデプロイを行うため、`main` に入ったものは手作業なしで本番に出る。マージ前に下記の検証コマンドを実行すること。`npm run deploy` はローカルからデプロイするときだけ使う。

## ローカル開発

Node.js は `package.json` の指定どおり 22.22 以上、24.x、26 以上のいずれかを使う。

```bash
cp .dev.vars.example .dev.vars
npm install
npm run dev
```

- `http://localhost:3000` で起動する。
- `.dev.vars` の `ISLAND_COOKIE_SECRET` には長いランダム値を設定する。このファイルは Git の管理外。
- 島の Durable Object も開発サーバー内で動き、ストレージは `.wrangler/` に置かれる（本番とは別）。

## 検証

```bash
npm run check
npm run build
npm run deploy:dry-run
```

- `check` はフォーマット、lint、型チェック、コンテンツ検証、Vitest、OG 画像の整合性チェックを実行する。
- Vitest のうち `tests/island-runtime.test.ts` は、Wrangler のテストハーネス（`tests/runtime/`）で島の Worker と Durable Object を workerd 上に起動し、ストレージ、トランザクション、Hibernation、WebSocket を実際に動かして検証する。テスト用 Worker は時計の操作と障害注入を加えているが、どちらも本番の Worker には含まれない。
- Biome を上げたら `npx biome migrate --write` を、Wrangler を上げたり Worker のバインディングを変えたりしたら `npm run cf-typegen` を実行する。そのあと `npm run format` を実行し、上の検証コマンドをやり直す。

## 日本語版と英語版の記事

- 日本語版は `content/blog/ja/<slug>.md` に置き、`/blog/<slug>` で公開される。
- 日本語版の新規公開時は `tests/blog-post.test.ts` の公開 URL 一覧に新しい slug を日付の新しい順で追加し、`npm run og -- <slug>` を実行する。OG 画像の生成後、`npm run residents` が未登録の住人の外見を `content/blog/residents.json` に追記する。記事と一緒にこのファイルもコミットする。
- 住人は日英で同じ外見を使う。記事を非公開にしても、再公開時に元の姿を保つため登録は残す。開発サーバーでは未登録の住人を仮表示し、`npm run validate:content` と本番ビルドでは登録漏れや外見の重複を検出する。
- 英語版は `content/blog/en/<slug>.md`（原文と同じ slug）に置き、`/en/blog/<slug>` で公開される。
- 英語版では `tags` も英語に訳す。タグは frontmatter の値がそのまま表示されるので、日本語のまま残すと `validate:content` が落ちる。既存の英語版と同じ訳語（例: `AI エージェント` → `AI agents`）をそろえる。
- 日本語版へのボタンは `ArticleContent` が自動で出すので、記事ごとの対応は要らない。本文に「Translated from the Japanese original」のような原文への案内は書かない（日英の対応は hreflang の alternate で検索エンジンに伝えている）。

## 共有の島

トップページの島は、訪問者全員で一緒に編集する。

- SQLite を使う Durable Object 1つ（`IslandRoom`、バインディング `ISLAND_ROOM`、固定名 `public-island`）が、島、訪問者ごとの編集残量、日次カウンタを持つ。
- 履歴は保存しない。保存するのは最新の島と現在のカウンタだけ。
- ブラウザは `POST /api/island/session` で署名付きの匿名 Cookie を受け取ってから、`GET /api/island/ws`（WebSocket）に接続する。接続できないときは `GET /api/island` で最新の島を読み取り専用で取得する。
- コード: `src/lib/island-*.ts`、`src/components/use-island.ts`。
- 表示中は記事を開いても接続を保つ。タブが非表示のまま60秒経過すると接続を解放し、復帰後は再同期してから編集できる。ブラウザがタイマーを停止していた場合も、復帰時に経過時間を確認する。島を描画できないときは接続を止め、記事一覧を表示する。
- SQLite の保存版 3 は次の編集確定時に 4 へ移行する。切り戻しには両方の保存版を扱える Worker を使う。詳しくは[共有の島の保存形式と復旧手順](docs/island-recovery.md)を参照。

### シークレット

島を含むデプロイの前に `ISLAND_COOKIE_SECRET` を登録しておく。未登録だとセッション発行と編集が HTTP 503 になる（サイトのほかの部分は動く）。

```bash
npx wrangler secret put ISLAND_COOKIE_SECRET
```

`wrangler.jsonc` の `migrations` にある `v1-island-room` が Durable Object のクラスを作る。中のテーブルは D1 のマイグレーションではなく、オブジェクト自身が作成とバージョン管理を行う。

### 上限

| 上限 | 値 | 場所 |
| --- | --- | --- |
| 個人の編集残量 | 300 マス、6 秒ごとに 1 マス回復（固定の要件） | `src/lib/island-policy.ts` |
| 島全体 | UTC の 1 日あたり 16,000 マス | `DAILY_TILE_LIMIT` |
| 新規訪問者 ID | UTC の 1 日あたり 1,000、合計 32,000 行 | `NEW_ACTORS_PER_DAY`, `MAX_ACTOR_ROWS` |
| 管理用の書き込み | UTC の 1 日あたり 2,000 行（掃除、アラーム、初期化） | `ADMIN_ROW_BUDGET_PER_DAY` |
| メッセージ | 4 KiB、バースト 4、接続ごとに毎秒 2 件 | `MAX_MESSAGE_BYTES`, `MESSAGE_*` |
| 接続数 | 全体で 200、訪問者ごとに 2 | `MAX_CONNECTIONS*` |
| セッション発行 / 接続リクエスト | IP ごとに毎分 10 回 / 30 回 | `wrangler.jsonc` の `ISLAND_*_RATE_LIMITER` |

島全体の上限は、Workers Free の SQLite 書き込み枠（1 日 100,000 行）の半分から決めている。1 回の確定編集で 3 行書き込む（`rowsWritten` で実測し、ランタイムテストで検証済み）ので、16,000 × 3 = 48,000 行で、残り 2,000 行を管理用に回す。1 回あたりの書き込み行数が増えたら、上限を `floor(48,000 / 行数)` に下げること。

ローカル検証では `.dev.vars` で `ISLAND_DAILY_TILE_LIMIT`、`ISLAND_NEW_ACTORS_PER_DAY`、`ISLAND_MAX_ACTOR_ROWS` を設定できる。既定値より厳しい値しか受け付けないので、設定ミスで本番の上限が緩むことはない。開発時は `window.__islandDebug` でクライアント側の島と接続状態を確認できる（本番ビルドからは除かれる）。

## バフ・デ・バフ！（`/app/ichiretsu`）

順番だけで勝つ戦闘パズル。画面もデータもブログや島とは独立していて、サーバー側の処理はない（記録は `localStorage`）。

- 戦闘計算の入口は `src/lib/ichiretsu/engine.ts`。`simulate`（実戦・ソルバー）と `previewEffects`（編成時の予測）は同じ手順でターンを進める。どちらも乱数や時計を使わず、戦闘ごとに状態を作る。ソルバーではログを作らない。
- `engine/` の `model.ts` に戦闘データの型がある。`state.ts` が HP・変身・勝敗を管理し、`record.ts` が行動ごとの状態変化と命中時の様子を記録する。敵の行動間隔は実戦と予測で `schedule.ts` を共用する。
- `status-set.ts` は状態の値と残り時間、`time.ts` は時間経過時の発動順を扱う。`actions.ts` が行動の可否と再行動を判定し、`operations.ts` が技の各効果を順に実行する。連撃と命中時の効果は `attack.ts`、一撃ごとの計算とその内訳は `damage.ts` にある。変身で連撃は止まるが、味方の技に続きがあれば次の形態に向けて実行する。
- `src/components/ichiretsu/battle.tsx` が戦闘画面を組み立て、`use-battle.ts` が編成・再生・結果の切り替え、`use-battle-scene.ts` が描画の準備と後始末、`use-lineup-edit.ts` が行動順のドラッグとキー操作を受け持つ。`src/lib/ichiretsu/timeline.ts` が行動順のカードと「戦闘の流れ」に共通の表示データを作る。再生中は決着するターンが先にわからないように予測を表示し、終了時に実戦のログへ切り替える。
- 行動順のカードの右上には、その人の技が自分で付ける（または倍にする）状態だけを出す（`ownStatuses`）。延長・物真似・奪取などで増えた状態は出さない。選んだときに引く範囲の線には含める。
- カードの下の状態は、いくつあっても 2 段に収める（`lineup-effects.tsx` の `abreast`）。段が増えると、小さい画面で戦場がつぶれる。再生中は、行動し終えたカードを暗くする。
- 味方を自分で選ぶ面では、カードを行動順より上へドラッグして離すと外れ、後ろの味方が詰まる。全員で戦う面では外せない。
- 1-1 と 3-1 では、クリアするまで操作説明の吹き出しを出す。文と順番は `src/lib/ichiretsu/tutorial.ts`、指す場所と表示は `src/components/ichiretsu/tutorial.tsx` にある。説明した操作をすると次へ進み、進み具合は保存しない。
- `playback.ts` が実戦のログを順に再生する。命中時に HP・状態・効果音を同期させ、勝利演出中にスキップしても記録の更新と勝利音は一度ずつにする。WebGL が使えない場合も同じログで進む。
- `save.ts` がブラウザの保存形式と共有リンクの符号化を扱い、`navigation.ts` が URL と進行状況から画面を決める。面を開くときは共有リンク、保存済みの編成、初期配置の順で使える編成を探す。
- 状態は `statuses.ts`、200 人の技は `units.ts`、面は `stages.ts`。技の説明文は `describe.ts` がデータから作るので、手で書かない。
- 説明文では、技の使い手から見た呼び方を使う。味方の技は「味方」と「敵」、敵の技と「敵の情報」は「自分」と「相手」。`statuses.ts` の説明は、その状態にかかっている側を主語とし、主語は書かない。反対側は「相手」と書けば、`statusText` が表示する場所に合わせて言い換える。戦闘記録と、バフ・デバフを選んで開く窓は、どちらの側でも「味方」と「敵」で書く。
- 「敵の情報」に載る敵の解説は `foe-lore.ts` に、絵の ID ごとに 60 字以内で書く。ゴシックホラーの伝承の断片として、ほかの敵や各章の冒頭文（鳴らなかった鐘、空の棺、灰の足跡、溶かされた冠）と話をつなげる。技の効果や攻略法は書かない。敵を足したら解説も足す。既存ゲームの文章や固有名詞は写さない。
- 小さい枠に敵を出すときは、`FoeFace` で顔だけを見せる。顔の位置と倍率は `foe-faces.ts` にある。敵を足したら顔の位置も足す。
- 味方の絵は `unit-art.ts` が実行時に描く。画像ファイルはない。
- 敵の絵は `scripts/ichiretsu-foes/` の立体を光で照らし、少ない色数のドット絵に焼いた PNG（`src/lib/ichiretsu/foes/`）。形は `beasts.ts`、`fiends.ts`、`spiders.ts`、`wilds.ts`、`fortress.ts`、`heavens.ts`、質感と体の部品は `kit.ts`、描画は `sculpt.ts` にある。変えたら `npm run ichiretsu:foes -- ogre dragon` のように名前を渡して焼き直し、PNG もコミットする（名前を省くと全部、4 コアで 18 分ほど）。PNG を手で描き直さない。既存ゲームの絵は写さない。
- 味方は島の住民と同じ描き方にそろえる（2 頭身、点の目、平塗りに影 1 色、暗い縁取り 1 本）。頭と体の比率は `island-residents.ts` に合わせてある。見た目は `units.ts` に「髪型 帽子 持ち物 服 髪色 主色 副色 肌」の順で書く。
- 戦闘の演出は `scene.client.ts` が描画ループとリソースの解放、`scene-clock.ts` が時間と点滅の制限、`scene-stage.client.ts` が配置とカメラ（敵の位置と大きさは、戦場が横長か縦長かで変える）、`scene-actor.client.ts` がキャラクターの描画、`scene-events.client.ts` がイベントの進行と中断、`scene-damage.client.ts` が攻撃とダメージの描画、`scene-effects.client.ts` が画面効果を受け持つ。
- `juice.ts` が威力・揺れ・点滅の判定（純粋関数）、`burst-layer.client.ts` と `burst-art.ts` が画面全体の光と粒子、`lens.client.ts` が色ずれやゆがみ、`ground.client.ts` が地面の波と瓦礫、`shatter.client.ts` が敵の爆散、`tally.client.ts` が HIT 数と合計ダメージを受け持つ。
- 画面の広い範囲を光らせる演出は、必ず `createFlashGate` を通す（実時間で 0.7 秒に 1 回まで。とどめの一撃と爆散だけは必ず光る）。点滅は毎秒 3 回以内が目安（WCAG 2.3.1）で、ゲートを通らない火花や斬撃も回数に加わるため、4 倍速の連続攻撃では余裕がない。OS の「視差効果を減らす」が有効なときは、揺れと光を出さない。
- 技、状態、面のどれかを変えたら `npm run ichiretsu -- --write` を実行する（数分かかる）。全面の難しさを表示し、最短の列を `tests/fixtures/ichiretsu-solutions.json`、その手数を `best-turns.json` に保存する。変えた面だけなら `npm run ichiretsu -- 3-5 --write`。技を変えたときは全面に影響するので、面を絞らない。
- 出力の見方: 「でたらめ」は無作為な列の勝率、「素朴」は強化を全部先に置いた列の勝率、「試行」は良くなった変更だけを残す人が解くまでの回数。章が進むほど前の 2 つが下がり、最後が上がるようにする。
- `/app/ichiretsu#5-1.…` のリンクは `units.ts` の並び順で味方を表す。人を足すときは末尾に加え、並べ替えない。

### 画面のデザイン

ウェブページではなく、ゲーム機のゲームに見えるようにする。

- 黒と骨白の平塗りに、強い赤を 1 色だけ足す。文字は枠に入れず、絵の上に直接置く。斜めの角度は `--slant` の 1 つだけを使う。金のグラデーション、二重の枠、羊皮紙は使わない。
- 色の意味を変えない。赤（`--fire`）は主操作と敵、骨白（`--bone`）は選択中と行動中、緑（`--buff`）と紫（`--debuff`）はバフとデバフ、`--role` は味方の役割、`--corona` は章を表す。
- 主操作は、どの画面でも右下の `.hi-go` に 1 つだけ置く。ほかの操作は、その上の `.hi-commands` に `.hi-tool` で並べる。戻る操作は左上に置く。何も選んでいないときの Enter は `.hi-go` を押す。
- 見出しと名前は Zen Old Mincho Black、数字は Barlow Condensed。原本は `scripts/assets/` にあり、`scripts/ichiretsu-fonts.ts` がビルド時に `src/components/ichiretsu` と `src/lib/ichiretsu` の文字だけを抜き出す。ほかの場所に文を置くと、代わりの書体で表示される。ロゴは文字の輪郭を `logo.tsx` に持つ。
- 長さは rem で書く。ゲームの画面では 1rem が 10px で、1440×810 より大きい窓では比例して大きくなる（`ichiretsu.css` の冒頭）。2px 以下の線とメディアクエリは px で書く。
- CSS は `src/styles/ichiretsu.css`（色、書体、共通の部品）から読み込む。`-title` はタイトル、`-stages` は面選択、`-battle` は戦闘、`-panels` は技の詳細・敵の情報・編成・戦闘記録、`-moments` は画面の切り替え・勝敗、`-codex` は遊び方と図鑑、`-effects` はカードの状態、`-flow` は戦闘の流れ、`-burst` は演出の文字を受け持つ。
- 戦闘画面の配置は、横長、縦向き、横向きのスマートフォン（高さ 520px 以下）で変える。戦場は、行動順を置いた残りの高さを使う。敵と味方を収める枠は、`--rise` の分だけ戦場より上へ広がり、`--dip` の分だけ下から狭まる（負の値なら逆）。縦向きでは、味方の HP を `--sink` の分だけ下げて操作と並べる。
- 行動順の味方カードを選ぶと、戦場の中央に技の詳細を出す。行動順は隠さず、長い説明は詳細の中でスクロールできるようにする。敵の技の詳細は右上に出し、スマートフォンでは画面の上端に寄せる。横長の画面では絵を左、文を右に置き、詳細と重なる計器は隠す。できるだけスクロールせずに読めるようにする（最も長いのは 4-3 の薬師と 4-15 の黒い太陽）。
- 配置を変えたら、390×844、360×640、844×390、1440×810 で、カードが最も多い 5-1、状態が最も多い 4-8、2 周する 4-14 を編成中と再生中の両方で見る。
- 画面を切り替えるときは黒い幕が横切る（`game.tsx`）。幕が画面を覆うまでの時間は CSS とそろえてある。OS の「視差効果を減らす」が有効なときは幕を出さない。
- 短い文は `Window`、全画面を使う内容は `Sheet` で開く（`windows.tsx`）。連打で結果を読み飛ばさないよう、開いてから 0.35 秒はタップを受け付けない。
- 操作音は `game.tsx` が、押した部品に合わせて鳴らす。ドラッグやキーボードでの選択のように押す部品がないときだけ、`playTap` を直接呼ぶ。
- OG 画像（`public/images/og-ichiretsu.png`）は、タイトル画面に敵を添えて撮った 1200×630 の絵。ロゴを変えたら作り直す。

## 廃止済みの機能

記事の絵文字リアクション機能は廃止済み。D1 データベースは使っていない。

- 2026-11-19 に本番の後片付けを完了した。D1 データベース（ID `88464a7d-1ec3-43a0-98ac-b4acfa63f567`、中身は `reaction_counts`、`reaction_votes`、そのトリガー、Cloudflare のマイグレーション情報だけ）と `REACTION_COOKIE_SECRET` を削除し、Worker から D1 とリアクション用レートリミッタのバインディングを外した。
- 確認結果: D1 の一覧は空、残るシークレットは `ISLAND_COOKIE_SECRET` だけ。記事は正常に表示され、廃止した API は GET と POST のどちらも HTTP 404 を返した。
- 島の `ISLAND_ROOM`、そのマイグレーション、レートリミッタ、`ISLAND_COOKIE_SECRET` は引き続き必要。
