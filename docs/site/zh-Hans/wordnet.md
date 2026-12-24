---
title: "英英词典的数据来源与释义整理"
description: "本地英英词典采用 Open English WordNet 2025 版。本文列出原始数据、词义与例句的处理方式和署名要求。"
---

词典来源为 <https://en-word.net/downloads>，使用 `2025-edition` 中的 `english-wordnet-2025-json.zip`。
原始压缩包的 SHA-256 为 `7d749f6e2c39e6970e4997839dcf6e42fd281f3c2fae0171d2192bae8cfa4b51`。

Lingfern 将 JSON 词条按规范化后的词头和首字符分组，保留义项 ID、释义和首个纯文本例句，省略引用例句和词汇关系。统计数据见 `manifest.json`。词典正文采用 CC BY 4.0 许可。再利用前请阅读 `LICENSE.md` 和上游沿用的 `WNDB_License.txt`。本词典署名为 [Open English WordNet](https://en-word.net/)、[Princeton WordNet](https://wordnet.princeton.edu/) 和 [Lingfern](https://lingfern.com/)。`content/dictionary-course.json` 中的课程简明释义由 Lingfern 另行编写，仍是开发草稿，不属于 OEWN。

这些文件与 Lingfern 网站同源。搜索建议索引 `headwords.json` 由 OEWN 词头、可查询的词形和 Lingfern 课程术语去重生成，不含释义。经过校验的词典离线包包含这份索引、分组词条文件和词形文件。安装后，查词和搜索建议均可在本机完成，无需连接词典服务。
