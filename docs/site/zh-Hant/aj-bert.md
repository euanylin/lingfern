---
title: "AJ-BERT 英語成分分析模型"
description: "說明瀏覽器在什麼條件下優先使用 AJ-BERT 建立成分樹，並介紹模型來源、轉換方法、本機驗證與使用限制。"
---

AJ-BERT 在本機的 CPU 工作執行緒中執行。相容的手機、平板和電腦安裝好 AJ-BERT 和 UDPipe 後，自動選擇會優先使用 AJ-BERT 解析英語成分樹。選擇另一個分析器將保留您已安裝的資源和現有圖示。[分析器選擇](../../../public/tree-parser/README.md#aj-bert)

## 來源與改動 {#sources-and-changes}

- Kaiyu Yang & Jia Deng, [Strongly Incremental Constituency Parsing with Graph Neural Networks](https://github.com/princeton-vl/attach-juxtapose-parser). [PTB BERT · 模型檢查點](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) · BSD-2-Clause. [原始碼](https://github.com/princeton-vl/attach-juxtapose-parser/blob/main/LICENSE) · 同一許可證. 保留 [版權、條件和免責宣告](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) 和 [通知](../../../public/resources/tree-aj-bert-v1/NOTICE.txt) 與包一起。
- [BERT-large-uncased詞彙表](https://huggingface.co/google-bert/bert-large-uncased) 保持不變。上下文模型包含在微調檢查點中。詳見 [Apache許可證2.0](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt)。
- Lingfern 將所有 24 上下文層和詞嵌入錶轉換為 3 位索引並帶有行縮放。任務矩陣和位置嵌入使用 4 位索引。偏置和層歸一化保留浮點值。轉換省略了未使用的池化層和訓練狀態。離線校準僅使用生成的句子。量化方法參考了 [GPTQ](https://arxiv.org/abs/2210.17323)。
- 瀏覽器實現採用遵循NLTK的[樹庫分詞](../../../public/tree-parser/hol-ccg-tokenizer-v1.js)，本地WordPiece編碼器，WebAssembly SIMD，貪心附著/並置決策以及快取的圖投影。它使用[單獨安裝的UDPipe模型和執行時](../../../public/resources/tree-parser-v1/README.md)來顯示詞性標註。 [Charniak 包](../../../public/resources/tree-constituency-v1/README.md) 作為備用選項是可選的。這些包會保留自己的術語。

## 完整性與侷限 {#integrity-and-limitations}

源檢查點 SHA-256 為 `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016`。詞彙表 SHA-256 為 `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3`。打包引數為 148,788,404 位元組，SHA-256 `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`。執行時目錄會驗證單個檔案。版本化載入器從已安裝的快取中消耗九個分片。驗證失敗、不相容的平臺或資源錯誤將允許本地回退。僅成功安裝並不能保證有足夠的記憶體用於推理。

此模型不包含普特樹銀行（Penn Treebank）資料或評估句子。[LDC語料庫](https://www.ldc.upenn.edu/data-management/using/licensing)中的術語適用範圍獨立於檢查點許可。模型卡片無法確立所有訓練資料協議的歷史記錄。
