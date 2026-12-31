---
title: "端末で動作する英語構文解析器の比較"
description: "句構造、依存構造、CCG の導出に対応する解析器について、必要なデータ、自動選択の順序、代替手段を整理します。"
---

自動選択では、英語の依存構造木にまず [Stanza 依存構造モデル](../../../public/resources/tree-dependency-v1/README.md)、次に UDPipe を使います。Stanza の両モデルと AJ-BERT はいずれも UDPipe を必要とするため、切り替え時にも残しておいてください。CCG の導出には [Hol-CCG](../../../public/resources/tree-hol-ccg-v1/README.md) を使います。モデルをダウンロードしなくても組み込み規則を使えます。

## AJ-BERT {#aj-bert}

英語の句構造木の自動選択では、対応端末で [AJ-BERT](../../../public/resources/tree-aj-bert-v1/README.md) と UDPipe が両方使えるときは AJ-BERT を選びます。それ以外の場合は [Stanza 句構造モデル](../../../public/resources/tree-stanza-v1/README.md)、[Charniak](../../../public/resources/tree-constituency-v1/README.md) の順に利用できるモデルを探します。AJ-BERT を選んで解析に失敗した場合、その回は Stanza を飛ばし、利用できれば Charniak を試し、最後に内蔵ルールを使います。解析器を切り替えても現在の木は維持されます。

解析器は [Kaiyu Yang と Jia Deng の attach-juxtapose モデル](https://github.com/princeton-vl/attach-juxtapose-parser)と [Google の BERT エンコーダー](https://huggingface.co/google-bert/bert-large-uncased)を使い、端末の CPU で推論します。[モデルに関する表示](../../../public/resources/tree-aj-bert-v1/NOTICE.txt) · [解析器のライセンス](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) · [BERT のライセンス](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt)

## ツリーの配置と編集 {#tree-layout-and-editing}

兄弟ノードの並べ替えと親ノードの変更は [Hierplane](https://github.com/allenai/hierplane) (Apache-2.0) を参考にしています。木の配置には、A.J. van der Ploeg の[パブリックドメインの Java アルゴリズム](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8)を Michael Wong が移植した [JavaScript 版](https://github.com/stetrevor/non-layered-tidy-tree-layout) を使います。[移植版のライセンス](../../../public/licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE)

## UDPipe のビルド {#building-udpipe}

[UDPipe エンジン](https://github.com/ufal/udpipe/tree/v1.3.1) と [udpipe-wasm](https://github.com/exp-ouroborous/udpipe-wasm/tree/d4cc8b12b2f591c860e74b2e925ebd82dca872b6) の[Embind ブリッジ](../../../public/tree-parser/binding.cpp)には [Mozilla Public License](../../../public/tree-parser/LICENSE-engine.txt) が適用されます。Worker は動的なコード評価を無効にした ES モジュールを読み込みます。

プロジェクトのルートで、展開したソースのパスを指定して[ビルドスクリプト](../../../scripts/build-udpipe.mjs)を実行します。出力ファイルが 2 つ入った一時ディレクトリのパスが表示されます。[モデルと帰属情報](../../../public/resources/tree-parser-v1/README.md)は別に提供されます。

```sh
node scripts/build-udpipe.mjs /path/to/udpipe
```
