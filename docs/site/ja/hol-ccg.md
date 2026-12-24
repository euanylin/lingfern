---
title: "Hol-CCG による英語の CCG 導出"
description: "導出に使う RoBERTa モデルと範疇分類器の出典、ブラウザーでの実装、各コンポーネントの著作者を確認できます。"
---

ブラウザーの追加エンジンで使うチェックポイント · [Hol-CCG RoBERTa-base](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4) · Ryosuke Yamaki, Tadahiro Taniguchi & Daichi Mochihashi · MIT. [ソースコード · MIT NOTICE](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26) · [ライセンス](../../../public/licenses/hol-ccg/LICENSE).

Lingfern はエンコーダおよびスパン/カテゴリ分類器を ONNX にエクスポートし、大きなエンコーダ行列に対してチャネルごとの符号付き 8-ビットストレージを使用する。ブラウザーポートでは、チェックポイントから抽出されたカテゴリおよび文法統計を用いて円周相関およびCKYを実装する。このパッケージには CCGbank の文節、Boxer コード、C&C グラマーディエンジン、または非商用 C&C リソースは含まれていません。すべての生成されたカテゴリおよび導出は、レビューのための提案です。

単語分割はNLTKのTreebankトークナイザー（Copyright 2001–2026 NLTKプロジェクト、Edward Loper、Michael HeilmanおよびTom Aarsen）を採用しています。[NLTK Apache-2.0ライセンス](../../../public/licenses/nltk-treebank/LICENSE.txt)。RoBERTaのサブワードトークナイゼーションはHugging Faceの[Tokenizers.js 0.2.0](https://github.com/huggingface/tokenizers.js)を使用しています。[Apache-2.0ライセンス](../../../public/licenses/tokenizers@0.2.0/LICENSE)。 CPUのWebAssembly推論では[ONNX Runtime Web 1.31.1](https://registry.npmjs.org/onnxruntime-web/1.31.1)、[MITライセンス](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE)および[第三者の通知](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt)を使用します。
