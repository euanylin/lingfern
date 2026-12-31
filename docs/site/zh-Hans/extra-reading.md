---
title: "补充阅读材料的来源与选用条件"
description: "按机构查找候选阅读文本的出处，核对文本的可用范围、主题归类及纳入阅读资源包的条件。"
---

[阅读材料索引](../../../content/corpus/additional.json) · [主题对照表](../../../content/corpus/additional-topics.json) · [水循环](../../../content/corpus/usgs-water-cycle.json) · [期刊文章来源审查](../../../content/corpus/reading-expansion-source-review.json)

## 机构来源 {#agency-sources}

运行 `node scripts/additional-corpus.mjs --test` 只做本地检查，不采集材料。备有原始存档时，可在项目根目录运行 `node scripts/additional-corpus.mjs` 重建 NASA、NOAA 和 USGS 的记录。缺少的 NASA 和 NOAA 输入文件会从获准的官方网站获取。仅处理 USGS 时运行 `node scripts/additional-corpus.mjs --usgs`。

引文和脱离图表后意思不完整的段落不得入库。不得将摘录或生成的练习称为相关机构的官方出版物。

请将 `raw/` 里的存档与[来源记录](../../../content/corpus/additional/provenance.json)和 `policies/` 中的条款逐一核对。网页地址可能变化。摘录正文时请排除导航、第三方媒体和标识。

NASA 允许将材料用于事实介绍或编辑用途，须注明来源，不得暗示获得 NASA 的认可。请保留 NASA 官方政策及其中对第三方媒体、标识和 AI 输出署名的单独限制。除非另有说明，NOAA 允许复制和分发其公开信息，须注明来源，不得让人误以为内容由政府发布或获得政府认可。Lingfern 不会将两家机构的材料按自己的条款重新授权，也不会将其标为 CC0，或笼统认定为全球公有领域的政府作品。此处不分发第三方图片、录音、图表、视频或标识。

对照留存的来源审查记录，核对入选段落、排除项、署名和哈希值。按语料库的数据结构和生成器检查结果核验实际练习。材料能否入库、学习者水平、安装后的播放情况和部署结果须分别评估。
