---
title: "基于屈折范式的多语言词形分析"
description: "介绍德语、俄语、波兰语、匈牙利语和芬兰语的屈折表来源，以及从表中识别词形与还原词干的限制。"
---

改编后的词典 `content/morphology-{de,ru,pl,hu,fi}.json`、字符计数 `content/morphology-paradigm-profiles.json` 以及取自原始材料的测试条目均按 [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/) 许可发布。[许可全文](../../../public/ipa/CC-BY-SA-3.0.txt) 可离线查阅。请注明下列项目及其贡献者和 Lingfern 贡献者，说明所作改动，并在改编数据时遵守适用的“相同方式共享”条款。

## 来源 {#sources}

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/)。Lingfern 使用[这些数据文件](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a)分析德语、俄语、波兰语、匈牙利语和芬兰语的派生，以及俄语、匈牙利语和芬兰语的屈折变化。请注明参与贡献的维基词典编辑者。
- Khuyagbaatar Batsuren 与 [SIGMORPHON 2022 共享任务团队](https://aclanthology.org/2022.sigmorphon-1.11/)。[俄语和匈牙利语词级训练集](https://github.com/sigmorphon/2022SegmentationST/tree/ac161e1107e423577e922b05f8c43c6ebad6722a/data)提供语素切分的依据，标明复合词由哪两个成分组成。开发集和测试集的标注仅用于可选的对照检查。
- [UniMorph 项目](https://unimorph.github.io/)及其贡献者。[德语](https://github.com/unimorph/deu/tree/d226d2112d3490d8f04ece10d4538123d4297a39)和[匈牙利语](https://github.com/unimorph/hun/tree/20d5e04211bbab3dd689c99637356a8eab7c5fd7)数据注明来源为英文维基词典。匈牙利语数据由 Christo Kirov、Ryan Cotterell 和 Khuyagbaatar Batsuren 转换，Judit Ács 和 Gábor Bella 核验。[俄语](https://github.com/unimorph/rus/tree/50dcabfd0a04bd4d187ffb0d5cdd54af94863dec)和[芬兰语](https://github.com/unimorph/fin/tree/fe0a2707244ed2ce2fe5d92a4a57c92271b32e1f)数据也为维基百科贡献者署名。
- [UniMorph Polish](https://github.com/unimorph/pol/tree/021f30fde6529be8433ec2f0e41b062f1c694c4c) · `pol.xz` · [Słownik gramatyczny języka polskiego (SGJP)](https://sgjp.pl/). 作者 · Marcin Woliński, Zygmunt Saloni, Robert Wołosz, Włodzimierz Gruszczyński, Danuta Skowrońska & Zbigniew Bronk. 转换为 UniMorph 格式 · Witold Kieraś. Saloni et al., *Słownik gramatyczny języka polskiego*, 第 3 版 (2015). Woliński & Kieraś, *The On-Line Version of Grammatical Dictionary of Polish* (LREC 2016). 另有一份维基词典文件 `pol`，仅用于对照。
- 遍历方法改编自 Avinash Bhojanapalli 的 [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs)。代码附有原始 [MIT 许可声明](../../../public/licenses/english-morphology/Crosstem-MIT.txt)。

## 改动与限制 {#modifications-and-limits}

Lingfern 将拼写规范化为 NFC 形式，保留单词、标有类型的派生关系、语法特征组合和有词形依据的词元改写规则。编译器去除重复项和不支持的多词、否定范式，合并相同的改写规则，分别压缩每部词典。字符频数只用于安排拉丁字母词的查询顺序。复合词推测、按能产规则扩展的词形和有歧义的分析都会标为不确定。

- 德语查询不区分大小写。编译器根据不定式还原可分小品词，排除截断的复合词，保留仍在使用的 -e 与格形式，并补入现代德语无标记的与格形式。分析器能区分连接成分与格后缀，也能处理分布在词干两侧的分词标记。
- 俄语查询允许把漏写两点的 е 还原为 ё。编译器按现代拼写处理词尾硬音符号，用不同来源相互补缺，滤掉与过去分词重复的残缺时态标签。有独立证据的限定动词形式后可接反身后缀。参与复合的名词保留完整词形和连接元音 о 或 е 两侧的实际词干。经核对的异干互补形式另列。
- 波兰语第二人称词尾 -sz 和 -cie 分别标为单数和复数。完成体动词的综合式非过去时标为将来时。肯定式分词和动名词保留变格形式。编译器还排除末尾缺少 NEG 标签的否定式主动分词。
- 匈牙利语采用有词例支持的领属形式，格标记接在领属标记之后，也包括发生同化的后缀。芬兰语允许格标记先于领属标记，也允许有限的附着词序列。编译器会滤掉把带领属标记或已变格的词误列为新词元的条目。käsi、vuosi、kieli、päivä 和 sade 也适用选定的芬兰语屈折类别。施事名词的 -aja/-äjä 和 -ija/-ijä 分属不同类别。
- `scripts/morphology-supplements.mjs` 列出补充范式、按类型标注的修正和优先级较低的关系。这些分析只涵盖单个词在没有上下文时的部分可能解释。词汇化义、方言、专名、罕见复合词和能产性很高的形式可能需要人工分析。

德语中，如果词典同时收录两个名词及其派生关系，分析器可将 -en 识别为构词后缀。不可分前缀后不另加分词标记 ge-。以 -er 或 -em 结尾的形容词后若紧跟首字母大写的名词，分析器会参考该名词的性、数和格来排列候选。编辑器按优先级列出最多六种读法。如果同一读法有不同的构词结构，列表末尾还会显示最多两棵可单独选择的树。

匈牙利语输入可用 + 标出构词边界，分析器会核对有记录的词干变化和 -ik 派生。若名词有独立的屈折范式，且较短的复合成分在复数中变换词干，整词读法可能优先，复合词读法仍可选。若还有从动词中心语派生的记录，完整复合词树排在标有 MorphyNet 的读法之前。两种读法都保留修饰成分。

## 复现构建结果 {#reproduction}

使用项目指定的 Node.js 环境、依赖和 `xz` 命令。按 `scripts/morphology-paradigms-sources.json` 中的文件名、来源网址和 SHA-256 校验值准备 16 份原始文件。MorphyNet 提供五种语言的派生表和俄语、匈牙利语、芬兰语的三份屈折表，另需两份 SIGMORPHON 训练文件和六份 UniMorph 文件（`deu`、`rus`、`pol.xz`、`hun`、`fin.1`、`fin.2`）。俄语 ZIP 和波兰语 XZ 文件须保留原名和压缩格式。

```sh
node --max-old-space-size=4500 scripts/morphology-paradigms.mjs /path/to/files --check
node scripts/morphology-paradigms-benchmark.mjs --check
node scripts/morphology-paradigms-benchmark.mjs --review --check
node scripts/morphology-paradigms-benchmark.mjs --evaluation --check
node scripts/morphology-paradigms-benchmark.mjs --index
node scripts/morphology-paradigms-benchmark.mjs --projections
node scripts/morphology-paradigms-benchmark.mjs ru /path/to/files/rus.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs hu /path/to/files/hun.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs de /path/to/files/deu.inflectional.v1.tsv
node scripts/morphology-paradigms-benchmark.mjs pl /path/to/files/pol
```

省略 `--check` 即可重新生成词典和查询配置。常规构建和本机分析都无需访问源仓库。

加上 `--check` 后，每种语言的每组样本都按同一标准验收。200 个分析项中至少 170 个首选命中，100 个对照词中误拆不超过 3 个。

每种语言的回归集、复核集和未筛选样本使用互不重叠的标注词表。复核集排除了格有多种解读的词形和未标出构词边界的复合词，未筛选样本保留这些例子供诊断。SIGMORPHON 对照只比较叶节点序列，无法验证内部附着关系、词类或屈折分析。另用德语 MorphyNet 和波兰语 UniMorph 文件，按词元、拼写、格和数比对名词词典的重合度。上游数据来源有重叠。
