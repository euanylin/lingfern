---
title: "イタリア語・スペイン語・ポルトガル語の形態データ"
description: "3 言語の派生・屈折データの出典を比較し、綴りの変化、不規則形、接語を辞書で処理する方法を紹介します。"
---

Lingfernは、変換された辞書`content/morphology-{it,es,pt}.json`や、`content/morphology-profiles.json`に記載されている文字数情報を、[CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/)のライセンスの下で提供しています。[完全なライセンス詳細](../../../public/ipa/CC-BY-SA-3.0.txt)は、オフラインでも入手可能です。ソースプロジェクト、その貢献者、Wiktionaryおよびウィキペディアの貢献者、およびLingfernの貢献者を明記し、変更点を確認し、変更されたデータに対して適切な「同種共有」条件を保持する。

## 出典と変更点 {#sources-and-changes}

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/)。v1の派生および変形ファイル（[イタリア語](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/ita)、[スペイン語](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/spa)、[ポルトガル語](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/por)）には、Wiktionaryから導かれた親語ペア、カテゴリ、付加語および変形形が含まれる。[出典ライセンス](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license)。
- [UniMorph](https://unimorph.github.io/) の貢献者。Lingfern は [イタリア語](https://github.com/unimorph/ita/blob/fa2cc6ce173643e748bd8f4162709365bdc98805/README.md)、[スペイン語](https://github.com/unimorph/spa/blob/b9655efb0e5ce0f99809badaa7f4e93017ab8430/README.md) および [ポルトガル語](https://github.com/unimorph/por/blob/fc2778e08e2da476d9d2f27f15f218b1cbb25ad5/README.md) の変形パターンから欠落した動詞のセルを補完します。各リリースはその attribution および CC BY-SA 3.0 条項を記載しています。
- Khuyagbaatar Batsuren · [SIGMORPHON 2022 共通タスクチーム](https://aclanthology.org/2022.sigmorphon-1.11/)。[イタリア語](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/ita.word.train.tsv) および [スペイン語](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/spa.word.train.tsv) の単語トレーニングスプリットは、単語全体および境界の証拠を提供し、イタリア語の複合語候補も含む。[ソースライセンスおよび上流の帰属情報](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license)。ポルトガル語では SIGMORPHON スプリットを使用しない。
- 共有の幅優先親検索はAvinash Bhojanapalliによる[Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs)を適応したものであり、その実装には[MITライセンス](../../../public/licenses/english-morphology/Crosstem-MIT.txt)が付属しています。

LingfernはUnicodeを標準化し、特徴バンドルをマッピングし、競合するカテゴリや不透明なペアをフィルタリングし、選択されたスペル変形および不規則形を追加し、論理的にグループ化された逆方向のリライトをコンパイルする。これらの辞書から量子化された文字三項頻度を導き出し、ローカル検索の順序を決定します。推定されたまたは競合する読み方は修正が必要な場合があります。読み順はヒューリスティックです。

以下の文法参照は、個別のルールに基づいています。追加のテーブルや録音ファイルはバンドルされていません。

- イタリア語の分詞は、[Treccaniの一致の説明](https://www.treccani.it/enciclopedia/participio_%28La-grammatica-italiana%29/)に従う。補助動詞形および複合代名詞は、[Zanichelli](https://staticmy.zanichelli.it/catalogo/assets/a03.9788808128300.pdf#page=24)、[Collins](https://www.collinsdictionary.com/it/coniugazione/italiano/avere)および[Treccani](https://www.treccani.it/enciclopedia/pronomi-personali_%28La-grammatica-italiana%29/)に従う。
- スペイン語の付加語の強調は [RAEのスペルガイド](https://www.rae.es/diccionario-estudiante/docs/ortografia.pdf#page=16) に従う。
- ポルトガル語の不規則な形態については、[Infopédiaによる morrer](https://www.infopedia.pt/dicionarios/verbos-portugueses/morrer)や、Priberamによる [repor](https://dicionario.priberam.org/conjugar/reposto)、[eleger](https://www.dicionario.priberam.org/conjugar/eleger)を参照して確認しました。
- ポルトガル語のスペルや接尾辞の扱い方は、Ciberdúvidasの議論に基づいています。その議論では、[過去形の終止子 -ámos](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-norma-e-as-terminacoes--amos-e--amos/27730)、[代名詞の付加法](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/pronomes-pessoais/6149)、そして[-loや-noという形](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-origem-de--lo-e--no-pronome-pessoal--o/34400)について説明されています。

## ビルドの再現 {#reproduction}

ピンされたURLおよびSHA-256値を`scripts/morphology-romance-sources.json`に使用してください。十二のビルド入力は、それぞれのマニフェスト名に従って1つのローカルディレクトリに配置してください。 Spanishの派生部分、ポルトガル語のファイル（`pt.inflectional.v1.tsv`）および拡張子のないUniMorphファイル（`ita`、`spa`、`por`）を含めます。4つの開発およびテストファイルはオプションで、コンパイルから除外されます。

Node 24, でリポジトリのルートから以下のコマンドを実行します。インデックスを再生成する場合はコンパイラコマンドから `--check` を省略します。検証はローカルで公開データおよび合成回帰ケースを読み取ります。

```sh
node scripts/morphology-romance.mjs /path/to/files --check
node scripts/morphology-romance-benchmark.mjs --check
node scripts/morphology-romance-benchmark.mjs --evaluation --check
node scripts/morphology-romance-benchmark.mjs --index
node scripts/morphology-romance-benchmark.mjs it /path/to/files/ita.word.test.gold.tsv
node scripts/morphology-romance-benchmark.mjs es /path/to/files/spa.word.test.gold.tsv
```

オプションのSIGMORPHONチェックは、サポートされている小文字アルファベットの正確な葉のシーケンスを測定します。ソースデータは他の辞書と重複しています。これらの比較は、親の順序、カテゴリ、または文法的特徴の検証にはなりません。
