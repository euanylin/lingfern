---
title: "基于屈折范式的多语言词形分析"
description: "介绍德语、俄语、波兰语、匈牙利语和芬兰语的屈折表来源，以及从表中识别词形与还原词干的限制。"
---

`content/morphology-{de,ru,pl,hu,fi}.json` 中改编后的词典、`content/morphology-paradigm-profiles.json` 中的字符计数以及来自原始材料的测试条目，均按 [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/) 共享。[许可全文](../../../public/ipa/CC-BY-SA-3.0.txt)可离线查阅。注明以下项目及贡献者，以及 Lingfern 贡献者，识别所作的修改，并在对这些数据的改编中保留共享相同条款。

## 来源 {#sources}

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/)。Lingfern 使用 [v1 版本](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a) 用于德语、俄语、波兰语、匈牙利语和芬兰语的派生形式，以及俄语、匈牙利语和芬兰语的屈折形式。请致谢贡献的 Wiktionary 编辑者。
- Khuyagbaatar Batsuren · [SIGMORPHON 2022 共享任务团队](https://aclanthology.org/2022.sigmorphon-1.11/)。[俄语和匈牙利语词级训练集](https://github.com/sigmorphon/2022SegmentationST/tree/ac161e1107e423577e922b05f8c43c6ebad6722a/data) 提供分词证据和精确的复合词对。开发集和测试集标签仅用于可选的对比命令。
- [UniMorph 项目](https://unimorph.github.io/) 及其贡献者。[德语](https://github.com/unimorph/deu/tree/d226d2112d3490d8f04ece10d4538123d4297a39) 和 [匈牙利语](https://github.com/unimorph/hun/tree/20d5e04211bbab3dd689c99637356a8eab7c5fd7) 部分感谢英语维基词典。匈牙利语转换由 Christo Kirov、Ryan Cotterell 和 Khuyagbaatar Batsuren 完成，验证由 Judit Ács 和 Gábor Bella 完成。[俄语](https://github.com/unimorph/rus/tree/50dcabfd0a04bd4d187ffb0d5cdd54af94863dec) 和 [芬兰语](https://github.com/unimorph/fin/tree/fe0a2707244ed2ce2fe5d92a4a57c92271b32e1f) 版本感谢维基百科贡献者。
- [UniMorph Polish](https://github.com/unimorph/pol/tree/021f30fde6529be8433ec2f0e41b062f1c694c4c) · `pol.xz` · [Słownik gramatyczny języka polskiego (SGJP)](https://sgjp.pl/). 作者 · Marcin Woliński, Zygmunt Saloni, Robert Wołosz, Włodzimierz Gruszczyński, Danuta Skowrońska & Zbigniew Bronk. 转换为 UniMorph 格式 · Witold Kieraś. Saloni et al., *Słownik gramatyczny języka polskiego*, 第 3 版 (2015). Woliński & Kieraś, *The On-Line Version of Grammatical Dictionary of Polish* (LREC 2016). 另有一份维基词典文件 `pol`，仅用于对照。
- 遍历采用了 Avinash Bhojanapalli 的 [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs)。原始的 [MIT 通知](../../../public/licenses/english-morphology/Crosstem-MIT.txt) 随附该实现。

## 改动与限制 {#modifications-and-limits}

Lingfern 将拼写标准化为NFC形式，并保留单个单词、拼写派生、特征束以及有据可查的词根特定编辑。它会去重行数据，排除不支持的多词和否定派生形式，对相同编辑进行分组，并分别压缩每个词典。字符计数的顺序决定了拉丁字母查找的可能性。它们永远不会建立派生关系。复合词猜测、productive扩展和竞争性读法被标记为不确定。

- 德语查找会折叠大小写。编译器根据不定式证据恢复可分离的词组，排除截断的复合词，并在保留以-e结尾的形式的同时，增加现代无标记的宾格形式。分析器能够区分连接元素与格后缀，并处理不连续的分词标记。
- 俄罗斯语言查找在缺少 ё 符号时会作为降级处理。编译器会现代化最终的硬音符号，填补不同来源之间的空白，并过滤掉与过去分词重复的时态标签。反身后缀可以跟在单独证实的有限形式之后。连词保持其完整形式以及围绕 о 或 е 的表面词干。补充形式单独列出。
- 第二人称 -sz 和 -cie 词形的标签根据单数和复数进行对齐。完美时动词的合成非过去时形式获得将来时。肯定分词和动名词保留其变格形式。编译器还排除了缺少最终 NEG 标签的否定主动分词。
- 匈牙利语使用带有外部格标记的已知所有格形式，包括同化后缀。芬兰语允许在所有格前使用格标记，并允许有界附着语序。编译器会过滤引用被占有词或已变格词作为新词类的示例。它将选定的芬兰语屈折类扩展到 käsi、vuosi、kieli、päivä 和 sade。芬兰语施事名词为 -aja/-äjä 和 -ija/-ijä 使用独立的类别。
- `scripts/morphology-supplements.mjs` 列出了额外的词形变化、类型修正和关系，但这些内容的优先级较低。这些分析描述了孤立词的若干读法。词化意义、方言、专有名词、不常见的复合词以及高度产生成的形式可能需要人工分析。

## 复现构建结果 {#reproduction}

使用项目 Node 版本和依赖项，加上 `xz` 命令。将原始字节保存到 `scripts/morphology-paradigms-sources.json` 中的基名下。它列出了不可变的 URL 和 SHA-256 值。 16 构建输入包括五个 MorphyNet 派生表、三个屈折表（保持俄语 ZIP 文件不变）、两个 SIGMORPHON 训练文件，以及 UniMorph `deu`、`rus`、`pol.xz`、`hun`、`fin.1` 和 `fin.2`。不要解压或重命名两个压缩输入文件。

```sh
node --max-old-space-size=4500 scripts/morphology-paradigms.mjs /path/to/files --check
node scripts/morphology-paradigms-benchmark.mjs --check
node scripts/morphology-paradigms-benchmark.mjs --review --check
node scripts/morphology-paradigms-benchmark.mjs --evaluation
node scripts/morphology-paradigms-benchmark.mjs --index
node scripts/morphology-paradigms-benchmark.mjs --projections
node scripts/morphology-paradigms-benchmark.mjs ru /path/to/files/rus.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs hu /path/to/files/hun.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs de /path/to/files/deu.inflectional.v1.tsv
node scripts/morphology-paradigms-benchmark.mjs pl /path/to/files/pol
```

在编译器中省略 `--check` 以重新生成所有词典和查找档案。普通构建和运行时分析无需访问这些仓库。

回归、复审以及未经过滤的源样本在每种语言中使用不重叠的标注词汇表。复审集在筛选出竞争性案例和无标记复合词后检查源示例。未经过滤的集保留这些冲突以便诊断。可选的 SIGMORPHON 对比分析测量叶序列，但无法确定内部附着、词类或屈折准确性。单独的德语 MorphyNet 和波兰语 UniMorph 文件则通过词根、拼写、格和数来测量名词词典的重叠度。上游来源存在重叠。
