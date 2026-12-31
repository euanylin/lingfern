---
title: "Hol-CCG による英語の CCG 導出"
description: "英語の CCG 導出でカテゴリと結合の仕方を確認し、モデルの出典を参照できます。"
---

Hol-CCG は端末上で英語の文にカテゴリを割り当て、導出の候補を示します。各単語のカテゴリと隣接する構成素の結合を確認してから結果を使ってください。

RoBERTa、スパンとカテゴリの分類器、循環相関、CKY 探索を使用します。大きなエンコーダ行列はチャネルごとに倍率を持つ符号付き 8 ビット値です。CCGbank の例文、Boxer のコード、C&C エンジン、C&C の非営利利用限定リソースは含まれません。

- Ryosuke Yamaki, Tadahiro Taniguchi & Daichi Mochihashi · [Hol-CCG RoBERTa-base](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4) · [ソースコード](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26) · [MIT](../../../public/licenses/hol-ccg/LICENSE)
- © 2001–2026 NLTK Project, Edward Loper, Michael Heilman & Tom Aarsen · [NLTK Treebank (Apache-2.0)](../../../public/licenses/nltk-treebank/LICENSE.txt)
- [Hugging Face Tokenizers.js](https://github.com/huggingface/tokenizers.js) · [Apache-2.0](../../../public/licenses/tokenizers@0.2.0/LICENSE)
- [ONNX Runtime Web](https://registry.npmjs.org/onnxruntime-web/1.31.1) · [MIT](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) · [権利表記](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt)
