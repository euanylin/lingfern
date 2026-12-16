# 阅读与听力教学单元

运行 `node scripts/teaching-coverage.mjs` 可按等级列出 36 组阅读和听力目标。用单元编号加 `-R` 或 `-L` 在[逐格证据](teaching-coverage-matrix.json)中查找来源、评分条件和异原作应用证据。材料和数量以记录中的输入为准。

英语材料保留原文。A1–A2 指导在有译文时跟随界面语言，B1–C2 指导使用英语。导航和操作按钮跟随界面语言，已保存的练习也按此规则显示。

初级说明应让学习者无需依赖母语也能理解。高级任务需要区分限定、归属、立场和未解决的分歧。存在多种合理解读时，应明确评分依据或允许开放作答。

## 材料与证据边界

课程面向 16 岁及以上学习者，免费开放，捐赠不影响使用。学习者可按目标选择不同难度。活动记录没有衰减、强制连续打卡、排行榜或等级解锁机制。学习者保留答案、离线重试和退出的能力优先于动效或装饰。

来源池有限且跨目标重叠。不同片段、技能和窗口仍可能来自同一原作。检查新语境应用时，以原作标识和跨目标接触记录为准。材料不足时停止生成，并保留来源冻结与权益限制。软件播放、完整解码和 ASR 一致性分别描述各自检查的范围。

## 长材料准入边界

下表供编辑选材参考。长度不能单独确定难度，也不参与评分。短篇可以练习高级目标，跨篇章能力需要相应证据。

| 目标 | 阅读词数 | 听力秒数 |
| --- | --- | --- |
| A1 | 10–80 | 5–35 |
| A2 | 50–180 | 20–75 |
| B1 | 150–400 | 45–150 |
| B2 | 300–750 | 90–240 |
| C1 | 500–1,200 | 120–360 |
| C2 | 700–1,800 或多篇 | 180–480 或多段 |

[长听力准入清单](../content/corpus/long-listening-admission.json) 按片段记录适用条件。同一原作的不同裁剪只能算作一个来源。发布片段须保留署名、修改说明、适用的相同方式共享条款和地域限制。

[长听力准入测试](../tests/spokenLongAdmission.test.ts)覆盖原作、录音和片段匹配。长原文的准入不能代替具体题型的证据。

## 本地核验

按[开发说明](development.md)安装依赖，在项目根目录运行。核验使用仓库中的材料和资源包，报告记录来源与生成器输入的哈希值。脚本会创建 `private/corpus`，保留已有报告。重复运行时换用新的文件名，名称部分可用小写英文字母、数字和连字符。

| 核验范围 | 命令 |
| --- | --- |
| 按等级和技能抽样，检查材料长度、时长、题型和评分 | `node scripts/check-starting-points.mjs` |
| 额外检查安装全部资源包后能否用另一部原作练习同一目标 | `node scripts/check-starting-points.mjs --installed --output=private/corpus/starting-point-installed.json` |
| 按学习记录条件统计覆盖范围 | `node scripts/check-starting-points.mjs --coverage --coverage-output=private/corpus/teaching-sample.json` |

抽样报告默认为 `private/corpus/starting-point-verification.json`，可用 `--output=private/corpus/starting-point-<name>.json` 另存。覆盖统计单独运行，须用 `--coverage-output` 指定新文件。

无指定主题、兴趣或复习目标时，B1–C2 阅读和使用本地录音包的听力优先寻找两部没接触过的原作。阅读按与来源哈希匹配的主题分组，未标注的材料按来源系列分组。听力按安装包哈希查找目录主题，目录外的包分别参与抽取。可用材料不足时仍可使用熟悉原作中未做过的片段。

抽取第一篇材料时，旅行、日常生活、语言、饮食、环境和运动六类主题在与其他类别混合时各多一次抽取机会。其他类别数达到这六类中可选类别数的两倍时，各再增加一次。第二篇从支持同一练习目标的其他原作中选取，不再按主题加权。自动下载仍在本地材料不足时才触发，无兴趣偏好时每个符合条件的主题机会相同。来源标签只用于抽样，不能据此判定每篇选文的实际主题。

自动听力练习和按主题抽取的自动阅读练习缺少合适的第二部原作时，部分题型可回退为成对填空。短篇阅读在材料和整组练习的答题点上限内优先保留完整的表格题与匹配题。安装补充材料后，只有核实两部原作、题型、录音归属及指定题型的生成结果，才能将恢复的练习计入跨包应用。指定题型时不自动改成填空。

## 证据与结论限制

计数、候选定位和缓存 ASR 对齐都不能替代精确源文／转录、技术质量、教学评分及适用离线恢复检查。

规则任务证据仅支持表列条件下的教学目标表现。CEFR 能力估计、考试分数、θ、标准误和学习效果需要独立测量证据。能力推断还需校准题库、代表性作答数据、算法比较与解释效度证据。参见欧洲委员会的[等级描述](https://www.coe.int/en/web/common-european-framework-reference-languages/level-descriptions)、[描述语](https://www.coe.int/en/web/common-european-framework-reference-languages/cefr-descriptors)和[考试关联证据](https://www.coe.int/en/web/common-european-framework-reference-languages/relating-examinations-to-the-cefr)。产品验收的范围和条件见[发布验收边界](release-runbook.md#acceptance-boundaries)。
