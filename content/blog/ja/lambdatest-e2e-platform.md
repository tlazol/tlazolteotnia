---
title: "クラウド E2E テストプラットフォーム LambdaTest を触ってみる"
date: "2021-07-09"
description: "クラウド E2E テストプラットフォーム LambdaTest を触ってみた。Real time testing、ローカルから実行できる Automation、複数ブラウザでの UI testing、Integrations を見て、Autify との違いも考えた。"
tags: ["LambdaTest", "E2E"]
draft: false
---
以前から興味のあった LambdaTest を触ってみました。
結果としてはとても優秀なプラットフォームだと感じました。

## LambdaTest とは

タイトルにも書いていますが LambdaTest とはクラウド E2E テストプラットフォームです。最近だと、同様のサービスである Autify を触りましたが、それぞれ特徴があると感じました。

## Google Trend で見てみる

![Google トレンドで LambdaTest や BrowserStack など5サービスの人気度を比較したグラフ](/images/blog/lambdatest-e2e-platform-01.png)

こうやって見ると BrowserStack がまだまだ強いですね。他の4つは似たりよったりです。

## 触ってみる

### Dashboard

![LambdaTest のダッシュボード画面（セッション数、連携ツール、テスト数グラフ）](/images/blog/lambdatest-e2e-platform-02.png)

すっきりとした印象を受けます。好みのデザインです。

### Real time testing

![Real Time Testing で URL を入力しブラウザ、バージョン、OS、解像度を選ぶ画面](/images/blog/lambdatest-e2e-platform-03.png)

ブラウザを選んで、その場ですぐに Web サイトを確認する事ができました。しかもそのまま Web サイトを触れます。

![LambdaTest 上の Edge で 0rga.org のトップページを表示したところ](/images/blog/lambdatest-e2e-platform-04.png)

Edge でも見えてますね。良かったです。

### Automation

![Automation の設定画面で OS やブラウザを選び Node.js のテストコード例を表示したところ](/images/blog/lambdatest-e2e-platform-05.png)

ここが LambdaTest の売りな気がします。自分のローカル環境から、いくつかの言語で LambdaTest を直接実行する事ができます。プラットフォームから実行するのではなく、ローカルからなのは便利ですね。

### UI testing

![Visual UI Testing で複数の OS とブラウザのバージョンを選んでスクリーンショットを撮る画面](/images/blog/lambdatest-e2e-platform-06.png)

![Chrome や Firefox など各ブラウザで撮影されたページのスクリーンショット結果](/images/blog/lambdatest-e2e-platform-07.png)

これも地味に便利ですね。
複数のブラウザでの表示確認を簡単に行えました。IE11? いえ…知らない子ですね…

### Test Logs

![Test Logs 画面で実施済みテストの一覧とスクリーンショットテストの詳細を表示したところ](/images/blog/lambdatest-e2e-platform-08.png)

これまで実施してきたテストが見やすくまとまっています。見やすくていい感じです。

### Integrations

![Integrations 画面に並ぶバグトラッカーやプロジェクト管理、CI/CD ツールの連携先一覧](/images/blog/lambdatest-e2e-platform-09.png)

これもある意味強みですね。とてもたくさんの種類があります。開発をしていると、ツールが変わったりする事もありますから、多くの Integrations があるのはとても嬉しいです。

## おわりに

さくっとですが、触ってみた結果【とても使いやすいが、テストを書くのは開発者に限られる】という印象を受けました。Autify とかですと GUI 上でさくっとテストが作れますので、学習コスト的な面で、開発者に限らず、誰でもテストが作れました。しかし LambdaTest は開発者にとっては、かゆい所にも手が届いてるプラットフォームと言えますので、それぞれ一長一短があると思いました。
