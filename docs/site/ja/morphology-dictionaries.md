---
title: "多言語形態素辞書の出典と収録範囲"
description: "日本語や現代標準アラビア語を含む 13 言語について、辞書データの出典、見出し語の選定基準、分析の制約、再構築手順を示します。"
---

Lingfern はこの 13 言語のコンパイル済みデータを [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) で配布します。[ライセンス全文](../../../public/ipa/CC-BY-SA-4.0.txt)はオフラインでも確認できます。以下の各構成要素には原資料の条件が適用されます。データパックはアプリのコード、評価資料とは別です。

## 英語版ウィクショナリー {#english-wiktionary}

© [English Wiktionary contributors](https://en.wiktionary.org/wiki/Wiktionary:Copyrights)、CC BY-SA 4.0の条件下で使用。語彙の引用には、[English Wiktionary](https://en.wiktionary.org/wiki/Special:Search)の言語セクションおよびその**履歴**タブを使用します。アドレスは`https://en.wiktionary.org/wiki/HEADWORD#LANGUAGE`で、語頭はURLエンコードされ、スペースはアンダースコアに置き換えます。派生形や代替スペルを確認するには、関連するlemmaおよびその完全なスペルのエントリを参照してください。[例エントリ](https://en.wiktionary.org/wiki/学校#Japanese) および [編集履歴](https://en.wiktionary.org/w/index.php?title=学校&action=history)

言語ファイルは、[kaikki.org](https://kaikki.org/dictionary/) の処理を経て、2026-10-01 英語 Wiktionary データベースの抽出結果であり、2026-10-30 に [Wiktextract](https://github.com/tatuylonen/wiktextract/tree/19f9a3006a405fb7bfb40193dca41c7117a009a5) および [wikitextprocessor](https://github.com/tatuylonen/wikitextprocessor/tree/6f96ddf5f3466707f1869fe6618390fd77dfd109) を使用して抽出された。 Tatu Ylonenおよびエクストラクションツールの貢献者に感謝します。以下のソースURLは、より新しいスナップショットを提供する可能性があります。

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

Lingfernは言語、文字体系、および使用可能な語彙クラスで項目をフィルタリングし、スペルを標準化し、派生形および構造化された複合語、付加語、再複製情報を取り上げ、重複項目をマージし、データを圧縮します。中国パックには漢字の位置カウントおよび変形対応も含まれます。ウルダパックはヒンディー語の頭語から明示的なウルダ語のスペルを採用しています。アラビアパックは補助的な機能語の読みを用いています。索引には定義および例は含まれていません。 Lingfern が生成する提案された構造とランク。

## 日本語 {#japanese}

このアプリは、James William Breen および Electronic Dictionary Research and Development Group が著作権を持つ [JMdict](https://www.edrdg.org/dokuwiki/doku.php?id=wiki_index.php_jmdict-edict_dictionary_project) を [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) の下で利用します。[EDRDG のライセンス声明](https://www.edrdg.org/edrdg/licence.html)、[HTML ソース形式のローカルコピー](../../../public/licenses/multilingual-morphology/EDRDG-licence.txt)、[Wiki 形式のプロジェクト資料](../../../public/licenses/multilingual-morphology/JMdict-documentation.txt)をご覧ください。

英語版は、[scriptin/jmdict-simplified](https://github.com/scriptin/jmdict-simplified)によって、[release 3.6.2+20261215195728](https://github.com/scriptin/jmdict-simplified/releases/download/3.6.2%2B20261215195728/jmdict-eng-3.6.2%2B20261215195728.json.zip)でJSON形式に変換されました。Lingfernでは、書き言葉、発音、語類、一般的な形、動詞や形容詞のカテゴリーなどを選び出し、それらを日本語のウィキソンリーのデータと組み合わせています。 JMdictの説明を配布していません。

## 現代標準アラビア語 {#modern-standard-arabic}

[Camel Morph MSA v1.0](https://github.com/CAMeL-Lab/camel_morph) © 2024 により [New York University Abu Dhabi](https://nyuad.nyu.edu) がライセンスされています。[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。[ローカルライセンステキスト](../../../public/licenses/lingfern/CC-BY-4.0.txt)。

Christian Khairallah, Salam Khalifa, Reham Marzouk, Mayar Mohamadein Nassar and Nizar Habash (2024). [Camel Morph MSA. A Large-Scale Open-Source Morphological Analyzer for Modern Standard Arabic](https://aclanthology.org/2024.lrec-main.240/). LREC-COLING 2024.

Lingfernは、[公式データベース](https://raw.githubusercontent.com/CAMeL-Lab/camel_morph/aaa39653c2a53ebacf087f0b98e7f7cfb55cca81/official_releases/lrec-coling2024_release/databases/camel-morph-msa/camel_morph_msa_v1.0.db)から品詞、基本形、語幹、検証済みパターン、文法的特徴、クリティック記録、互換性テーブルおよび語彙重みを選択・圧縮する。専門名詞クラス、バックオフ項目および説明を除外する。このアプリケーションは、独自のマッチング、実装、およびランキングコードを提供します。組み合わせたデータパックには、上記の通り追加のWiktionaryの読みが含まれています。

## ビルドの再現 {#reproduction}

元のファイル名、ソースアドレスおよびSHA-256ハッシュ値は、Lingfernのソース配布版の`scripts/morphology-dictionaries-sources.json`に記載されています。オリジナルファイルはアプリケーション外に保持してください。ピンされたJMdict英語ファイルを`jmdict-eng.json`に解凍してください。リポジトリのルートから、Node 24を使用してパッケージデータを再生成・確認できます。

```sh
node scripts/morphology-dictionaries.mjs /path/to/sources --check
```

通常のアプリケーションビルドおよびローカルアナライザーは、ソースサービスに要求を送信しません。
