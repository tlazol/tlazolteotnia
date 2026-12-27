# AGENTS.md

[0rga.org](https://0rga.org/) は TanStack Start で作り、Cloudflare Workers で公開している。
**`main` にマージすると Cloudflare の Git 連携で自動デプロイされる。**
マージ前に下記の検証を通す。
`npm run deploy` はローカルから本番にデプロイするときだけ使う。
カスタムドメイン、バインディング、Durable Object のマイグレーションは `wrangler.jsonc` にある。

## 作業別の手順

変更する機能の資料を先に読み、記載の手順と検証に従う。

- [ブログ記事の公開と翻訳](docs/blog.md)（`content/blog/`、公開 URL、OG 画像、住人の登録）
- [共有の島の実装と運用](docs/island-implementation-notes.md)（接続、編集上限、SQLite、シークレット）
- [島の保存形式と復旧手順](docs/island-recovery.md)（保存版の変更や本番の切り戻し）
- [バフ・デ・バフ！](docs/buff-de-buff.md)（`/app/buff-de-buff` の戦闘、難易度、画像生成、画面設計と動作確認）

## ローカル開発

Node.js は `package.json` の `engines` に従う（`^22.22.0 || ^24.0.0 || >=26.0.0`）。
初回は次の手順で準備する。

```bash
cp .dev.vars.example .dev.vars
npm install
```

Git 管理外の `.dev.vars` で `ISLAND_COOKIE_SECRET` に長いランダム値を設定する。
`npm run dev` で `http://localhost:3000` を起動する。
島の Durable Object も開発サーバー内で動き、データは本番と別の `.wrangler/` に保存する。

## 検証

```bash
npm run check
npm run build
npm run deploy:dry-run
```

`check` はフォーマット、lint、型チェック、Vitest、コンテンツ検証、OG 画像の整合性チェックを実行する。
`deploy:dry-run` は `check` と `build` を含み、本番には公開しない。

Biome を更新したら `npx biome migrate --write` を実行する。
Wrangler を更新したり Worker のバインディングを変えたりしたら `npm run cf-typegen` を実行する。
どちらの場合も、その後に `npm run format` を実行し、上の検証をやり直す。
