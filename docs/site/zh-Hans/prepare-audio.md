---
title: "使用 Colab 处理英语听力语料"
description: "按录音来源选择处理流程，在独立运行环境中准备音频，核对 FLEURS 等数据集的使用范围与入库条件。"
---

使用已配置的 Colab CLI 和获准供本任务专用的运行环境。遵守[语料库要求](../../../content/corpus/README.md#review-scope)中有关公开输入、隐私、硬件和入库的规定。本地打包请参阅[社区内容](../../../community-content.md)。查阅处理记录时，核对清单和代码的哈希值。

## 按来源选择处理流程 {#choose-a-source-specific-pipeline}

先查看输入清单和暂缓使用的来源。已采集的文件只有在内容逐字节匹配且采集范围相符时才能复用。

| 来源 | 处理顺序 |
|---|---|
| LibriSpeech test-clean 与 NOAA、NASA 的五期节目及配套录音 | `listening-expansion-colab.py` → `listening-asr-colab.py` → `listening-original-text-colab.py` → `listening-agency-colab.py` → `listening-agency-asr-colab.py` → `listening-candidates-colab.mjs`。在同一工作目录中依次处理。最后一步需要两类来源的结果。将对齐脚本放在 `/content/spoken-align.py`，将 `spoken-listening-clips.mjs` 与 `listening-candidates-colab.mjs` 放在同一目录。 |
| FLEURS 英语 | `fleurs-listening-allowlist.json` → `python3 -E listening-fleurs-colab.py --stage self-test` → `--stage acquire --workers 4`。采集完成后，所有候选录音仍须等待审核。 |
| LibriSpeech train-clean-360 | `listening-diverse-scope.json` → `python3 -E listening-diverse-colab.py --stage self-test` → `--stage run`。在生成候选片段、导出和本地核验时均传入 `--partition train-clean-360`。 |
| LibriSpeech train-clean-100 | `python3 -E listening-scale-colab.py --stage acquire` → `--stage text` → `--stage asr` → `listening-scale-candidates-colab.py` → `python3 -E listening-scale-export.py --stage export --source-parts` |

处理 `train-clean-100` 或 `train-clean-360` 时，请将 `listening-scale-colab.py`、`listening-original-text-colab.py` 和 `listening-asr-colab.py` 与该分区的其他脚本放在同一目录。两个分区的自动语音识别（ASR）都需要支持 CUDA 的显卡。`train-clean-360` 的主脚本需要 A100 显卡。

完整保留原始 FLAC 文件、转录文本、元数据、原作版本信息和权利证明。将原始录音完整解码，并保留脚本中对指定官方主机、解压过程、文件身份和来源前提条件的检查。

独立的自动语音识别（ASR）仅供诊断。记录模型的修订标识、文件哈希值、依赖项、设置和设备。批量处理时保留 `word_timestamps=True`，关闭语音活动检测（VAD），将束搜索宽度设为 1。只有在提供新的对比数据并通过审核后才能调整这些设置。模型、选项和源文件的哈希值均匹配时，才可复用缓存的诊断结果。根据实测吞吐量选择硬件。

## 检查处理后的音频能否入库 {#qualify-prepared-audio}

来源审核通过前，候选录音须保持私密和待审状态。记录原作及准确原文，按地区分别核对文本和录音的使用权。记录转录文本与证据连续对齐的情况、完整解码结果、采样点与时间边界、技术余量和原始语境。宗教色彩浓厚的作品整部暂缓使用，语境未查明的材料同样暂缓。分别检查机构节目中的音乐和第三方人声。保留大写的原始转录文本，并将显示文本逐段对应到原文的准确位置。不要拼接或填补音频。

检查材料是否适合教学与评分，并核对同一项训练所用的材料是否出自不同原作。安装资源后，在离线状态下测试播放、跳转到指定位置以及保存和恢复答案。记录实际设备与测试环境。ASR 结果与文本一致、解码成功、数据集许可和播放正常各自只能证明相应事项。保留试听元数据和暂缓使用的来源记录。入库前须核对来源、权利、对齐情况、媒体文件和教学适用性。

## FLEURS 英语公开数据的使用范围 {#fleurs-english-public-input-scope}

只采集[公开允许列表](../../../scripts/fleurs-listening-allowlist.json)中的数据。每篇原文都需要单独的权利和来源证明。查明原作后再去重计数。所有待审条目继续暂缓使用。[数据集说明](https://huggingface.co/datasets/google/fleurs/blob/d7c758a6dceecd54a98cac43404d3d576e721f07/README.md)

新建 FLEURS 任务时，把允许列表、采集脚本和 `listening-scale-colab.py` 放在 `/content/lingfern-listening-diverse-20261011/processing-code/fleurs/`，在该目录运行 FLEURS 命令并保留文件原样。语音识别另需 `listening-asr-colab.py` 和 A100 显卡，导出另需 `listening-scale-export.py`。

只将指定的公开允许列表和处理脚本上传到本任务专用的运行环境。通过已配置的 Colab CLI 执行，不挂载 Drive，也不使用学习者的私人数据。

```sh
python3 -E listening-fleurs-colab.py --stage self-test
python3 -E listening-fleurs-colab.py --stage acquire --workers 4
```

三个分区缺一不可，文件内容必须逐字节一致，哈希值也必须匹配。保留源归档、元数据、完整解码结果、文件和记录的哈希值、排除项、代码哈希值及任务日志。另行获得授权后，可运行 `python3 -E listening-fleurs-asr-colab.py --stage run --workers 4`。脚本核验原始文件和元数据后，会使用指定的模型做诊断。`--stage self-test` 用于检查本地处理边界。随运行记录保存模型、选项、依赖项、与源文件的对应关系、CPU/GPU 预热后的样本、失败情况和耗时。

诊断 GPU 时，先确认运行环境能找到 CUDA 和 cuDNN 库，再用实际要运行的模型预热并记录结果。[GPU 环境要求](https://github.com/SYSTRAN/faster-whisper#gpu)

## 自检与云端运行记录 {#self-check-and-cloud-evidence}

在具备 PyAV 和完整音频帧测试所需依赖的云端环境中运行 `python3 -E listening-scale-colab.py --stage self-test`。将采集、文本与来源核对、ASR、编码与解码、因语义或媒体问题暂缓使用的判定分开处理。逐阶段记录实际运行的代码路径、SHA 值和耗时，导出前固定各阶段代码。保留中断的任务记录、不可改写的阶段输出及各自的排除项。

导出 LibriSpeech 前，在任务目录下创建 `processing-code/phase-code-manifest.json`。`train-clean-100` 的任务目录为 `/content/lingfern-listening-scale-20261009`，`train-clean-360` 为 `/content/lingfern-listening-diverse-20261011/librispeech-360`。清单中每个阶段（`acquire`, `text`, `asr`, `candidates`）对应一个 JSON 对象。`path` 填写实际使用的脚本在任务目录下以 `processing-code/` 开头的相对路径，`sha256` 填写该文件的小写哈希值。

必要时使用设有运行限制的后台或传输工具，不要打印 CLI 的私有状态。导出完整原始归档或附有校验哈希的源文件分块，同时导出处理结果、清单、排除项、来源与权利说明页及诊断证据。

FLEURS 的三个分区都有诊断结果后，在 Colab 中运行 `python3 -E listening-fleurs-export.py --stage export`。

## 核验取回本地的文件 {#local-retrieval-verification}

请将示例路径替换为私有路径，输出文件和目录使用尚未占用的名称。将 `FLEURS_MANIFEST_SHA256` 和 `SCALE_MANIFEST_SHA256` 分别设为两次导出时在 Colab 中独立记录的清单哈希值。

校验 test-clean 时，请使用联合归档和对应的核验清单。每个未排除的候选条目须有一条 ASR 记录，NOAA 和 NASA 的五期节目也各须有一条记录。请将听力脚本放在同一目录，并使用支持 `hashlib.file_digest` 和 `tarfile.data_filter` 的 Python 环境。

```sh
python3 -E scripts/listening-colab-check.py --self-test
python3 -E scripts/listening-colab-check.py private/test-clean.zip private/test-clean-manifest.json private/test-clean-checked private/test-clean-verification.json
```

单独导出 NOAA 或 NASA 资料时，请对照机构处理脚本的输出，逐项核对清单、归档中的每个文件、来源、音频和权利。此类单独导出不可使用 test-clean 校验脚本。仅凭归档完整性不能认定来源符合入库要求。

运行以下命令核验 FLEURS 完整原始文件及相关证据。

```sh
python3 -E scripts/listening-fleurs-export.py --stage self-test
python3 -E scripts/listening-fleurs-export.py --stage check --parts private/fleurs-parts --destination private/fleurs-checked --manifest-sha256 "$FLEURS_MANIFEST_SHA256"
```

如果 CLI 无法传输大型分块，保留已核验的分块。从指定的允许列表重新获取同样的六个官方文件（归档与 TSV 文件），确认大小和 SHA 值与云端副本完全相同，再向核验命令传入 `--original-sources private/fleurs-originals`。只取回逐字节一致的原始文件，不在本地预处理替代语料。核验程序会对照原始元数据和诊断记录，检查全部证据文件、每个完整原始文件和每条原始录音。保留尚未查明原作的记录和暂缓使用的标记。项目快照不包含私有原件和云端证据，须另行安排恢复。

运行以下命令核验批量导出的文件。

```sh
python3 -E scripts/listening-scale-export.py --stage self-test
python3 -E scripts/listening-scale-export.py --stage check --parts private/scale-parts --destination private/scale-checked --original-archive private/train-clean-100.tar.gz --manifest-sha256 "$SCALE_MANIFEST_SHA256"
```

运行 `--stage check` 时，若未指定原始归档，清单也未列出已导出的原件分块，可加 `--data-only` 继续核验。要核验用 `--source-parts` 导出的原件分块，请省略 `--original-archive` 及其路径。指定原始归档后，程序会跳过这些分块。若 `scale-local-verification.json` 中的 `completeSourceArchivePending` 为 `true`，验收前须补验原始归档及其所含文件。

处理 train-clean-360 时，生成候选片段、导出和本地核验三个环节均须传入 `--partition train-clean-360`。导出前固定采集、文本处理、ASR 和候选片段生成环节实际使用的代码及全部辅助脚本，包括中断后恢复的环节。使用新的目标目录，核验每个分块、重建的 ZIP 文件、归档中每个文件以及官方原件的校验值。在本地取回且逐字节一致的官方归档可作为原始来源的证明。记录每份原件的处理结果。暂缓使用的片段不得进入最终制备流程或专题组。

取回并核验所需输出后，只释放本任务专用且已空闲的运行环境。记录任务的实际状态和运行环境是否已释放。只有通过审核的来源才能按获批的打包和发布流程发布。

## 恢复下载并继续核对 FLORES 来源 {#download-recovery-and-flores-provenance-continuation}

保留哈希值不符的下载分块及已有的原件。对照运行清单核验主脚本和解码器的哈希值。

`python3 -E listening-fleurs-provenance-colab.py --stage inspect` 会获取并保留 FLORES 官方原始归档，读取指定提交中的权利说明，检查 tar 中的每个文件。先检查元数据表头，再运行 `--stage map`。该步骤以 `rawTranscription` 的原始值精确匹配记录，并保留未匹配或存在多种匹配的条目。

## 核对原书与文件传输 {#original-book-and-transfer-checks}

恢复中断的原书处理任务前，先运行 `python3 -E scripts/listening-original-text-colab.py --self-test`。处理失败的来源继续待审。恢复未完成的下载时提供已核验的校验值，本地批量核验时提供独立记录的清单 SHA 值。
