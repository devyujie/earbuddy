<div align="center">
  <img src="assets/icon.png" width="92" height="92" alt="EarBuddy">
  <h1>EarBuddy</h1>
  <p><strong>イヤホンのバッテリー残量を、ひと目で。</strong></p>
  <!-- badges -->
  <p>
    <a href="https://github.com/devyujie/earbuddy/stargazers"><img alt="スター" src="https://img.shields.io/github/stars/devyujie/earbuddy?style=flat-square&amp;label=%E3%82%B9%E3%82%BF%E3%83%BC"></a>
    <a href="https://github.com/devyujie/earbuddy/releases/latest"><img alt="最新バージョン" src="https://img.shields.io/github/v/release/devyujie/earbuddy?style=flat-square&amp;sort=semver&amp;filter=%21ota-*&amp;label=%E6%9C%80%E6%96%B0%E3%83%90%E3%83%BC%E3%82%B8%E3%83%A7%E3%83%B3"></a>
    <a href="https://github.com/devyujie/earbuddy/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/devyujie/earbuddy/ci.yml?branch=main&amp;style=flat-square&amp;label=CI"></a>
    <img alt="対応 OS: Windows 10 / 11" src="https://img.shields.io/badge/%E5%AF%BE%E5%BF%9C%20OS-Windows%2010%20%2F%2011-0078D6?style=flat-square">
  </p>
  <!-- /badges -->
  <p>
    <a href="README.md">简体中文</a> ·
    <a href="README.en.md">English</a> ·
    <strong>日本語</strong> ·
    <a href="README.ko.md">한국어</a>
  </p>
  <p>
    <a href="https://github.com/devyujie/earbuddy/releases"><strong>ダウンロード</strong></a>
  </p>
</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/promo/home-ja-dark.png">
  <img alt="EarBuddy のホーム画面：左にバッテリーのリング、右にイヤホンの音量、その下に1年分の使用記録ヒートマップ" src="assets/promo/home-ja.png">
</picture>

