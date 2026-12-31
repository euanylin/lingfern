---
title: "神经网络句法分析资源包的重建与核验"
description: "比较 Stanza、Hol-CCG 等模型的依赖，列出重建浏览器资源所需的输入文件、暂存步骤与复现检查。"
---

[编辑器](../../../docs/structure-tree.md#选择英语离线分析器)根据树型选择已安装的英语分析器。两种 Stanza 资源包分别用于成分分析和依存分析，都和 AJ-BERT 一样需要 UDPipe。Hol-CCG 使用自己的分词器。[本地形态词典](../../../docs/tree-analyzers.md)与这些句法模型分开提供。

在兼容设备上，自动选择会优先使用已安装且依赖齐全的 [AJ-BERT 分析器](../../../scripts/tree-neural/aj-bert/README.md)生成英语成分树。这个 24 层模型直接使用 WebAssembly 内核、九个压缩的参数分片和单独安装的 UDPipe。下文的 ONNX 步骤适用于其他模型。

## 精确复现构建所需的输入 {#inputs-for-an-exact-rebuild}

- Hol-CCG 使用[固定的上游源码](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26)、[RoBERTa-base 模型权重](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4)和原模型的树库规则。
- Stanza 成分分析使用[指定的英语模型文件](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models)。检查点目录为本地的 `en` 模型目录，其中须有 `constituency/ptb3-revised_charlm.pt`、`pretrain/conll17.pt`、`forward_charlm/1billion.pt` 和 `backward_charlm/1billion.pt`。
- Stanza 依存分析使用[另一组英语模型文件](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models)。将 `pos/ewt_nocharlm.pt`、`depparse/ewt_nocharlm.pt` 和 `pretrain/conll17.pt` 放入单独的 `en` 目录。[导出器](../../../scripts/tree-neural/export_dependency.py)会在加载前逐一校验这三个文件的 SHA-256。
- 将 Stanza 和 Hol-CCG 的 Python 依赖项分别置于各自的本地环境中。加载原生模型文件时，仅使用已验证的固定版本检查点。
- 两个 Stanza 资源包都使用 CoNLL 2017 词向量。[词向量的使用条款](../../../public/resources/tree-dependency-v1/README.md#word-vectors-and-noncommercial-use)与模型仓库的 Apache-2.0 声明需要分开核对。发布前，请按 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) 检查预定用途和分发方式。
- 浏览器使用了固定的 ONNX Runtime Web CPU WASM 版本，以及 Hugging Face 分词器。所包含的内部模块为 `dist/ort.wasm.bundle.min.mjs` 和 `dist/tokenizers.min.mjs`，其源映射引用已被移除。请使用同一 ONNX Runtime npm 构建中的原始 `dist/ort-wasm-simd-threaded.wasm` 文件。打包时，Node 会运行 `scripts/portable-wasm.mjs` 校验输入文件的哈希值，将诊断信息中的构建路径替换为等长的相对路径。可执行代码和模型权重保持不变。

## 暂存并验证 {#stage-and-verify}

按各自的依赖要求分别建立独立的 Python 环境。

```sh
# Hol-CCG
python -m pip install -r scripts/tree-neural/requirements/hol-ccg.txt
# Stanza constituency
python -m pip install -r scripts/tree-neural/requirements/stanza-constituency.txt
# Stanza dependency
python -m pip install -r scripts/tree-neural/requirements/stanza-dependency.txt
```

从指定的浏览器软件包中取出相互匹配的 WASM 文件、打包后的模块和分词器文件。

```sh
packages=$(mktemp -d)
xargs npm pack --pack-destination "$packages" < scripts/tree-neural/requirements/browser.txt
printf '%s\n' "$packages"
```

在各自的 Python 环境中运行导出工具。从仓库根目录执行以下命令，指定已校验的本地输入文件，并在应用目录之外新建导出目录和暂存目录。`$ort_wasm` 指向原始 ONNX Runtime WASM 文件。对于 Hol-CCG，`$checkpoint` 目录还须包含分词器文件。

激活 Hol-CCG 虚拟环境。在上文指定版本的本地源码中，找到直接包含 `holccg` 包的目录，将它的绝对路径填入下方的 `PYTHONPATH`。导出前，同一个 Python 解释器会先检查能否从该路径导入所需接口。

```sh
(
  set -e
  export PYTHONPATH="/absolute/path/to/holccg-parent"
  python - <<'PY'
import os
from pathlib import Path
import holccg
from holccg import InferenceOptions, Parser

if not Path(holccg.__file__).resolve().is_relative_to(Path(os.environ["PYTHONPATH"]).resolve()):
    raise SystemExit("Unexpected holccg source")
PY
  python scripts/tree-neural/export_hol_ccg.py "$checkpoint" "$exported"
  python scripts/tree-neural/package_models.py hol-ccg "$exported" "$ort_wasm" "$staged" --checkpoint "$checkpoint"
)
```

```sh
python scripts/tree-neural/export_stanza.py "$stanza_en" "$stanza_exported"
python scripts/tree-neural/package_models.py stanza "$stanza_exported" "$ort_wasm" "$stanza_staged"

python scripts/tree-neural/export_dependency.py "$dependency_en" "$dependency_exported"
python scripts/tree-neural/package_models.py dependency "$dependency_exported" "$ort_wasm" "$dependency_staged"
```

英语依存分析的 Worker 采用 UDPipe 原始输出中的分词边界和词元，必要时回退到 UDPipe 的分析结果。两个 ONNX 会话共用一张按行量化的向量表。Worker 只展开当前句子用到的行，把标注器的 XPOS 索引映射到解析器的词表，再解码出一棵单根最大生成树。参见[资源包说明](../../../public/resources/tree-dependency-v1/README.md)和[解码测试](../../../tests/tree-dependency-decoder.test.mjs)。模型图、元数据、向量分块和运行时要配套使用。若要在本机回退，只需在离线内容中移除 Stanza 依存分析包。独立的 UDPipe 包仍可使用。

集成已验证的资源包时，保留注明来源的 README 和许可证。用 `npm run offline:manifest` 和 `npm run resources:catalogue` 重新生成离线清单和运行时目录，然后再次检查原句解析和编辑器的离线使用。Stanza 和 Hol-CCG 均从资料库直接下载，逐包校验。参见[资源包](../../../community-content.md#reference-resources)和[九种树型的回归测试](../../../tests/tree-nine-form-audit.test.ts)。
