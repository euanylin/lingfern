---
title: "本機英語句法分析器與模型需求"
description: "依成分樹、依存樹與 CCG 推導比較適用的分析器，列出所需資源、自動選擇順序與模型無法使用時的替代方式。"
---

英文依存編輯器可以單獨使用 UDPipe，或與 [Stanza 依存包](../../../public/resources/tree-dependency-v1/README.md) 一起使用。[Stanza 成分包](../../../public/resources/tree-stanza-v1/README.md) 以及 AJ-BERT 分析器也使用 UDPipe。在切換使用時，請保持共享包的安裝。內建規則在不下載模型的情況下仍可使用。

## AJ-BERT {#aj-bert}

在相容裝置上，自動選擇會優先為英語成分樹提供完整的AJ-BERT安裝。若要使用其他分析器，請在編輯器中進行選擇。更改此設定不會影響您現有的樹結構。早期安裝說明在[原始包記錄](../../../public/resources/tree-aj-bert-v1/README.md)中描述了打包時使用的手動選擇方法。

該解析器採用了[Kaiyu Yang和Jia Deng提出的並置模型](https://github.com/princeton-vl/attach-juxtapose-parser)以及Google的[BERT編碼器](https://huggingface.co/google-bert/bert-large-uncased)來進行本地CPU上的推理操作。[轉換說明](../../../public/resources/tree-aj-bert-v1/NOTICE.txt) · [解析器許可證](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) · [BERT許可證](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt)

## 樹的佈局與編輯 {#tree-layout-and-editing}

樹編輯器遵循 [Hierplane](https://github.com/allenai/hierplane) (Apache-2.0) 的規範，用於兄弟節點的重新排序以及改變節點的父節點。佈區域性分參考了 Michael Wong 的 [JavaScript 實現](https://github.com/stetrevor/non-layered-tidy-tree-layout)，該實現基於 A.J. van der Ploeg 的 [公共領域 Java 演算法](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8)。[埠許可](../../../public/licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE)

## 構建 UDPipe {#building-udpipe}

UDPipe 1.3.1 和 Embind 橋接元件遵循 [Mozilla 公共許可證 2.0](../../../public/tree-parser/LICENSE-engine.txt)。完整引擎原始碼請從 [UFAL UDPipe v1.3.1](https://github.com/ufal/udpipe/tree/v1.3.1) 獲取。所包含的繫結與 [udpipe-wasm](https://github.com/exp-ouroborous/udpipe-wasm/tree/d4cc8b12b2f591c860e74b2e925ebd82dca872b6) 保持一致。 Lingfern 為專用的 Worker 編譯了一個 ES 模組，並禁用了動態 JavaScript 執行。

在包含提取的 `udpipe-1.3.1` 原始碼和 [binding.cpp](../../../public/tree-parser/binding.cpp) 的目錄中使用 Emscripten 6.0.1,：

```sh
make -C udpipe-1.3.1/src_lib_only udpipe.cpp
em++ -Oz -std=c++17 udpipe-1.3.1/src_lib_only/udpipe.cpp binding.cpp -Iudpipe-1.3.1/src_lib_only --bind \
  -s MODULARIZE=1 -s EXPORT_ES6=1 -s EXPORT_NAME=createUDPipe -s ENVIRONMENT=worker \
  -s ALLOW_MEMORY_GROWTH=1 -s MAXIMUM_MEMORY=268435456 -s FORCE_FILESYSTEM=1 -s INVOKE_RUN=0 \
  -s DYNAMIC_EXECUTION=0 -s 'EXPORTED_RUNTIME_METHODS=["FS"]' -o udpipe.js
```

將兩個輸出安裝為 `tree-parser/udpipe-v1.js` 和 `resources/tree-parser-v1/udpipe.wasm`。[模型及其歸屬資訊](../../../public/resources/tree-parser-v1/README.md) 分別提供。
