---
title: "意大利语、西班牙语与葡萄牙语的构词数据"
description: "对照三种语言的派生和屈折资料，说明词典如何处理拼写变化、不规则词形和附着代词。"
---

改编后的词典 `content/morphology-{it,es,pt}.json` 和字符计数 `content/morphology-profiles.json` 均按 [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/) 许可发布。[许可全文](../../../public/ipa/CC-BY-SA-3.0.txt) 可离线查阅。请注明原始项目及其贡献者，以及维基词典、维基百科和 Lingfern 的贡献者，说明所作改动，并在改编数据时遵守适用的“相同方式共享”条款。

## 来源与改动 {#sources-and-changes}

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/)。[意大利语](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/ita)、[西班牙语](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/spa)和[葡萄牙语](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/por)的派生与屈折数据文件提供来自维基词典的派生词与基词配对、词类、词缀和屈折形式。[源数据许可](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license)。
- [UniMorph](https://unimorph.github.io/) 贡献者。Lingfern 参照[意大利语](https://github.com/unimorph/ita/blob/fa2cc6ce173643e748bd8f4162709365bdc98805/README.md)、[西班牙语](https://github.com/unimorph/spa/blob/b9655efb0e5ce0f99809badaa7f4e93017ab8430/README.md)和[葡萄牙语](https://github.com/unimorph/por/blob/fc2778e08e2da476d9d2f27f15f218b1cbb25ad5/README.md)的动词变位表，补齐缺失的词形。各链接指向的发布页均列有署名信息和 CC BY-SA 3.0 条款。
- Khuyagbaatar Batsuren 与 [SIGMORPHON 2022 共享任务团队](https://aclanthology.org/2022.sigmorphon-1.11/)。[意大利语](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/ita.word.train.tsv)和[西班牙语](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/spa.word.train.tsv)的单词切分训练集用于识别整词和词内边界，也可帮助找出意大利语复合词候选。参见[原始数据许可与上游署名](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license)。葡萄牙语分析未使用 SIGMORPHON 数据集。
- 各分析器沿父节点链接做广度优先搜索的方法改编自 Avinash Bhojanapalli 的 [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs)。代码附有原始 [MIT 许可声明](../../../public/licenses/english-morphology/Crosstem-MIT.txt)。

Lingfern 统一 Unicode 编码形式，映射语法特征组合，滤除词类冲突和构词关系不明确的词对，补充部分拼写交替和不规则词形，再按词元编排可逆的改写规则。分析器根据这些词典中连续三个字符的量化频数安排本地查询顺序。候选排序只供参考，推断得出或存在歧义的分析可能需要修正。

部分规则参考了以下语法资料。词包不另附表格或录音。

- 意大利语分词的一致关系参照 [Treccani 的说明](https://www.treccani.it/enciclopedia/participio_%28La-grammatica-italiana%29/)。助动词形式和代词组合参照 [Zanichelli](https://staticmy.zanichelli.it/catalogo/assets/a03.9788808128300.pdf#page=24)、[Collins](https://www.collinsdictionary.com/it/coniugazione/italiano/avere) 和 [Treccani](https://www.treccani.it/enciclopedia/pronomi-personali_%28La-grammatica-italiana%29/)。
- 西班牙语动词后接附着代词时的重音标注遵循 [RAE 拼写指南](https://www.rae.es/diccionario-estudiante/docs/ortografia.pdf#page=16)。
- 葡萄牙语的不规则形式对照了 [Infopédia 的 morrer 词条](https://www.infopedia.pt/dicionarios/verbos-portugueses/morrer)以及 Priberam 的 [repor](https://dicionario.priberam.org/conjugar/reposto) 和 [eleger](https://www.dicionario.priberam.org/conjugar/eleger) 词条。
- 葡萄牙语拼写和后附代词的处理依据 Ciberdúvidas 对[过去时词尾 -ámos](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-norma-e-as-terminacoes--amos-e--amos/27730)、[代词附着](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/pronomes-pessoais/6149)以及 [-lo 和 -no 两种形式](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-origem-de--lo-e--no-pronome-pessoal--o/34400)的说明。

## 复现构建结果 {#reproduction}

使用 `scripts/morphology-romance-sources.json` 中指定的 URL 和 SHA-256 值。将构建所需的 12 个文件按清单中的文件名放在同一个本地目录里。西班牙语屈折数据的两个分片都要放入，另请核对葡萄牙语文件 `pt.inflectional.v1.tsv` 和没有扩展名的 UniMorph 文件 `ita`、`spa`、`por`。另有 4 个开发和测试文件可按需准备，不参与编译。

在仓库根目录使用项目指定的 Node.js 环境运行下列命令。重建索引时，去掉编译命令中的 `--check`。校验在本机读取公开数据和合成回归样例。

```sh
node scripts/morphology-romance.mjs /path/to/files --check
node scripts/morphology-romance-benchmark.mjs --check
node scripts/morphology-romance-benchmark.mjs --evaluation --check
node scripts/morphology-romance-benchmark.mjs --index
node scripts/morphology-romance-benchmark.mjs it /path/to/files/ita.word.test.gold.tsv
node scripts/morphology-romance-benchmark.mjs es /path/to/files/spa.word.test.gold.tsv
```

可选的 SIGMORPHON 检查只针对由受支持的小写字母组成的词，核对叶节点序列是否完全一致。来源数据与其他词典有重叠。这项检查无法验证父节点顺序、类别或语法特征。
