<div align="center">

# Hands-On Sorting

**Guess the sorting method from an array partway through it, then replay the steps.**<br>
**動かして分かるソート。途中の配列から手法を当て、手順を見直せます。**

[![Live page](https://img.shields.io/badge/live-GitHub%20Pages-2f6f62.svg)](https://r38k51.github.io/hands-on-sorting/)
[![Static page](https://img.shields.io/badge/page-static%20HTML-blue.svg)](#english)
[![No dependencies](https://img.shields.io/badge/dependencies-none-green.svg)](#english)
[![Languages: EN / JA](https://img.shields.io/badge/languages-EN%20%2F%20JA-orange.svg)](#english)
[![License: MIT](https://img.shields.io/badge/license-MIT-lightgrey.svg)](LICENSE)

[English](#english) · [日本語](#日本語) · [Live page / 公開ページ](https://r38k51.github.io/hands-on-sorting/)

<img src="docs/screenshots/en-d.png" alt="English page after answering: quick sort steps with the pseudocode line highlighted / 英語版：回答後のクイックソートの手順と、強調された疑似コードの行" width="720">

</div>

---

<a id="english"></a>

## English

[日本語はこちら](#日本語)

A single static page. You are shown a starting array and the array partway through a sort, and you guess which sort it is: bubble, selection, insertion, quick or merge. After you answer, you can replay the steps one by one with the matching pseudocode line highlighted. Questions are generated at random in your browser. English (`/`) and Japanese (`/ja/`).

**Live page:** https://r38k51.github.io/hands-on-sorting/

### Features

- **Two question types.** "Name the sort" shows a middle array and asks which sort made it. "Array after pass n" asks which of four arrays you get right after pass n of a given sort.
- **Five sorts.** Bubble, selection, insertion, quick and merge sort.
- **Random questions.** Each question is generated in the browser, so you can keep practicing.
- **Explanation after you answer.** The page shows the correct answer, which pass the array belongs to, and the sign that identifies that sort. In "Array after pass n", a wrong answer also shows which pass your chosen array really comes from, and how the correct sort counts a pass.
- **Step playback.** Play, pause, step forward or back, jump to the question's array, and choose slow, normal or fast. Each step has a short explanation, the pseudocode line in use, and the current variables.
- **Definitions of a "pass".** A section explains how passes are counted for each sort, because textbooks differ.
- **English and Japanese pages**, each usable on a phone.

### Screenshots

![English page on a desktop](docs/screenshots/en-d.png)

![English page on a phone](docs/screenshots/en-m.png)

The screenshots show the page itself with randomly generated numbers; no personal data is involved.

### Requirements

- A modern browser to use the page. It needs JavaScript.
- Node 22 or later, only to build and to run the tests. The page has no dependencies.

### Run locally

```sh
npm run build        # write index.html, ja/index.html and sitemap.xml
npm test             # run the unit tests (node --test "test/*.test.js")
python -m http.server 8000
```

Then open `http://localhost:8000/` (English) or `http://localhost:8000/ja/` (Japanese). Opening the files directly (`file://`) is not supported.

### Tests

```sh
npm test
```

### FAQ and limits

- Counting rules and the quick sort scheme differ between textbooks. Follow whatever your own course or question specifies. The page states the rules it uses.
- The page only runs in a browser with JavaScript turned on.
- Not official exam material.

### License

[MIT](LICENSE). Copyright (c) 2026 R38K51.

---

<a id="日本語"></a>

## 日本語

[English](#english)

1ページだけの静的なページです。初めの配列と、ソートの途中の配列が出るので、バブル、選択、挿入、クイック、マージのどのソートかを当てます。答えたあとは、手順を1つずつ再生でき、対応する疑似コードの行が強調されます。問題はブラウザの中でランダムに作られます。英語版（`/`）と日本語版（`/ja/`）があります。

**公開ページ：** https://r38k51.github.io/hands-on-sorting/ja/

### 特徴

- **問題は2種類。** 「手法を当てる」は、途中の配列を見て、どのソートでできたかを答えます。「n回目の処理後」は、あるソートのn回目の処理の直後の配列を、4つの中から選びます。
- **5つのソート。** バブルソート、選択ソート、挿入ソート、クイックソート、マージソートです。
- **ランダムな問題。** 問題はブラウザの中で作られるので、何度でも練習できます。
- **答えたあとの解説。** 正解、その配列が何回目の処理の直後か、そのソートを見分けるポイントが表示されます。「n回目の処理後」で間違えたときは、選んだ配列が実際には何回目の直後のものか、正解のソートでの1回の数え方も表示されます。
- **手順の再生。** 再生、一時停止、1つ進む、1つ戻る、問題の配列へ移動ができ、速さは遅い、ふつう、速いから選べます。各手順に、短い説明、使っている疑似コードの行、いまの変数の値が出ます。
- **「1回の処理」の定義。** 教科書によって数え方が違うため、ソートごとの数え方を説明する欄があります。
- **英語版と日本語版**があり、どちらもスマホで使えます。

### 画面

![日本語版（パソコン）](docs/screenshots/ja-d.png)

![日本語版（スマホ）](docs/screenshots/ja-m.png)

画面はページそのものの様子で、数字はランダムに作られたものです。個人情報は写っていません。

### 必要なもの

- ページを使うには、新しめのブラウザ。JavaScript が必要です。
- Node 22 以上は、ビルドとテストのときだけ必要です。ページ自体は依存パッケージがありません。

### 手元で動かす

```sh
npm run build        # index.html、ja/index.html、sitemap.xml を書き出す
npm test             # 単体テストを実行する（node --test "test/*.test.js"）
python -m http.server 8000
```

そのあと `http://localhost:8000/`（英語版）または `http://localhost:8000/ja/`（日本語版）を開きます。ファイルを直接開く方法（`file://`）には対応していません。

### テスト

```sh
npm test
```

### よくある質問と制限

- 処理の数え方やクイックソートのやり方は、教科書によって違います。授業や問題で決められた方法に従ってください。このページが使う決まりは、ページ内に書いてあります。
- JavaScript を有効にしたブラウザでしか動きません。
- 公式の教材ではありません。

### ライセンス

[MIT](LICENSE)。Copyright (c) 2026 R38K51。
