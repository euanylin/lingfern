---
title: "应用语言学研究技能包的来源与改编"
description: "介绍写作工作区所用研究技能的上游版本、浏览器适配和验证方法，并保留原始项目的署名及许可说明。"
---

此浏览器适配使用了Euan的[上游提交 03d44e3](https://github.com/euanylin/applied-linguistics-research-skill-pack/tree/03d44e3b5fc80066862146d348650270cdda707a)。上游材料保留其原始条款。Lingfern许可证并未重新授权该材料。

要重现源码，请在该提交的干净检出版本中运行 `python3 scripts/build_skill_pack.py`，然后运行 `python3 tests/verify_package.py --archive outputs/distribution/applied-linguistics-skills.pyz`。安装程序的 SHA-256 为 `680357273c093c854a245f291467c61a79dc4aec4e379a2b75385bc25f2b0076`。

- 13 条目使用安装程序中的技能名称和描述。其浏览器说明将本地 shell 命令替换为任务指导，并采用 `scripts/decisions.py`（`TASKS`）中的评审维度。保持现有的 Lingfern 注册顺序，以保留已保存的技能 ID。
- 引用材料结合了项目指导、`AXES`、`CONTRASTS` 以及来自 `scripts/writing_rules.py` 的章节和配对摘要检查。该模型将这些内容应用于提供的文本。浏览器不运行 Python 检查。
- 期刊文件代表了`payload/journals/*.json`中的五个部分规则集。在更新时，需保留每个规则的类别、来源、日期、适用性及验证状态。快照无法确立当前的合规性。
