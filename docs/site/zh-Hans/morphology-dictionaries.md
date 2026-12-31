---
title: "多语言形态词典的数据来源与覆盖范围"
description: "查阅包括日语和现代标准阿拉伯语在内的 13 种语言的词典来源、词条筛选方法、分析限制与重建步骤。"
---

Lingfern 以 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 发布这十三种语言的编译数据，可离线查看[许可全文](../../../public/ipa/CC-BY-SA-4.0.txt)。下文分别列出各组件原有的许可条款。数据包、应用代码和评测材料彼此独立。

## 英语维基词典 {#english-wiktionary}

© [英文维基词典贡献者](https://en.wiktionary.org/wiki/Wiktionary:Copyrights)，依据 CC BY-SA 4.0 许可使用。为单个词条注明出处时，请在[英文维基词典](https://en.wiktionary.org/wiki/Special:Search)中找到对应词头和语言小节，并查看 **View history**（查看历史）标签页。词条地址为 `https://en.wiktionary.org/wiki/HEADWORD#LANGUAGE`，请把词头中的空格换成下划线，再对词头做 URL 编码。遇到屈折形式或其他拼写时，还要核对链接指向的原形和完整拼写对应的词条。[词条例子](https://en.wiktionary.org/wiki/学校#Japanese)与[编辑历史](https://en.wiktionary.org/w/index.php?title=学校&action=history)。

各语言文件来自 [kaikki.org](https://kaikki.org/dictionary/) 处理后的提取结果。数据源是 2026-10-01 的英文维基词典快照，提取日期为 2026-10-30，所用工具为 [Wiktextract](https://github.com/tatuylonen/wiktextract/tree/19f9a3006a405fb7bfb40193dca41c7117a009a5) 和 [wikitextprocessor](https://github.com/tatuylonen/wikitextprocessor/tree/6f96ddf5f3466707f1869fe6618390fd77dfd109)。感谢 Tatu Ylonen 和提取工具的贡献者。下方链接可能已指向更新的快照。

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

Lingfern 按语言、文字系统和可用词类筛选词条，统一拼写，提取屈折词形和有结构标注的复合、词缀、重叠信息，去重后压缩。中文词包还包含汉字在词中各位置的频数和异体字对应关系。乌尔都语词包收录印地语词条中明确列出的乌尔都语拼写。阿拉伯语词包补充了功能词的词形分析。索引不含释义或例句。结构分析和排序由 Lingfern 完成。

## 日语 {#japanese}

Lingfern 使用的 [JMdict](https://www.edrdg.org/dokuwiki/doku.php?id=wiki_index.php_jmdict-edict_dictionary_project) 采用 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 许可，版权归 James William Breen 和 Electronic Dictionary Research and Development Group 所有。参见 [EDRDG 许可声明](https://www.edrdg.org/edrdg/licence.html)、[HTML 源码格式的本地副本](../../../public/licenses/multilingual-morphology/EDRDG-licence.txt)和 [Wiki 格式的本地项目文档](../../../public/licenses/multilingual-morphology/JMdict-documentation.txt)。

Lingfern 使用[英文版 JMdict JSON 数据](https://github.com/scriptin/jmdict-simplified)，来源为 [scriptin/jmdict-simplified](https://github.com/scriptin/jmdict-simplified/releases/download/3.6.2%2B20261215195728/jmdict-eng-3.6.2%2B20261215195728.json.zip)。日语词典将其中的拼写、读音、词类、常用形式和动词、形容词类别与维基词典中的日语数据合并，不收录 JMdict 的释义。

## 现代标准阿拉伯语 {#modern-standard-arabic}

[Camel Morph MSA](https://github.com/CAMeL-Lab/camel_morph) © 2024 [New York University Abu Dhabi](https://nyuad.nyu.edu)，采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 许可。[许可全文的本地副本](../../../public/licenses/lingfern/CC-BY-4.0.txt)

Christian Khairallah, Salam Khalifa, Reham Marzouk, Mayar Mohamadein Nassar and Nizar Habash (2024). [Camel Morph MSA. A Large-Scale Open-Source Morphological Analyzer for Modern Standard Arabic](https://aclanthology.org/2024.lrec-main.240/). LREC-COLING 2024.

Lingfern 从[官方数据库](https://raw.githubusercontent.com/CAMeL-Lab/camel_morph/aaa39653c2a53ebacf087f0b98e7f7cfb55cca81/official_releases/lrec-coling2024_release/databases/camel-morph-msa/camel_morph_msa_v1.0.db)选取并压缩词干、词元拼写、词根、已验证的词型、语法特征、附着词记录、兼容性表和词汇权重，排除专名类别、回退条目和释义。匹配、词形生成和排序由应用完成。合并后的词包也包含上文注明来源的维基词典补充词形分析。

## 复现构建结果 {#reproduction}

`scripts/morphology-dictionaries-sources.json` 列出原始文件名、来源地址和 SHA-256 校验值。请将原件放在应用目录外，把指定的英文版 JMdict 解压为 `jmdict-eng.json`。在仓库根目录使用项目指定的 Node.js 环境运行下列命令，即可离线重建并校验词包。

```sh
node scripts/morphology-dictionaries.mjs /path/to/sources --check
```

常规构建和本地分析都不会向上游数据源发送请求。
