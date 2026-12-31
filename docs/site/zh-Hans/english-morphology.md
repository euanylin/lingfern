---
title: "英语词根、词缀与屈折变化的识别"
description: "解释英语分析器如何沿词族关系查找可能的构词路径，结合词类和词形变化筛选结果，并对候选分析排序。"
---

[法语](../../../public/licenses/french-morphology/README.md)、[意大利语、西班牙语和葡萄牙语](../../../public/licenses/romance-morphology/README.md)以及[德语、俄语、波兰语、匈牙利语和芬兰语](../../../public/licenses/paradigm-morphology/README.md)的分析器沿用同一套图遍历方法。各语言的说明列出了数据来源、筛选规则、许可和重建步骤。

## 算法 {#algorithm}

Lingfern 采用 Avinash Bhojanapalli 的 [Crosstem 遍历方法](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs)，并附上[原始 MIT 许可声明](../../../public/licenses/english-morphology/Crosstem-MIT.txt)。分析器沿父节点链接做广度优先搜索，排序时参考英语词族的规模。它分别记录每条路径的词类和附着顺序，允许多条路径回到同一个基础形式，再用 TypeScript 还原中间成分、复合词和屈折形式。浏览器运行时无需 Python 或 Rust 服务。

## 数据 {#data}

英语形态索引 `content/morphology-en.json` 及据此整理的词典词形对照表 `src/shared/dictionary-inflections.json` 均按 [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/) 许可发布。[许可全文](../../../public/ipa/CC-BY-SA-3.0.txt) 可离线查阅。各项原始材料仍适用各自的许可条款。

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia (2021), [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/)。MorphyNet 和维基词典贡献者提供的[英语数据](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/eng)采用 [CC BY-SA 3.0](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license) 许可。Lingfern 筛选拼写变化、检查词类转换、按词缀归类符合条件的词基，并保留不规则屈折形式。
- Khuyagbaatar Batsuren 与 [SIGMORPHON 2022 共享任务团队](https://aclanthology.org/2022.sigmorphon-1.11/)，[英语词级训练数据](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv)，[CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license)。该任务整合了维基词典贡献者的成果以及 UniMorph、MorphyNet 和 Universal Dependencies 的资料。Lingfern 提取复合词内部的边界，对照词典核实各个构词成分，并根据反复出现的成分和词典记录补充连写形式。构词树和候选分析排序由 Lingfern 在此基础上生成。
- [Open English WordNet](https://github.com/globalwordnet/english-wordnet/releases/tag/2025-edition) 和 Princeton WordNet。Lingfern 提取词类、屈折形式和词汇关系，用于核对和补充索引。参见[词典署名](../../../public/dictionary/oewn-2025/README.md)、[CC BY 4.0](../../../public/dictionary/oewn-2025/LICENSE.md) 和 [Princeton WordNet 许可协议](../../../public/dictionary/oewn-2025/WNDB_License.txt)。

## 复现构建结果 {#reproduction}

将以下四个公共文件放在源代码树外部的本地目录中。编译器在使用前会检查它们的 SHA-256 校验和。

- [eng.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.derivational.v1.tsv)
- [eng.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.inflectional.v1.tsv)
- [eng.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv)
- [english-wordnet-2025-json.zip](https://en-word.net/static/english-wordnet-2025-json.zip)

在项目根目录运行 `node scripts/morphology-lexicon.mjs /path/to/files --check`，逐字节核对编译后的索引与仓库中的文件是否一致。去掉 `--check` 即可重新生成索引。常规构建和应用运行都使用已提交的索引，无需下载原始文件。

## 评估 {#evaluation}

运行 `node_modules/.bin/vitest run tests/morphology.test.ts tests/structure-tree.test.ts` 检查构词成分、词缀附着、拼写、词类和编辑器功能。运行 `node scripts/morphology-benchmark.mjs --index`，核对索引所收派生词、复合词和不规则词形的拼写还原及词缀附着关系。后一项检查涵盖单节点分析，不评价语言学准确性。

若要单独检查语素切分结果，请将 [SIGMORPHON 英语测试标签](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.test.gold.tsv) 保存在源码目录之外，并运行 `node scripts/morphology-benchmark.mjs /path/to/eng.word.test.gold.tsv`。编译器不会读取该文件。诊断只检查由小写 ASCII 字母组成的单词，对比叶节点标签序列是否完全一致，分别统计首选分析和任一候选分析的匹配数。数据来源与 MorphyNet 有重叠。这些标签不评估词缀的附着顺序、词类或其他可能的分析。不规则词形即使在表层只切分出一段，也可能与词典原形不同。
