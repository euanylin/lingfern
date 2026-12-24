---
title: "英语词根、词缀与屈折变化的识别"
description: "解释英语分析器如何沿词族关系查找可能的构词路径，结合词类和词形变化筛选结果，并对候选分析排序。"
---

[法语](../../../public/licenses/french-morphology/README.md)，[意大利语、西班牙语和葡萄牙语](../../../public/licenses/romance-morphology/README.md) 以及 [德语、俄语、波兰语、匈牙利语和芬兰语](../../../public/licenses/paradigm-morphology/README.md) 的分析器使用相同的图遍历。每个关联的说明文档记录了数据、过滤、许可证和重建步骤。

## 算法 {#algorithm}

Lingfern 采用了 Avinash Bhojanapalli 的 [Crosstem 遍历](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs)。该实现附带了 [原始 MIT 通知](../../../public/licenses/english-morphology/Crosstem-MIT.txt)。Lingfern 保留了沿父链接的广度优先搜索，并将英语家庭大小作为排序信号。它追踪每条路径的类别和附着历史，允许不同路径汇聚到同一基底，并以 TypeScript 的方式重建中间成分、复合词和屈折形式。浏览器运行时无需 Python 或 Rust 服务。

## 数据 {#data}

`content/morphology-en.json` 中改编后的英语形态索引按 [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/) 发布。[许可全文](../../../public/ipa/CC-BY-SA-3.0.txt)可离线查阅。各项原始材料保留原有的许可条款。

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia (2021), [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/)。Lingfern 使用了 MorphyNet 的 [English v1](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/eng) 以及 Wiktionary 的贡献者，[CC BY-SA 3.0](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license)。Lingfern 过滤拼写变化，检查类别转换，按词缀对授权词干进行分组，并保留屈折例外情况。
- Khuyagbaatar Batsuren · [SIGMORPHON 2022 共享任务团队](https://aclanthology.org/2022.sigmorphon-1.11/)，[英文词级别训练数据](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv)，[CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license)。该任务整合了维基词典贡献者的工作、UniMorph、MorphyNet 和 Universal Dependencies 的成果。 Lingfern 提取复合词的边界，并将各成员与词典进行比对。其他联合形式利用反复出现的成分和词典证据。树状结构及候选词排序是 Lingfern 的改进方案。
- [打开英语WordNet 2025](https://github.com/globalwordnet/english-wordnet/releases/tag/2025-edition) 和普林斯顿WordNet。Lingfern提取词类、屈折和词义关系，以验证和补充索引。参见[词典版权信息](../../../public/dictionary/oewn-2025/README.md)、[CC BY 4.0](../../../public/dictionary/oewn-2025/LICENSE.md) 和[普林斯顿WordNet许可协议](../../../public/dictionary/oewn-2025/WNDB_License.txt)。

## 复现构建结果 {#reproduction}

将以下四个公共文件放在源代码树外部的本地目录中。编译器在使用前会检查它们的 SHA-256 校验和。

- [eng.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.derivational.v1.tsv)
- [eng.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.inflectional.v1.tsv)
- [eng.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv)
- [english-wordnet-2025-json.zip](https://en-word.net/static/english-wordnet-2025-json.zip)

从项目根目录运行 `node scripts/morphology-lexicon.mjs /path/to/files --check` 以逐字比较编译后的索引。省略 `--check` 将重新生成它。正常构建和应用程序均使用已提交的索引。在没有这些下载的情况下，两者均可正常工作。

## 评估 {#evaluation}

运行 `node_modules/.bin/vitest run tests/morphology.test.ts tests/structure-tree.test.ts` 进行成分结构、附着、拼写、类别和编辑检查。运行 `node scripts/morphology-benchmark.mjs --index` 以检查拼写重构和附着链接在捆绑的派生、复合词及不规则形式中的情况。此操作包含单节点结果，但不评估语言学准确性。

对于单独的分段诊断，将 [SIGMORPHON 英语测试标签](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.test.gold.tsv) 保存在源树之外，并运行 `node scripts/morphology-benchmark.mjs /path/to/eng.word.test.gold.tsv`。编译器不会读取该文件。该诊断会检查叶标签的精确序列，以匹配小写 ASCII 单词。它分别报告首选匹配和任一候选匹配。数据来源与 MorphyNet 有重叠。标签不评估依存顺序、词类或其他解释。特别是，一个不规则形式可以有一个表面片段和一个不同的底层词干。
