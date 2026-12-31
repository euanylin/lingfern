---
title: "英語の語根・接辞・屈折形の分析"
description: "英語の解析器が同じ語根を持つ単語の関係をたどり、品詞や綴りの変化を手掛かりに語形成の候補を順位付けする仕組みを解説します。"
---

[フランス語](../../../public/licenses/french-morphology/README.md)、[イタリア語・スペイン語・ポルトガル語](../../../public/licenses/romance-morphology/README.md)、[ドイツ語・ロシア語・ポーランド語・ハンガリー語・フィンランド語](../../../public/licenses/paradigm-morphology/README.md)の解析器は同じ方法でグラフを探索します。各リンク先でデータの出典、選別基準、ライセンス、再構築の手順を確認できます。

## アルゴリズム {#algorithm}

Lingfern は Avinash Bhojanapalli による [Crosstem の探索手法](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs)を応用し、[MIT ライセンスの原文](../../../public/licenses/english-morphology/Crosstem-MIT.txt)を同梱しています。親へのリンクを幅優先でたどり、同じ語根を持つ英単語の数を順位付けに使います。経路ごとに品詞と結合順を記録するため、複数の経路から同じ基体に到達できます。中間の構成素、複合語、屈折形は TypeScript で復元します。ブラウザでの実行に Python や Rust のサービスは不要です。

## データ {#data}

英語の形態索引を調整した `content/morphology-en.json` と、この索引に基づく辞書検索用の対応表 `src/shared/dictionary-inflections.json` は、[CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/) の下で配布されています。[ライセンス全文](../../../public/ipa/CC-BY-SA-3.0.txt) はオフラインでも読めます。元の資料にはそれぞれの利用条件が適用されます。

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia (2021), [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/)。MorphyNet と Wiktionary の貢献者による[英語データ](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/eng)のライセンスは [CC BY-SA 3.0](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license) です。Lingfern は綴りの変化を絞り込み、品詞の変化を確認し、条件を満たす語基を接辞別にまとめ、不規則な屈折形を保持します。
- Khuyagbaatar Batsuren と [SIGMORPHON 2022 共有タスクの担当チーム](https://aclanthology.org/2022.sigmorphon-1.11/)、[英語の単語単位の訓練データ](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv)、[CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license)。このタスクは Wiktionary の貢献者による成果と UniMorph、MorphyNet、Universal Dependencies の資料を統合しています。Lingfern は複合語の内部の境界を抽出して構成語を辞書と照合し、繰り返し現れる要素と辞書の記載を基に、続け書きの語形を補います。語構成を示す木と解析候補の順位は、これらを基に Lingfern が独自に生成します。
- [Open English WordNet](https://github.com/globalwordnet/english-wordnet/releases/tag/2025-edition) と Princeton WordNet。Lingfern は品詞、屈折形、語彙関係を抽出し、索引の検証と補完に使います。[辞書の出典](../../../public/dictionary/oewn-2025/README.md)、[CC BY 4.0](../../../public/dictionary/oewn-2025/LICENSE.md)、[Princeton WordNet のライセンス](../../../public/dictionary/oewn-2025/WNDB_License.txt)を参照してください。

## ビルドの再現 {#reproduction}

次の4つの公開ファイルを、ソースツリーの外にあるローカルディレクトリに配置してください。コンパイラは使用前にその SHA-256 ハッシュ値を検証します。

- [eng.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.derivational.v1.tsv)
- [eng.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.inflectional.v1.tsv)
- [eng.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv)
- [english-wordnet-2025-json.zip](https://en-word.net/static/english-wordnet-2025-json.zip)

プロジェクトのルートで `node scripts/morphology-lexicon.mjs /path/to/files --check` を実行し、生成した索引とリポジトリ内の索引をバイト単位で照合します。`--check` を省くと索引を再生成します。通常のビルドとアプリはリポジトリ内の索引を使うため、元のファイルをダウンロードする必要はありません。

## 評価 {#evaluation}

`node_modules/.bin/vitest run tests/morphology.test.ts tests/structure-tree.test.ts` で構成素の構造、接辞の結合、綴り、品詞、エディターの動作を確認します。`node scripts/morphology-benchmark.mjs --index` では、収録されている派生語、複合語、不規則形について、綴りの復元と接辞の結合先を検証します。単一ノードの結果も対象です。言語学的な正確さは評価しません。

分割結果を個別に診断するには、[SIGMORPHON の英語テストラベル](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.test.gold.tsv)をソースツリーの外に保存し、`node scripts/morphology-benchmark.mjs /path/to/eng.word.test.gold.tsv` を実行します。コンパイラーはこのファイルを読みません。診断では ASCII 小文字だけの単語について、葉のラベル列が完全に一致するかを確認します。第 1 候補との一致と、いずれかの候補との一致を別々に報告します。情報源の一部は MorphyNet と重複します。ラベルでは結合順序、品詞、別の解釈を評価しません。不規則形では、表層が 1 区間でも基本形が異なる場合があります。
