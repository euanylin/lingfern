---
title: "英語の語根・接辞・屈折形の分析"
description: "英語の解析器が同じ語族に属する語をたどり、品詞や綴りの変化を手掛かりに語形成の候補を順位付けする仕組みを解説します。"
---

[フランス語](../../../public/licenses/french-morphology/README.md)、[イタリア語、スペイン語およびポルトガル語](../../../public/licenses/romance-morphology/README.md) および [ドイツ語、ロシア語、ポーランド語、ハンガリー語およびフィンランド語](../../../public/licenses/paradigm-morphology/README.md) のアナライザーは同じグラフトラバースを用いる。各リンクされたノートは、データ、フィルタリング、ライセンスおよび再構築手順を記載している。

## アルゴリズム {#algorithm}

Lingfern は Avinash Bhojanapalli による [Crosstem traversal](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) を採用しています。実装には [オリジナル MIT ノート](../../../public/licenses/english-morphology/Crosstem-MIT.txt) が付属しています。Lingfern は親リンクに対する幅優先探索を維持し、英語の家族サイズをランキング信号として使用します。各パスのカテゴリおよび付属情報の履歴を追跡し、複数のパスが同じベースに達するように設計され、TypeScriptで中間構成要素、複合語、派生形を再構成します。ブラウザではPythonまたはRustサービスを必要としません。

## データ {#data}

`content/morphology-en.json` における改良された英語の形態学インデックスは、[CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/) で配布されています。[完全なライセンス](../../../public/ipa/CC-BY-SA-3.0.txt) はオフラインで利用可能です。ソース資料はそれぞれのライセンス条件を保持しています。

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia (2021), [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/)。LingfernはMorphyNetの[English v1](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/eng)およびWiktionaryの貢献者、[CC BY-SA 3.0](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license)を使用する。Lingfernはスペルの変化をフィルタリングし、カテゴリの遷移を検証し、付加語によるライセンス付きベースをグループ化し、屈折例外を保持する。
- Khuyagbaatar Batsuren · [SIGMORPHON 2022 共通タスクチーム](https://aclanthology.org/2022.sigmorphon-1.11/)、[英語の単語レベルのトレーニングデータ](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv)、[CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license)。このタスクは、Wiktionaryの参加者の作業、UniMorph、MorphyNet、およびUniversal Dependenciesを統合している。 Lingfernは複合語の境界を抽出し、その構成語を辞書と照合する。追加の結合形式は、再現的な成分と辞書的証拠を用いる。ツリー構造および候補のランク付けはLingfernのアダプテーションである。
- [Open English WordNet 2025](https://github.com/globalwordnet/english-wordnet/releases/tag/2025-edition) およびプリン斯顿・ワードネット。Lingfernは語のクラス、派生形、および語義関係を抽出し、インデックスの検証と補完を行う。[辞書の出典](../../../public/dictionary/oewn-2025/README.md)、[CC BY 4.0](../../../public/dictionary/oewn-2025/LICENSE.md) および[プリン斯顿・ワードネットライセンス](../../../public/dictionary/oewn-2025/WNDB_License.txt)を参照。

## ビルドの再現 {#reproduction}

次の4つの公開ファイルを、ソースツリーの外にあるローカルディレクトリに配置してください。コンパイラは使用前にその SHA-256 ハッシュ値を検証します。

- [eng.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.derivational.v1.tsv)
- [eng.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.inflectional.v1.tsv)
- [eng.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv)
- [english-wordnet-2025-json.zip](https://en-word.net/static/english-wordnet-2025-json.zip)

プロジェクトのルートから `node scripts/morphology-lexicon.mjs /path/to/files --check` を実行して、コンパイルされたインデックスをバイト単位で比較します。`--check` を省略すると、再生成されます。通常のビルドおよびアプリは、コミットされたインデックスを使用します。これらのダウンロードは必要ありません。

## 評価 {#evaluation}

構成構造、付随性、スペル、カテゴリおよび編集チェックを `node_modules/.bin/vitest run tests/morphology.test.ts tests/structure-tree.test.ts` で実行します。複数の派生形、合成語および不規則形を含むデータのスペル再構成および付随性リンクをチェックするには `node scripts/morphology-benchmark.mjs --index` を実行します。単一ノードの結果を含み、言語学的正確性の評価は行われません。

別々のセグメンテーション診断を行う場合、[SIGMORPHON English test labels](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.test.gold.tsv) をソースツリーの外に保存し、`node scripts/morphology-benchmark.mjs /path/to/eng.word.test.gold.tsv` を実行します。コンパイラはこのファイルを一切読みません。診断は小文字のASCII単語の正確な列をチェックします。最初の候補と任意の候補の一致を別々に報告する。ソースは MorphyNet と重複している。ラベルは付属順序、語の品詞、または代替解釈を評価しない。特に、不規則形は単一の表面セグメントを持ち、異なる基本形（lemma）を持つ可能性がある。
