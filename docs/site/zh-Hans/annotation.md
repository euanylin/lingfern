---
title: "本地语料的分句、词性与依存标注"
description: "说明各标注步骤所用的语言资源和模型，结合上下文复核句子边界、词性与依存关系，再整合入选段落。"
---

审查句子边界、词性标注和依赖关系在上下文中的情况。单独一个标签无法确立有效的干扰项或学习者水平。

[模型版本](https://github.com/explosion/spacy-models/releases/tag/en_core_web_sm-3.8.0) 在其 [兼容性元数据](https://raw.githubusercontent.com/explosion/spacy-models/master/meta/en_core_web_sm-3.8.0.json) 中指定了所需的 spaCy 版本。请保留此文件中的独立库、模型和训练源说明。

在隔离环境中重现，并使用固定版本的 spaCy 及官方模型 wheel。已安装的包列表位于 private/corpus/spoken/nlp-environment.txt。从项目根目录运行。

```sh
private/nlp-env/bin/python scripts/annotate-corpus.py private/corpus/spoken/processed.json private/corpus/spoken/nlp-annotations.jsonl --self-check
```

使用新的输出路径。保持模型和侧文件私有。保留用于计算偏移量的精确归一化显示文本。

## 整合最终选文 {#final-passage-integration}

重新标注每次文本变更后的最终段落。在承认元数据前，需检查偏移量、源文件版权及编辑用途。保留录音身份、署名及质量控制状态。[范围测试](../../../tests/reading-annotations.test.ts)
