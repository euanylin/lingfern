---
title: "Stanza 英語成分分析模型與執行環境"
description: "列出成分分析所需的 PTB3 模型、字元語言模型與詞向量，說明瀏覽器版本的轉換過程及所需的 UDPipe 套件。"
---

這款選用的瀏覽器分析器採用 Stanford NLP 在修訂版英語 PTB3 上訓練的模型，搭配兩個 1billion 字元層級的語言模型。CoNLL17 詞向量依模型設定保留 250,000 個詞條。[Stanford 模型儲存庫](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models)標示的授權條款為 Apache-2.0，詳見 [Stanza 授權條款](../../../public/licenses/stanza/LICENSE)。

Lingfern 將神經網路運算轉換為 ONNX 格式，並將部分權重量化為帶正負號的 8 位元整數。瀏覽器版本保留了 Stanza 中序貪婪分析演算法對狀態轉移的限制。另行安裝的 UDPipe 套件負責斷詞與 Penn Treebank 詞性標註。分析器本身不輸出移位關係或語跡。編輯器會核對原句中的詞是否完整保留。如果規則產生的樹包含移位，編輯器就保留這棵樹。

模型透過 [ONNX Runtime Web 1.31.1](https://registry.npmjs.org/onnxruntime-web/1.31.1) 的 WebAssembly 版本在本機 CPU 上執行。另見 [MIT 授權條款](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE)和[第三方聲明](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt)。
