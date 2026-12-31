---
title: "社区课程 ZIP 的制作与离线分发"
description: "供贡献者核对语料来源、许可和署名，制作可导入的课程资源包，并按主题检查阅读与听力材料的安装结果。"
---

## 安装 ZIP 包 {#installing-a-zip}

打开[资料库](https://lingfern.com/library)，选择**资源导入 → 导入 ZIP**。每次最多选 100 个文件，每个不超过 100 MiB。Lingfern 先检查整批文件的数量和大小，再逐个验证并安装。中途取消或遇到错误，已安装的包仍可用。核对安装数量后，只需重试未完成的包。

| 文件类型 | 使用方法 |
| --- | --- |
| 主题包或社区课程 ZIP | 切换到要使用课程的档案，导入原文件。请保留 ZIP，以便恢复。 |
| 从当前公共资源目录下载的 ZIP | 直接导入原包。浏览器会按目录核对压缩包及其中的每个文件。安装后，同一浏览器中的各个档案都能使用。 |
| 标有**仅支持直接下载，无 ZIP 包**的资源 | 在**离线内容**中选中资源，再点**下载**。AJ-BERT、两种 Stanza 模型和 Hol-CCG 都需要这样安装。 |
| 档案、写作或伙伴作品的备份 | 分别在[备份](../../../README.md#readme-backup)、[写作](../../../docs/writing.md#storage-and-exchange)或[伙伴编辑器](../../../docs/growth.md)中恢复。 |

## 制作社区课程 ZIP 包 {#building-a-community-lesson-zip}

参照[测试用例中的示例包](../../../tests/communityPack.test.ts)和[课程结构](../../../src/shared/content.ts)。把 UTF-8 编码的 JSON 文件放在 ZIP 根目录，使用 Store 或 Deflate。媒体文件按下表中的路径存放。不要在外面再套一层文件夹，也不要单独写入目录条目。[导入工具](../../../src/data/communityPack.ts)最多接受 2,000 个条目，解压后总大小不得超过 300 MiB。

| 文件 | 所需内容 |
| --- | --- |
| `manifest.json`（≤ 64 KiB） | 将 `format` 设为 `lingfern-community-content`，`version` 设为 `1`，`language` 设为 `en`。`id` 长 1–64 个字符，只能用小写字母、数字和连字符，首字符须为字母或数字。用 `levels` 列出课程目标级别，用 `materialCount` 填写所有课程的材料总数。`files` 应列出其余每个文件的路径、解压后的字节数 `bytes` 和小写十六进制校验值 `sha256`。 |
| `sources.json`（≤ 1 MiB） | 列出 1–100 条来源。每条都要有唯一的 `id`，并提供 `title`、`author`、`license` 和 `attribution`。可选的 `sourceUrl` 必须使用 HTTPS。 |
| `lessons.json` | 最多 5 MiB，最多 50 课，课程 ID 不能重复，材料合计最多 100 份。每课须有有效的 `sourceId`、`teaching`、`workedExample` 和至少两份带 `rootId` 的材料。首份材料的每道题须提供三条 `hints`。本地化字段须同时提供 `en`、`zh-Hans`、`zh-Hant`。只有包含验证通过的阅读或听力语料的包才允许课程列表为空。 |
| 可选文件 | `dictionary.json`（≤ 1 MiB） 最多包含 1,000 条词条，每条都要有词语、释义、例句和来源 ID。每个媒体文件都要在内容中被引用，校验值也要相符。路径示例为 `media/clip-1.mp3`（≤ 20 MiB） 和 `media/map.png`（≤ 2 MiB）。 |

同一课内，材料 ID、`rootId`、题目 ID 各自不能重复。按 UTF-16 代码单元计，材料 ID 最长 160，导入前的 `rootId` 最长 85，题目 ID 和 `variantGroup` 最长 80。

同一题的选项、证据片段、排序步骤和表格行名各自不能重复。只改空格无法区分。填空时，即使同一词句出现多次，也要标明挖空处在原文中的准确位置。每个空的所有可接受答案都要符合该空的词数限制。

补全题、填空题和表格题都应接受学习者按所见内容输入的答案。`accepted` 中的每个答案都要包含可见字符。如果复制的单词中带有软连字符或零宽断行符，请在 `accepted` 中加入去掉这些字符的写法。保留原文，以免证据位置偏移。

`completion` 的答案含数字时，数字和正负号须与所引原文完整匹配。`-US$5` 和 `US$-5` 视为同一答案，在 `accepted` 中只写一种。带分数 `2½` 和 `2 1/2` 视为同一答案。`21/2` 表示二分之二十一。

不同课程可以共用一个 `rootId`。选材列表只显示一次该材料，并列出对应的课名。一次最多保存 32 个材料 ID。包含主题和题型在内的设置转成 JSON 后不能超过 6,000 个 UTF-16 代码单元。超过上限的课程仍可从任务列表打开。

如果自动组卷无法覆盖作者编写的每份材料，且所有题目都符合题型筛选条件，练习可以使用原题。超过 10,000 题时，按各份材料的题量比例抽取，保留每份材料的首尾题。子题不会拆开，导入的原课保持完整。

导入时会检查引用关系和媒体文件，并将课程标为草稿。导入成功只说明文件兼容。来源授权和教学适用性需要另行核实。特殊语料包还须满足相应的格式与声明要求。

## 按主题下载阅读与听力材料 {#reading-and-listening-topic-downloads}

按[语料指南](../../../content/corpus/README.md)保留来源证明材料。重建有变动的参考资源包前，先将仍有客户端需要的旧包加入[保留清单](../../../content/retained-resource-packs.json)。使用 `npm run corpus:rebuild-packs` 从已审核的材料重建并验证资源包。该命令会移除不再使用的压缩包。

ZIP 的内容一旦改变，就要换用新地址。按[发布指南](../../../docs/release-runbook.md)将资源文件和对应的目录清单一同放入预发布环境。

### 复现资源包的输入文件 {#reproducing-package-inputs}

用[教学语境打包工具](../../../scripts/teaching-source-packs.mjs)读取 `private/corpus/teaching-contexts/inputs.json`。[扩充主题包](../../../scripts/topic-expansion-packs.mjs)时，把原始采集文件、恢复的音频、署名、对齐数据和[审核凭据](../../../docs/history/README.md)与项目快照分开保存。重建前用 `--check` 检查输入。

批量处理时，将以下路径和分片数替换为已验证的导出目录和实际保留的分片数。对照已有的资源包校验记录，核实输出文件的内容。

```sh
CORPUS_BULK_EXPORT=private/corpus/verified-export
RETAINED_READING_SHARDS=8
node scripts/topic-expansion-packs.mjs \
  "$CORPUS_BULK_EXPORT/reading-complete" "$CORPUS_BULK_EXPORT/reading-reviewed" \
  "$CORPUS_BULK_EXPORT/listening-recovered" --append-after="$RETAINED_READING_SHARDS" --bulk-reading \
  --listening-review="$CORPUS_BULK_EXPORT/listening-adjudication.json" --check
```

## 主题包结构 {#topic-package-structure}

[阅读语料记录](../../../src/core/corpus.ts) · [听力语料记录](../../../src/core/spokenCorpus.ts) · [ZIP 校验](../../../src/data/zip.ts) · [资源包校验](../../../src/data/communityPack.ts) · [资源目录](../../../src/shared/resourceCatalogue.ts)

不同引文要分开存放。同一作品有多份录音时，沿用同一个作品标识。使用许可、音质、原文能否支持题目要分别核实。保留审核报告，原先暂缓使用的材料仍按原范围处理。请保留原始 ZIP，以便恢复学习档案后重新安装。

## 参考资源 {#reference-resources}

[公共资源校验器](../../../src/data/resourcePack.ts)会核对 `lingfern-public-resources` 包与目录中的资源组、版本和文件清单是否匹配。每个参考资源 ZIP 最多有 2,000 个条目，压缩后不得超过 20 MiB，解压后不得超过 40 MiB。`manifest.json` 占一个条目，其字节数也计入解压后的总大小。仅支持直接下载的资源组不受这些 ZIP 限制。[运行时目录](../../../public/resources/catalogue.json)中，`downloads.packs` 列出可下载的 ZIP，`offline.groups` 列出各组文件，`sources.packs` 列出主题包。为旧客户端保留的包未必能从当前目录安装。

[下载和 ZIP 导入](../../../README.md#readme-offline) · [句法模型](../../../README.md#readme-syntax-tree) · [模型重建](../../../scripts/tree-neural/README.md) · [打包工具](../../../scripts/resource-packs.mjs)
