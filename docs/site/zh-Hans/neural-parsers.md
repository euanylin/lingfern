---
title: "神经网络句法分析资源包的重建与核验"
description: "比较 Stanza、Hol-CCG 等模型的依赖，列出重建浏览器资源所需的输入文件、暂存步骤与复现检查。"
---

[编辑器](../../../docs/structure-tree.md#选择英语离线分析器) 选择已安装的英文分析器按树类型进行配置。两个 Stanza 包提供不同的功能。两者均需要 UDPipe 包，AJ-BERT 也依赖该包。Hol-CCG 使用自己的分词器。[本地形态字典](../../../docs/tree-analyzers.md) 与这些句法模型独立分发。

在兼容设备上，自动选择优先使用完全安装的 [AJ-BERT 分析器](../../../scripts/tree-neural/aj-bert/README.md) 以生成英语成分树。其 24 层模型采用直接的 WebAssembly 内核、九个打包的片段以及一个独立的 UDPipe 安装。以下的 ONNX 步骤涵盖了其他模型。

## 精确复现构建所需的输入 {#inputs-for-an-exact-rebuild}

- Hol-CCG 使用了 [source revision 0213ca8](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26) 和 [RoBERTa-base 检查点 5d8a7ea](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4)。使用源模型的树库规则。
- Stanza 成分分析使用 [固定英文模型文件](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models)。检查点目录是本地的`en`模型目录，包含`constituency/ptb3-revised_charlm.pt`、`pretrain/conll17.pt`，以及`forward_charlm/1billion.pt`和`backward_charlm/1billion.pt`。
- Stanza 依存使用一个[独立的英文模型修订版](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models)。将 `pos/ewt_nocharlm.pt`、`depparse/ewt_nocharlm.pt` 和 `pretrain/conll17.pt` 放入一个独立的 `en` 目录下。 [导出器](../../../scripts/tree-neural/export_dependency.py) 在加载这三个文件之前会检查它们的 SHA-256。
- 将 Stanza 和 Hol-CCG 的 Python 依赖项分别置于各自的本地环境中。加载原生模型文件时，仅使用已验证的固定版本检查点。
- 独立于模型仓库中的 Apache-2.0 声明，审查 [CoNLL 2017 向量术语](../../../public/resources/tree-dependency-v1/README.md#word-vectors-and-noncommercial-use)。Stanza 的各个版本均使用这些嵌入。在发布前，请对照 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) 检查其预期用途和分发方式。
- 浏览器使用了固定的 ONNX Runtime Web CPU WASM 版本，以及 Hugging Face 分词器。所包含的内部模块为 `dist/ort.wasm.bundle.min.mjs` 和 `dist/tokenizers.min.mjs`，其源映射引用已被移除。请使用同一 ONNX Runtime npm 构建中的原始 `dist/ort-wasm-simd-threaded.wasm` 文件。打包时，Node 会运行 `scripts/portable-wasm.mjs` 校验输入文件的哈希值，将诊断信息中的构建路径替换为等长的相对路径。可执行代码和模型权重保持不变。

## 暂存并验证 {#stage-and-verify}

创建具有相应约束条件的独立 Python 环境。

```sh
# Hol-CCG
python -m pip install 'torch==2.13.0' 'transformers==5.14.1' 'onnx==1.23.2' 'numpy==2.5.5'
# Stanza constituency
python -m pip install 'stanza==1.15.1' 'torch==2.15.0' 'onnx==1.23.2' 'numpy==2.5.5'
# Stanza dependency (Python 3.13)
python -m pip install 'stanza==1.15.1' 'torch==2.15.0' 'onnx==1.23.0' 'numpy==2.5.5'
```

使用已锁定浏览器包中的匹配 WASM、捆绑包和分词文件。

```sh
npm pack onnxruntime-web@1.31.1 @huggingface/tokenizers@0.2.0
```

在独立的 Python 环境中运行每个导出器。从仓库根目录出发，将示例指向已验证的本地输入文件以及位于应用程序外部的全新导出和暂存目录。`$ort_wasm` 是原始的 ONNX Runtime WASM 文件。对于 Hol-CCG，`$checkpoint` 中还必须包含分词器文件。

```sh
python scripts/tree-neural/export_hol_ccg.py "$checkpoint" "$exported"
python scripts/tree-neural/package_models.py hol-ccg "$exported" "$ort_wasm" "$staged" --checkpoint "$checkpoint"

python scripts/tree-neural/export_stanza.py "$stanza_en" "$stanza_exported"
python scripts/tree-neural/package_models.py stanza "$stanza_exported" "$ort_wasm" "$stanza_staged"

python scripts/tree-neural/export_dependency.py "$dependency_en" "$dependency_exported"
python scripts/tree-neural/package_models.py dependency "$dependency_exported" "$ort_wasm" "$dependency_staged"
```

英文依存分析器使用原始UDPipe的输出来确定词边界、词干以及降级信息。两个ONNX会话共享一个行量化向量表。 Worker 仅展开该句的行，将标注器的 XPOS 索引映射到解析器词汇表中，并解码单根最大生成树。参见 [pack notice](../../../public/resources/tree-dependency-v1/README.md) 和 [decoder checks](../../../tests/tree-dependency-decoder.test.mjs)。保持图结构、元数据、向量分块和运行时的一致性。要本地回退，只需移除 Stanza 依赖包即可。独立的 UDPipe 包仍可正常工作。

在集成已验证的包时，保留其归属说明文件 README 和许可证。使用 `npm run offline:manifest` 和 `npm run resources:catalogue` 重新生成离线清单和运行时目录，然后重新运行原始句子和离线编辑器检查。Stanza 和 Hol-CCG 使用单独验证的资料库下载。参见[资源包](../../../community-content.md#reference-resources)和[九视图回归](../../../tests/tree-nine-form-audit.test.ts)。
