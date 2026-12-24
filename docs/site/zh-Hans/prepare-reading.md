---
title: "使用 Colab CLI 整理阅读语料与维基语录"
description: "分别处理阅读段落和英文引文，限定公开数据的取样范围，取回结果后核对出处并整合可用内容。"
---

遵循[语料库限制](../../../content/corpus/README.md#review-scope)中的隐私、硬件、采样和接受性要求。[社区内容](../../../community-content.md)拥有本地打包权。将Wikiquote获取清单、源文件哈希和排除决策保存在`private/wikiquote/`中。

## 确定公开数据的处理范围 {#prepare-a-scoped-public-workload}

1. 在检查权限和持有情况后，从[源记录](../../../content/corpus/README.md#recovery-and-provenance)中选择工作。保留PG4710的持有状态。仅上传明确允许列表中的公开输入。
2. 检查驾驶员的输入和输出。Wikiquote 使用以下捆绑和运行脚本、版本和作品允许列表，以及精确文本匹配器。在新非 Wikiquote 阅读场景中，若其允许列表适用，则使用 `reading-expansion-colab.py`、`reading-expansion-additional-colab.py` 和 `reading-expansion-scope-colab.py`。
3. 构建 Wikiquote 公共数据包并运行其本地分析器/路径/清单自检：

```sh
python3 scripts/wikiquote-colab-bundle.py
python3 scripts/wikiquote-colab-run.py --self-test
```

将生成的包和清单哈希与驱动程序的锚点进行对比。本地自检应与云端执行证据分开。

## 在本次任务专用的运行环境中执行 {#execute-on-a-task-owned-runtime}

使用配置的 Colab CLI 和私有状态文件 `private/colab-cli/sessions.json`。检查已安装 CLI 的帮助信息，并在设置 `LINGFERN_COLAB_SESSION` 为任务会话标识符之前，验证所有权和状态。请勿泄露凭证，并确保 Drive 未挂载。

```sh
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" upload -s "$LINGFERN_COLAB_SESSION" private/wikiquote/colab/public-corpus-bundle.zip /content/public-corpus-bundle.zip
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" exec -s "$LINGFERN_COLAB_SESSION" -f scripts/wikiquote-colab-run.py --timeout 1800
```

在实际云工作区中运行完整的源代码完整性/排除/准备流程以及相关的宗教内容筛查。保留原始边界、引用/工作根路径、精确的许可证/版本证据，并记录每位候选人的确认/持有/排除结果。分别审查语义/源码结果；结构化候选项不接受引用。

对于传输失败，保留已验证的部分和失败尝试的记录。对于大容量的公共输入和输出，使用有界传输辅助工具。保持完整性和路径检查，保留云服务生成的输出，并在主动处理完成前不得更改硬件。

## 取回结果、整合并释放运行环境 {#retrieve-integrate-and-release}

通过 CLI 获取归档文件、按文件清单、代码哈希值、排除和来源日志，以及执行、设备和时间证据。验证每个部分，重建的归档文件、每个成员以及任何官方输入校验和。确认输入输出守恒，并保留失败和搁置的原始文件。

使用已检查且具有权限支持的输出内容，在现有主题和资源管道中进行处理。验证云环境执行，然后运行相应的源码、包管理、生成器、评分、已安装/离线以及恢复检查。在普通生成过程中保持会话级别的 Wikiquote 限制。

在获取并验证了所需输出后，且已拥有运行时处于空闲状态时，仅释放该运行时：

```sh
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" stop -s "$LINGFERN_COLAB_SESSION"
```

记录实际执行、检索及运行时释放情况于日期私密日志中。在任何授权发布前，须单独获得权利并完成产品接受协议。
