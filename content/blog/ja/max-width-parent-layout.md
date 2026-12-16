---
title: "max-width を 親に書かないでほしいと言うお話"
date: "2021-03-09"
description: "親要素に max-width を書くと、一部の子要素だけを横幅いっぱいにするデザイン変更に対応できなくなる。max-width を子要素に書けば見た目は同じまま拡張しやすくなることを、コードと画面で説明する。"
tags: ["CSS", "max-width"]
draft: false
---
タイトル通りの話ですが、最近思う所があったので書きました。

max-width を 親に書かないでほしい。

あと 100 回は言えます。

max-width を 親に書かないでほしい。max-width を 親に書かないでほしい。max-width を 親に書かないでほしい。max-width を 親に書かないでほしい。max-width を 親に書かないでほしい...

どういう事か説明します。

## max-width を親に書く場合

このようなデザインのサイトを作るとします。

![header・contents 1〜3・footer が同じ幅で中央に縦に並んだサンプルデザイン](/images/blog/max-width-parent-layout-01.png)

レスポンシブは当然なので、親要素に max-width を指定するのが一番ラクです。

コードで見てみましょう。

```html
<!DOCTYPE html>
<html lang="ja">
  <head>
    <style>
      .wrap {
        max-width: 600px;
        margin: 0 auto;
      }
      header {
        background: #49d831;
        padding: 1rem;
      }
      footer {
        background: #5597c7;
        padding: 1rem;
        margin-top: 1rem;
      }
      .contents {
        padding: 1rem;
        margin-top: 1rem;
        background: #ffce71;
      }
    </style>
  </head>
  <body>
    <div class="wrap">
      <header>
        <p>header</p>
      </header>
      <div class="contents">
        <p>contents 1</p>
      </div>
      <div class="contents">
        <p>contents 2</p>
      </div>
      <div class="contents">
        <p>contents 3</p>
      </div>
      <footer>
        <p>footer</p>
      </footer>
    </div>
  </body>
</html>
```

wrap クラスを持った div が親要素になっていて、そこに max-width が付与されていますね。子要素は親要素に従いきれいに収まっています。

### 何がだめなのか

一見問題なく見えます。きれいに収まってますし、どこがダメなんだよと思う人もいるでしょう。

でもですね、

`デザインの拡張性がクソ` これにつきます。

例えば上記の例で言う「contents 2」だけを横幅いっぱいにしようと思うと、正当な CSS では無理でしょう。

width: 100% と書こうが、 width: 100vw と書こうが無理無理の無理です。

![width: 100vw を付けた contents 2 だけが右側へはみ出してしまったレイアウト](/images/blog/max-width-parent-layout-02.png)

↑ width: 100vw が付与された悲しい「contents 2」君。

では、どうすればいいのか、それは簡単です。max-width は子要素に付与していきましょう。

## max-width を子に書く場合

まずはソースコードを見てみましょう。

```html
<!DOCTYPE html>
<html lang="ja">
  <head>
    <style>
      header,
      footer,
      .contents {
        max-width: 600px;
        margin: 0 auto;
      }
      header {
        background: #49d831;
        padding: 1rem;
      }
      footer {
        background: #5597c7;
        padding: 1rem;
        margin-top: 1rem;
      }
      .contents {
        padding: 1rem;
        margin-top: 1rem;
        background: #ffce71;
      }
    </style>
  </head>
  <body>
    <header>
      <p>header</p>
    </header>
    <div class="contents">
      <p>contents 1</p>
    </div>
    <div class="contents">
      <p>contents 2</p>
    </div>
    <div class="contents">
      <p>contents 3</p>
    </div>
    <footer>
      <p>footer</p>
    </footer>
  </body>
</html>
```

こうなります。ブラウザで見ても、

![max-width を子要素に指定しても同じ幅で中央に並ぶ header・contents・footer](/images/blog/max-width-parent-layout-01.png)

見た目は同じですね。

wrap なんかいらんかったんや。

これなら「contents 2」だけを横幅いっぱいにというデザイン変更のオーダーも、

```html
<!DOCTYPE html>
<html lang="ja">
  <head>
    <style>
      header,
      footer,
      .contents {
        max-width: 600px;
        margin: 0 auto;
      }
      header {
        background: #49d831;
        padding: 1rem;
      }
      footer {
        background: #5597c7;
        padding: 1rem;
        margin-top: 1rem;
      }
      .contents {
        padding: 1rem;
        margin-top: 1rem;
        background: #ffce71;
      }
      .full {
        max-width: unset;
        width: 100%;
      }
    </style>
  </head>
  <body>
    <header>
      <p>header</p>
    </header>
    <div class="contents">
      <p>contents 1</p>
    </div>
    <div class="contents full">
      <p>contents 2</p>
    </div>
    <div class="contents">
      <p>contents 3</p>
    </div>
    <footer>
      <p>footer</p>
    </footer>
  </body>
</html>
```

![contents 2 だけが画面幅いっぱいに広がり、他は中央の幅に収まったレイアウト](/images/blog/max-width-parent-layout-03.png)

余裕でなんなく対応できました。

## おわりに

親要素に max-width を付与しようとする人がひとりでも減れば嬉しみです。
