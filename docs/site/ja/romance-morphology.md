---
title: "イタリア語・スペイン語・ポルトガル語の形態データ"
description: "3 言語の派生・屈折データの出典を比較し、綴りの変化、不規則形、接語を辞書で処理する方法を紹介します。"
---

Lingfern は`content/morphology-{it,es,pt}.json` の改編した辞書と `content/morphology-profiles.json` の文字ごとの出現回数を [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/) の下で配布しています。[ライセンス全文](../../../public/ipa/CC-BY-SA-3.0.txt) はオフラインでも読めます。出典のプロジェクトとその貢献者、およびウィクショナリー、ウィキペディア、Lingfern の貢献者を明記し、変更箇所を示してください。データを改変する際は、該当する継承条件を維持してください。

## 出典と変更点 {#sources-and-changes}

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/)。[イタリア語](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/ita)、[スペイン語](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/spa)、[ポルトガル語](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/por)の派生・屈折ファイルには、Wiktionary 由来の語基と派生語の対、品詞、接辞、屈折形が収録されています。[原典のライセンス](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license)。
- [UniMorph](https://unimorph.github.io/) の貢献者。Lingfern は[イタリア語](https://github.com/unimorph/ita/blob/fa2cc6ce173643e748bd8f4162709365bdc98805/README.md)、[スペイン語](https://github.com/unimorph/spa/blob/b9655efb0e5ce0f99809badaa7f4e93017ab8430/README.md)、[ポルトガル語](https://github.com/unimorph/por/blob/fc2778e08e2da476d9d2f27f15f218b1cbb25ad5/README.md)の動詞活用表を基に、不足している語形を補います。各リンク先に出典の表示方法と CC BY-SA 3.0 の条件が記載されています。
- Khuyagbaatar Batsuren と [SIGMORPHON 2022 共有タスクの担当チーム](https://aclanthology.org/2022.sigmorphon-1.11/)。[イタリア語](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/ita.word.train.tsv)と[スペイン語](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/spa.word.train.tsv)の単語分割用訓練データを使って、分割しない単語と語の内部の境界を特定します。イタリア語の複合語候補の抽出にも使います。[元データのライセンスと出典](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license)をご覧ください。ポルトガル語には SIGMORPHON のデータを使いません。
- 各解析器に共通する、親へのリンクを幅優先でたどる処理は、Avinash Bhojanapalli の [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) を応用したものです。コードには元の [MIT ライセンス](../../../public/licenses/english-morphology/Crosstem-MIT.txt)が付属します。

Lingfern は Unicode を正規化し、素性の組み合わせを対応付けます。品詞の矛盾や関係が不明な語の対を除き、一部の綴りの交替や不規則形を補って、逆変換できる規則を見出し語ごとにまとめます。辞書内で連続する3文字の出現頻度を量子化し、端末上の検索順を決めます。順位は目安です。推定した解析や複数の解釈が可能な分析結果は修正が必要な場合があります。

一部の規則を定める際に次の文法資料を参照しました。表や録音は別途収録していません。

- イタリア語の分詞の一致は [Treccani の解説](https://www.treccani.it/enciclopedia/participio_%28La-grammatica-italiana%29/)に従います。助動詞の形と代名詞の組み合わせは [Zanichelli](https://staticmy.zanichelli.it/catalogo/assets/a03.9788808128300.pdf#page=24)、[Collins](https://www.collinsdictionary.com/it/coniugazione/italiano/avere)、[Treccani](https://www.treccani.it/enciclopedia/pronomi-personali_%28La-grammatica-italiana%29/) に基づきます。
- スペイン語の動詞に代名詞が後接するときのアクセント表記は [RAE の正書法ガイド](https://www.rae.es/diccionario-estudiante/docs/ortografia.pdf#page=16)に従います。
- ポルトガル語の不規則形は [Infopédia の morrer の項目](https://www.infopedia.pt/dicionarios/verbos-portugueses/morrer)と Priberam の [repor](https://dicionario.priberam.org/conjugar/reposto)、[eleger](https://www.dicionario.priberam.org/conjugar/eleger) の項目に照らして確認しています。
- ポルトガル語の綴りと後接代名詞は、Ciberdúvidas の[過去形の語尾 -ámos](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-norma-e-as-terminacoes--amos-e--amos/27730)、[代名詞の接続](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/pronomes-pessoais/6149)、[-lo と -no の形](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-origem-de--lo-e--no-pronome-pessoal--o/34400)に関する解説に基づきます。

## ビルドの再現 {#reproduction}

`scripts/morphology-romance-sources.json` に記載の URL と SHA-256 値を使います。ビルドに必要な 12 ファイルを、一覧どおりの名前で端末の同じディレクトリに置きます。スペイン語の屈折データは分割された 2 ファイルとも必要です。ポルトガル語の `pt.inflectional.v1.tsv` と拡張子のない UniMorph の `ita`、`spa`、`por` も含めてください。開発・テスト用の 4 ファイルは任意で、コンパイルには使いません。

リポジトリのルートで、プロジェクト指定の Node.js 環境を使って次のコマンドを実行します。索引を再生成するにはコンパイル用コマンドから `--check` を外します。検証には手元の公開データと合成した回帰テスト用の例を使います。

```sh
node scripts/morphology-romance.mjs /path/to/files --check
node scripts/morphology-romance-benchmark.mjs --check
node scripts/morphology-romance-benchmark.mjs --evaluation --check
node scripts/morphology-romance-benchmark.mjs --index
node scripts/morphology-romance-benchmark.mjs it /path/to/files/ita.word.test.gold.tsv
node scripts/morphology-romance-benchmark.mjs es /path/to/files/spa.word.test.gold.tsv
```

任意の SIGMORPHON 検査では、対応する小文字で書かれた語について、葉ノードの並びが正解と完全に一致するかを調べます。元データはほかの辞書と重複します。この検査では親ノードの順序、範疇、文法素性の正しさは確認できません。
