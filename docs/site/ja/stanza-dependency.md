---
title: "Stanza の英語依存構造解析と学習データ"
description: "EWT のタグ付け器、依存構造解析器、共有単語ベクトルの出典をたどり、UDPipe の役割と各データの利用条件を確認します。"
---

この追加パッケージでは、Stanza v1.15.0 に収録された [Stanford NLP の英語モデルのチェックポイント](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models)を使います。[モデルのリポジトリ](https://huggingface.co/stanfordnlp/stanza-en)には Apache-2.0 と明記されています。[Stanza の告知事項](../../../public/licenses/stanza/LICENSE)、[Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0)、[ONNX Runtime Web 1.31.1](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) も参照してください。

Lingfern は、文字単位の言語モデルを使わない EWT のタグ付け器とグラフベースの依存構造解析器を ONNX 形式に変換し、一部のパラメータを量子化します。両者は、行ごとに量子化した CoNLL 2017 の英語単語ベクトル表を共有します。別途インストールする [UDPipe パッケージ](../../../public/resources/tree-parser-v1/README.md)がトークンの境界と原形を提供します。ブラウザ内の Web Worker が係り受けの候補を採点して根が一つの依存構造木を選び、エディターが原文と照合します。外部サーバーでの推論は不要です。

## 単語ベクトルと非営利利用 {#word-vectors-and-noncommercial-use}

Filip Ginter, Jan Hajič, Juhani Luotolahti, Milan Straka, Daniel Zeman (2017). [CoNLL 2017 Shared Task – Automatically Annotated Raw Texts and Word Embeddings](https://hdl.handle.net/11234/1-1989). LINDAT/CLARIN. [原資料の記録](https://lindat.mff.cuni.cz/repository/xmlui/handle/11234/1-1989)によると、単語ベクトルのライセンスは [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) です。

英語の単語ベクトルは [Stanza の事前学習用リソース](https://stanfordnlp.github.io/stanza/word_vectors.html)から取得しています。Lingfern は語彙表をメタデータとして保存し、100 次元の各ベクトルを符号付き 8 ビット整数と行ごとのスケール係数で表します。加工後も CC BY-NC-SA 4.0 が適用されます。出典と変更点を明記し、非営利目的でのみ利用してください。改変版を共有する場合も同じ条件が適用されます。Stanza の句構造解析用追加パッケージも CoNLL 2017 の英語単語ベクトルを使います。
