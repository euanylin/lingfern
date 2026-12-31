---
title: "本機英語句法分析器與模型需求"
description: "依成分樹、依存樹與 CCG 推導比較適用的分析器，列出所需資源、自動選擇順序與模型無法使用時的替代方式。"
---

自動選擇時，英語依存樹優先使用 [Stanza 依存模型](../../../public/resources/tree-dependency-v1/README.md)，其次是 UDPipe。兩種 Stanza 模型和 AJ-BERT 都需要 UDPipe，切換模型時請保留它。CCG 推導使用 [Hol-CCG](../../../public/resources/tree-hol-ccg-v1/README.md)。未下載模型時仍可使用內建規則。

## AJ-BERT {#aj-bert}

自動剖析英語成分樹時，若裝置相容且 [AJ-BERT](../../../public/resources/tree-aj-bert-v1/README.md) 和 UDPipe 均已就緒，編輯器會優先使用 AJ-BERT，否則依序檢查 [Stanza 成分模型](../../../public/resources/tree-stanza-v1/README.md) 和 [Charniak](../../../public/resources/tree-constituency-v1/README.md) 是否可用。若已選用 AJ-BERT 但剖析失敗，這次會略過 Stanza，嘗試可用的 Charniak，最後改用內建規則。切換分析器會保留目前的樹。

分析器使用 [Kaiyu Yang 和 Jia Deng 的 attach-juxtapose 模型](https://github.com/princeton-vl/attach-juxtapose-parser)及 [Google 的 BERT 編碼器](https://huggingface.co/google-bert/bert-large-uncased)，在本機 CPU 上推論。[模型聲明](../../../public/resources/tree-aj-bert-v1/NOTICE.txt) · [分析器授權條款](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) · [BERT 授權條款](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt)

## 樹的佈局與編輯 {#tree-layout-and-editing}

調整同層節點順序和更換父節點的操作參考了 [Hierplane](https://github.com/allenai/hierplane) (Apache-2.0)。樹狀圖的配置採用 Michael Wong 的 [JavaScript 實作](https://github.com/stetrevor/non-layered-tidy-tree-layout)，原演算法來自 A.J. van der Ploeg 的[公眾領域 Java 實作](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8)。[移植程式碼授權](../../../public/licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE)

## 構建 UDPipe {#building-udpipe}

[UDPipe 引擎](https://github.com/ufal/udpipe/tree/v1.3.1) 以及取自 [udpipe-wasm](https://github.com/exp-ouroborous/udpipe-wasm/tree/d4cc8b12b2f591c860e74b2e925ebd82dca872b6) 的[Embind 橋接程式碼](../../../public/tree-parser/binding.cpp)均依 [Mozilla Public License](../../../public/tree-parser/LICENSE-engine.txt) 授權。工作執行緒以 ES 模組載入引擎，並停用動態程式碼求值。

在專案根目錄執行[編譯指令碼](../../../scripts/build-udpipe.mjs)，傳入解壓縮後的原始碼目錄。指令碼會顯示存放兩個檔案的暫存目錄路徑。[模型與署名資訊](../../../public/resources/tree-parser-v1/README.md)另行提供。

```sh
node scripts/build-udpipe.mjs /path/to/udpipe
```
