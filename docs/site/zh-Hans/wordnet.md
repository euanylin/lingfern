---
title: "英英词典的数据来源与释义"
description: "查阅释义和例句的来源、原始压缩包的校验值，以及离线查询和搜索建议所用的数据。"
---

词典原始压缩包 `english-wordnet-2025-json.zip` 可从 <https://en-word.net/downloads> 的 `2025-edition` 下载。
原始压缩包的 SHA-256 为 `7d749f6e2c39e6970e4997839dcf6e42fd281f3c2fae0171d2192bae8cfa4b51`。

JSON 词条按规范化后的词头和首字符分组。每个义项保留 ID、释义和首个可用的纯文本例句，不含引文例句和词汇关系。数量见 `manifest.json`。词典正文采用 CC BY 4.0 许可，再利用前请阅读 `LICENSE.md` 和原始数据附带的 `WNDB_License.txt`。署名包括 [Open English WordNet](https://en-word.net/)、[Princeton WordNet](https://wordnet.princeton.edu/) 和 [Lingfern](https://lingfern.com/)。`content/dictionary-course.json` 中的课程简明释义由 Lingfern 独立编写，不属于 Open English WordNet（OEWN）。

离线词典包包含词条、词形和建议索引 `headwords.json`。索引汇集 OEWN 词头、可查词形和课程词汇，已去重，不含释义。应用自带一份补充索引，收录 `24/7`、`km/h` 等含符号的词条。安装词典包后，查词和查看建议都能离线进行。
