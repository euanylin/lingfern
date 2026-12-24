---
title: "社区课程 ZIP 的制作与离线分发"
description: "供贡献者核对语料来源、许可和署名，制作可导入的课程资源包，并按主题检查阅读与听力材料的安装结果。"
---

## 安装 ZIP 包 {#installing-a-zip}

在 [资料库](https://lingfern.com/library) 中选择 **资源导入 → 导入ZIP**。可一次性选择最多 100 个归档文件。Lingfern 在开始前会检查文件数量以及每个文件 100 MiB 的大小限制。随后它将逐个验证并安装文件。如果后续的文件安装失败或您取消操作，已完成的安装仍可保留。请检查已安装数量，并仅重新安装缺失的包。

| 你拥有什么 | 在哪里使用它 |
| --- | --- |
| 一个主题或社区课程 ZIP 文件 | 导入将使用这些课程的档案中的原始文件。保留ZIP文件以便恢复。 |
| 来自当前公共下载目录的ZIP文件 | 无需重新打包即可导入。浏览器会将归档文件与目录清单进行比对，并验证各个文件。已安装的公共资源将在该浏览器的各个档案中共享。 |
| 一个标注为 **仅支持直接下载，不提供ZIP包** 的资源 | 在 **离线内容** 中选择它，并选择 **下载**。这包括 AJ-BERT、Stanza 包裹以及 Hol-CCG。 |
| 一个档案，写作或配套资料库 | 分别在 [备份](../../../README.md#readme-backup)、[写作](../../../docs/writing.md#storage-and-exchange) 或 [配套编辑器](../../../docs/growth.md) 中恢复。 |

## 制作社区课程 ZIP 包 {#building-a-community-lesson-zip}

使用 [已测试的包示例](../../../tests/communityPack.test.ts) 和 [课程结构](../../../src/shared/content.ts)。将文件放置在归档根目录下。使用 UTF-8 JSON，普通存储或压缩条目，且不包含嵌套目录。 [验证器](../../../src/data/communityPack.ts) 支持最多 2,000 个条目和 300 MiB 的展开大小。

| 文件 | 所需内容 |
| --- | --- |
| `manifest.json` | `format` 是 `lingfern-community-content`，`version` 是 `1`，`language` 是 `en`。提供长度为 1–64 个字符的 `id`，只使用小写字母、数字和连字符，以字母或数字开头。列出课程目标级别 `levels` 和所有课程的材料总数 `materialCount`。在 `files` 中，将每条其他路径映射到其解压后的 `bytes` 和小写十六进制 `sha256`。 |
| `sources.json` | 列出 ID 唯一的 1–100 个来源。每个都需要 `id`，`title`，`author`，`license` 和 `attribution`。使用 HTTPS 用于可选的 `sourceUrl`。 |
| `lessons.json` | 列出最多 50 个课时，每个课时具有唯一 ID，且总共最多包含 100 个材料。每个课时必须有有效的 `sourceId`，每个材料必须有 `rootId`。只有包含经过验证的阅读或口语语料包的包，才能提供空的课时列表。 |
| 可选条目 | `dictionary.json` 可以包含最多 1,000 个条目，每个条目包含一个术语、定义、示例和来源 ID。请参考内容中的每个媒体文件并匹配其哈希值。使用路径如 `media/clip-1.mp3` 或 `media/map.png`。 |

导入程序会检查引用和媒体，并将导入的课程标记为草稿。成功导入仅验证文件兼容性。请分别单独检查源权限和教学适用性。以下描述了特殊语料库格式及其所需说明。

## 按主题下载阅读与听力材料 {#reading-and-listening-topic-downloads}

保留[语料指南](../../../content/corpus/README.md)中要求的证据。在重建更改后的参考包之前，请将仍被支持客户端使用的先前版本添加到[保留列表](../../../content/retained-resource-packs.json)中。使用`npm run corpus:rebuild-packs`从已审核的输入中重建并验证。这将移除过时的归档文件。

每当ZIP文件中的内容发生变化时，应使用新的版本号URL进行更新。请参照[发布指南](../../../docs/release-runbook.md)，以确保资源在 staging 环境中的正确部署。

### 复现资源包的输入文件 {#reproducing-package-inputs}

使用 [教学上下文打包工具](../../../scripts/teaching-source-packs.mjs) 与 `private/corpus/teaching-contexts/inputs.json` 配合使用。对于 [主题扩展](../../../scripts/topic-expansion-packs.mjs)，原始捕获内容、恢复的音频、署名、对齐信息以及 [审核凭证](../../../docs/history/README.md) 应与项目快照分开保存。在重建前，请使用 `--check` 检查输入内容。

对于批量输入集，替换其已验证的导出目录和保留的分片数量。将计算出的字节数与可用的包证据进行对比。

```sh
CORPUS_BULK_EXPORT=/path/to/verified/export
RETAINED_READING_SHARDS=8
node scripts/topic-expansion-packs.mjs \
  "$CORPUS_BULK_EXPORT/reading-complete" "$CORPUS_BULK_EXPORT/reading-reviewed" \
  "$CORPUS_BULK_EXPORT/listening-recovered" --append-after="$RETAINED_READING_SHARDS" --bulk-reading \
  --listening-review="$CORPUS_BULK_EXPORT/listening-adjudication.json" --check
```

## 主题包结构 {#topic-package-structure}

[阅读记录](../../../src/core/corpus.ts) · [听读记录](../../../src/core/spokenCorpus.ts) · [ZIP验证](../../../src/data/zip.ts) · [包验证](../../../src/data/communityPack.ts) · [目录](../../../src/shared/resourceCatalogue.ts)

保持不同引述的独立性，并在记录中保留其原始工作属性。版权归属、音频质量以及对问题的支持是独立的决策。保留审查报告和持有材料的原始范围。恢复学习者档案后，保留原始 ZIP 文件以备恢复。

## 参考资源 {#reference-resources}

[公共资源验证器](../../../src/data/resourcePack.ts) 接受指定分组和版本的当前 `lingfern-public-resources` 归档文件。限制为 20 MiB 压缩后和 40 MiB 解压后。查看 [运行时目录](../../../public/resources/catalogue.json)，在 `downloads.packs` 处可下载 ZIP 文件，`offline.groups` 处为单个文件列表，`sources.packs` 处为主题包。针对旧客户端的保留包不一定能从当前目录安装。

[下载和ZIP导入](../../../README.md#readme-offline) · [语法模型](../../../README.md#readme-syntax-tree) · [模型重建](../../../scripts/tree-neural/README.md) · [打包工具](../../../scripts/resource-packs.mjs)
