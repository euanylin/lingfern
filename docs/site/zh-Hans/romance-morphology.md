---
title: "意大利语、西班牙语与葡萄牙语的构词数据"
description: "对照三种语言的派生和屈折资料，说明词典如何处理拼写变化、不规则词形和附着代词。"
---

Lingfern 按 [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/) 发布改编后的词典 `content/morphology-{it,es,pt}.json` 和 `content/morphology-profiles.json` 中的字符计数。[许可全文](../../../public/ipa/CC-BY-SA-3.0.txt)可离线查阅。注明源项目、其贡献者、维基词典和维基百科贡献者以及 Lingfern 贡献者的出处，识别变更内容，并保留适用于改编数据的共享相同条款。

## 来源与改动 {#sources-and-changes}

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/)。v1 的派生和屈折文件为 [意大利语](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/ita)、[西班牙语](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/spa) 和 [葡萄牙语](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/por) 提供了来自维基词典的父词对、分类、词缀和屈折形式。[源许可](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license)。
- [UniMorph](https://unimorph.github.io/) 贡献者。Lingfern 为 [意大利语](https://github.com/unimorph/ita/blob/fa2cc6ce173643e748bd8f4162709365bdc98805/README.md)、[西班牙语](https://github.com/unimorph/spa/blob/b9655efb0e5ce0f99809badaa7f4e93017ab8430/README.md) 和 [葡萄牙语](https://github.com/unimorph/por/blob/fc2778e08e2da476d9d2f27f15f218b1cbb25ad5/README.md) 的词形变化模式填充了缺失的动词格。每个版本的发布均列出了其归属信息和 CC BY-SA 3.0 条款。
- Khuyagbaatar Batsuren · [SIGMORPHON 2022 共享任务团队](https://aclanthology.org/2022.sigmorphon-1.11/)。[意大利语](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/ita.word.train.tsv) 和 [西班牙语](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/spa.word.train.tsv) 词训练划分提供了整词和边界证据，包括意大利语复合词候选。[源许可证及上游引用](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license)。葡萄牙语未使用 SIGMORPHON 划分。
- 共享的广度优先父节点搜索由 Avinash Bhojanapalli 基于 [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) 进行了改进。其 [MIT 许可](../../../public/licenses/english-morphology/Crosstem-MIT.txt) 随附该实现。

Lingfern 对 Unicode 进行归一化，映射特征束，过滤冲突类别和不透明对，添加选定的拼写变体和不规则形式，并按词根编译可逆重写规则。它从这些词典中提取量化字符三元组计数，以对局部查找进行排序。推断或竞争的读音可能需要修正。读音顺序是一种启发式方法。

以下语法参考包含了具体规则。未捆绑额外的表格或记录。

- 意大利分词遵循[Treccani的协定描述](https://www.treccani.it/enciclopedia/participio_%28La-grammatica-italiana%29/)。助动词形式和复合代词遵循[Zanichelli](https://staticmy.zanichelli.it/catalogo/assets/a03.9788808128300.pdf#page=24)、[Collins](https://www.collinsdictionary.com/it/coniugazione/italiano/avere)和[Treccani](https://www.treccani.it/enciclopedia/pronomi-personali_%28La-grammatica-italiana%29/)。
- 西班牙语附着词的重音遵循[RAE拼写指南](https://www.rae.es/diccionario-estudiante/docs/ortografia.pdf#page=16)。
- 葡萄牙语的不规则形式已与[Infopédia中的morrer](https://www.infopedia.pt/dicionarios/verbos-portugueses/morrer)进行比对，同时也与Priberam中的[repor](https://dicionario.priberam.org/conjugar/reposto)和[eleger](https://www.dicionario.priberam.org/conjugar/eleger)进行了对比。
- 葡萄牙语的拼写和附词基于 Ciberdúvidas 关于 [过去式结尾 -ámos](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-norma-e-as-terminacoes--amos-e--amos/27730)、[代词附着](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/pronomes-pessoais/6149) 以及 [-lo 和 -no 形式](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-origem-de--lo-e--no-pronome-pessoal--o/34400) 的讨论。

## 复现构建结果 {#reproduction}

使用固定链接和 SHA-256 值（在 `scripts/morphology-romance-sources.json` 中）。将十二个构建输入放置在其对应的清单名称下，位于单个本地目录中。包含西班牙语屈折部分、名为 `pt.inflectional.v1.tsv` 的葡萄牙语文件以及无扩展名的 UniMorph 文件 `ita`、`spa` 和 `por`。四个开发和测试文件为可选，且不包含在编译过程中。

在仓库根目录下使用 Node 24, 运行以下命令。在编译命令中省略 `--check` 以重新生成索引。验证过程会本地读取公共数据和合成回归案例。

```sh
node scripts/morphology-romance.mjs /path/to/files --check
node scripts/morphology-romance-benchmark.mjs --check
node scripts/morphology-romance-benchmark.mjs --evaluation --check
node scripts/morphology-romance-benchmark.mjs --index
node scripts/morphology-romance-benchmark.mjs it /path/to/files/ita.word.test.gold.tsv
node scripts/morphology-romance-benchmark.mjs es /path/to/files/spa.word.test.gold.tsv
```

可选的 SIGMORPHON 检查会测量支持的全小写字母集合中的叶序列精确性。源数据与其他词典存在重叠。这些比较无法验证父节点顺序、类别或语法特征。
