---
title: "多语言形态词典的数据来源与覆盖范围"
description: "查阅包括日语和现代标准阿拉伯语在内的 13 种语言的词典来源、词条筛选方法、分析限制与重建步骤。"
---

Lingfern 以 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 发布这十三种语言的编译数据，可离线查看[许可全文](../../../public/ipa/CC-BY-SA-4.0.txt)。下文分别列出各组件原有的许可条款。数据包、应用代码和评测材料彼此独立。

## 英语维基词典 {#english-wiktionary}

© [English Wiktionary contributors](https://en.wiktionary.org/wiki/Wiktionary:Copyrights)，采用 CC BY-SA 4.0 许可。使用词条时，请在 [English Wiktionary](https://en.wiktionary.org/wiki/Special:Search) 的语言部分及其 **View history**（查看历史）标签页中引用头词。地址为 `https://en.wiktionary.org/wiki/HEADWORD#LANGUAGE`，其中头词已进行 URL 编码，空格替换为下划线。对于词形变化和不同拼写形式，请参见相关词根及其完整拼写形式的条目。[示例条目](https://en.wiktionary.org/wiki/学校#Japanese) 和 [编辑历史](https://en.wiktionary.org/w/index.php?title=学校&action=history)。

语言文件经过了 [kaikki.org](https://kaikki.org/dictionary/) 次处理，提取自 2026-10-01 英文维基词典数据备份，于 2026-10-30 使用 [Wiktextract](https://github.com/tatuylonen/wiktextract/tree/19f9a3006a405fb7bfb40193dca41c7117a009a5) 和 [wikitextprocessor](https://github.com/tatuylonen/wikitextprocessor/tree/6f96ddf5f3466707f1869fe6618390fd77dfd109) 提取。感谢 Tatu Ylonen 及提取工具贡献者。以下源 URL 可能指向更新的快照。

- [他加禄语](https://kaikki.org/dictionary/Tagalog/kaikki.org-dictionary-Tagalog.jsonl.gz) · `tl`
- [斯瓦希里语](https://kaikki.org/dictionary/Swahili/kaikki.org-dictionary-Swahili.jsonl.gz) · `sw`
- [越南语](https://kaikki.org/dictionary/Vietnamese/kaikki.org-dictionary-Vietnamese.jsonl.gz) · `vi`
- [泰语](https://kaikki.org/dictionary/Thai/kaikki.org-dictionary-Thai.jsonl.gz) · `th`
- [波斯语](https://kaikki.org/dictionary/Persian/kaikki.org-dictionary-Persian.jsonl.gz) · `fa`
- [印地语](https://kaikki.org/dictionary/Hindi/kaikki.org-dictionary-Hindi.jsonl.gz) · `hi`
- [乌尔都语](https://kaikki.org/dictionary/Urdu/kaikki.org-dictionary-Urdu.jsonl.gz) · `ur`
- [泰米尔语](https://kaikki.org/dictionary/Tamil/kaikki.org-dictionary-Tamil.jsonl.gz) · `ta`
- [希伯来语](https://kaikki.org/dictionary/Hebrew/kaikki.org-dictionary-Hebrew.jsonl.gz) · `he`
- [韩语](https://kaikki.org/dictionary/Korean/kaikki.org-dictionary-Korean.jsonl.gz) · `ko`
- [日语](https://kaikki.org/dictionary/Japanese/kaikki.org-dictionary-Japanese.jsonl.gz) · `ja`
- [中文](https://kaikki.org/dictionary/Chinese/kaikki.org-dictionary-Chinese.jsonl.gz) · `zh`
- [阿拉伯语](https://kaikki.org/dictionary/Arabic/kaikki.org-dictionary-Arabic.jsonl.gz) · `ar`

Lingfern 根据语言、文字和可用的词类对条目进行筛选，标准化拼写，选择屈折和结构化复合词、前缀和重复形式信息，合并重复记录，并压缩数据。中文包还包含字符位置计数和变体对应关系。乌尔都语包采用了来自印地语词头的明确乌尔都语拼写。阿拉伯语包使用了补充功能词读音。索引中不包含定义和例句。 Lingfern 生成了建议的结构和排序。

## 日语 {#japanese}

该应用程序使用了 [JMdict](https://www.edrdg.org/dokuwiki/doku.php?id=wiki_index.php_jmdict-edict_dictionary_project)，版权属于 James William Breen 及电子词典研究与开发小组，授权方式为 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。详情请参见 [EDRDG 许可声明](https://www.edrdg.org/edrdg/licence.html)、[HTML 源码中的本地副本](../../../public/licenses/multilingual-morphology/EDRDG-licence.txt) 以及 [Wiki 格式中的项目文档](../../../public/licenses/multilingual-morphology/JMdict-documentation.txt)。

英文版由 [scriptin/jmdict-simplified](https://github.com/scriptin/jmdict-simplified) 在 [release 3.6.2+20261215195728](https://github.com/scriptin/jmdict-simplified/releases/download/3.6.2%2B20261215195728/jmdict-eng-3.6.2%2B20261215195728.json.zip) 版本中转换为 JSON 格式。Lingfern 选择书写形式、读音、词类、常用形式以及动词和形容词类别，然后将其与日本维基词典数据结合。它不提供 JMdict 释义。

## 现代标准阿拉伯语 {#modern-standard-arabic}

[Camel Morph MSA v1.0](https://github.com/CAMeL-Lab/camel_morph) © 2024 由 [纽约大学阿布扎比校区](https://nyuad.nyu.edu) 提供，许可协议为 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。[本地许可文本](../../../public/licenses/lingfern/CC-BY-4.0.txt)

Christian Khairallah, Salam Khalifa, Reham Marzouk, Mayar Mohamadein Nassar and Nizar Habash (2024). [Camel Morph MSA. A Large-Scale Open-Source Morphological Analyzer for Modern Standard Arabic](https://aclanthology.org/2024.lrec-main.240/). LREC-COLING 2024.

Lingfern 从[官方数据库](https://raw.githubusercontent.com/CAMeL-Lab/camel_morph/aaa39653c2a53ebacf087f0b98e7f7cfb55cca81/official_releases/lrec-coling2024_release/databases/camel-morph-msa/camel_morph_msa_v1.0.db)中选择并压缩了词干、词形变化拼写、词根、验证过的模式、语法特征、附着词记录、兼容性表和词项权重。它省略了专有名词类、回退条目和释义。该应用程序提供自己的匹配、实现和排序代码。组合数据包包含上述额外的维基词典读音。

## 复现构建结果 {#reproduction}

原始文件名、源地址和SHA-256校验值位于Lingfern源代码分发中的`scripts/morphology-dictionaries-sources.json`中。请将原始文件保留在应用程序外部。解压已锁定的JMdict英文文件至`jmdict-eng.json`。从仓库根目录，Node 24 可重现并检查打包数据（离线使用）。

```sh
node scripts/morphology-dictionaries.mjs /path/to/sources --check
```

普通应用构建和本地分析器不会向源服务发送请求。
