---
title: "土耳其語詞幹與後綴分析"
description: "說明 TRmorph 和 Turkish Morphology Lexicon 各自提供的詞幹、詞類與音變資訊，以及本機索引的重建方式。"
---

Lingfern 從兩個詞典資源中構建本地土耳其語索引。

- [TRmorph 在 fbceb11](https://github.com/coltekin/TRmorph/tree/fbceb1133fbdc51bd63693d448b7cb75672e2256) 由 Çağrı Çöltekin 提供詞幹類別、特殊音變、動詞類別、時間表達、代詞和人名。[原始 MIT 通知](../../../public/licenses/turkish-morphology/TRmorph-LICENSE.txt)
- [土耳其形態詞典（680cbe5）](https://github.com/turkish-nlp-suite/turkish-morph-lexicon/tree/680cbe5b56ba98c875408d8af4214c056b567297) 由 turkish-nlp-suite 提供，包含名詞、動詞、形容詞和代詞詞根，單個詞副詞條目，所有格複合詞和專有名詞。[原始 MIT 通知](../../../public/licenses/turkish-morphology/TMorph-LICENSE.txt)

編譯器從支援的詞類中選擇單詞條目，使用土耳其拼寫規則統一大小寫，保留銳音符號，並將標註的詞幹交替形式轉換為標誌。它合併相同的詞根和詞類配對，並保留每個條目的來源。名字索引在撇號前授權一個專有名稱詞幹。它還可以驗證一個單獨列出的完整名詞。Lingfern本地生成並排序字尾鏈。一個詞典條目支援詞法分析，但不認證每一種生成的中間形式或解釋。

## 離線重新構建 {#rebuilding-offline}

使用精確的檔名獲取 `scripts/morphology-tr-sources.json` 中列出的檔案。保持原始檔案在應用程式外部。從倉庫根目錄使用 Node 24, 執行 `node scripts/morphology-tr.mjs /path/to/files` 以重建或追加 `--check` 以驗證源雜湊值，包括通知和打包檔案。普通構建使用檢入的包。評估語料和外部分析器與應用程式相互獨立。
