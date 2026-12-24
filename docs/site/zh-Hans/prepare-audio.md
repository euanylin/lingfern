---
title: "使用 Colab 处理英语听力语料"
description: "按录音来源选择处理流程，在独立运行环境中准备音频，核对 FLEURS 等数据集的使用范围与入库条件。"
---

使用配置的 Colab CLI 和授权的任务专属运行时。遵循[语料库限制](../../../content/corpus/README.md#review-scope)中的公共输入、隐私、硬件和接受性要求。[社区内容](../../../community-content.md)拥有本地打包权。在解析准备记录时，需验证清单和代码哈希值。

## 按来源选择处理流程 {#choose-a-source-specific-pipeline}

读取输入的manifests和source holds。重用匹配所需字节和范围的acquisitions。

| 权限范围 | 现有阶段，依依存顺序 |
|---|---|
| LibriSpeech 测试集（clean） | `listening-expansion-colab.py` → `listening-asr-colab.py` → `listening-original-text-colab.py` → `listening-candidates-colab.mjs` |
| 修复了官方机构课程/音频配对 | `listening-agency-colab.py` → `listening-agency-asr-colab.py` → `listening-candidates-colab.mjs` |
| FLEURS 英语 | `fleurs-listening-allowlist.json` → `listening-fleurs-colab.py --stage self-test` → `--stage acquire --workers 4`。获取操作保留所有已持有候选项 |
| LibriSpeech train-clean-360 | `listening-diverse-scope.json` → `listening-diverse-colab.py --stage self-test` → `--stage run`。适用于阶段规模的使用 `--partition train-clean-360` |
| LibriSpeech train-clean-100 | `listening-scale-colab.py --stage acquire` → `--stage text` → `--stage asr` → `listening-scale-candidates-colab.py` → `listening-scale-export.py --stage export --source-parts` |

保留完整的原始FLAC、转录文本、元数据、版本及权利证据。完全解码原始内容，并保持脚本的官方主机、提取、身份及来源前提保护机制。

独立的ASR为诊断性质。记录模型版本和文件哈希值、依赖项、设置以及设备信息。在现有规模模型中保留 `word_timestamps=True`，禁用VAD和束大小 1，除非有经过审核的变更具备新的对比证据。仅在模型、选项和源代码哈希匹配时才重用缓存的诊断信息。根据测量的吞吐量选择硬件。

## 检查处理后的音频能否入库 {#qualify-prepared-audio}

保持候选者信息私密且待审核状态，通过源端准入。记录原始工作内容和确切文本，区分区域文本与录制权限，实现连续转录/证据对齐，完整解码，样本及时间边界标注，技术容差及源上下文信息。保留完整具有强烈宗教色彩的作品和未解决的上下文。分别检查音乐机构和第三方声音。保留大写原始转录文本，并将显示文本精确绑定到原始文本片段。避免拼接或填充。

检查合格的教学与评分，相同操作的独立原始根，以及已安装的离线播放功能，寻求和答案保存/恢复。记录实际设备及测试环境。 ASR 协议、解码、数据集许可和播放各涵盖其自身范围。保留试听元数据和源文件持有权。准入使用此处列出的源文件、权利、对齐、媒体和教学检查。

## FLEURS 英语公开数据的使用范围 {#fleurs-english-public-input-scope}

[公共白名单](../../../scripts/fleurs-listening-allowlist.json) 管理内容获取。每篇底层文章均需独立的版权和来源证据。在确定其根源后，才统计不同作品的数量。保持所有待处理行暂存状态。[来源卡片](https://huggingface.co/datasets/google/fleurs/blob/d7c758a6dceecd54a98cac43404d3d576e721f07/README.md)

仅将固定的公共允许列表和处理脚本上传到任务专属的运行时；通过配置的 Colab CLI 执行，不涉及 Drive 或私有学习者输入：

```sh
python3 listening-fleurs-colab.py --stage self-test
python3 listening-fleurs-colab.py --stage acquire --workers 4
```

要求保留三个分区，并确保字节和哈希值的精确一致性。保留源归档文件、元数据、完整解码结果、文件和记录哈希值、排除项、代码哈希值以及作业日志。单独授权的 `listening-fleurs-asr-colab.py --stage run --workers 4` 在验证原始文件和元数据后，使用固定版本的诊断。其 `--stage self-test` 检查本地边界。保持模型、选项、依赖项、源绑定、预热的 CPU/GPU 样本、失败记录以及执行时长的记录。

对于GPU诊断，验证运行时可见的CUDA和cuDNN库，并使用相同模型执行预热测试。[已发布的GPU要求](https://github.com/SYSTRAN/faster-whisper#gpu)

## 自检与云端运行记录 {#self-check-and-cloud-evidence}

在云端运行 `listening-scale-colab.py --stage self-test`，该环境具备其实际的 PyAV/全帧固定依赖项。将采集、文本/源码、ASR、编码/解码以及语义/媒体保持阶段分开，每个阶段均需独立的处理代码路径/SHA 及时序数据。导出前冻结处理阶段的代码。使用排除规则对每个任务进行处理，保留中断的作业和不可变阶段输出。

在必要时使用有界的背景/传输辅助工具，且不打印私有 CLI 状态。导出完整的原始归档或基于哈希的源文件部分，以及处理后的输出、清单、排除项、源文件/权利页和诊断证据。 `--data-only` 是不完整的原始源数据检索，而非完整接受。

## 核验取回本地的文件 {#local-retrieval-verification}

对于固定测试清理归档文件，使用 Python 3.12+ 及相应的测试清理账本：

```sh
python3 scripts/listening-colab-check.py --self-test
python3 scripts/listening-colab-check.py <downloaded-zip> <manifest-json> <new-private-destination> <verification-json>
```

机构导出需要对其自身的清单/成员/源/音频/权利进行精确验证，以匹配机构驱动输出；不得在这些情况下运行固定测试清理验证器，也不得将一般归档完整性视为源接受依据。

FLEURS 完整原始文件和证据：

```sh
python3 scripts/listening-fleurs-export.py --stage self-test
python3 scripts/listening-fleurs-export.py --stage export
python3 scripts/listening-fleurs-export.py --stage check --parts <downloaded-parts> --destination <new-private-directory> --manifest-sha256 <independently-recorded-cloud-manifest-sha>
```

如果 CLI 大部分传输失败，保留已验证的部分。从固定的允许列表中检索相同的六个官方归档/TSV 字节，验证云服务/官方版本的精确大小和 SHA，并将 `--original-sources <verified-original-directory>` 传递给检查。这是字节级完全一致的原始数据检索，而非本地替换语料的预处理。该检查会验证所有证据成员，包括每个完整的原始文件和每一个原始音频成员，针对元数据/诊断信息进行逐字比对，保留未解决的根节点和持有状态。私有原文件和云证据需要单独恢复；项目快照不包含它们。

关于规模导出：

```sh
python3 scripts/listening-scale-export.py --stage self-test
python3 scripts/listening-scale-export.py --stage check --parts <downloaded-directory> --destination <new-private-directory> --original-archive <complete-original-tar> --manifest-sha256 <independently-recorded-cloud-manifest-sha>
```

对于 train-clean-360, 阶段，传递 `--partition train-clean-360` 到候选集，进行导出和本地检查。在导出前，冻结实际获取、文本、ASR 和候选代码以及所有辅助代码，包括任何已恢复的阶段。使用新的目标位置并验证每一部分，重建的ZIP文件、每个成员以及官方原始摘要。从本地检索到的字节完全一致的官方归档文件提供了原始源的证据。记录每个原始片段和保留片段在最终准备和主题组中的结果。

在获取并验证所需输出后，仅释放本任务所拥有的空闲运行时。记录实际作业和释放状态。仅通过经批准的打包和发布流程发布已批准的源代码。

## 恢复下载并继续核对 FLORES 来源 {#download-recovery-and-flores-provenance-continuation}

保留错误哈希部分和原始文件。将驱动程序和解码器哈希值与其运行清单进行验证。

`listening-fleurs-provenance-colab.py --stage inspect` 获取官方 FLORES 原始归档文件和固定提交权限文档，检查所有 tar 成员并保留归档文件。在 `--stage map` 之前检查元数据头部，该操作将字面量 `rawTranscription` 进行合并，并保留未匹配和模糊的行。

## 核对原书与文件传输 {#original-book-and-transfer-checks}

在恢复中断的书籍准备前运行 `python3 scripts/listening-original-text-colab.py --self-test`。保留失败的源文件。提供已验证的校验和以实现部分恢复，并提供独立记录的清单 SHA 用于本地规模检查。`--data-only` 仍保留原始成员验证的待处理状态。
