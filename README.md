# おりがみ 3D

おりがみ（いぬ・コップ・かぶと・つる）の折り方を、3Dのアニメーションで1つずつ見られるアプリです。
小学生が一人でも見ながら折れるように作っています。広告・ログイン・データ収集はありません。

## 使い方（インストール）

公開ページ <https://sekiei1024.github.io/origami-3d/> をスマホのブラウザで開きます。

- **Android（Chrome）**：はじめの画面の「アプリを いれる」を押す
- **iPhone（Safari）**：共有ボタン →「ホーム画面に追加」

一度開けば、ネットがなくても使えます。

## 直すとき

`index.html` は自動で作られるファイルなので、直接は書きかえません。

| ファイル | 中身 |
|---|---|
| `src/works/` | 作品ごとの折り方と説明文 |
| `src/engine.js` | どの作品でも使う、折る動きの部品 |
| `src/app.js` | 画面の表示・ボタン・カメラ・選ぶ画面 |
| `src/template.html` | 見た目（HTMLとCSS） |
| `src/install.js` | インストールの案内 |
| `sw.js` / `manifest.webmanifest` | オフライン用の仕組み・アプリ情報 |

```
node build.js        # index.html を作り直す
node test/check.js   # 紙が離れたり すり抜けたりしていないか調べる
node test/app.js     # アプリ全体の動きを調べる（Playwright が必要）
node tools/thumbs.js # 選ぶ画面の見本の絵を作る（Playwright が必要）
```

## 使っているもの

[Three.js](https://threejs.org/) r149（MIT License、`src/vendor/three-LICENSE.txt`）

作品の足し方は `CLAUDE.md` にあります。
