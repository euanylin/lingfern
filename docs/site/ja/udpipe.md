---
title: "UDPipe による英語の品詞付与と依存構造解析"
description: "英語 UD モデルのバージョンと学習資料、ファイルの検証方法、モデルと実行環境に適用されるライセンスを掲載しています。"
---

`english.udpipe` は未変更の BNOSAC 英語 UD 2.1 モデル `english-ud-2.1-20180111.udpipe` で、[bnosac/udpipe.models.ud](https://github.com/bnosac/udpipe.models.ud/tree/1fe8235746b37af642c906c2fb6080cf65013306) から取得。そのモデル固有のライセンスは [CC BY-SA 4.0](../../../public/resources/tree-parser-v1/LICENSE-model.txt) です。 SHA-256: `20432a6f87b1f258927207b8fbd2dc21ebff9722b381b7a36cef34c8c9a380dc`.

このトレーニングでは、[Universal Dependencies English](https://github.com/UniversalDependencies/UD_English-EWT)のアノテーションを使用しています（CC BY-SA 4.0）。また、[fastText Wikipediaの単語ベクトル](https://fasttext.cc/docs/en/pretrained-vectors.html)も使用されています（CC BY-SA 3.0）。詳細については、[元のトレーニング方法](https://github.com/bnosac/udpipe.models.ud/blob/1fe8235746b37af642c906c2fb6080cf65013306/src/english/train.R)をご覧ください。

付属のWebAssembly実行ファイルは [UDPipe v1.3.1](https://github.com/ufal/udpipe/tree/v1.3.1)、[MPL-2.0](../../../public/resources/tree-parser-v1/LICENSE-engine.txt)。[対応するソースコードとビルド](../../../public/tree-parser/README.md)。
