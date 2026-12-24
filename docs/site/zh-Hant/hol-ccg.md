---
title: "Hol-CCG 英語句法推導模型"
description: "介紹英語組合範疇文法推導所用的 RoBERTa 模型、類別預測和瀏覽器實作，並列出各元件的出處與作者。"
---

這款選用的瀏覽器分析器採用 Ryosuke Yamaki、Tadahiro Taniguchi 和 Daichi Mochihashi 發布的 [Hol-CCG RoBERTa-base 模型](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4)。模型標示採用 MIT 授權。另見[上游程式碼與 MIT 聲明](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26)和[授權條款全文](../../../public/licenses/hol-ccg/LICENSE)。

Lingfern 將編碼器、片段分類器和範疇分類器匯出為 ONNX 格式。編碼器中的大型矩陣依通道量化為帶正負號的 8 位元整數。瀏覽器版本實作了循環相關運算和 CKY 演算法，使用從模型中擷取的範疇和語法統計資料。套件不含 CCGbank 的句子、Boxer 程式碼、C&C 語法引擎或限於非商業用途的 C&C 資源。產生的範疇和推導結果都須人工核對。

斷詞功能改編自 NLTK 的 Treebank 斷詞器，著作權歸 NLTK Project、Edward Loper、Michael Heilman 和 Tom Aarsen 所有（2001–2026），詳見 [NLTK 的 Apache-2.0 授權條款](../../../public/licenses/nltk-treebank/LICENSE.txt)。RoBERTa 使用 Hugging Face 的 [Tokenizers.js 0.2.0](https://github.com/huggingface/tokenizers.js) 切分子詞，採用 [Apache-2.0 授權條款](../../../public/licenses/tokenizers@0.2.0/LICENSE)。瀏覽器透過 [ONNX Runtime Web 1.31.1](https://registry.npmjs.org/onnxruntime-web/1.31.1) 的 WebAssembly 版本在 CPU 上執行推論，另見 [MIT 授權條款](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE)和[第三方聲明](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt)。
