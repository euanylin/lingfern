---
title: "Lingfern 结构树编辑器与英语分析器"
description: "比较本地英语句法分析器，了解各自需要哪些资源，以及自动选择时的尝试顺序。"
---

英文依存编辑器可以单独使用 UDPipe，或与 [Stanza 依存包](../../../public/resources/tree-dependency-v1/README.md) 一起使用。[Stanza 成分包](../../../public/resources/tree-stanza-v1/README.md) 以及桌面 AJ-BERT 分析器也使用 UDPipe。在切换使用时，请保持共享包的安装。内置规则在不下载模型的情况下仍可使用。

## AJ-BERT {#aj-bert}

在支持的桌面设备上，若已安装 AJ-BERT 和 UDPipe，自动选择会优先使用 AJ-BERT 分析英语成分树。也可以在编辑器中手动选择其他分析器。切换分析器会保留当前树。早期安装说明在[原始包记录](../../../public/resources/tree-aj-bert-v1/README.md)中描述了打包时使用的手动选择方法。

该解析器采用了[Kaiyu Yang和Jia Deng提出的并置模型](https://github.com/princeton-vl/attach-juxtapose-parser)以及Google的[BERT编码器](https://huggingface.co/google-bert/bert-large-uncased)来进行本地CPU上的推理操作。[转换说明](../../../public/resources/tree-aj-bert-v1/NOTICE.txt) · [解析器许可证](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) · [BERT许可证](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt)

## 树的布局与编辑 {#tree-layout-and-editing}

树编辑器遵循 [Hierplane](https://github.com/allenai/hierplane) (Apache-2.0) 的规范，用于兄弟节点的重新排序以及改变节点的父节点。布局部分参考了 Michael Wong 的 [JavaScript 实现](https://github.com/stetrevor/non-layered-tidy-tree-layout)，该实现基于 A.J. van der Ploeg 的 [公共领域 Java 算法](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8)。[端口许可](../../../public/licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE)

## 构建 UDPipe {#building-udpipe}

UDPipe 1.3.1 和 Embind 桥接组件遵循 [Mozilla 公共许可证 2.0](../../../public/tree-parser/LICENSE-engine.txt)。完整引擎源码请从 [UFAL UDPipe v1.3.1](https://github.com/ufal/udpipe/tree/v1.3.1) 获取。所包含的绑定与 [udpipe-wasm](https://github.com/exp-ouroborous/udpipe-wasm/tree/d4cc8b12b2f591c860e74b2e925ebd82dca872b6) 保持一致。 Lingfern 为专用的 Worker 编译了一个 ES 模块，并禁用了动态 JavaScript 执行。

在包含已解压的 `udpipe-1.3.1` 源代码和 [binding.cpp](../../../public/tree-parser/binding.cpp) 的目录中，用 Emscripten 6.0.1 执行以下命令。

```sh
make -C udpipe-1.3.1/src_lib_only udpipe.cpp
em++ -Oz -std=c++17 udpipe-1.3.1/src_lib_only/udpipe.cpp binding.cpp -Iudpipe-1.3.1/src_lib_only --bind \
  -s MODULARIZE=1 -s EXPORT_ES6=1 -s EXPORT_NAME=createUDPipe -s ENVIRONMENT=worker \
  -s ALLOW_MEMORY_GROWTH=1 -s MAXIMUM_MEMORY=268435456 -s FORCE_FILESYSTEM=1 -s INVOKE_RUN=0 \
  -s DYNAMIC_EXECUTION=0 -s 'EXPORTED_RUNTIME_METHODS=["FS"]' -o udpipe.js
```

将两个输出安装为 `tree-parser/udpipe-v1.js` 和 `resources/tree-parser-v1/udpipe.wasm`。[模型及其归属信息](../../../public/resources/tree-parser-v1/README.md) 分别提供。
