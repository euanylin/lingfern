---
title: "阅读与听力语料的筛选与核验"
description: "沿来源记录追溯原文与录音，了解候选材料进入资源包前的审查条件，以及本机生成练习时保留的依据。"
---

[语料筛选记录](../../../content/corpus/runtime-audit.json) · [教学目标](../../../docs/teaching-coverage-matrix.md) · [可安装的资源包](../../../public/resources/catalogue.json)

分别统计文章、摘录、录音、教学目标和 ZIP 文件。目录中的 `sources.packs` 列出阅读和听力主题包，`offline.groups` 列出每项离线资源包含的文件，`downloads.packs` 列出提供 ZIP 下载的资源。安装路径和中断后的恢复方法见[安装 ZIP 包](../../../community-content.md#installing-a-zip)。

## 审查范围 {#review-scope}

材料未变，可沿用采集时的授权判断。来源、所用文本或使用条款有新增或变动，或证据相互矛盾时，须重新核查。授权或上下文尚不明确的材料暂不采用。记录审查人、范围、文件哈希和排除项。可用 AI 辅助审查，也可按需试听。自动语音识别（ASR）的转写与文本吻合，仍不足以确认录音对应所引原文或适合教学。初级听力若采用合成语音，须另行确认输出音频的使用权，标明合成语音并记录来源。

批量采集使用自行管理的 Colab CLI 运行环境，只允许明确列入清单的公开数据和代码。不挂载 Drive，不传入凭据或私人资料。根据实测吞吐量和成本选择硬件。先取回并核验结果，再释放运行环境。每批新采集的合格摘录中，来自 Wikiquote 以外的摘录必须多于来自 Wikiquote 的摘录。每日引言只取自英文 Wikiquote，继续排除《圣经》和宗教色彩浓厚的材料。

## 恢复与来源追溯 {#recovery-and-provenance}

迁移工作区时，单独备份 `private/corpus/spoken/`，将可供断点续传的索引、录音、原始 HTML 和署名信息保存在一起。详见[采集报告](../../../content/corpus/spoken-report.json)。

每次只运行一个[处理程序](../../../scripts/spoken-process.mjs)。如果中途停止，从检查点继续。参见[恢复测试](../../../tests/spoken-process-batch.test.mjs)。

## 来源索引 {#source-references}

- <https://commons.wikimedia.org/wiki/Category:Spoken_English_Wikipedia>
- <https://www.mediawiki.org/wiki/API:Categorymembers>
- <https://www.mediawiki.org/wiki/API:Imageinfo>
- <https://api.wikimedia.org/core/v1/wikipedia/en/revision/82457296/html>（已核验该次修订的完整 API 响应）
- <https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use>

每段录音都保留原许可。原文的使用和署名要求与录音的许可分开核对。CC BY-SA 内容仍须遵守相同方式共享条款，项目许可不能替代这些条款。

## 可选的诊断与更新 {#optional-diagnostics-and-refresh}

如需抽查指定范围，请使用准备环境中已安装的 mlx-audio-notes 转写工具和已缓存的模型运行 `HF_HUB_OFFLINE=1 "$HOME/.local/share/uv/tools/mlx-whisper/bin/python" scripts/spoken-audit.py 1000`。对照[审查报告](../../../content/corpus/spoken-audit-report.json)，区分可供核对的配对数和实际检查数。Python 和模型权重仅用于准备环境。

更新元数据前，先检查正在运行的采集任务，只更新指定范围。保留原始文件、修订记录和排除项。已有的 CC BY 和 CC BY-SA 录音仍按各自的许可署名，并在适用时以相同方式共享。更新目录时不得重新纳入已排除的录音。

云端采集参见[阅读与 Wikiquote 语料](../../../scripts/wikiquote-colab-cli.md)和[听力语料](../../../scripts/listening-colab.md)。制作本地资源包可查阅[主题打包](../../../community-content.md)，发布前的检查见[发布手册](../../../docs/release-runbook.md)。
