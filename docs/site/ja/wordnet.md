---
title: "英英辞典と Open English WordNet のデータ"
description: "2025 年版の語彙データから語義と例文を整理し、オフライン検索用の辞書にまとめる方法と出典の表記を説明します。"
---

ソース: <https://en-word.net/downloads> — `2025-edition`, `english-wordnet-2025-json.zip`.
オリジナルのアーカイブ SHA-256: `7d749f6e2c39e6970e4997839dcf6e42fd281f3c2fae0171d2192bae8cfa4b51`.

これはLingfern向けのアダプテーションです。JSONエントリは、標準化されたヘッドワードと最初の文字でグループ化されています。意味ID、定義、および最初のテキスト例は保持され、引用された例は省略されています。語彙関係は省略されています。数値は`manifest.json`を参照してください。辞書テキストはCC BY 4.0でライセンスされています；再利用前に`LICENSE.md`および継承された`WNDB_License.txt`を確認してください。出典: [Open English WordNet](https://en-word.net/)、[Princeton WordNet](https://wordnet.princeton.edu/)、および[Lingfern](https://lingfern.com/)。`content/dictionary-course.json`に記載されたコース固有の簡単な定義は、Lingfernの開発ドラフトであり、OEWNに含まれるものではありません。

これらのファイルはLingfernのオリジンから提供されています。`headwords.json`は、OEWNの頭語、検索提案用の形式、およびLingfernコース用語から生成された重複除去された検索提案インデックスです。定義は含まれていません。検証された辞書のオフラインパッケージには、このインデックス、単語バケット、およびフォームファイルが含まれており、実行時辞書サービスの必要なしに検索と提案が機能します。
