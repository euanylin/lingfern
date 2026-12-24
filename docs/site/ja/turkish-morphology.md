---
title: "トルコ語の語幹と接尾辞の分析"
description: "TRmorph と Turkish Morphology Lexicon が提供する語幹、品詞、音韻交替の情報と、索引の再構築方法を説明します。"
---

Lingfernは、2つの語彙リソースからローカルなトルコ語インデックスを構築する。

- [TRmorph at fbceb11](https://github.com/coltekin/TRmorph/tree/fbceb1133fbdc51bd63693d448b7cb75672e2256) は Çağrı Çöltekin が提供したものです。このデータセットには、基本形クラス、異常な音の変化、動詞のクラス、時間表現、代名詞および名前が含まれます。[元の MIT 備考](../../../public/licenses/turkish-morphology/TRmorph-LICENSE.txt)
- [Turkish Morphology Lexicon 680cbe5](https://github.com/turkish-nlp-suite/turkish-morph-lexicon/tree/680cbe5b56ba98c875408d8af4214c056b567297) は、名詞、動詞、形容詞および代名詞のルート、単語単位の副詞項目、所有表現および固有名を提供します。[オリジナル MIT ノート](../../../public/licenses/turkish-morphology/TMorph-LICENSE.txt)

コンパイラは、サポートされている語彙クラスから単語単位の項目を選択し、スペルをトルコ語の規則に従って大文字・小文字を統一し、カーテンを保持しながら、注釈付きの根語の変化をフラグに変換する。同一の語幹とカテゴリのペアは結合され、各項目の元の情報が保持される。名詞インデックスは、アポストロフの前にプロパリ名のストムをライセンスする。また、独立してリストされている名詞全体を確認することもできる。Lingfernはローカルにサフィックスチェーンを生成およびランク付けする。辞書項目は論理的解析をサポートするものであり、生成された中間表現または解釈のすべてを認証するものではない。

## オフラインで再ビルドする {#rebuilding-offline}

`scripts/morphology-tr-sources.json`内のファイルを正確なファイル名で取得します。オリジナルファイルはアプリケーション外に保持します。Node 24,のリポジトリルートから`node scripts/morphology-tr.mjs /path/to/files`を実行して再構築または追加し、`--check`にソースハッシュを確認します。その際、通知および配布パックのハッシュも確認します。通常のビルドではチェックインされたパックを使用します。評価コーパアと外部アナライザはアプリケーションとは別です。
