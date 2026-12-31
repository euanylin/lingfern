# Lingfern tree editor and English parsers

For English dependency trees, automatic selection tries [Stanza dependency](../resources/tree-dependency-v1/README.md) first, then UDPipe. Keep UDPipe installed for both Stanza models and AJ-BERT. For CCG derivations, the editor uses [Hol-CCG](../resources/tree-hol-ccg-v1/README.md). Built-in rules work without downloads.

## AJ-BERT

For English constituency trees, automatic selection prefers [AJ-BERT](../resources/tree-aj-bert-v1/README.md) on compatible devices when both AJ-BERT and UDPipe are ready. Otherwise the editor checks [Stanza constituency](../resources/tree-stanza-v1/README.md), then [Charniak](../resources/tree-constituency-v1/README.md). If AJ-BERT fails after selection, the editor skips Stanza for that attempt and tries Charniak if available. Selecting another parser leaves the current tree intact.

The parser uses [Kaiyu Yang and Jia Deng’s attach-juxtapose model](https://github.com/princeton-vl/attach-juxtapose-parser) and [Google’s BERT encoder](https://huggingface.co/google-bert/bert-large-uncased) for local CPU inference. [Model notices](../resources/tree-aj-bert-v1/NOTICE.txt) · [Parser licence](../resources/tree-aj-bert-v1/LICENSE-aj.txt) · [BERT licence](../resources/tree-aj-bert-v1/LICENSE-bert.txt)

## Tree layout and editing

The editor takes its approach to reordering siblings and changing a node’s parent from [Hierplane](https://github.com/allenai/hierplane) (Apache-2.0). The layout adapts Michael Wong’s [JavaScript port](https://github.com/stetrevor/non-layered-tidy-tree-layout) of A.J. van der Ploeg’s [public-domain Java algorithm](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8). [Port licence](../licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE)

## Building UDPipe

The [UDPipe engine](https://github.com/ufal/udpipe/tree/v1.3.1) and the [Embind bridge](binding.cpp) from [udpipe-wasm](https://github.com/exp-ouroborous/udpipe-wasm/tree/d4cc8b12b2f591c860e74b2e925ebd82dca872b6) are available under the [Mozilla Public License](LICENSE-engine.txt). The Worker loads an ES module with dynamic code evaluation disabled.

Run the [build script](../../scripts/build-udpipe.mjs) from the project root with the path to the extracted source. It prints a temporary directory containing both outputs. The [model and its attribution](../resources/tree-parser-v1/README.md) is separate.

```sh
node scripts/build-udpipe.mjs /path/to/udpipe
```
