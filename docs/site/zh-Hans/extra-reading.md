---
title: "补充阅读材料的来源与选用条件"
description: "按机构查找候选阅读文本的出处，核对文本的可用范围、主题归类及纳入阅读资源包的条件。"
---

[阅读索引](../../../content/corpus/additional.json) · [主题地图](../../../content/corpus/additional-topics.json) · [水循环](../../../content/corpus/usgs-water-cycle.json) · [期刊评论](../../../content/corpus/reading-expansion-source-review.json)

## 机构来源 {#agency-sources}

运行 `node scripts/additional-corpus.mjs --test` 进行本地检查而不进行数据收集。在保留归档文件可用的情况下，`node scripts/additional-corpus.mjs` 会从项目根目录重新构建 NASA、NOAA 和 USGS 的记录。若缺少 NASA 和 NOAA 的输入数据，则会从经批准的官方站点获取。仅针对 USGS 使用 `node scripts/additional-corpus.mjs --usgs`。

将引号和依赖图表的不完整段落排除在库外。不得将摘录或生成的任务呈现为官方机构的出版物。

验证 `raw/` 中的归档副本与 [provenance](../../../content/corpus/additional/provenance.json) 及 `policies/` 中的条款是否一致。实时 URL 可能会发生变化。从提取内容中排除导航元素、第三方媒体和标注。

NASA 允许事实性/编辑性重用，但需署名且不构成隐含认可；保留官方 NASA 政策及其对第三方媒体、标识符和 AI 输出 attribution 的独立限制。美国国家海洋和大气管理局（NOAA）允许在未特别注明的情况下复制或分发其公开信息，但需注明来源，且不得进行误导性的政府归属或背书。该来源内容未经许可，不作为Lingfern内容重新授权，也不属于CC0或普遍的全球政府公共领域声明。此处不提供任何第三方图片、录音、图表、视频或标记。

使用保留的源文件审查来验证包含的段落、排除内容、版权信息和哈希值。使用语料库模式和生成器检查来审查练习实例。将源文件的准入情况单独解释，与学习者水平、已安装的播放功能及部署验证分开处理。
