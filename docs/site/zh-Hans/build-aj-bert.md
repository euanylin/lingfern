---
title: "AJ-BERT 离线模型的构建与推理验证"
description: "从指定模型生成浏览器使用的压缩资源，核验文件和数值结果，并在兼容设备上测试离线英语成分分析。"
---

在兼容设备上，如果 AJ-BERT 和 UDPipe 都已就绪，[自动选择](../../../public/tree-parser/README.md#aj-bert)会优先使用 AJ-BERT 分析英语成分树。若需单独比较，请在编辑器中指定分析器，并核对生成树上标明的实际引擎。

两个自定义 WebAssembly 内核、九个参数分片、词表和张量说明须配套使用，并附上[模型说明和许可文件](../../../public/resources/tree-aj-bert-v1/README.md)。词性标注需要单独安装 [UDPipe 包](../../../public/resources/tree-parser-v1/README.md)。[Charniak](../../../public/resources/tree-constituency-v1/README.md) 可作为备用分析器。AJ-BERT 无需 Stanza、外部词向量或服务器。

## 复现资源包 {#reproduce-the-pack}

将校验过的本地输入文件放在公开文件和发布目录之外，让 `inputs` 指向包含以下两个文件的目录。构建和测试均不会下载模型检查点。

| 文件 | 来源 | SHA-256 |
| --- | --- | --- |
| `ptb_bert_graph.pth` | [作者提供的模型检查点（2a1f6bc）](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) | `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016` |
| `vocab.txt` | [BERT large uncased（不区分大小写）](https://huggingface.co/google-bert/bert-large-uncased) | `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3` |

按[工具链配置](../../../scripts/tree-neural/aj-bert/toolchain.json)准备运行环境，并使用项目已安装的 JavaScript 依赖。导出器先校验输入文件摘要，再用 PyTorch 的仅权重模式在 CPU 上加载模型，只保留推理参数和标签。

在仓库根目录执行命令。为 `stage` 指定一个新建的私有目录。确保 `python`、`clang` 和 `zig` 指向指定工具，也可用 `--cc` 和 `--zig` 指定编译器路径。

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

校准使用 320 个合成句子，随机种子为 1220，每批 16 句。模型保留第 0 至 23 层，使用二阶矩，按激活值降序处理，阻尼为 1.5%，每块 128 列，对每行的缩放系数优化三次。嵌入矩阵及每层 BERT 的六个主要矩阵使用 3 位编码，位置表、任务投影和图网络层使用 4 位编码。缩放系数、偏置和归一化参数保留浮点精度。原生缩放搜索保留快速数学运算的归约顺序，浏览器端的注意力计算禁用浮点运算融合和快速数学优化。

拼接后的参数应为 148,788,404 字节，SHA-256 为 `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`。若编译器或数值差异导致结果不符，需重新评估。请勿覆盖已发布的资源。[Worker](../../../public/tree-parser/aj-bert-v1.js)、[解码器](../../../public/tree-parser/aj-bert-model-v1.js)和清单共同规定模型布局、内核、词表及词性标注输入。若更改格式，请使用独立的脚本和资源路径，并配套设置响应头规则。

## 数值检查与离线验收 {#numerical-checks-and-offline-acceptance}

上方命令块末尾的 `verify.mjs` 检查内核运算、位解包和注意力计算，再比较复用计算图与完整重算的结果，并用合成文本测试两条 SIMD 路径。在资源包目录后加上 `--kernels` 可只检查内核。若要对照浮点结果，请在私有文件 `$stage/speed.json` 中保存一个 JSON 数组，每条记录包含 `id` 和 `text`。逐句输入和中间结果均应留在私有暂存目录。

```sh
node --input-type=module - "$stage" <<'JS'
import { readFileSync, writeFileSync } from 'node:fs'
import { treebankTokens } from './public/tree-parser/hol-ccg-tokenizer-v1.js'
const dir = process.argv[2]
const data = JSON.parse(readFileSync(dir + '/speed.json', 'utf8'))
const tokens = data.map(({id, text, source}) => ({ id, leaves: treebankTokens(text ?? source) }))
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

`verify.mjs` 核对 WordPiece 编号和单词结束位置。`matchingFloatActions` 统计使用浮点权重和量化权重时图操作序列完全一致的样例数。量化模型的完整重算、缓存复用及严格 SIMD 路径应得到相同结果。

验证 754 个样例时，请向 `benchmark.mjs` 传入按顺序排列的数组，每项含 `id` 和 `text`（也可用 `source`）。只有每项都提供 `gold` 才会计算 F1。该字段采用[项目评分器](../../../scripts/tree-constituency-evaluation.mjs)支持的嵌套 Penn 格式。脚本启动本机服务器，安装真实资源包，关闭安装页，再在离线 Chrome 页面中运行解析器和构建后的编辑器 Worker。输出仅含汇总结果和摘要。若要每 25 毫秒采样一次占用内存最多的渲染进程的常驻内存，请将 `AJ_BENCH_PYTHON` 指向已安装 psutil 的 Python 解释器。

单独计时时，从完整的 754 个样例中抽取以下子集。

```sh
node --input-type=module - "$stage" <<'JS'
import { readFileSync, writeFileSync } from 'node:fs'
const dir = process.argv[2]
const data = JSON.parse(readFileSync(dir + '/speed.json', 'utf8'))
if (!Array.isArray(data) || data.length !== 754) throw Error('Expected 754 cases')
const sample = [...data.slice(0, 124), data[429], data[451]]
writeFileSync(dir + '/timing.json', JSON.stringify(sample), { flag: 'wx' })
JS
for mode in aj standard light  standard light aj  light aj standard; do
  node "$tools/benchmark.mjs" "$mode" "$stage/timing.json"
done
```

每次比较使用相同的句子顺序。计时取 754 个样例中的第 1 至 124、430 和 452 项。首个请求包含从缓存读取模型的时间。对其余 125 个请求计算中位数和按最近秩法得到的 P95。轮换运行 AJ、标准和轻量模式，每种模式分别使用三个全新的浏览器进程。分别报告中位结果和最差结果。安装、全页编辑和取消操作由[浏览器测试](../../../tests/browser/tree-aj-bert.spec.ts)覆盖。

## 打包与回滚 {#packaging-and-rollback}

将资源包目录内的四份署名文件与 13 个生成文件放在一起。在[离线资源清单](../../../scripts/offline-resources.mjs)登记替换资源，并从 [ZIP 打包范围](../../../scripts/resource-packs.mjs)中排除。依次运行 `npm run offline:manifest`、`npm run resources:catalogue`、`npm run offline:check`、`npm run packs:check` 和 `npm run resources:check`。分发前核对[组件署名](../../../content/about-credits.json)、内容安全策略和[发布手册](../../../docs/release-runbook.md)。资源包不含原始检查点、优化器状态、Penn Treebank 文本或评估材料。

若要在本机停用 AJ-BERT，请选择其他已安装的成分分析器或内置规则。离线时同样可操作，已编辑的树和已安装的依赖会保留。切回自动选择即可恢复默认顺序。需要回滚时，停止提供受影响的资源，保留可兼容的缓存，并同时恢复经验证的脚本和清单。缺包或遇到不兼容的包时，编辑器改用本地解析，不会联网修复。
