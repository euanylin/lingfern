---
title: "马来语和印尼语的形态分析"
description: "查看马来语和印度尼西亚语共用的词汇资料，以及各自的分析限制。"
---

Lingfern 项目贡献者从以下来源改编了共享词典 `content/morphology-malindo.json`。改编后的数据提供于 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，附带 [完整条款](../../../public/licenses/lingfern/CC-BY-4.0.txt) 以及 Wordnet Bahasa 的版权和许可通知。保留这些署名，识别修改部分，并在重新分发时包含相应的通知。

## 来源与改动 {#sources-and-changes}

- [MALINDO Morph · 2024](https://github.com/matbahasa/MALINDO_Morph/tree/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3), Hiroki Nomoto, Hannah Choi, David Moeljadi & Francis Bond. [项目文档与许可声明 · CC BY 4.0](https://github.com/matbahasa/MALINDO_Morph/blob/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3/readme.md). Nomoto et al. (2018), *MALINDO Morph*. Nomoto (2020), [Towards genuine stemming and lemmatization in Malay/Indonesian](https://www.anlp.jp/proceedings/annual_meeting/2020/pdf_dir/F4-3.pdf).
- [Wordnet Bahasa](https://github.com/omwn/omw-data/tree/406bf83b3c507a3d1f26e88252d5d66893fd36bf/wns/msa) 来自 Open Multilingual Wordnet，版权归 Francis Bond 及贡献者所有（2011–2015）。[MIT 原始声明](../../../public/licenses/malindo-morphology/Wordnet-Bahasa-MIT.txt)列出了全部版权人。印尼语和标准马来语的词元字段分别为语言归属和词类提供依据，未收录释义。
- Lingfern 从 Kamus、Leipzig、Frogstory-David 和 Melayu-Standard-Lisan 中选择已验证的 MALINDO 行（`cc` 和 `ec`）。它过滤拼写和不支持的分析，将形式和语系与两个词典进行匹配，应用拼写和类别规则，通过重建其表面形式来检查每条路径，合并相同的路径，并压缩最终结果。源ID标识了路径的证据。一个ID可以指代生成形式的主动形式或底层宿主形式。
- 一个及物动词词干可以许可一个裸形和一个被动形式。一些有产的词尾在两种语言之间保留时置信度较低。已知名词的定期重复以及附带的代词或助词会 在查询时与许可的宿主进行比对。 Lingfern 提供生成的句法树、排序、拼写变更、语言偏好及解释。重叠拼写、词形化形式、口语表达、字典不完整以及依附关系不确定的情况可能需要人工判断。

## 离线重新构建 {#offline-rebuild}

使用项目指定的 Node.js 版本。从固定 URL 中保存 `malindo_dic_2024.tsv`、`wn-data-ind.tab` 和 `wn-data-zsm.tab` 的精确字节内容，并将其保存到 `scripts/morphology-malindo-sources.json` 中，文件名分别为这些文件。在仓库根目录运行 `node scripts/morphology-malindo.mjs /path/to/files --check` 以验证哈希值并重现检出的字节内容。省略 `--check` 以重新生成包。在编译或分析过程中不会使用网络。

可选外部评估所用的标注数据 · [UniMorph Indonesian](https://github.com/unimorph/ind) · Clara Vania, Totok Suhardijanto & Zahroh Nuriah. 不参与构建，也不包含在分发的词典中。
