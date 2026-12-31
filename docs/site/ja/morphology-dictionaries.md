---
title: "多言語形態素辞書の出典と収録範囲"
description: "日本語や現代標準アラビア語を含む 13 言語について、辞書データの出典、見出し語の選定基準、分析の制約、再構築手順を示します。"
---

Lingfern はこの 13 言語のコンパイル済みデータを [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) で配布します。[ライセンス全文](../../../public/ipa/CC-BY-SA-4.0.txt)はオフラインでも確認できます。以下の各構成要素には原資料の条件が適用されます。データパックはアプリのコード、評価資料とは別です。

## 英語版ウィクショナリー {#english-wiktionary}

© [英語版 Wiktionary の寄稿者](https://en.wiktionary.org/wiki/Wiktionary:Copyrights)。CC BY-SA 4.0 に基づいて使用しています。各項目の出典には、[英語版 Wiktionary](https://en.wiktionary.org/wiki/Special:Search) の見出し語、言語別の節、**View history** タブを参照してください。アドレスは `https://en.wiktionary.org/wiki/HEADWORD#LANGUAGE` です。見出し語の空白をアンダースコアに置き換え、URL エンコードします。活用形や異綴りについては、リンク先の基本形と、省略のない綴りの項目も確認してください。[項目の例](https://en.wiktionary.org/wiki/学校#Japanese)と[編集履歴](https://en.wiktionary.org/w/index.php?title=学校&action=history)。

各言語のファイルは [kaikki.org](https://kaikki.org/dictionary/) が後処理した抽出データです。元のデータは 2026-10-01 の英語版 Wiktionary のダンプで、2026-10-30 に [Wiktextract](https://github.com/tatuylonen/wiktextract/tree/19f9a3006a405fb7bfb40193dca41c7117a009a5) と [wikitextprocessor](https://github.com/tatuylonen/wikitextprocessor/tree/6f96ddf5f3466707f1869fe6618390fd77dfd109) を使って抽出されました。Tatu Ylonen と抽出ツールの貢献者に感謝します。以下のリンクは新しいスナップショットを指している場合があります。

- [タガログ語](https://kaikki.org/dictionary/Tagalog/kaikki.org-dictionary-Tagalog.jsonl.gz) · `tl`
- [スワヒリ語](https://kaikki.org/dictionary/Swahili/kaikki.org-dictionary-Swahili.jsonl.gz) · `sw`
- [ベトナム語](https://kaikki.org/dictionary/Vietnamese/kaikki.org-dictionary-Vietnamese.jsonl.gz) · `vi`
- [タイ語](https://kaikki.org/dictionary/Thai/kaikki.org-dictionary-Thai.jsonl.gz) · `th`
- [ペルシア語](https://kaikki.org/dictionary/Persian/kaikki.org-dictionary-Persian.jsonl.gz) · `fa`
- [ヒンディー語](https://kaikki.org/dictionary/Hindi/kaikki.org-dictionary-Hindi.jsonl.gz) · `hi`
- [ウルドゥー語](https://kaikki.org/dictionary/Urdu/kaikki.org-dictionary-Urdu.jsonl.gz) · `ur`
- [タミル語](https://kaikki.org/dictionary/Tamil/kaikki.org-dictionary-Tamil.jsonl.gz) · `ta`
- [ヘブライ語](https://kaikki.org/dictionary/Hebrew/kaikki.org-dictionary-Hebrew.jsonl.gz) · `he`
- [韓国語](https://kaikki.org/dictionary/Korean/kaikki.org-dictionary-Korean.jsonl.gz) · `ko`
- [日本語](https://kaikki.org/dictionary/Japanese/kaikki.org-dictionary-Japanese.jsonl.gz) · `ja`
- [中国語](https://kaikki.org/dictionary/Chinese/kaikki.org-dictionary-Chinese.jsonl.gz) · `zh`
- [アラビア語](https://kaikki.org/dictionary/Arabic/kaikki.org-dictionary-Arabic.jsonl.gz) · `ar`

言語、文字体系、利用可能な品詞で項目を絞り、綴りを正規化します。屈折形と構造が明示された複合、接辞、畳語の情報を選び、重複するレコードをまとめて圧縮します。中国語パックには文字の位置別の頻度と異体字の対応、ウルドゥー語パックにはヒンディー語の見出し語に明記されたウルドゥー語の綴り、アラビア語パックには機能語の追加の解析結果も含めます。索引に語義や用例は含めません。構造と順位は Lingfern が決めます。

## 日本語 {#japanese}

このアプリは、James William Breen および Electronic Dictionary Research and Development Group が著作権を持つ [JMdict](https://www.edrdg.org/dokuwiki/doku.php?id=wiki_index.php_jmdict-edict_dictionary_project) を [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) の下で利用します。[EDRDG のライセンス声明](https://www.edrdg.org/edrdg/licence.html)、[HTML ソース形式のローカルコピー](../../../public/licenses/multilingual-morphology/EDRDG-licence.txt)、[Wiki 形式のプロジェクト資料](../../../public/licenses/multilingual-morphology/JMdict-documentation.txt)をご覧ください。

Lingfern は[英語版 JMdict の JSON データ](https://github.com/scriptin/jmdict-simplified)を [scriptin/jmdict-simplified](https://github.com/scriptin/jmdict-simplified/releases/download/3.6.2%2B20261215195728/jmdict-eng-3.6.2%2B20261215195728.json.zip) から取得し、表記、読み、品詞、よく使われる形、動詞と形容詞の分類をウィクショナリーの日本語データと統合します。JMdict の語釈は除きます。

## 現代標準アラビア語 {#modern-standard-arabic}

[Camel Morph MSA](https://github.com/CAMeL-Lab/camel_morph) © 2024 [New York University Abu Dhabi](https://nyuad.nyu.edu)。[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) の下で提供されます。[ライセンス全文のローカルコピー](../../../public/licenses/lingfern/CC-BY-4.0.txt)

Christian Khairallah, Salam Khalifa, Reham Marzouk, Mayar Mohamadein Nassar and Nizar Habash (2024). [Camel Morph MSA. A Large-Scale Open-Source Morphological Analyzer for Modern Standard Arabic](https://aclanthology.org/2024.lrec-main.240/). LREC-COLING 2024.

[公式データベース](https://raw.githubusercontent.com/CAMeL-Lab/camel_morph/aaa39653c2a53ebacf087f0b98e7f7cfb55cca81/official_releases/lrec-coling2024_release/databases/camel-morph-msa/camel_morph_msa_v1.0.db)から語幹、見出し語の綴り、語根、検証済みの型、文法素性、接語の記録、組み合わせの可否を示す表と語彙の重みを選んで圧縮します。固有名詞の分類、代替検索用の項目と語釈を除きます。照合、語形の生成、順位付けにはアプリ独自のコードを使います。統合パックには上記のウィクショナリーから補った解析結果も含まれます。

## ビルドの再現 {#reproduction}

元のファイル名、入手先と SHA-256 ハッシュは `scripts/morphology-dictionaries-sources.json` にあります。原本はアプリの外に置きます。指定の英語版 JMdict ファイルを `jmdict-eng.json` として展開します。リポジトリのルートでプロジェクト指定の Node.js 環境から次のコマンドを実行すると、パックをオフラインで再構築して照合できます。

```sh
node scripts/morphology-dictionaries.mjs /path/to/sources --check
```

アプリの通常のビルドや端末上での解析では、データの提供元への通信は発生しません。
