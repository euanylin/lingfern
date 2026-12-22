# Lingfern tree editor and English parsers

The English dependency editor can use UDPipe on its own or with the [Stanza dependency package](../resources/tree-dependency-v1/README.md). The [Stanza constituency package](../resources/tree-stanza-v1/README.md) and the desktop AJ-BERT parser also use UDPipe. Keep the shared package installed when switching between them. Built-in rules remain available without the model downloads.

## AJ-BERT

On supported desktops, automatic selection gives a complete AJ-BERT installation first priority for English constituency trees. To use another parser, select it in the editor. Changing this setting keeps your existing tree. Earlier installation instructions in the [original pack record](../resources/tree-aj-bert-v1/README.md) describe the manual selection used when the pack was prepared.

The parser adapts [Kaiyu Yang and Jia Deng’s attach-juxtapose model](https://github.com/princeton-vl/attach-juxtapose-parser) and Google’s [BERT encoder](https://huggingface.co/google-bert/bert-large-uncased) for local CPU inference. [Conversion notes](../resources/tree-aj-bert-v1/NOTICE.txt) · [Parser licence](../resources/tree-aj-bert-v1/LICENSE-aj.txt) · [BERT licence](../resources/tree-aj-bert-v1/LICENSE-bert.txt)

## Tree layout and editing

The tree editor follows [Hierplane](https://github.com/allenai/hierplane) (Apache-2.0) for sibling reordering and changing a node’s parent. The layout adapts Michael Wong’s [JavaScript port](https://github.com/stetrevor/non-layered-tidy-tree-layout) of A.J. van der Ploeg’s [public-domain Java algorithm](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8). [Port licence](../licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE)

## Building UDPipe

UDPipe 1.3.1 and the Embind bridge are distributed under the [Mozilla Public License 2.0](LICENSE-engine.txt). Obtain the full engine source from [UFAL UDPipe v1.3.1](https://github.com/ufal/udpipe/tree/v1.3.1). The included binding is unchanged from [udpipe-wasm](https://github.com/exp-ouroborous/udpipe-wasm/tree/d4cc8b12b2f591c860e74b2e925ebd82dca872b6). Lingfern compiles an ES module for a dedicated Worker and disables dynamic JavaScript evaluation.

Using Emscripten 6.0.1, in a directory containing the extracted `udpipe-1.3.1` source and [binding.cpp](binding.cpp):

```sh
make -C udpipe-1.3.1/src_lib_only udpipe.cpp
em++ -Oz -std=c++17 udpipe-1.3.1/src_lib_only/udpipe.cpp binding.cpp -Iudpipe-1.3.1/src_lib_only --bind \
  -s MODULARIZE=1 -s EXPORT_ES6=1 -s EXPORT_NAME=createUDPipe -s ENVIRONMENT=worker \
  -s ALLOW_MEMORY_GROWTH=1 -s MAXIMUM_MEMORY=268435456 -s FORCE_FILESYSTEM=1 -s INVOKE_RUN=0 \
  -s DYNAMIC_EXECUTION=0 -s 'EXPORTED_RUNTIME_METHODS=["FS"]' -o udpipe.js
```

Install the two outputs as `tree-parser/udpipe-v1.js` and `resources/tree-parser-v1/udpipe.wasm`. The [model and its attribution](../resources/tree-parser-v1/README.md) are distributed separately.
