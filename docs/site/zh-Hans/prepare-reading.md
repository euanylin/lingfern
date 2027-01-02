---
title: "使用 Colab CLI 整理阅读语料与维基语录"
description: "分别处理阅读段落和英文引文，限定公开数据的取样范围，取回结果后核对出处并整合可用内容。"
---

请遵守[语料库限制](../../../content/corpus/README.md#review-scope)中的隐私、硬件、抽样和验收要求。本地打包方法见[社区内容](../../../community-content.md)。将 Wikiquote 的采集清单、原始文件哈希值和排除决定保存在 `private/wikiquote/` 中。

## 确定公开数据的处理范围 {#prepare-a-scoped-public-workload}

1. 核对使用权和暂缓使用的项目后，从[来源记录](../../../content/corpus/README.md#recovery-and-provenance)中选择处理对象。PG4710 继续暂停使用，不得上传。只能上传许可清单中明确列出的公开输入。
2. 核对处理脚本的输入和输出。Wikiquote 使用下方的打包与运行脚本、获准使用的版本和作品清单，以及逐字匹配工具。
3. 第一条命令会核验已有的 Wikiquote ZIP。若缺少 ZIP，请在命令末尾加上 `--inputs private/wikiquote/colab/inputs`，并先在该独立目录下用已核验的副本恢复包含 35 本书的固定文件 `content/corpus/gutenberg.json`、`content/corpus/raw/` 和 `private/wikiquote/`（`inventory.py`、`disambiguation-pageids.json`、`expansion/`）下的输入。请勿改动当前语料库。本地 `--self-test` 用合成 ZIP 检查归档路径、清单、文件完整性和防覆盖措施。引文解析器的测试在云端运行。

```sh
python3 -E scripts/wikiquote-colab-bundle.py
python3 -E scripts/wikiquote-colab-run.py --self-test
```

将生成的数据包和清单的哈希值分别与运行脚本中预设的值核对。单独记录本地自检结果，不要把它当作云端执行的证据。

处理 Wikiquote 以外的阅读材料时，三个脚本都需要留存的原始文件、许可文件和来源清单。运行 `reading-expansion-additional-colab.py` 或 `reading-expansion-scope-colab.py` 前，请将 `reading-expansion-colab.py` 原样复制到 `/content/reading-expansion-colab-scope-reviewed.py`。范围核验只接受指定的 2,424 个段落及对应的清单元数据。新增材料须单独核验来源和使用权。

## 在本次任务专用的运行环境中执行 {#execute-on-a-task-owned-runtime}

使用已配置的 Colab CLI 和私有状态文件 `private/colab-cli/sessions.json`。先查看本机 CLI 的帮助，确认运行环境属于本次任务并核实其状态，再将 `LINGFERN_COLAB_SESSION` 设为该任务的会话 ID。妥善保管凭据，不要挂载 Drive。

```sh
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" upload -s "$LINGFERN_COLAB_SESSION" private/wikiquote/colab/public-corpus-bundle.zip /content/public-corpus-bundle.zip
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" exec -s "$LINGFERN_COLAB_SESSION" -f scripts/wikiquote-colab-run.py --timeout 1800
```

在实际的云端工作区中，完整执行来源核验、排除和材料准备流程，并按需筛查宗教内容。保留原文边界、引文和作品的来源标识，以及确切的许可和所用文本的出处。逐条记录候选材料获准使用、暂缓使用或被排除的结论。分别复核语义和来源。通过结构检查的候选条目仍需审核，才能作为引文使用。

传输失败时，保留已验证的分块和失败记录。大型公开文件应通过限制单次传输量的工具分批传输。保留完整性检查、路径检查和云端生成的文件，等正在运行的任务结束后再更换硬件。

## 取回结果、整合并释放运行环境 {#retrieve-integrate-and-release}

通过 CLI 取回归档文件、逐文件清单、代码哈希值、排除记录、来源日志，以及执行过程、所用设备和耗时的记录。核验每个分块、重组后的归档文件及其中的每个文件。有官方输入校验和时也要逐项核对。对照输入和输出，确认每项材料都有处理结果，保留处理失败或暂缓使用的原件。

只将已检查且有使用权依据的结果纳入现有的主题和资源处理流程。核实云端执行情况，再按需检查来源、资源包、生成器、评分、安装后的使用、离线使用和恢复功能。常规生成练习时仍须遵守每次练习的 Wikiquote 用量上限。

取回并核验全部所需结果，确认本次任务的运行环境已空闲后，只释放这个环境。

```sh
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" stop -s "$LINGFERN_COLAB_SESSION"
```

在注明日期的私有日志中记录实际执行、结果取回和运行环境释放情况。发布前须分别完成使用权审核和产品验收，并获得发布授权。
