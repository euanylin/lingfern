---
title: "法语形态词典的编制与评估"
description: "说明法语 MorphyNet 等词汇资料如何转换为本地索引，列出数据许可、构建步骤与评估方法。"
---

## 来源与使用条款 {#sources-and-terms}

Lingfern 改编的法语索引 `content/morphology-fr.json` 按 [CC BY-SA 3.0 通用版](https://creativecommons.org/licenses/by-sa/3.0/) 许可发布。[许可全文](../../../public/ipa/CC-BY-SA-3.0.txt) 可离线查阅。请注明原始项目、维基词典贡献者和 Lingfern 贡献者，说明所作改动，并在改编数据时遵守适用的“相同方式共享”条款。

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/)，[法语数据](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/fra)。[源数据许可](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license)涵盖来自维基词典的词对、词类、屈折形式和切分信息。
- Khuyagbaatar Batsuren，[SIGMORPHON 2022 共享任务团队](https://aclanthology.org/2022.sigmorphon-1.11/)，[法语单词切分训练集](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv)，[CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license)。该任务的数据来自 Wiktionary、MorphyNet、UniMorph 和 Universal Dependencies。Lingfern 用训练集识别复合词内部的边界、整词和反复出现的词干。
- [UniMorph 贡献者提供的法语屈折范式](https://github.com/unimorph/fra/tree/f672f8cceb2d5f5a1e2241b5622c8845f8274635)，[CC BY-SA 3.0](https://github.com/unimorph/fra/blob/f672f8cceb2d5f5a1e2241b5622c8845f8274635/README.md)。Lingfern 仅为屈折词典已收录的动词补齐缺失的变位形式。
- 法语和[英语分析器](../../../public/licenses/english-morphology/README.md)都沿父节点链接做广度优先搜索。该方法改编自 Avinash Bhojanapalli 的 [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs)，改编部分适用 [MIT 许可声明](../../../public/licenses/english-morphology/Crosstem-MIT.txt)。

Lingfern 统一 Unicode 编码形式，映射语法特征，滤除相互冲突的词条和构词关系不明确的分析，补充不规则词形，记录表层拼写变化，并按屈折范式归纳允许的改写规则。分析器在本机还原结构树并对候选结果排序。推断出的关系和有歧义的分析需要人工核对。收录范围随词元、拼写、语体和分析方式而异。

## 复现构建结果 {#reproduction}

将这四个文件放在仓库外的同一目录。编译器在使用前会核对各文件的 SHA-256 校验值。

- [fra.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.derivational.v1.tsv)
- [fra.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.inflectional.v1.tsv)
- [fra.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv)
- [fra](https://raw.githubusercontent.com/unimorph/fra/f672f8cceb2d5f5a1e2241b5622c8845f8274635/fra)

从项目根目录运行 `node scripts/morphology-french.mjs /path/to/files --check` 以逐字节比较索引。去掉 `--check` 即可重新生成索引。应用运行和常规构建直接使用已编译的数据，无需访问上游数据源。

## 评估 {#evaluation}

运行 `node scripts/morphology-french-benchmark.mjs` 执行本地回归测试。加上 `--index` 则改为检查整个内置索引的结构和拼写。若要单独检查语素切分结果，请在命令后附上原始[法语测试标签](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.test.gold.tsv)文件的路径。编译器不会读取该文件。切分标签仅标注叶节点的序列，与索引有共同的数据来源，无法据此评估词缀的附着顺序或判断哪种词形分析更合适。