EarBuddy は、Windows のタスクバーに常駐して Bluetooth イヤホンのバッテリー残量を表示するアプリです。[nsh](https://nsh.dev) で書かれていて、Electron は使っていません。読み取るのは Windows が自分で記録している残量だけで、イヤホンにコマンドを送らず、スリープ中のイヤホンを起こすこともありません。

> インストーラーはコード署名されていません。初めて実行すると SmartScreen が「Windows で PC が保護されました」と表示するので、「詳細情報」をクリックし、次に「実行」をクリックしてください。

## ひと目でわかるトレイアイコン

- **アイコンは残量に合わせて変わります。** スタイルはパーセント、バッテリーバー、信号バーの3種類で、色はタスクバーの明暗に合わせます。残量が警告ラインを下回ると赤くなり、Windows の通知を同時に出すこともできます。
- **どのデバイスを見るかも、自分で決められます。** 既定の “Automatic” は、接続されていて残量を報告しているデバイスに合わせます。代わりに1台を固定することもでき、そのデバイスが接続されていない間はアイコンが薄く表示されます。
- **接続されているのに読み取れないときは、ひと目でわかります。** このときアイコンは緑色のイヤホンで、何も接続されていないときは薄い色になります。イヤホンが接続されたり切断されたりすると、次の読み取りを待たずにアイコンがすぐ変わります。

## ホーム：バッテリーのリング、イヤホンの音量、使用記録

- **残量はリングで表示します。** イヤホン1組に1つのリングで、中には2つのイヤホンが描かれ、両耳の残量の平均を示し、ページの中央に置かれます。ウィンドウを開いたとき、ホームに戻ったときに、リングが 0 から現在の残量まで回ります。残量が変わると、弧がなめらかにそこまで動きます。
- **接続すると、右に音量が現れます。** リングが左へ移り、右には再生中の音が並びます。音は周波数ごとに 24 分割され、縦バー 1 本が 1 帯域。低い音が左、高い音が右で、バスドラムとシンバルは別々のバーが動き、バーの頂点には小さなキャップが少しとどまってからゆっくり下がります。バーの高さはリングと同じです。音量を変えたりミュートしたりすると全本がまとめて動き、全体が 80 dB のグレーのラインを越えると全本が黄色になって「正常」が「大きめ」に変わります。ウィンドウが開いていて、イヤホンが接続している間だけ読み取ります。デシベルは推定値です。パソコンには耳がなく、Windows の音量と音の強さから計算するので、イヤホンごとの感度により実際とは差が出ます。読むのは Windows が混ぜてイヤホンへ送ろうとしている音だけで、マイクは使いません。
- **イヤホンが接続されているあいだは、リングの中のイヤホンをドラッグできます。** どの方向へでも引き出せて、手を離すと少し弾みながら中央に戻ります。ポインターは上に乗せると手の形、押している間は四方矢印、離すと手の形に戻ります。引き出したイヤホンはウィンドウ全体のいちばん手前に表示され、ページの端、サイドバー、タイトルバーにも切り取られません。
- **どれだけ使ったかも、すべて記録します。** イヤホンを接続していた時間は日ごとに合計されます。接続中は1分使うたびに今日の時間とマス目が更新され、切断されるとその場で確定し、日付が変われば新しい日に移ります。ホームの下のヒートマップは年単位（1週間が1列のマス目）で見られます。ツールチップはポインターについて回り、指している日の使用時間を表示します。
- **記録はこのパソコンだけに保存します。** 設定と一緒にアプリのデータフォルダに置かれるので、アンインストールして入れ直しても残ります。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/promo/devices-ja-dark.png">
  <img alt="EarBuddy のデバイスページ：このパソコンでペアリングしたイヤホンと、それぞれの接続状態・前回の接続日時" src="assets/promo/devices-ja.png">
</picture>

## デバイスページ

- **各イヤホンの状態は1行にまとまっています。** 接続されているかどうか、残量はどれだけか（読み取れていないときは「-」）、前回はいつ接続したか（システムのタイムゾーンで、日付と時刻は同じ行）がわかります。ポインターを置いた行には薄い下地がつきます。
- **1台もないときは1行だけ。** デバイスページの中央に「接続中のデバイスはまだありません」と表示され、ホームには説明1文と「再スキャン」だけが残ります。

## 設定ページ

- **見つからない項目は検索で探せます。** 一番上の検索ボックスをクリックするか `Ctrl+K` を押して名前を入力し、Enter を押すと、その行に移動してハイライトされます。
- **グループごとに1枚のカード。** トレイアイコン、読み取り、残量不足の警告、言語と外観……。どのグループも角の丸いカードで、タイトルはカードの上、カードの中に1行が1項目、行と行の間の細線はカードの端まで届きません。どの項目がどのグループに属するか、ひと目でわかります。
- **ヒートマップは好みに合わせられます。** テーマカラーは5色（既定の緑、青、橙、紫、赤）で、見た目で選べます。週ラベル、月ラベル、色の凡例はそれぞれオフにできます。
- **そのほかの設定もここにあります。** トレイアイコンのスタイル、読み取りの間隔、警告ライン、時刻の表示、閉じるボタンの動作、ログイン時の自動起動（最初からオン）、起動時の更新確認。変更はすぐに反映され、このパソコンに保存されます。初期設定に戻す前には確認があります。
- **残量の表示がおかしいときは、診断情報をコピーします。** まず何をコピーするかを示します。アプリのバージョン、設定、Windows のバージョン、Bluetooth アダプター、各デバイスの読み取り結果で、デバイスのアドレスは置き換えられ、コンピューター名・ユーザー名・ファイルは含まれません。確認してからコピーし、issue に貼り付けてください。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/promo/settings-ja-dark.png">
  <img alt="EarBuddy の設定ページ：上部の検索ボックス、その下にグループごとの角の丸いカード：残量の段階ごとのトレイアイコンの見え方、スタイルと読み取り間隔のセグメントスイッチ" src="assets/promo/settings-ja.png">
</picture>

## アプリについて

- **何のアプリか、ひと目で。** ページの中央にアプリのアイコン、名前、「イヤホンのバッテリー残量を、ひと目で。」が表示中の言語で並び、その下にバージョンがあります。
- **自分で更新を確認したいときはここ。** 「今すぐ確認」を押す：最新のバージョンなら、ウィンドウの右下に小さな音つきのトーストが出て、すぐに消えます。新しいバージョンなら、左下にダウンロードの進行つきのカードが出て、終わるとボタンが「再起動」に変わります。確認できなかったときはカードに理由が出て、ボタンは「再試行」になります。確認中はボタンに「確認中…」と出て、連打は受け付けません。
- **コードは GitHub にあります。** 「GitHub リポジトリ」でプロジェクトを開きます。「オープンソース ライセンス」には、使っているオープンソースとそのライセンスが並び、その1つずつの下に何のためのものかを1文で書きます。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/promo/about-ja-dark.png">
  <img alt="EarBuddy の「アプリについて」ページ：中央にアプリのアイコン、名前、ひとこと、バージョン、その下に更新確認のボタンと、リポジトリとライセンスへの2つのリンク" src="assets/promo/about-ja.png">
</picture>

## 自動アップデート

- **起動時に1回、その後は3時間ごとに確認します。** 新しいバージョンがあるとバックグラウンドでダウンロードし、進行状況はサイドバーの下部に、最初からプログレスバーで表示されます。ダウンロードが終わると、ウィンドウが閉じていれば自動で再起動して切り替わり、開いていれば “Restart” が押されるのを待ちます。自分で確認するときは、「アプリについて」ページの「今すぐ確認」を押します。
- **アプリ自身の確認は邪魔をしません。** ウィンドウを開いていても閉じていても、何も表示せず、通知も出しません。更新があるときだけサイドバーの下にカードが出ます。
- **UI だけを変えたバージョンは、OTA で配信します。** 新しいコードは数百 KB の署名付きパッケージ1つにまとめられ、次回の起動でそのまま動くので、再インストールはいりません。新しいパッケージの起動に失敗したときは、アプリは自動で前のバージョンへ戻ります。
- **プロキシを先に試し、つながらなければ直接接続します。** Windows にプロキシが設定されていれば、まずプロキシ経由で GitHub から取得します。プロキシが応答しなければ直接接続に切り替えます。

## ダウンロード

[GitHub Releases](https://github.com/devyujie/earbuddy/releases) からダウンロードしてください。

| プラットフォーム | パッケージ | 動作環境 |
| --- | --- | --- |
| **Windows**（x64） | `EarBuddy-Setup-<version>.exe`、またはインストール不要の `EarBuddy-<version>-win-portable.zip` | Windows 10（1809）または Windows 11。すりガラス調のウィンドウには Windows 11 22H2 以降が必要で、それより前のシステムでは同じレイアウトの単色表示になります |

> ユーザー単位でインストールするので、管理者権限は必要ありません。古いバージョンの上にインストールすればアップグレードできます。1.1.0 以降はアプリが自分で更新します。

## 対応イヤホン

残量を報告する Bluetooth イヤホンならどれでも動きます。クラシック Bluetooth でも BLE でもかまいません。残量は Windows が記録し、EarBuddy はそれを読むだけです。残量を1つしか報告しないイヤホンもあれば、接続して数秒間音を鳴らしてからでないと報告しないイヤホンもあります。充電ケースの残量は読み取りません。

表示言語は簡体中文・English・日本語・한국어で、システムに従うか直接選べます。

## ドキュメントと開発への参加

- [CONTRIBUTING.en.md](CONTRIBUTING.en.md)：issue の出し方、fork と pull request、環境構築、コードの規約。
- [docs/dev/](docs/dev/README.md)：開発ノート（中国語）。Windows が残量と接続をどう記録しているか、nsh の落とし穴、アップデートと OTA の実装。
- [CHANGELOG.md](CHANGELOG.md)：各バージョンの変更点（中国語と英語）。

各ドキュメントは中国語と英語で用意しています（開発ノートは中国語のみ）。

## フィードバック

バグの報告やご要望は、[Issues](https://github.com/devyujie/earbuddy/issues) までお願いします。

EarBuddy は [MIT ライセンス](LICENSE) で公開しています。作者は [0x5E](https://github.com/devyujie) です。使っているサードパーティのコンテンツは [THIRD_PARTY_NOTICES.en.md](THIRD_PARTY_NOTICES.en.md) にまとまっています。

## 謝辞

EarBuddy は次のプロジェクトの上に成り立っています。

- [nsh](https://nsh.dev)：インターフェース、システムのリソース、更新の仕組み。TypeScript はひとつで、ネイティブコードにビルドされ、Electron は使いません。
- [Rust](https://www.rust-lang.org)：Windows が記録したデバイスと残量を読み、システムとやり取りします。
- [Inno Setup](https://jrsoftware.org/isinfo.php)：インストーラー。
- [GitHub Actions](https://github.com/features/actions)：変更ごとの確認、リリース、OTA。
- [Tabler Icons](https://tabler.io/icons) と [Lucide](https://lucide.dev)：インターフェースのアイコン。

インターフェースのイヤホンの図形は、[Noun Project](https://thenounproject.com) の Jerry Cannary さんの作品です。

## スターの推移

[![スターの推移](https://api.star-history.com/svg?repos=devyujie/earbuddy&type=Date)](https://www.star-history.com/#devyujie/earbuddy&Date)
