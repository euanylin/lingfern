---
title: "AJ-BERT 英語成分分析模型"
description: "瞭解 AJ-BERT 需要哪些資源，以及裝置記憶體不足時如何繼續分析。"
---

在相容的手機、平板或電腦上安裝 AJ-BERT 和 [UDPipe](../../../public/resources/tree-parser-v1/README.md) 後，自動選擇會優先使用 AJ-BERT 產生英語成分樹。樹中顯示的詞性由 UDPipe 提供。也可以安裝 [Charniak](../../../public/resources/tree-constituency-v1/README.md) 作為備用。切換分析器會保留目前的樹。 [選擇分析器](../../../public/tree-parser/README.md#aj-bert)

## 模型與來源 {#sources-and-changes}

分析在本機 CPU 工作執行緒中進行，使用 Treebank 與 WordPiece 斷詞、WebAssembly SIMD，以及附加與並置演算法。24 個上下文層和詞嵌入使用 3 位元索引，任務矩陣和位置嵌入使用 4 位元索引，偏差和層正規化參數保留浮點數值。

- Kaiyu Yang & Jia Deng · [Strongly Incremental Constituency Parsing with Graph Neural Networks](https://github.com/princeton-vl/attach-juxtapose-parser)
- [PTB BERT](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) · [原始碼](https://github.com/princeton-vl/attach-juxtapose-parser/blob/main/LICENSE) · [BSD-2-Clause](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) · [聲明](../../../public/resources/tree-aj-bert-v1/NOTICE.txt)
- [BERT-large-uncased](https://huggingface.co/google-bert/bert-large-uncased) · [Apache-2.0](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt) · [GPTQ](https://arxiv.org/abs/2210.17323) · [Treebank](../../../public/tree-parser/hol-ccg-tokenizer-v1.js)

## 檔案驗證與使用限制 {#integrity-and-limitations}

瀏覽器會逐一驗證 9 個參數檔。參數佔用 148,788,404 位元組的儲存空間，推論時可能需要更多記憶體。驗證失敗或裝置無法執行模型時，編輯器可改用其他本機分析器。

- 原始模型 · SHA-256 `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016`
- 詞彙表 · SHA-256 `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3`
- 封裝參數 · SHA-256 `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`

請隨套件保留著作權聲明、授權條件和免責聲明。套件不含 Penn Treebank 資料或評測例句。[LDC](https://www.ldc.upenn.edu/data-management/using/licensing) 語料庫另有使用條款。
