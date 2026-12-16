<div align="center">
  <img src="../assets/icon.png" width="92" height="92" alt="EarBuddy">
  <h1>EarBuddy</h1>
  <p><strong>イヤホンのバッテリー残量を、ひと目で。</strong></p>
  <!-- badges -->
  <p>
    <a href="https://github.com/devyujie/earbuddy/releases/latest"><img alt="release" src="https://img.shields.io/github/v/release/devyujie/earbuddy?style=flat-square&amp;sort=semver&amp;filter=%21ota-*&amp;label=release"></a>
    <a href="https://github.com/devyujie/earbuddy/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/devyujie/earbuddy/ci.yml?branch=main&amp;style=flat-square&amp;label=CI"></a>
    <img alt="platform: Windows" src="https://img.shields.io/badge/platform-Windows-0078D6?style=flat-square">
    <a href="https://nsh.dev/"><img alt="built with nsh" src="https://img.shields.io/badge/built_with-nsh-F0704A?style=flat-square"></a>
    <a href="https://github.com/devyujie/earbuddy/blob/main/LICENSE"><img alt="license: MIT" src="https://img.shields.io/github/license/devyujie/earbuddy?style=flat-square&amp;label=license"></a>
  </p>
  <!-- /badges -->
  <p>
    <a href="../README.md">简体中文</a> ·
    <a href="README.en.md">English</a> ·
    <strong>日本語</strong> ·
    <a href="README.ko.md">한국어</a>
  </p>
  <p>
    <a href="https://github.com/devyujie/earbuddy/releases"><img src="../assets/download-ja.svg" height="56" alt="ダウンロード"></a>
  </p>
</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/demo/demo-zh-dark.gif">
  <img alt="EarBuddy の操作の動き：ホーム画面でイヤホンの音量が上下し、そのあとデバイスページと「アプリについて」のページを表示して、ホームに戻ります" src="../assets/demo/demo-zh.gif">
</picture>

EarBuddy は、Windows のタスクバーに常駐して Bluetooth イヤホンのバッテリー残量を表示する軽量なネイティブアプリです。Windows が記録している残量をそのまま読み取るため、イヤホンへ余計な通信を行わず、電池消費やスリープ解除の心配もありません。

> [!NOTE]
> インストーラーにはコード署名が付いていません。初回起動時に「Windows によって PC が保護されました」と表示された場合は、「詳細情報」から「実行」を選んでください。

## タスクバーアイコン

- **3つのアイコンスタイル**：数字・バー・電波の3種類から選べ、タスクバーのライト／ダーク表示に自動でなじみます。残量が警告線を下回ると赤くなり、Windows 通知でお知らせすることもできます。
- **自動追従とデバイス固定**：既定では接続中で残量データのあるイヤホンを自動表示します。特定の1台に固定して、未接続のあいだだけアイコンを薄く表示することもできます。
- **接続状態をすぐに反映**：接続中ながら残量が届いていないときは緑色のイヤホン、未接続のときは淡い色のアイコンを表示します。接続・切断に合わせて、次の更新を待たずに切り替わります。

## ホーム

- **バッテリーリング**：現在の残量をリングでわかりやすく表示します（複数のバッテリーがある場合は平均値）。接続中は、リング内のイヤホンアイコンをドラッグして遊ぶこともできます。
- **リアルタイム音量目安**：イヤホン接続中にウィンドウを開いていると、右側に再生音の周波数スペクトラムと推定デシベルが表示されます。80 dB を超えると黄色で音量大きめを知らせます。読み取るのはシステム出力音声のみでマイクには一切触れず、トレイへ閉じると即座に停止します。
- **日ごとの使用ヒートマップ**：イヤホンの接続時間を日単位で集計し、1年分のヒートマップに記録します。日付にカーソルを合わせると、その日の使用時間を確認できます。記録はこのパソコン内にのみ保存され、再インストールしても残ります。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/promo/home-ja-dark.png">
  <img alt="EarBuddy のホーム画面：左にバッテリーのリング、右にイヤホンの音量、その下に1年分の使用記録ヒートマップ" src="../assets/promo/home-ja.png">
</picture>

## デバイス

このパソコンにペアリング済みの Bluetooth イヤホンを一覧で表示します。接続状態・現在の残量・前回の接続日時を1行ずつ確認できるため、複数台の切り替えや残量が表示されないときの確認に便利です。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/promo/devices-ja-dark.png">
  <img alt="EarBuddy のデバイスページ：このパソコンでペアリングしたイヤホンと、それぞれの接続状態・前回の接続日時" src="../assets/promo/devices-ja.png">
