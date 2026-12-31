---
title: "土耳其语词干与后缀分析"
description: "说明 TRmorph 和 Turkish Morphology Lexicon 分别提供哪些词干、词类和音变信息，以及本地索引的重建方法。"
---

Lingfern 使用两部词典建立本地土耳其语索引。

- Çağrı Çöltekin 的 [TRmorph](https://github.com/coltekin/TRmorph/tree/fbceb1133fbdc51bd63693d448b7cb75672e2256) 提供词干类别、特殊语音交替、动词类别、时间表达、代词和专名。[原始 MIT 许可声明](../../../public/licenses/turkish-morphology/TRmorph-LICENSE.txt)
- turkish-nlp-suite 的 [Turkish Morphology Lexicon](https://github.com/turkish-nlp-suite/turkish-morph-lexicon/tree/680cbe5b56ba98c875408d8af4214c056b567297) 提供名词、动词、形容词和代词的词根、由单个词构成的副词条目、领属复合词和专名。[原始 MIT 许可声明](../../../public/licenses/turkish-morphology/TMorph-LICENSE.txt)

编译器从支持的词类中选取单词条目，按土耳其语拼写规则统一大小写，保留扬抑符，将标注的词干交替转成标记。词元和词类都相同的条目会合并，来源信息保留。专名索引用来识别撇号前的专名词干，也能佐证词典中单独收录的完整名词。Lingfern 在本机生成后缀序列并排序。词条能为词汇分析提供依据，自动生成的中间形式和解释仍需核对。

## 离线重新构建 {#rebuilding-offline}

按 `scripts/morphology-tr-sources.json` 中的文件名获取原件，存放在应用目录外。在仓库根目录使用项目指定的 Node.js 环境运行 `node scripts/morphology-tr.mjs /path/to/files` 可重建词包。追加 `--check` 可核对来源哈希、两份许可声明和随附词包。常规构建直接使用仓库中的词包。评测语料和外部分析器独立于应用。
