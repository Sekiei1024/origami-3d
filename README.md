# おりがみ 3D ― つる

つるの折り方を、3Dのアニメーションで1つずつ見られるアプリです。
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
| `src/sim.js` | 折り方（紙の動きと説明文） |
| `src/app.js` | 画面の表示・ボタン・カメラ |
| `src/template.html` | 見た目（HTMLとCSS） |
| `src/install.js` | インストールの案内 |
| `sw.js` / `manifest.webmanifest` | オフライン用の仕組み・アプリ情報 |

```
node build.js        # index.html を作り直す
node test/check.js   # 紙が離れたり すり抜けたりしていないか調べる
```

## 使っているもの

[Three.js](https://threejs.org/) r149（MIT License、`src/vendor/three-LICENSE.txt`）
