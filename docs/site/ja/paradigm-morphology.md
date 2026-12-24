---
title: "屈折パラダイムを用いた多言語の語形分析"
description: "ドイツ語、ロシア語、ポーランド語、ハンガリー語、フィンランド語で使う語形変化表の出典と語幹の推定に伴う制約を示します。"
---

`content/morphology-{de,ru,pl,hu,fi}.json` における修正された辞書、`content/morphology-paradigm-profiles.json` における文字数、および元データから導出されたテスト項目は、[CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/) で共有されています。[全文](../../../public/ipa/CC-BY-SA-3.0.txt) はオフラインで利用可能です。以下のプロジェクトおよび貢献者に感謝し、Lingfernの貢献者にも感謝します。変更を記載し、これらのデータのアダプテーションにおいては「共有利用」の条件を維持してください。

## 出典 {#sources}

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/)。Lingfernは、ドイツ語、ロシア語、ポーランド語、ハンガリー語およびフィンランド語の派生形およびロシア語、ハンガリー語、フィンランド語の変形に対して[v1リリース](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a)を使用しています。Wiktionaryの編集者たちに貢献を感謝します。
- Khuyagbaatar Batsuren · [SIGMORPHON 2022 共通タスクチーム](https://aclanthology.org/2022.sigmorphon-1.11/)。[ロシア語およびハンガリー語の単語レベルトレーニングセット](https://github.com/sigmorphon/2022SegmentationST/tree/ac161e1107e423577e922b05f8c43c6ebad6722a/data) はセグメンテーションの証拠および正確な複合語ペアを提供する。開発およびテストラベルは、オプションの比較コマンドでのみ使用される。
- [UniMorphプロジェクト](https://unimorph.github.io/) およびその参加者。[ドイツ語](https://github.com/unimorph/deu/tree/d226d2112d3490d8f04ece10d4538123d4297a39) および[ハンガリー語](https://github.com/unimorph/hun/tree/20d5e04211bbab3dd689c99637356a8eab7c5fd7) は英語のWiktionaryを引用しています。ハンガリー語への変換はChristo Kirov、Ryan CotterellおよびKhuyagbaatar Batsurenによって実施され、検証はJudit ÁcsおよびGábor Bellaによって行われました。[ロシア語](https://github.com/unimorph/rus/tree/50dcabfd0a04bd4d187ffb0d5cdd54af94863dec) および[フィンランド語](https://github.com/unimorph/fin/tree/fe0a2707244ed2ce2fe5d92a4a57c92271b32e1f) のリリースではウィキペディアの貢献者を引用しています。
- [UniMorph Polish](https://github.com/unimorph/pol/tree/021f30fde6529be8433ec2f0e41b062f1c694c4c) · `pol.xz` · [Słownik gramatyczny języka polskiego (SGJP)](https://sgjp.pl/). 著者 · Marcin Woliński, Zygmunt Saloni, Robert Wołosz, Włodzimierz Gruszczyński, Danuta Skowrońska & Zbigniew Bronk. UniMorph 形式への変換 · Witold Kieraś. Saloni et al., *Słownik gramatyczny języka polskiego*, 第 3 版 (2015). Woliński & Kieraś, *The On-Line Version of Grammatical Dictionary of Polish* (LREC 2016). 別途用意した Wiktionary ファイル `pol` は比較にのみ使います。
- トレaversはAvinash Bhojanapalliの[Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs)を採用している。元の[MITライセンス](../../../public/licenses/english-morphology/Crosstem-MIT.txt)は実装と共に付属している。

## 変更点と制限事項 {#modifications-and-limits}

Lingfern はスペルを NFC に標準化し、単語、タイプによる派生語、特徴ブンク、および確認された語幹固有の編集を保持します。重複行を削除し、サポートされていない複数語および否定的パラダイムを除外し、編集が同一であるものをグループ化し、各辞書を別々に圧縮します。文字数による順序でラテン文字ベースの検索が行われ、導出は確立されません。複合語の推測、 productive extension および競合する読み方は未確定とマークされます。

- ドイツ語の検索では小文字を無視する。コンパイラは無限動詞の証拠から分離可能な粒子を復元し、トリップテッドコンポジットを除外し、現代の未記述対格形を、-eを持つ残存形と共に追加する。アナライザは結合要素と格付詞を区別し、連続性のない参加形マーカーを処理する。
- ロシア語の検索では、存在しない「ё」記号をフォールバックとして扱う。コンパイラは最終的なハードサインを現代化し、複数のソース間でギャップを埋め、過去分詞と重複する形態のトレーニングラベルをフィルタリングする。反射的付加語は、別に確認された終結形の後に続く可能性がある。関連付された名詞は、完全な形を保ち、oまたはeの周辺の表面形を維持する。補集的形については別にリストされている。
- ポーランド語では二人称の語尾 -sz に単数、-cie に複数のタグを対応させます。完了体動詞の合成非過去形には未来時制を付けます。肯定形の分詞と動名詞は格変化を保持します。コンパイラは、最終的な NEGラベルが欠落している負の活性分詞を除外する。
- ハンガリー語は、外ケースマーカーを含む確認された所有形を使用する。フィンランド語は、所有の前にケースを許容し、結合されたクリティックシーケンスを許容する。コンパイラは、所有されたまたは変格された語を新しいレマとして引用する例をフィルタリングする。選択されたフィンランド語の派生クラスを käsi, vuosi, kieli, päivä および sade に拡張します。フィンランド語の「代理人名詞」は、-aja/-äjä と -ija/-ijä に対してそれぞれ別々のクラスを使用します。
- `scripts/morphology-supplements.mjs` は追加のパラダイム、タイプ付き訂正および関係を低優先度でリストアップしています。これらの分析は、単語の孤立した読みを示す選択的な解釈を記述しています。語彙化された意味、方言、名前、異常な合成語、または非常に生産的な形式は、手動分析を必要とすることがあります。

## ビルドの再現 {#reproduction}

プロジェクトのNodeバージョンと依存関係に加えて`xz`コマンドを使用します。元のバイトデータを`scripts/morphology-paradigms-sources.json`内のベース名に従って保存します。そのリストには変更不可能なURLおよびSHA-256値が含まれます。 16 ビルドの入力は、5つの MorphyNet の派生テーブル、その3つの派生テーブル（ロシア語の ZIP を保持）、2つの SIGMORPHON のトレーニングファイル、および UniMorph `deu`, `rus`, `pol.xz`, `hun`, `fin.1`, `fin.2` です。 2つの圧縮された入力は展開したり、名前を変更したりしないでください。

```sh
node --max-old-space-size=4500 scripts/morphology-paradigms.mjs /path/to/files --check
node scripts/morphology-paradigms-benchmark.mjs --check
node scripts/morphology-paradigms-benchmark.mjs --review --check
node scripts/morphology-paradigms-benchmark.mjs --evaluation
node scripts/morphology-paradigms-benchmark.mjs --index
node scripts/morphology-paradigms-benchmark.mjs --projections
node scripts/morphology-paradigms-benchmark.mjs ru /path/to/files/rus.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs hu /path/to/files/hun.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs de /path/to/files/deu.inflectional.v1.tsv
node scripts/morphology-paradigms-benchmark.mjs pl /path/to/files/pol
```

コンパイラで `--check` を省くと、すべての辞書と検索用プロファイルを再生成します。通常のビルドと実行時の解析では、これらのリポジトリへのアクセスは不要です。

回帰、復習、および未フィルタリングされたソースサンプルは、各言語ごとに異なる注釈付き語彙を使用する。復習セットは、競合するケースや未記載の複合語をフィルタリングした後にソース例を検証する。未フィルタリングセットは、これらの競合を保持して診断に使用する。オプションのSIGMORPHON比較は、葉のシーケンスを測定しますが、内部の付属関係、カテゴリ、あるいは派生の正確性を確認できません。別途、ドイツ語のMorphyNetおよびポーランド語のUniMorphファイルは、名詞辞書の重複を来語、スペル、ケース、数に基づいて測定します。上流ソースが重複しています。
