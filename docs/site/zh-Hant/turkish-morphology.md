---
title: "土耳其語詞幹與後綴分析"
description: "說明 TRmorph 和 Turkish Morphology Lexicon 各自提供的詞幹、詞類與音變資訊，以及本機索引的重建方式。"
---

Lingfern 使用兩部詞典建立本機土耳其語索引。

- Çağrı Çöltekin 的 [TRmorph](https://github.com/coltekin/TRmorph/tree/fbceb1133fbdc51bd63693d448b7cb75672e2256) 提供詞幹類別、特殊語音交替、動詞類別、時間表達、代詞和專名。[原始 MIT 授權聲明](../../../public/licenses/turkish-morphology/TRmorph-LICENSE.txt)
- turkish-nlp-suite 的 [Turkish Morphology Lexicon](https://github.com/turkish-nlp-suite/turkish-morph-lexicon/tree/680cbe5b56ba98c875408d8af4214c056b567297) 提供名詞、動詞、形容詞和代詞的詞根、由單個詞構成的副詞條目、領屬複合詞和專名。[原始 MIT 授權聲明](../../../public/licenses/turkish-morphology/TMorph-LICENSE.txt)

編譯器從支援的詞類中選取單詞條目，按土耳其語拼寫規則統一大小寫，保留揚抑符，將標註的詞幹交替轉成標記。詞元和詞類都相同的條目會合併，來源資訊保留。專名索引用來識別撇號前的專名詞幹，也能佐證詞典中單獨收錄的完整名詞。Lingfern 在本機生成後綴序列並排序。詞條能為詞彙分析提供依據，自動生成的中間形式和解釋仍需核對。

## 離線重新構建 {#rebuilding-offline}

按 `scripts/morphology-tr-sources.json` 中的檔名取得原件，存放在應用程式目錄外。在儲存庫根目錄使用專案指定的 Node.js 環境執行 `node scripts/morphology-tr.mjs /path/to/files` 可重建詞包。追加 `--check` 可核對來源雜湊值、兩份授權聲明和隨附詞包。常規建置直接使用儲存庫中的詞包。評測語料和外部分析器獨立於應用程式。