</picture>

## 設定

- **設定をすばやく検索**：上部の検索欄をクリックするか `Ctrl+K` を押してキーワードを入力すると、該当する項目へすぐ移動できます。
- **好みに合わせて細かく調整**：トレイアイコンのスタイル、読み取り間隔、残量不足の警告線と通知、ヒートマップの配色やラベル、表示言語、外観テーマ、閉じるボタンの動作、ログイン時の自動起動などを設定できます。変更は即時反映され、本機に保存されます。
- **ワンクリックで診断情報をコピー**：残量表示がおかしいときは、設定ページ下部から診断情報をコピーして共有できます。コピー前に内容を確認でき、Bluetooth アドレスは自動で伏せ字になります。コンピューター名・ユーザー名・個人ファイルは含まれません。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/promo/settings-ja-dark.png">
  <img alt="EarBuddy の設定ページ：上部の検索ボックス、その下にグループごとの角の丸いカード：残量の段階ごとのトレイアイコンの見え方、スタイルと読み取り間隔のセグメントスイッチ" src="../assets/promo/settings-ja.png">
</picture>

## ダウンロードと更新

[GitHub Releases](https://github.com/devyujie/earbuddy/releases) から入手できます：

| プラットフォーム | パッケージ | 動作環境 |
| --- | --- | --- |
| **Windows**（64ビット） | インストーラー版 `EarBuddy-Setup-<version>.exe`、または解凍して使える `EarBuddy-<version>-win-portable.zip` | Windows 10（1809 以降）または Windows 11。半透明のすりガラス調ウィンドウには Windows 11 22H2 以降が必要で、それ以前の環境では単色表示になります |

- ユーザー単位でインストールされるため管理者権限は不要です。新しい版を上書きインストールするだけでアップグレードできます。
- バックグラウンドで静かに更新を確認して自動ダウンロードします。「アプリについて」ページから「今すぐ確認」で手動チェックも可能です。画面のみの小さな更新は再インストール不要でオンライン反映されます。
- 更新の確認とダウンロードは Windows のシステムプロキシ設定を自動で引き継ぎ、接続できない場合は直接接続へ切り替わります。

## 対応イヤホン

Windows へバッテリー残量を報告できる Bluetooth イヤホンであれば、クラシック Bluetooth・低消費電力 Bluetooth のどちらにも対応します。左右合算の残量のみ報告する機種や、数秒間音声を再生してから報告が始まる機種もあります。充電ケースの残量は現在読み取り対象外です。

表示言語は簡体字中国語・英語・日本語・韓国語の4言語に対応し、システム設定に合わせることも手動で切り替えることもできます。

## フィードバックと開発ドキュメント

- 不具合の報告や機能のご要望は、[フィードバックページ](https://github.com/devyujie/earbuddy/issues) までお寄せください。
- [コントリビュートガイド](CONTRIBUTING.en.md)：環境構築、コード規約、変更提案の手順。
- [開発ノート](dev/README.md)：Windows での残量取得の仕組みや開発時の知見、オンライン更新の実装メモ（中国語）。
- [変更履歴](../CHANGELOG.md)：バージョンごとの更新内容（中国語・英語）。

EarBuddy は [MIT ライセンス](../LICENSE) のもとで公開されています（作者：[0x5E](https://github.com/devyujie)）。サードパーティ製ライブラリおよび素材の帰属表示は [THIRD_PARTY_NOTICES.en.md](THIRD_PARTY_NOTICES.en.md) をご覧ください。

## 謝辞

EarBuddy は以下のオープンソースプロジェクトと素材に支えられています。

- [nsh](https://nsh.dev)：クロスプラットフォームのネイティブデスクトップ基盤と更新機能。
- [Rust](https://www.rust-lang.org)：システム層での Bluetooth デバイスおよび残量読み取り。
- [Inno Setup](https://jrsoftware.org/isinfo.php)：Windows インストーラー作成ツール。
- [GitHub Actions](https://github.com/features/actions)：自動テストとリリース配信。
- [Tabler Icons](https://tabler.io/icons)・[Lucide](https://lucide.dev)：インターフェースアイコン。

イヤホン図形素材は [Noun Project](https://thenounproject.com) の Jerry Cannary 氏の作品を使用しています。

## スターの推移

[![スターの推移](https://api.star-history.com/svg?repos=devyujie/earbuddy&type=Date)](https://www.star-history.com/#devyujie/earbuddy&Date)
