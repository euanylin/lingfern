---
title: "Stanza 英語成分分析器"
description: "瞭解成分句法模型，以及在本機執行它需要哪些檔案。"
---

可選的瀏覽器引擎使用了Stanford NLP的英文PTB3修訂版字元語言模型（包含10億字元模型），以及該檢查點的ConLL17詞向量，數量限制為配置的250,000個條目。[Stanford模型倉庫](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models)宣告使用Apache-2.0許可。[Stanza許可](../../../public/licenses/stanza/LICENSE)。

Lingfern 的埠將神經網路操作轉換為 ONNX，並對選定的權重進行量化，儲存為有符號 8 位。瀏覽器保留了 Stanza 的按順序貪婪轉移約束。單獨安裝的 UDPipe 包提供詞語和 Penn Treebank 詞性標註。分析器不輸出移動連結或軌跡。編輯器驗證詞語的保留情況，並在規則樹中存在移動時保留原有規則樹。

模型使用 CPU WebAssembly 版本的 [ONNX Runtime Web 1.31.1](https://registry.npmjs.org/onnxruntime-web/1.31.1)。[MIT 許可](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) 和 [第三方通知](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt)。
