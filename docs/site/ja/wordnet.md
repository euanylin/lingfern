---
title: "英語辞書と Open English WordNet のデータ"
description: "定義と例文の出典、原本の照合方法、オフラインで使える辞書データを確認できます。"
---

原本は <https://en-word.net/downloads> の `2025-edition` にある `english-wordnet-2025-json.zip` です。
原本の SHA-256 は `7d749f6e2c39e6970e4997839dcf6e42fd281f3c2fae0171d2192bae8cfa4b51` です。

JSON の項目は表記を正規化した見出し語とその先頭文字でまとめています。各語義の ID と定義に加え、プレーンテキストの例文があれば最初の一つを収録します。引用例文と語彙関係は含みません。件数は `manifest.json` にあります。辞書本文には CC BY 4.0 が適用されます。再利用前に `LICENSE.md` と原本に付属する `WNDB_License.txt` を確認してください。クレジットは [Open English WordNet](https://en-word.net/)、[Princeton WordNet](https://wordnet.princeton.edu/)、[Lingfern](https://lingfern.com/) です。`content/dictionary-course.json` の学習用の短い定義は Lingfern 独自のもので、Open English WordNet（OEWN）には含まれません。

オフライン辞書には単語と語形のファイル、検索候補の索引 `headwords.json` が含まれます。索引には OEWN の見出し語、検索可能な語形、講座の語彙が重複なく収録され、定義は含まれません。`24/7` や `km/h` など、記号を含む語の補助索引はアプリに内蔵されています。辞書をインストールすると、オフラインで検索や候補の表示ができます。
