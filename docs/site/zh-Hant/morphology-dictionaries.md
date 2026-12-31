---
title: "多語言形態詞典的資料來源與收錄範圍"
description: "查閱日語、現代標準阿拉伯語等 13 種語言的詞典來源、詞條篩選方式、分析限制與重建步驟。"
---

Lingfern 以 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 釋出這十三種語言的編譯資料，可離線檢視[許可全文](../../../public/ipa/CC-BY-SA-4.0.txt)。下文分別列出各元件原有的許可條款。資料包、應用程式碼和評測材料彼此獨立。

## 英語維基詞典 {#english-wiktionary}

© [英文維基詞典貢獻者](https://en.wiktionary.org/wiki/Wiktionary:Copyrights)，依 CC BY-SA 4.0 授權使用。為個別詞條註明出處時，請在[英文維基詞典](https://en.wiktionary.org/wiki/Special:Search)中找到對應的詞頭和語言小節，並查看 **View history**（檢視歷史）分頁。詞條網址為 `https://en.wiktionary.org/wiki/HEADWORD#LANGUAGE`，請將詞頭中的空格換成底線，再對詞頭做 URL 編碼。遇到屈折形式或其他拼寫時，還要核對連結指向的原形和完整拼寫對應的詞條。[詞條範例](https://en.wiktionary.org/wiki/学校#Japanese)與[編輯歷史](https://en.wiktionary.org/w/index.php?title=学校&action=history)。

各語言檔案來自 [kaikki.org](https://kaikki.org/dictionary/) 處理後的擷取結果。資料來源是 2026-10-01 的英文維基詞典快照，擷取日期為 2026-10-30，使用的工具是 [Wiktextract](https://github.com/tatuylonen/wiktextract/tree/19f9a3006a405fb7bfb40193dca41c7117a009a5) 和 [wikitextprocessor](https://github.com/tatuylonen/wikitextprocessor/tree/6f96ddf5f3466707f1869fe6618390fd77dfd109)。感謝 Tatu Ylonen 和擷取工具的貢獻者。下方連結可能已指向較新的快照。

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

Lingfern 按語言、文字系統和可用詞類篩選詞條，統一拼寫，提取屈折詞形和有結構標註的複合、詞綴、重疊資訊，去重後壓縮。中文詞包還包含漢字在詞中各位置的頻數和異體字對應關係。烏爾都語詞包收錄印地語詞條中明確列出的烏爾都語拼寫。阿拉伯語詞包補充了功能詞的詞形分析。索引不含釋義或例句。結構分析和排序由 Lingfern 完成。

## 日語 {#japanese}

Lingfern 使用的 [JMdict](https://www.edrdg.org/dokuwiki/doku.php?id=wiki_index.php_jmdict-edict_dictionary_project) 依 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 授權，著作權歸 James William Breen 和 Electronic Dictionary Research and Development Group 所有。請參閱 [EDRDG 授權聲明](https://www.edrdg.org/edrdg/licence.html)、[HTML 原始碼格式的本機副本](../../../public/licenses/multilingual-morphology/EDRDG-licence.txt)及 [Wiki 格式的本機專案文件](../../../public/licenses/multilingual-morphology/JMdict-documentation.txt)。

Lingfern 使用[英文版 JMdict JSON 資料](https://github.com/scriptin/jmdict-simplified)，來源為 [scriptin/jmdict-simplified](https://github.com/scriptin/jmdict-simplified/releases/download/3.6.2%2B20261215195728/jmdict-eng-3.6.2%2B20261215195728.json.zip)。日語詞典將其中的拼寫、讀音、詞類、常用形式和動詞、形容詞類別與維基詞典中的日語資料合併，不收錄 JMdict 的釋義。

## 現代標準阿拉伯語 {#modern-standard-arabic}

[Camel Morph MSA](https://github.com/CAMeL-Lab/camel_morph) © 2024 [New York University Abu Dhabi](https://nyuad.nyu.edu)，依 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 授權。[授權條款全文的本機副本](../../../public/licenses/lingfern/CC-BY-4.0.txt)

Christian Khairallah, Salam Khalifa, Reham Marzouk, Mayar Mohamadein Nassar and Nizar Habash (2024). [Camel Morph MSA. A Large-Scale Open-Source Morphological Analyzer for Modern Standard Arabic](https://aclanthology.org/2024.lrec-main.240/). LREC-COLING 2024.

Lingfern 從[官方資料庫](https://raw.githubusercontent.com/CAMeL-Lab/camel_morph/aaa39653c2a53ebacf087f0b98e7f7cfb55cca81/official_releases/lrec-coling2024_release/databases/camel-morph-msa/camel_morph_msa_v1.0.db)選取並壓縮詞幹、詞元拼寫、詞根、已驗證的詞型、語法特徵、附著詞記錄、相容性表和詞彙權重，排除專名類別、回退條目和釋義。比對、詞形生成和排序由應用程式完成。合併後的詞包也包含上文註明來源的維基詞典補充詞形分析。

## 復現構建結果 {#reproduction}

`scripts/morphology-dictionaries-sources.json` 列出原始檔名、來源網址和 SHA-256 雜湊值。請將原件放在應用程式目錄外，把指定的英文版 JMdict 解壓為 `jmdict-eng.json`。在儲存庫根目錄使用專案指定的 Node.js 環境執行下列指令，即可離線重建並驗證詞包。

```sh
node scripts/morphology-dictionaries.mjs /path/to/sources --check
```

一般建置與本機分析都不會向上游資料來源傳送請求。
