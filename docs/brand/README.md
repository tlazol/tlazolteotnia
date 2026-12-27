# ロゴ

- **マーク**: 角丸の「TT」（横棒1本に縦棒2本）を2枚の層に重ね、右の縦棒だけをアクセントの緑にしたもの。ファビコンと SNS のアイコンに使う。
- **タイトルロゴ**: 「Tlazolteotnia」の13文字を、マークと同じ太さ一定・端が丸い線（線幅 20）で描き、同じ2枚の層を重ねたもの。「teotnia」の頭の t だけを緑にして、マークの右足と対応させている。ヘッダーに使う。

## 色

| 部分 | 色 |
| --- | --- |
| 手前の TT | `#f4f4f7`（明るい背景では `#101114`） |
| 右の縦棒 | `#31ff80`（サイトの `--green`） |
| 中の層 | `#23a355`（緑 62% と `#0c0d10` の混色） |
| 奥の層 | `#175632`（緑 30% と `#0c0d10` の混色） |
| タイルの背景 | `#101114` |

## ファイル

| ファイル | 用途 |
| --- | --- |
| `tt-mark.svg` / `tt-mark-1024.png` | マーク単体、背景透過。暗い背景用 |
| `tt-mark-on-light.svg` / `tt-mark-on-light-1024.png` | マーク単体、背景透過。明るい背景用 |
| `tt-wordmark.svg` / `tt-wordmark-2048.png` | タイトルロゴ、背景透過。暗い背景用 |
| `tt-wordmark-on-light.svg` / `tt-wordmark-on-light-2048.png` | タイトルロゴ、背景透過。明るい背景用 |
| `tt-avatar.svg` / `tt-avatar-800.png` | X と YouTube のアイコン。正方形で、円形に切り抜かれても欠けない余白をとっている |
| `tt-favicon.svg` | 角丸タイルのファビコン。`public/favicon.svg` と同じもの |
| `tt-app-icon.svg` | `public/apple-touch-icon.png` の元。iOS が角を丸めるので、タイルは角丸にしていない |

サイトでは次のファイルを使っている。

- `public/favicon.ico`（16, 32, 48px）、`public/favicon.svg`、`public/apple-touch-icon.png`（180px）
- `public/favicon.png`（512px）は RSS / Atom フィードのアイコン
- `/app/buff-de-buff` だけは専用のアイコンを出す（[OG 画像とアイコン](../buff-de-buff.md#og-画像とアイコン)）
- ヘッダーのタイトルロゴは `src/components/site-wordmark.tsx` にインライン SVG で持っている

PNG は SVG を Chromium で描画して書き出した。形や色を変えるときは、SVG と `site-wordmark.tsx` を両方直してから PNG を書き出し直す。
