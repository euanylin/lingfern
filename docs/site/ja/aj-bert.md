---
title: "英語の句構造解析モデル AJ-BERT"
description: "AJ-BERT に必要なリソースと、端末のメモリが不足した場合の動作を確認できます。"
---

対応するスマートフォン、タブレット、パソコンに AJ-BERT と [UDPipe](../../../public/resources/tree-parser-v1/README.md) をインストールすると、自動選択では英語の句構造解析にまず AJ-BERT を使います。表示される品詞タグは UDPipe が提供します。予備として [Charniak](../../../public/resources/tree-constituency-v1/README.md) も利用できます。解析器を切り替えても現在の木は変わりません。 [解析器の選択](../../../public/tree-parser/README.md#aj-bert)

## モデルと出典 {#sources-and-changes}

端末の CPU 上で Treebank と WordPiece によるトークン化、WebAssembly SIMD、付加・並置アルゴリズムを使用します。24 層の文脈表現と単語埋め込みには 3 ビット、タスク行列と位置埋め込みには 4 ビットのインデックスを使います。バイアスと層正規化のパラメータは浮動小数点値です。

- Kaiyu Yang & Jia Deng · [Strongly Incremental Constituency Parsing with Graph Neural Networks](https://github.com/princeton-vl/attach-juxtapose-parser)
- [PTB BERT](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) · [ソースコード](https://github.com/princeton-vl/attach-juxtapose-parser/blob/main/LICENSE) · [BSD-2-Clause](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) · [権利表記](../../../public/resources/tree-aj-bert-v1/NOTICE.txt)
- [BERT-large-uncased](https://huggingface.co/google-bert/bert-large-uncased) · [Apache-2.0](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt) · [GPTQ](https://arxiv.org/abs/2210.17323) · [Treebank](../../../public/tree-parser/hol-ccg-tokenizer-v1.js)

## ファイルの検証と制約 {#integrity-and-limitations}

ブラウザは 9 個のパラメータファイルを個別に検証します。保存容量は 148,788,404 バイトで、推論にはさらにメモリが必要な場合があります。検証に失敗した場合や端末で実行できない場合は、ほかのローカル解析器を利用できます。

- 元のチェックポイント · SHA-256 `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016`
- 語彙表 · SHA-256 `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3`
- パラメータ一式 · SHA-256 `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`

著作権表示、利用条件、免責事項はパッケージと一緒に保管してください。Penn Treebank のデータや評価用の例文は含まれません。[LDC](https://www.ldc.upenn.edu/data-management/using/licensing) のコーパスには別途利用条件が適用されます。
