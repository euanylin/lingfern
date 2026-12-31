---
title: "トルコ語の語幹と接尾辞の分析"
description: "TRmorph と Turkish Morphology Lexicon が提供する語幹、品詞、音韻交替の情報と、索引の再構築方法を説明します。"
---

Lingfern は二つの語彙資料からトルコ語のローカル索引を作ります。

- Çağrı Çöltekin の [TRmorph](https://github.com/coltekin/TRmorph/tree/fbceb1133fbdc51bd63693d448b7cb75672e2256) から語幹の分類、例外的な音韻交替、動詞の分類、時間表現、代名詞、固有名詞を取得します。[MIT ライセンス原文](../../../public/licenses/turkish-morphology/TRmorph-LICENSE.txt)
- turkish-nlp-suite の [Turkish Morphology Lexicon](https://github.com/turkish-nlp-suite/turkish-morph-lexicon/tree/680cbe5b56ba98c875408d8af4214c056b567297) から名詞、動詞、形容詞、代名詞の語根、1語の副詞、所有関係を表す複合語、固有名詞を取得します。[MIT ライセンス原文](../../../public/licenses/turkish-morphology/TMorph-LICENSE.txt)

対応する品詞から1語の項目を選び、トルコ語の正書法に従って大文字と小文字を統一します。曲折アクセント記号を保ち、注記された語幹交替をフラグに変換します。見出し語と品詞が一致する項目を出典を残してまとめます。固有名詞の索引ではアポストロフィの前の語幹を認識し、別に登録された名詞全体の裏付けにも使えます。Lingfern は端末上で接尾辞の連鎖を生成し、順位を付けます。辞書の項目だけでは、生成した中間形や解釈のすべてを裏付けることはできません。

## オフラインで再ビルドする {#rebuilding-offline}

`scripts/morphology-tr-sources.json` にあるファイルを指定どおりの名前で取得し、原本をアプリの外に置きます。リポジトリのルートでプロジェクト指定の Node.js 環境を使って `node scripts/morphology-tr.mjs /path/to/files` を実行するとパックを再生成できます。`--check` を付けると出典のハッシュ、二つのライセンス表示と配布パックを検証できます。通常のビルドでは同梱のパックを使います。評価用コーパスと外部の解析器はアプリとは別です。
