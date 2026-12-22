---
title: "Lingfern の構造木エディターと英語解析器"
description: "端末で動く英語構文解析器を比較し、必要なリソースと自動選択の順序を確認します。"
---

英語の依存解析エディタは、UDPipeを独自に使用するか、[Stanza 依存パッケージ](../../../public/resources/tree-dependency-v1/README.md)とともに使用できます。[Stanza の構文パッケージ](../../../public/resources/tree-stanza-v1/README.md) およびデスクトップ AJ-BERT パーサーも UDPipe を使用しています。これらの間で切り替える際は、共有パッケージを常にインストールしておいてください。モデルのダウンロードなしで、組み込みルールは利用可能である。

## AJ-BERT {#aj-bert}

サポートされているデスクトップでは、自動選択により、英語の構文木に対してAJ-BERTインストールが最初に優先されます。別のパーサーを使用する場合は、編集画面で選択してください。この設定を変更しても、既に作成された木は保持されます。以前のインストール手順（[オリジナルパック記録](../../../public/resources/tree-aj-bert-v1/README.md)では、パックの準備時に使用された手動選択について説明しています。

このパーサーは、[Kaiyu YangとJia Dengが開発した「attach-juxtaposeモデル」](https://github.com/princeton-vl/attach-juxtapose-parser)や、Googleが開発した[BERTエンコーダー](https://huggingface.co/google-bert/bert-large-uncased)を利用して、ローカルCPU上で推論を行います。[変換に関する注意事項](../../../public/resources/tree-aj-bert-v1/NOTICE.txt) · [パーサーのライセンス](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) · [BERTのライセンス](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt)

## ツリーの配置と編集 {#tree-layout-and-editing}

ツリー編集機能は、兄弟ノードの順序変更およびノードの親を変更するため、[Hierplane](https://github.com/allenai/hierplane) (Apache-2.0) を採用しています。レイアウトは、A.J. van der Ploegの[パブリックドメインのJavaアルゴリズム](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8)の[JavaScript版](https://github.com/stetrevor/non-layered-tidy-tree-layout)を基に、マイケル・ウォンの実装を採用しています。[ポートライセンス](../../../public/licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE)

## UDPipe のビルド {#building-udpipe}

UDPipe 1.3.1 および Embind ブリッジは、[Mozilla Public License 2.0](../../../public/tree-parser/LICENSE-engine.txt) の下で配布されています。完全なエンジンソースは [UFAL UDPipe v1.3.1](https://github.com/ufal/udpipe/tree/v1.3.1) から取得可能です。含まれるバインディングは [udpipe-wasm](https://github.com/exp-ouroborous/udpipe-wasm/tree/d4cc8b12b2f591c860e74b2e925ebd82dca872b6) と同一です。 Lingfern は専用の Worker 用に ES モジュールをコンパイルし、動的 JavaScript の評価を無効にします。

抽出された `udpipe-1.3.1` ソースおよび [binding.cpp](../../../public/tree-parser/binding.cpp) を含むディレクトリで Emscripten 6.0.1, を使用する。

```sh
make -C udpipe-1.3.1/src_lib_only udpipe.cpp
em++ -Oz -std=c++17 udpipe-1.3.1/src_lib_only/udpipe.cpp binding.cpp -Iudpipe-1.3.1/src_lib_only --bind \
  -s MODULARIZE=1 -s EXPORT_ES6=1 -s EXPORT_NAME=createUDPipe -s ENVIRONMENT=worker \
  -s ALLOW_MEMORY_GROWTH=1 -s MAXIMUM_MEMORY=268435456 -s FORCE_FILESYSTEM=1 -s INVOKE_RUN=0 \
  -s DYNAMIC_EXECUTION=0 -s 'EXPORTED_RUNTIME_METHODS=["FS"]' -o udpipe.js
```

2つの出力を、`tree-parser/udpipe-v1.js`と`resources/tree-parser-v1/udpipe.wasm`としてインストールしてください。[モデルとその割り当て](../../../public/resources/tree-parser-v1/README.md)は、別々に配布されます。
