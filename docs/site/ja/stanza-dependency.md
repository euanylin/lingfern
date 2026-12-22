---
title: "Stanza による英語の係り受け解析"
description: "英語の依存構造解析モデルと学習データの出典、ライセンスを確認します。"
---

このオプションパッケージは、Stanford NLPの英語チェックポイント([Stanford NLP's English checkpoints](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models))を使用しています。Stanzaリソースv1.15.0から取得しています。[モデルリポジトリ](https://huggingface.co/stanfordnlp/stanza-en)ではApache-2.0が宣言されています。 [Stanzaの注意事項](../../../public/licenses/stanza/LICENSE) · [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0) · [ONNX Runtime Web 1.31.1](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE)

LingfernはEWTの文字なしLMタグガーおよびグラフパーサーをONNXに変換し、選択されたパラメータを量子化し、両セッション間に行量子化されたCoNLL 2017 英語ベクトルテーブルを共有する。別途[UDPipeパッケージ](../../../public/resources/tree-parser-v1/README.md)はトークン境界および品詞を提供する。ローカルのWorkerがアタッチメントをスコアリングし、編集者が元の文と比較して検証する前に単一ルートの依存木を選択する。リモートインフェレンスは不要。

## 単語ベクトルと非営利利用 {#word-vectors-and-noncommercial-use}

Filip Ginter, Jan Hajič, Juhani Luotolahti, Milan Straka および Daniel Zeman (2017), [CoNLL 2017 Shared Task – Automatically Annotated Raw Texts and Word Embeddings](https://hdl.handle.net/11234/1-1989), LINDAT/CLARIN。[オリジナルレコード](https://lindat.mff.cuni.cz/repository/xmlui/handle/11234/1-1989) では、埋め込みを [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) と指定している。

英語のサブセットは [Stanzaの事前学習リソース](https://stanfordnlp.github.io/stanza/word_vectors.html) から取得されています。Lingfernでは、語彙と100次元の行をメタデータとして保存し、各行に対して符号化された8ビットベクトルと行ごとのスケールを用います。適応された埋め込みベクトルは、CC BY-NC-SA 4.0 に基づいています。著作権表示を維持し、改変を記載し、非営利目的での使用に限定し、同等の条件で改変版を共有します。オプションのStanzaの構文パックもCoNLL 2017 英語ベクトルを使用しています。
