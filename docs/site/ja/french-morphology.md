---
title: "フランス語形態素辞書の構築と評価"
description: "MorphyNet などのフランス語データを選別して索引に変換する過程と、利用条件、再構築・評価の方法を説明します。"
---

## 出典と利用条件 {#sources-and-terms}

Lingfern は調整済みのフランス語索引 `content/morphology-fr.json` を [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/) の下で配布しています。[ライセンス全文](../../../public/ipa/CC-BY-SA-3.0.txt) はオフラインでも読めます。出典のプロジェクトと、ウィクショナリーおよび Lingfern の貢献者を明記し、変更箇所を示してください。データを改変する際は、該当する継承条件を維持してください。

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/)、[フランス語データ](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/fra)。[原典のライセンス](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license)は Wiktionary 由来の語の対、品詞、屈折形、分割情報に適用されます。
- Khuyagbaatar Batsuren、[SIGMORPHON 2022 共有タスクの担当チーム](https://aclanthology.org/2022.sigmorphon-1.11/)、[フランス語の単語分割用訓練データ](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv)、[CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license)。このタスクでは Wiktionary、MorphyNet、UniMorph、Universal Dependencies のデータを使います。Lingfern は訓練データから、複合語の構成要素の境界、分割しない単語、繰り返し現れる語幹を特定します。
- [UniMorph の貢献者によるフランス語の語形変化表](https://github.com/unimorph/fra/tree/f672f8cceb2d5f5a1e2241b5622c8845f8274635)、[CC BY-SA 3.0](https://github.com/unimorph/fra/blob/f672f8cceb2d5f5a1e2241b5622c8845f8274635/README.md)。Lingfern は屈折辞書にすでに収録されている動詞に限り、活用表に足りない語形を補います。
- フランス語と[英語の解析器](../../../public/licenses/english-morphology/README.md)は、親へのリンクを幅優先でたどる処理を共有します。Avinash Bhojanapalli の [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) を応用した部分には [MIT ライセンス](../../../public/licenses/english-morphology/Crosstem-MIT.txt)が適用されます。

Lingfern は Unicode を正規化し、文法素性を対応付けます。矛盾する項目や構造が不明確な解析を除き、不規則形を補って表層の綴りの変化を記録し、使える書き換え規則を語形変化の型ごとにまとめます。端末上で木を復元し、候補に順位を付けます。推定した関係や複数の解釈が可能な解析結果は確認が必要です。収録範囲は見出し語、綴り、使用域、解析によって異なります。

## ビルドの再現 {#reproduction}

この 4 ファイルをリポジトリ外の同じディレクトリに置きます。コンパイラは使用前に各ファイルの SHA-256 ハッシュ値を検証します。

- [fra.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.derivational.v1.tsv)
- [fra.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.inflectional.v1.tsv)
- [fra.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv)
- [fra](https://raw.githubusercontent.com/unimorph/fra/f672f8cceb2d5f5a1e2241b5622c8845f8274635/fra)

プロジェクトのルートで `node scripts/morphology-french.mjs /path/to/files --check` を実行すると、索引をバイト単位で照合できます。`--check` を省くと索引を再生成します。アプリの実行時と通常のビルド時は、データの提供元にアクセスせずにコンパイル済みデータを使います。

## 評価 {#evaluation}

`node scripts/morphology-french-benchmark.mjs` でローカルの回帰テストを実行します。`--index` を付けると、内蔵の索引全体の構造と綴りを検査します。形態素の分割結果を個別に調べるには、元の[フランス語テストラベル](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.test.gold.tsv)のファイルパスを指定します。コンパイラはこのファイルを読みません。分割ラベルは葉ノードの並びだけを示し、索引と共通の資料に基づいています。接辞の結合順序や、どの形態分析が適切かは評価できません。
