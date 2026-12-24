---
title: "英語の句構造解析モデル AJ-BERT"
description: "ブラウザーが AJ-BERT を優先する条件、モデルの出典と変換手順、端末での動作確認方法と制約を説明します。"
---

このモデルはローカルCPU Workerで実行されます。自動選択機能により、AJ-BERTおよびUDPipeが準備されている場合、対応端末で最初に英語の構文木を試行します。別のパーサーを選択しても、インストール済みのリソースおよび既に作成された図は保持されます。[パーサー選択](../../../public/tree-parser/README.md#aj-bert)

## 出典と変更点 {#sources-and-changes}

- Kaiyu Yang & Jia Deng, [Strongly Incremental Constituency Parsing with Graph Neural Networks](https://github.com/princeton-vl/attach-juxtapose-parser). [PTB BERT · チェックポイント](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) · BSD-2-Clause. [ソースコード](https://github.com/princeton-vl/attach-juxtapose-parser/blob/main/LICENSE) · 同じライセンス. パッケージに[copyright、条件および免責事項](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt)および[通知](../../../public/resources/tree-aj-bert-v1/NOTICE.txt)を含める。
- [BERT-large-uncased vocabulary](https://huggingface.co/google-bert/bert-large-uncased)は変更されていません。文脈モデルはファインチューニングされたチェックポイントに埋め込まれています。[Apache License 2.0](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt)を参照してください。
- Lingfernはすべての24コンテクストレイヤーおよび語埋め込みテーブルを3ビットインデックスに変換し、行スケーリングを適用しました。タスクマトリクスおよび位置埋め込みは4ビットインデックスを使用します。バイアスおよびレイヤーノーマライゼーションは浮動小数点値を保持します。変換では使用されていないプーラーとトレーニングステートは省略される。オフラインカーライゼーションでは生成された文句のみを使用する。量子化手法は[GPTQ](https://arxiv.org/abs/2210.17323)を参考にしている。
- ブラウザ実装では、NLTKに従った[Treebankトークン化](../../../public/tree-parser/hol-ccg-tokenizer-v1.js)、ローカルなWordPieceエンコーダ、WebAssembly SIMD、greedyなattach/juxtapose決定、およびキャッシュされたグラフ投影を使用しています。表示されるPOSタグについては、[別途インストールされたUDPipeモデルとランタイム](../../../public/resources/tree-parser-v1/README.md)を使用しています。 [Charniakパック](../../../public/resources/tree-constituency-v1/README.md)はフィールドとしてオプションです。これらのパックは自らの用語を保持します。

## 整合性と制約 {#integrity-and-limitations}

ソースチェックポイントSHA-256は`c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016`です。語彙のSHA-256は`07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3`です。パッケージパラメータは SHA-256 `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84` で 148,788,404 バイトです。ランタイムカタログは個々のファイルを検証します。バージョン付きローダーはインストールされたキャッシュから9つのシェードを消費します。検証失敗、不適切なプラットフォーム、またはリソースエラーの場合はローカルのフォールバックが許可されます。インストールが成功したからといって、推論に十分なメモリが確保されているとは限らない。

このモデルにはPenn Treebankデータや評価文節は含まれていません。[LDCコーパア](https://www.ldc.upenn.edu/data-management/using/licensing)の用語はチェックポイントライセンスとは別に適用されます。モデルカードはすべてのトレーニングデータ契約の歴史を確立することはできません。
