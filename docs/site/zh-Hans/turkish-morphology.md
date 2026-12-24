---
title: "土耳其语词干与后缀分析"
description: "说明 TRmorph 和 Turkish Morphology Lexicon 分别提供哪些词干、词类和音变信息，以及本地索引的重建方法。"
---

Lingfern 从两个词典资源中构建本地土耳其语索引。

- [TRmorph 在 fbceb11](https://github.com/coltekin/TRmorph/tree/fbceb1133fbdc51bd63693d448b7cb75672e2256) 由 Çağrı Çöltekin 提供词干类别、特殊音变、动词类别、时间表达、代词和人名。[原始 MIT 通知](../../../public/licenses/turkish-morphology/TRmorph-LICENSE.txt)
- [土耳其形态词典（680cbe5）](https://github.com/turkish-nlp-suite/turkish-morph-lexicon/tree/680cbe5b56ba98c875408d8af4214c056b567297) 由 turkish-nlp-suite 提供，包含名词、动词、形容词和代词词根，单个词副词条目，所有格复合词和专有名词。[原始 MIT 通知](../../../public/licenses/turkish-morphology/TMorph-LICENSE.txt)

编译器从支持的词类中选择单词条目，使用土耳其拼写规则统一大小写，保留锐音符号，并将标注的词干交替形式转换为标志。它合并相同的词根和词类配对，并保留每个条目的来源。名字索引在撇号前授权一个专有名称词干。它还可以验证一个单独列出的完整名词。Lingfern本地生成并排序后缀链。一个词典条目支持词法分析，但不认证每一种生成的中间形式或解释。

## 离线重新构建 {#rebuilding-offline}

使用精确的文件名获取 `scripts/morphology-tr-sources.json` 中列出的文件。保持原始文件在应用程序外部。从仓库根目录使用 Node 24, 运行 `node scripts/morphology-tr.mjs /path/to/files` 以重建或追加 `--check` 以验证源哈希值，包括通知和打包文件。普通构建使用检入的包。评估语料和外部分析器与应用程序相互独立。
