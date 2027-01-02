---
title: "屈折パラダイムを用いた多言語の語形分析"
description: "ドイツ語、ロシア語、ポーランド語、ハンガリー語、フィンランド語で使う語形変化表の出典と語幹の推定に伴う制約を示します。"
---

Lingfern は`content/morphology-{de,ru,pl,hu,fi}.json` の改編した辞書、`content/morphology-paradigm-profiles.json` の文字ごとの出現回数、原資料に基づくテスト項目を [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/) の下で配布しています。[ライセンス全文](../../../public/ipa/CC-BY-SA-3.0.txt) はオフラインでも読めます。下記のプロジェクトとその貢献者、および Lingfern の貢献者を明記し、変更箇所を示してください。データを改変する際は、該当する継承条件を維持してください。

## 出典 {#sources}

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/)。Lingfern は[これらのファイル](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a)をドイツ語、ロシア語、ポーランド語、ハンガリー語、フィンランド語の派生と、ロシア語、ハンガリー語、フィンランド語の屈折に使います。Wiktionary の編集協力者を明記してください。
- Khuyagbaatar Batsuren と [SIGMORPHON 2022 共有タスクの担当チーム](https://aclanthology.org/2022.sigmorphon-1.11/)。[ロシア語とハンガリー語の単語単位の訓練データ](https://github.com/sigmorphon/2022SegmentationST/tree/ac161e1107e423577e922b05f8c43c6ebad6722a/data)を形態素の分割根拠として使い、複合語を構成する二つの語を特定します。開発用とテスト用のラベルは、任意の比較コマンドでのみ使います。
- [UniMorph プロジェクト](https://unimorph.github.io/)とその貢献者。[ドイツ語](https://github.com/unimorph/deu/tree/d226d2112d3490d8f04ece10d4538123d4297a39)と[ハンガリー語](https://github.com/unimorph/hun/tree/20d5e04211bbab3dd689c99637356a8eab7c5fd7)のデータは英語版 Wiktionary を出典に挙げています。ハンガリー語データの変換は Christo Kirov、Ryan Cotterell、Khuyagbaatar Batsuren が、検証は Judit Ács と Gábor Bella が担当しました。[ロシア語](https://github.com/unimorph/rus/tree/50dcabfd0a04bd4d187ffb0d5cdd54af94863dec)と[フィンランド語](https://github.com/unimorph/fin/tree/fe0a2707244ed2ce2fe5d92a4a57c92271b32e1f)のデータには Wikipedia の貢献者が明記されています。
- [UniMorph Polish](https://github.com/unimorph/pol/tree/021f30fde6529be8433ec2f0e41b062f1c694c4c) · `pol.xz` · [Słownik gramatyczny języka polskiego (SGJP)](https://sgjp.pl/). 著者 · Marcin Woliński, Zygmunt Saloni, Robert Wołosz, Włodzimierz Gruszczyński, Danuta Skowrońska & Zbigniew Bronk. UniMorph 形式への変換 · Witold Kieraś. Saloni et al., *Słownik gramatyczny języka polskiego*, 第 3 版 (2015). Woliński & Kieraś, *The On-Line Version of Grammatical Dictionary of Polish* (LREC 2016). 別途用意した Wiktionary ファイル `pol` は比較にのみ使います。
- 探索処理は Avinash Bhojanapalli の [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) をもとにしています。実装には元の [MIT ライセンスの表示](../../../public/licenses/english-morphology/Crosstem-MIT.txt)を同梱しています。

## 変更点と制限事項 {#modifications-and-limits}

綴りを NFC に正規化し、単独の語、種類を付した派生関係、素性の組み合わせ、用例で確認できる見出し語ごとの変更を残します。重複する行と、未対応の複数語や否定形の変化表を除き、同じ変更をまとめて辞書別に圧縮します。文字の出現頻度はラテン文字の語の検索順にのみ使います。推測した複合語、生産的な規則による拡張、複数の解釈が可能な解析結果には不確実であることを示します。

- ドイツ語の検索では大文字と小文字を区別しません。不定詞の用例から分離接頭辞を復元し、途中で切れた複合語を除きます。今も使われる -e 付きの与格形と、現代語で語尾のない与格形の両方を収録します。解析器は連結要素と格接尾辞を区別し、語幹の前後に分かれる分詞標識も扱います。
- ロシア語では ё の点を省いた е でも検索できます。語末の硬音符を現代の綴りに合わせ、複数の出典で不足を補い、過去分詞と重複する不完全な時制ラベルを除きます。別の用例で確認できる定形動詞には再帰接辞が続くことがあります。複合語の名詞は完全な形と、連結母音 о または е の両側に現れる語幹を残します。確認済みの補充形は別に示します。
- ポーランド語の二人称の語尾 -sz は単数、-cie は複数として扱います。完了体動詞の一語で表す非過去形には未来時制を付けます。肯定の分詞と動名詞は格変化を残します。末尾の NEG ラベルを欠く否定の能動分詞は除きます。
- ハンガリー語では所有標識の外側に格標識が付く実例を使い、同化した接尾辞も含めます。フィンランド語は格標識が所有標識に先行でき、接語の連続には制限があります。所有標識付きの語や格変化した語を別の見出し語とした例は除きます。käsi、vuosi、kieli、päivä、sade にも該当する屈折の型を適用します。フィンランド語の動作主名詞では -aja/-äjä と -ija/-ijä を別の型として扱います。
- `scripts/morphology-supplements.mjs` には追加の変化表、種類別の修正と優先度の低い関係を記載しています。文脈のない単語について、可能な解釈の一部を示します。語彙化した意味、方言、固有名詞、珍しい複合語、生産性の高い形は手作業での分析が必要になることがあります。

ドイツ語では、二つの名詞とその派生関係が辞書にある場合、-en を派生接尾辞として扱えます。非分離前綴りの後には分詞の ge- を加えません。-er や -em で終わる形容詞の直後に大文字で始まる名詞があると、その名詞との一致を考慮して候補を並べます。エディターには優先度の高い順に最大6件の解釈が表示されます。同じ解釈で語の構造が複数考えられる場合は、リストの末尾に最大2件の樹形図が追加されます。

ハンガリー語では、+ で境界を指定すると、記録のある語幹交替や -ik による派生を認識できます。独自の屈折体系を持つ名詞で、短い構成要素の語幹が複数形で変わる場合、語全体の読みが優先されることがあります。複合語の読みも選べます。動詞の主要部からの派生も確認できる場合、複合語全体の木が MorphyNet と表示された読みより先に並びます。どちらも修飾部を残します。

## ビルドの再現 {#reproduction}

プロジェクト指定の Node.js 環境と依存パッケージに加え、`xz` コマンドが必要です。`scripts/morphology-paradigms-sources.json` にあるファイル名、配布元の URL、SHA-256 の値を確認し、16 個のファイルを用意してください。MorphyNet の派生表 5 個とロシア語・ハンガリー語・フィンランド語の屈折表 3 個、SIGMORPHON の訓練用ファイル 2 個、UniMorph のファイル 6 個（`deu`、`rus`、`pol.xz`、`hun`、`fin.1`、`fin.2`）を使います。ロシア語の ZIP とポーランド語の XZ は展開せず、名前も変えないでください。

```sh
node --max-old-space-size=4500 scripts/morphology-paradigms.mjs /path/to/files --check
node scripts/morphology-paradigms-benchmark.mjs --check
node scripts/morphology-paradigms-benchmark.mjs --review --check
node scripts/morphology-paradigms-benchmark.mjs --evaluation --check
node scripts/morphology-paradigms-benchmark.mjs --index
node scripts/morphology-paradigms-benchmark.mjs --projections
node scripts/morphology-paradigms-benchmark.mjs ru /path/to/files/rus.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs hu /path/to/files/hun.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs de /path/to/files/deu.inflectional.v1.tsv
node scripts/morphology-paradigms-benchmark.mjs pl /path/to/files/pol
```

`--check` を省くと辞書と検索用のプロファイルを再生成します。通常のビルドやローカルでの解析では配布元のリポジトリに接続しません。

`--check` では、各言語の各テストセットに同じ基準を適用します。200 件中 170 件以上で第一候補が正解と一致し、対照語 100 語のうち誤って分割される語が 3 語以下であることが条件です。

各言語の回帰テスト用、確認用、診断用の標本で、注釈を付けた語は重複しません。確認用の標本では格の解釈が複数ある語形や境界が未標示の複合語を除き、診断用の未選別標本では残します。SIGMORPHON との比較で確認できるのは葉の並びだけで、内部の結合関係、品詞、屈折の正しさは判断できません。別途、ドイツ語の MorphyNet とポーランド語の UniMorph のファイルを使い、見出し語、綴り、格、数について名詞の一致度を調べます。元の資料には重複があります。
