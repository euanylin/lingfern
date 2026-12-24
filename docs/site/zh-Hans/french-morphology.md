---
title: "法语形态词典的编制与评估"
description: "说明法语 MorphyNet 等词汇资料如何转换为本地索引，列出数据许可、构建步骤与评估方法。"
---

## 来源与使用条款 {#sources-and-terms}

Lingfern 将其改编的法语索引发布在 `content/morphology-fr.json` 中，采用 [CC BY-SA 3.0 通用版](https://creativecommons.org/licenses/by-sa/3.0/) 许可。[许可文本](../../../public/ipa/CC-BY-SA-3.0.txt) 可离线获取。请注明原始项目、维基词典贡献者和 Lingfern 贡献者，说明修改内容，并保留改编数据的共享 alike 条款。

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/)，[French v1](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/fra)。[源许可](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license) 包含来自维基词典的词对、分类、词形变化和分词内容。
- Khuyagbaatar Batsuren · [SIGMORPHON 2022 共享任务团队](https://aclanthology.org/2022.sigmorphon-1.11/)，[法语单词训练数据划分](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv)，[CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license)。该任务基于 Wiktionary、MorphyNet、UniMorph 和 Universal Dependencies。Lingfern 使用此划分用于复合词边界、整体单词以及重复词干的证据。
- [UniMorph 贡献者，法语词形变化](https://github.com/unimorph/fra/tree/f672f8cceb2d5f5a1e2241b5622c8845f8274635), [CC BY-SA 3.0](https://github.com/unimorph/fra/blob/f672f8cceb2d5f5a1e2241b5622c8845f8274635/README.md)。Lingfern 保留了在词形变化词典中被记录的动词的缺失单元格。
- Lingfern 向 [English analyzer](../../../public/licenses/english-morphology/README.md) 提供了广度优先遍历的父节点链接，该实现源自 Avinash Bhojanapalli 的 [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs)。该改编遵循 [MIT 通知](../../../public/licenses/english-morphology/Crosstem-MIT.txt)。

Lingfern 对 Unicode 进行归一化，映射语法特征，过滤冲突条目和模糊分析，补充不规则形式，记录表面拼写变化，并按词形变化体系对授权重写进行分组。分析器重建语法树并在设备上对备选方案进行排序。推断关系和歧义读法需要审核。不同词形、拼写、文体和分析结果的覆盖情况存在差异。

## 复现构建结果 {#reproduction}

将这四个文件放在仓库外部。编译器在使用前会验证每个 SHA-256。

- [fra.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.derivational.v1.tsv)
- [fra.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.inflectional.v1.tsv)
- [fra.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv)
- [fra](https://raw.githubusercontent.com/unimorph/fra/f672f8cceb2d5f5a1e2241b5622c8845f8274635/fra)

从项目根目录运行 `node scripts/morphology-french.mjs /path/to/files --check` 以逐字节比较索引。省略 `--check` 将重新生成它。应用程序和普通构建会使用编译后的数据，而不会接触源代码。

## 评估 {#evaluation}

运行 `node scripts/morphology-french-benchmark.mjs` 以处理本地回归集，或添加 `--index` 以在捆绑的索引中进行结构和拼写检查。对于单独的分词诊断，传递原始 [法语测试标签](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.test.gold.tsv) 文件的路径。编译器不会读取该文件。分段标签仅覆盖叶序列。它们与索引共享底层来源，不评估附着顺序或读音选择。
