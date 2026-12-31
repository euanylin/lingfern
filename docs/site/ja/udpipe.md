---
title: "UDPipe による英語の品詞付与と依存構造解析"
description: "英語モデルを使う解析器と、モデルと実行環境それぞれのライセンスを確認できます。"
---

UDPipe は単語の分割、見出し語の特定、品詞タグ付けを行い、単独で英語の依存構造木も生成できます。AJ-BERT または 2 種類の Stanza 解析器を使う場合は、UDPipe を残してください。

`english.udpipe` は BNOSAC の英語モデルをそのまま収めたファイルです。モデルと WebAssembly エンジンには個別のライセンスがあります。以下のハッシュ値はモデルファイルのものです。

- [BNOSAC](https://github.com/bnosac/udpipe.models.ud/tree/1fe8235746b37af642c906c2fb6080cf65013306) · [CC BY-SA 4.0](../../../public/resources/tree-parser-v1/LICENSE-model.txt) · [train.R](https://github.com/bnosac/udpipe.models.ud/blob/1fe8235746b37af642c906c2fb6080cf65013306/src/english/train.R)
- [Universal Dependencies English](https://github.com/UniversalDependencies/UD_English-EWT) (CC BY-SA 4.0) · [fastText Wikipedia](https://fasttext.cc/docs/en/pretrained-vectors.html) (CC BY-SA 3.0)
- [UDPipe](https://github.com/ufal/udpipe/tree/v1.3.1) · [MPL-2.0](../../../public/resources/tree-parser-v1/LICENSE-engine.txt) · [解析器の選択](../../../public/tree-parser/README.md)

SHA-256 `20432a6f87b1f258927207b8fbd2dc21ebff9722b381b7a36cef34c8c9a380dc`
