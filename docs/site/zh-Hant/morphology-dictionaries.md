---
title: "多語言形態詞典的資料來源與收錄範圍"
description: "查閱日語、現代標準阿拉伯語等 13 種語言的詞典來源、詞條篩選方式、分析限制與重建步驟。"
---

Lingfern 以 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 釋出這十三種語言的編譯資料，可離線檢視[許可全文](../../../public/ipa/CC-BY-SA-4.0.txt)。下文分別列出各元件原有的許可條款。資料包、應用程式碼和評測材料彼此獨立。

## 英語維基詞典 {#english-wiktionary}

© [English Wiktionary contributors](https://en.wiktionary.org/wiki/Wiktionary:Copyrights)，採用 CC BY-SA 4.0 許可。使用詞條時，請在 [English Wiktionary](https://en.wiktionary.org/wiki/Special:Search) 的語言部分及其 **View history**（檢視歷史）標籤頁中引用頭詞。地址為 `https://en.wiktionary.org/wiki/HEADWORD#LANGUAGE`，其中頭詞已進行 URL 編碼，空格替換為下劃線。對於詞形變化和不同拼寫形式，請參見相關詞根及其完整拼寫形式的條目。[示例條目](https://en.wiktionary.org/wiki/学校#Japanese) 和 [編輯歷史](https://en.wiktionary.org/w/index.php?title=学校&action=history)。

語言檔案經過了 [kaikki.org](https://kaikki.org/dictionary/) 次處理，提取自 2026-10-01 英文維基詞典資料備份，於 2026-10-30 使用 [Wiktextract](https://github.com/tatuylonen/wiktextract/tree/19f9a3006a405fb7bfb40193dca41c7117a009a5) 和 [wikitextprocessor](https://github.com/tatuylonen/wikitextprocessor/tree/6f96ddf5f3466707f1869fe6618390fd77dfd109) 提取。感謝 Tatu Ylonen 及提取工具貢獻者。以下源 URL 可能指向更新的快照。

- [他加祿語](https://kaikki.org/dictionary/Tagalog/kaikki.org-dictionary-Tagalog.jsonl.gz) · `tl`
- [史瓦希里文](https://kaikki.org/dictionary/Swahili/kaikki.org-dictionary-Swahili.jsonl.gz) · `sw`
- [越南文](https://kaikki.org/dictionary/Vietnamese/kaikki.org-dictionary-Vietnamese.jsonl.gz) · `vi`
- [泰文](https://kaikki.org/dictionary/Thai/kaikki.org-dictionary-Thai.jsonl.gz) · `th`
- [波斯文](https://kaikki.org/dictionary/Persian/kaikki.org-dictionary-Persian.jsonl.gz) · `fa`
- [印地語](https://kaikki.org/dictionary/Hindi/kaikki.org-dictionary-Hindi.jsonl.gz) · `hi`
- [烏都文](https://kaikki.org/dictionary/Urdu/kaikki.org-dictionary-Urdu.jsonl.gz) · `ur`
- [坦米爾文](https://kaikki.org/dictionary/Tamil/kaikki.org-dictionary-Tamil.jsonl.gz) · `ta`
- [希伯來文](https://kaikki.org/dictionary/Hebrew/kaikki.org-dictionary-Hebrew.jsonl.gz) · `he`
- [韓語](https://kaikki.org/dictionary/Korean/kaikki.org-dictionary-Korean.jsonl.gz) · `ko`
- [日語](https://kaikki.org/dictionary/Japanese/kaikki.org-dictionary-Japanese.jsonl.gz) · `ja`
- [中文](https://kaikki.org/dictionary/Chinese/kaikki.org-dictionary-Chinese.jsonl.gz) · `zh`
- [阿拉伯語](https://kaikki.org/dictionary/Arabic/kaikki.org-dictionary-Arabic.jsonl.gz) · `ar`

Lingfern 根據語言、文字和可用的詞類對條目進行篩選，標準化拼寫，選擇屈折和結構化複合詞、字首和重複形式資訊，合併重複記錄，並壓縮資料。中文包還包含字元位置計數和變體對應關係。烏爾都語包採用了來自印地語詞頭的明確烏爾都語拼寫。阿拉伯語包使用了補充功能詞讀音。索引中不包含定義和例句。 Lingfern 生成了建議的結構和排序。

## 日語 {#japanese}

該應用程式使用了 [JMdict](https://www.edrdg.org/dokuwiki/doku.php?id=wiki_index.php_jmdict-edict_dictionary_project)，版權屬於 James William Breen 及電子詞典研究與開發小組，授權方式為 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。詳情請參見 [EDRDG 許可宣告](https://www.edrdg.org/edrdg/licence.html)、[HTML 原始碼中的本地副本](../../../public/licenses/multilingual-morphology/EDRDG-licence.txt) 以及 [Wiki 格式中的專案文件](../../../public/licenses/multilingual-morphology/JMdict-documentation.txt)。

英文版由 [scriptin/jmdict-simplified](https://github.com/scriptin/jmdict-simplified) 在 [release 3.6.2+20261215195728](https://github.com/scriptin/jmdict-simplified/releases/download/3.6.2%2B20261215195728/jmdict-eng-3.6.2%2B20261215195728.json.zip) 版本中轉換為 JSON 格式。Lingfern 選擇書寫形式、讀音、詞類、常用形式以及動詞和形容詞類別，然後將其與日本維基詞典資料結合。它不提供 JMdict 釋義。

## 現代標準阿拉伯語 {#modern-standard-arabic}

[Camel Morph MSA v1.0](https://github.com/CAMeL-Lab/camel_morph) © 2024 由 [紐約大學阿布扎比校區](https://nyuad.nyu.edu) 提供，許可協議為 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。[本地許可文字](../../../public/licenses/lingfern/CC-BY-4.0.txt)

Christian Khairallah, Salam Khalifa, Reham Marzouk, Mayar Mohamadein Nassar and Nizar Habash (2024). [Camel Morph MSA. A Large-Scale Open-Source Morphological Analyzer for Modern Standard Arabic](https://aclanthology.org/2024.lrec-main.240/). LREC-COLING 2024.

Lingfern 從[官方資料庫](https://raw.githubusercontent.com/CAMeL-Lab/camel_morph/aaa39653c2a53ebacf087f0b98e7f7cfb55cca81/official_releases/lrec-coling2024_release/databases/camel-morph-msa/camel_morph_msa_v1.0.db)中選擇並壓縮了詞幹、詞形變化拼寫、詞根、驗證過的模式、語法特徵、附著詞記錄、相容性表和詞項權重。它省略了專有名詞類、回退條目和釋義。該應用程式提供自己的匹配、實現和排序程式碼。組合資料包包含上述額外的維基詞典讀音。

## 復現構建結果 {#reproduction}

原始檔名、源地址和SHA-256校驗值位於Lingfern原始碼分發中的`scripts/morphology-dictionaries-sources.json`中。請將原始檔案保留在應用程式外部。解壓已鎖定的JMdict英文檔案至`jmdict-eng.json`。從倉庫根目錄，Node 24 可重現並檢查打包資料（離線使用）。

```sh
node scripts/morphology-dictionaries.mjs /path/to/sources --check
```

普通應用構建和本地分析器不會向源服務傳送請求。
