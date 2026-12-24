---
title: "AJ-BERT 离线模型的构建与推理验证"
description: "从指定模型生成浏览器使用的压缩资源，核验文件和数值结果，并在兼容设备上测试离线英语成分分析。"
---

在兼容设备上，[自动选择](../../../public/tree-parser/README.md#aj-bert) 在模型和UDPipe均准备就绪时会使用AJ-BERT。若需单独对比，可在编辑器中明确选择分析器，并在生成的语法树中确认当前激活的引擎。

两个自定义的 WebAssembly 内核、九参数分片、词汇表和张量描述构成一个版本化的模型。需随同附带 [模型说明和许可文件](../../../public/resources/tree-aj-bert-v1/README.md)。仅需单独的 [UDPipe 包](../../../public/resources/tree-parser-v1/README.md) 用于词性标注。[Charniak](../../../public/resources/tree-constituency-v1/README.md) 提供可选的回退方案。 AJ 路径不使用 Stanza、外部向量或服务器。

## 复现资源包 {#reproduce-the-pack}

使用已验证的本地输入文件，这些文件位于公共和发布树之外。将 `inputs` 设置为包含这两个文件的目录。无需构建或测试步骤下载检查点。

| 文件 | 源文件 | SHA-256 |
| --- | --- | --- |
| `ptb_bert_graph.pth` | [作者检查点位于 2a1f6bc](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) | `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016` |
| `vocab.txt` | [BERT 大型模型（无大小写）](https://huggingface.co/google-bert/bert-large-uncased) | `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3` |

参考主机为 macOS arm64，Python 3.13.14, torch 2.13.0, numpy 2.5.1, tokenizers 0.21.4, Apple clang 21.0.0 (clang-2100.5.3.3)，Zig 0.14.1 和 Node 24.24.0。使用项目已安装的 JS 依赖项。导出器在加载 CPU 上的 PyTorch 权重-only 模式前会检查输入摘要。它仅保留推理参数和标签词汇表。

从仓库根目录运行。使用一个全新的私有 `stage` 目录。点击 `python`、`clang` 和 `zig` 处的固定工具，或通过 `--cc` 和 `--zig` 传递编译器路径。

```sh
set -eu
tools=scripts/tree-neural/aj-bert
pack=public/resources/tree-aj-bert-v1
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1
for run in 1 2; do
  python "$tools/export.py" "$inputs" "$stage/model$run" --work "$stage/build$run"
done
for first in "$stage/model1/"*; do
  file=$(basename "$first")
  cmp "$first" "$stage/model2/$file"
  cmp "$first" "$pack/$file"
done
node "$tools/verify.mjs" "$stage/model1"
```

构建生成 320 个合成校准句子，种子为 1220，分批大小为 16。它保留第 0 到 23 层，并使用第二矩、降序激活、1.5% 阻尼、128 列块以及三行缩放优化。嵌入向量和每个 BERT 层的六个主矩阵使用 3 位编码。位置表、任务投影和图层使用 4 位码。尺度、偏置和归一化保留浮点运算。原生尺度搜索使用其原始的快速数学约简顺序。浏览器注意力实现禁用了收缩和快速数学运算。

预期的参数拼接大小为 148,788,404 字节，SHA-256 值为 `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`。由于编译或数值差异，需要重新评估。请勿覆盖已发布的版本。一起，[worker](../../../public/tree-parser/aj-bert-v1.js)、[decoder](../../../public/tree-parser/aj-bert-model-v1.js) 和 manifest 确定了模型布局、内核、词汇表以及词性标注输入。需要一种新的格式，包含兼容且独立版本化的脚本、头文件规则和资源路径。

## 数值检查与离线验收 {#numerical-checks-and-offline-acceptance}

上述第一条命令首先检查内核算术、位解包和注意力机制，然后比较图重用与完整重新计算，并在合成文本上测试两条SIMD路径。在pack目录后以`--kernels`作为第二个参数进行快速内核检查。对于可选的浮点数比较，使用包含 `id` 和 `text` 的私有 JSON 记录数组。将所有句子级别的输入和中间结果保留在私有暂存目录中。

```sh
node --input-type=module - "$stage" <<'JS'
import { readFileSync, writeFileSync } from 'node:fs'
import { treebankTokens } from './public/tree-parser/hol-ccg-tokenizer-v1.js'
const dir = process.argv[2]
const data = JSON.parse(readFileSync(dir + '/speed.json', 'utf8'))
const tokens = data.map(({id, text}) => ({ id, leaves: treebankTokens(text) }))
writeFileSync(dir + '/leaves.json', JSON.stringify(tokens), { flag: 'wx' })
JS
python "$tools/reference.py" "$inputs" "$stage/leaves.json" "$stage/float.jsonl"
node "$tools/verify.mjs" "$pack" "$stage/leaves.json" "$stage/float.jsonl"
npm run build
npm run check:dist
for mode in aj standard light solo; do
  node "$tools/benchmark.mjs" "$mode" "$stage/speed.json"
done
```

浮点检查会比较WordPiece ID和词尾。浮点与量化权重在图操作上的差异单独计数。量化全图、缓存图和严格SIMD运行必须保持一致。对于 754 形式接受，传递包含 `id`、`text`（或 `source`）以及可选的 `gold` 的有序数组，在嵌套的 Penn 格式中，该格式由 [项目评分器](../../../scripts/tree-constituency-evaluation.mjs) 使用。脚本启动一个回环服务器，安装真实包，关闭安装页面，并在离线 Chrome 页面中运行分析器以及内置的编辑器工作线程。它仅输出汇总结果和摘要。将 `AJ_BENCH_PYTHON` 设置为带有 psutil 的 Python 解释器，以每 25 毫秒的间隔采样最大单个渲染器的 RSS。

使用相同的句子顺序进行每项比较。定时样本在 754-情况序列中使用一基位置 1–124, 430 和 452。第一个请求包含读取缓存的模型。计算剩余 125 的中位数和最近秩 P95。在每种模式（AJ、标准、轻量级）下，分别在三个新的浏览器进程中旋转。分别报告中位数和最差运行结果。安装、全页编辑和取消操作由[browser测试](../../../tests/browser/tree-aj-bert.spec.ts)覆盖。

## 打包与回滚 {#packaging-and-rollback}

将四个归属文件与 13 生成的文件一同保留在版本目录中。在[离线资源](../../../scripts/offline-resources.mjs)中注册任何替换项，将其排除于[ZIP生成](../../../scripts/resource-packs.mjs)之外，并运行`npm run offline:manifest`、`npm run resources:catalogue`、`npm run offline:check`、`npm run packs:check`和`npm run resources:check`。分发前请检查 [组件信用](../../../content/about-credits.json)、CSP 以及 [发布运行手册](../../../docs/release-runbook.md)。该包不包含原始检查点、优化器状态、Penn Treebank 文本或评估材料。

要停止本地使用AJ-BERT，请选择另一个已安装的成分分析器或内置规则。该功能支持离线使用，并保留编辑后的语法树及已安装的依赖项。返回自动选择可恢复默认顺序。在版本回滚时，停止提供受影响的版本，保持兼容的缓存版本不变，并恢复最后验证过的脚本和目录文件。若缺少或不兼容的包，则回退到本地解析，且不进行网络修复。
