---
title: "马来语与印度尼西亚语的形态词典"
description: "介绍 MALINDO Morph 与 Wordnet Bahasa 的整合方式，说明两种语言在词缀、重叠形式和歧义分析上的限制。"
---

Lingfern 贡献者根据以下资料编制了共享词典 `content/morphology-malindo.json`。改编后的数据采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 许可协议，并附[完整条款](../../../public/licenses/lingfern/CC-BY-4.0.txt)及 Wordnet Bahasa 的版权与许可声明。再分发时请保留署名、注明修改内容，并附上适用的声明。

## 来源与改动 {#sources-and-changes}

- [MALINDO Morph（2024 年版）](https://github.com/matbahasa/MALINDO_Morph/tree/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3)由 Hiroki Nomoto、Hannah Choi、David Moeljadi 和 Francis Bond 编制，详见[项目文档与 CC BY 4.0 许可声明](https://github.com/matbahasa/MALINDO_Morph/blob/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3/readme.md)。另可参阅四人于 2018 年发表的 *MALINDO Morph* 论文及 Nomoto 于 2020 年发表的 [Towards genuine stemming and lemmatization in Malay/Indonesian](https://www.anlp.jp/proceedings/annual_meeting/2020/pdf_dir/F4-3.pdf)。
- [Wordnet Bahasa](https://github.com/omwn/omw-data/tree/406bf83b3c507a3d1f26e88252d5d66893fd36bf/wns/msa) 来自 Open Multilingual Wordnet，版权归 Francis Bond 及贡献者所有（2011–2015）。[MIT 原始声明](../../../public/licenses/malindo-morphology/Wordnet-Bahasa-MIT.txt)列出了全部版权人。印尼语和标准马来语的词元字段分别为语言归属和词类提供依据，未收录释义。
- Lingfern 从 Kamus、Leipzig、Frogstory-David 和 Melayu-Standard-Lisan 中选取已经核对的 MALINDO 条目（`cc` 和 `ec`）。先剔除拼写不合要求的词形和不支持的分析，再将词形、词族与两部词典匹配。应用拼写和词类规则后，逐条还原词形，验证每条分析路径，最后合并相同的路径并压缩结果。来源编号用于追溯分析依据，可能指向主动形式，也可能指向派生形式所依附的基础词。
- 同一个及物动词词干可能对应无词缀形式和被动形式。两种语言中部分能产性较高的词尾也会保留，但分析结果的置信度较低。查询时，系统会核对已知名词的规则重叠形式，以及代词或助词能否附着在相应的词上。Lingfern 据此生成形态树，排列候选结果，并说明拼写变化、语言偏好和分析依据。遇到同形词、词汇化形式、口语表达、词典缺漏或附着关系不明的情况，可能需要手动选择。

## 离线重新构建 {#offline-rebuild}

使用项目指定的 Node.js 版本。按 `scripts/morphology-malindo-sources.json` 中固定的网址下载 `malindo_dic_2024.tsv`、`wn-data-ind.tab`、`wn-data-zsm.tab`，将三个文件原样保存在同一目录，保留原文件名。在仓库根目录运行 `node scripts/morphology-malindo.mjs /path/to/files --check`，将命令中的目录替换为实际路径，即可校验文件哈希并核对重建结果与仓库版本是否逐字节一致。省略 `--check` 可重新生成资源包。编译和分析均可离线完成。

可选的外部评测还会读取由 Clara Vania、Totok Suhardijanto 和 Zahroh Nuriah 标注的 [UniMorph Indonesian](https://github.com/unimorph/ind)。这份资料不参与构建，也不包含在发布的词典中。
