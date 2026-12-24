---
title: "フランス語形態素辞書の構築と評価"
description: "MorphyNet などのフランス語データを選別して索引に変換する過程と、利用条件、再構築・評価の方法を説明します。"
---

## 出典と利用条件 {#sources-and-terms}

Lingfernは、その修正されたフランス語の索引を`content/morphology-fr.json`に配布しています。そのライセンスは[CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/)に基づいています。[ライセンスの内容](../../../public/ipa/CC-BY-SA-3.0.txt)はオフラインでも利用可能です。出典となるプロジェクト、Wiktionaryの貢献者、Lingfernの貢献者を明記し、変更点を特定し、適用される共有ライセンス条項を保持してください。

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/)、[フランス語 v1](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/fra)。[ソースライセンス](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license)は、Wiktionaryから派生したペア、カテゴリ、派生形およびセグメンテーションをカバーしています。
- Khuyagbaatar Batsuren · [SIGMORPHON 2022 共通タスクチーム](https://aclanthology.org/2022.sigmorphon-1.11/)、[フランス語語彙トレーニングスプリット](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv)、[CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license)。このタスクは、Wiktionary、MorphyNet、UniMorphおよびUniversal Dependenciesを活用している。Lingfernは、このスプリットを複合語境界、単語全体、および繰り返される語幹の証拠に使用している。
- [UniMorph の貢献者、フランス語の変化形](https://github.com/unimorph/fra/tree/f672f8cceb2d5f5a1e2241b5622c8845f8274635), [CC BY-SA 3.0](https://github.com/unimorph/fra/blob/f672f8cceb2d5f5a1e2241b5622c8845f8274635/README.md)。Lingfern は、変形語彙に記録されている動詞に対して欠落したセルを保持する。
- Lingfernは、[English analyzer](../../../public/licenses/english-morphology/README.md)に幅優先探索による親ノードのリンクを共有しており、その構造はAvinash Bhojanapalliによる[Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs)から導入されたものである。そのアダプテーションには[MIT notice](../../../public/licenses/english-morphology/Crosstem-MIT.txt)が適用される。

LingfernはUnicodeを標準化し、文法的特徴をマッピングし、矛盾する項目や不透明な分析をフィルタリングし、規則的な形を補完し、表面スペルの変化を記録し、ライセンスされたリライトをパラダイムごとにグループ化する。アナライザはツリーを再構成し、デバイス上で代替案をランク付けする。推論された関係や曖昧な読みは確認が必要です。カバー範囲は語彙、スペル、文体、分析によって異なります。

## ビルドの再現 {#reproduction}

リポジトリの外でこれらの4つのファイルをまとめて保存してください。コンパイラは使用前に各 SHA-256 を検証します。

- [fra.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.derivational.v1.tsv)
- [fra.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.inflectional.v1.tsv)
- [fra.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv)
- [fra](https://raw.githubusercontent.com/unimorph/fra/f672f8cceb2d5f5a1e2241b5622c8845f8274635/fra)

プロジェクトのルートから `node scripts/morphology-french.mjs /path/to/files --check` を実行してインデックスをバイト単位で比較します。`--check` を省略すると再生成されます。アプリケーションおよび通常のビルドでは、ソースに接触せずにコンパイル済みデータを使用します。

## 評価 {#evaluation}

ローカル回帰セットで `node scripts/morphology-french-benchmark.mjs` を実行するか、構造的およびスペルチェックをバンドルされたインデックス全体で実行するには `--index` を追加する。別途セグメンテーション診断が必要な場合は、オリジナルの [フランス語テストラベル](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.test.gold.tsv) のパスを渡してください。コンパイラはそのファイルを一切読みません。セグメンテーションラベルは葉のシーケンスにのみ対応しています。インデックスと共有する基本的なソースを持ち、付属順序や読みの選択を評価しません。
