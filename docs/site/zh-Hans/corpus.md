---
title: "阅读与听力语料的筛选与核验"
description: "沿来源记录追溯原文与录音，了解候选材料进入资源包前的审查条件，以及本机生成练习时保留的依据。"
---

[准备决策](../../../content/corpus/runtime-audit.json) · [教学目标](../../../docs/teaching-coverage-matrix.md) · [可安装包](../../../public/resources/catalogue.json)

分别统计文章、摘录、录音、目标和ZIP文件。在目录中，`sources.packs` 列出阅读和听力主题包，`offline.groups` 描述每个离线资源中的文件，`downloads.packs` 列出哪些资源有ZIP文件。安装路径以及如何恢复批处理，请参见 [安装ZIP包](../../../community-content.md#installing-a-zip)。

## 审查范围 {#review-scope}

版权决策时间点代表内容不变。新或修改的来源、版本、术语及冲突证据需进行审核。未解决的版权或上下文保持待定状态。记录审核人、范围、哈希值及排除项。支持AI辅助审核。 Audition 是可选的。仅语音识别（ASR）协议无法确立源对齐或教学适用性。对于初学者口语，合成录音需要单独的输出权限、标签和来源信息。

批量获取使用自带的Colab CLI运行时，并仅允许列出的公共数据和代码。无需Drive挂载、凭据或私有输入。硬件选择取决于实际吞吐量和成本。在释放该运行时之前，需获取并验证结果。新一批获取的非Wikiquote摘录必须多于合格的Wikiquote摘录。英语Wikiquote是唯一的每日引言来源。保留对圣经及强烈宗教内容的排除。

## 恢复与来源追溯 {#recovery-and-provenance}

在移动工作区时，单独备份 `private/corpus/spoken/`。将可恢复索引、录音、原始 HTML 和致谢信息一起保存。[获取报告](../../../content/corpus/spoken-report.json)

一次运行一个[处理器](../../../scripts/spoken-process.mjs)。从其检查点中恢复中断的工作。[恢复测试](../../../tests/spoken-process-batch.test.mjs)

## 来源索引 {#source-references}

- <https://commons.wikimedia.org/wiki/Category:Spoken_English_Wikipedia>
- <https://www.mediawiki.org/wiki/API:Categorymembers>
- <https://www.mediawiki.org/wiki/API:Imageinfo>
- <https://api.wikimedia.org/core/v1/wikipedia/en/revision/82457296/html>（已验证的完整修订响应）
- <https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use>

保持单独的录音许可不变。文字权利和署名权与音频权利分开；CC BY-SA 内容保留其共享 alike 条款。不得以项目总许可替代这些条款。

## 可选的诊断与更新 {#optional-diagnostics-and-refresh}

对于范围诊断测试，请运行 `HF_HUB_OFFLINE=1 "$HOME/.local/share/uv/tools/mlx-whisper/bin/python" scripts/spoken-audit.py 1000`，同时安装mlx-audio-notes转录工具以及缓存模型。将实际检测到的数量与[审计报告](../../../content/corpus/spoken-audit-report.json)中的数据进行比较。Python代码及模型权重属于准备环境的一部分。

仅在检查活动采集器后，为请求的范围刷新元数据。保留原始字节、修订版本和排除项。较早的 CC BY/CC BY-SA 录音保留其自身的署名/共享 alike 条件；刷新的目录元数据不得接受被拒的录音。

使用 [阅读和Wikiquote工作流](../../../scripts/wikiquote-colab-cli.md) 和 [听觉工作流](../../../scripts/listening-colab.md) 进行云端准备。有关本地包的详情，请参见 [主题打包](../../../community-content.md)，关于发布检查请参见 [发布运行手册](../../../docs/release-runbook.md)。
