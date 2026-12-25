# ブログ記事の公開と翻訳

| 言語 | ファイル | 公開 URL |
| --- | --- | --- |
| 日本語 | `content/blog/ja/<slug>.md` | `/blog/<slug>` |
| 英語 | `content/blog/en/<slug>.md` | `/en/blog/<slug>` |

## 日本語版を新しく公開するとき

1. [tests/blog-post.test.ts](../tests/blog-post.test.ts) の公開 URL 一覧に、公開日の新しい順になるように slug を追加する。
2. `npm run og -- <slug>` で OG 画像を生成する。
   生成後に `postog` が自動で `npm run residents` を実行し、未登録の住人の外見を `content/blog/residents.json` に追記する。
3. 記事、テスト、生成した OG 画像、更新された `content/blog/residents.json` を一緒にコミットする。

住人は日英で同じ外見を使う。
記事を非公開にしても、再公開時に元の姿を保てるように登録を残す。
開発サーバーでは未登録の住人を仮表示し、`npm run validate:content` と本番ビルドで登録漏れや外見の重複を検出する。

## 英語版を追加するとき

原文と同じ slug を使い、frontmatter の `tags` も英語に訳す。
タグはそのまま画面に表示され、日本語が残ると `npm run validate:content` が失敗する。
たとえば `AI エージェント` は `AI agents` とし、既存の英語版と訳語をそろえる。

日本語版へのボタンは `ArticleContent` が自動で表示し、検索エンジンには `hreflang` 付きの `alternate` リンクで日英の対応を伝える。
本文には「Translated from the Japanese original」などの案内を書かない。
