---
title: "本地语料的分句、词性与依存标注"
description: "说明各标注步骤所用的语言资源和模型，结合上下文复核句子边界、词性与依存关系，再整合入选段落。"
---

结合上下文核对句子边界、词性和依存关系。仅凭一个标签，无法判断干扰项是否合理或学习者处于什么水平。

[模型版本](https://github.com/explosion/spacy-models/releases/tag/en_core_web_sm-3.8.0)的[兼容性元数据](https://raw.githubusercontent.com/explosion/spacy-models/master/meta/en_core_web_sm-3.8.0.json)列出了所需的 spaCy 版本范围。请将库、模型和训练数据来源各自的声明与本文件一并保留。

在隔离环境中重现，并使用固定版本的 spaCy 及官方模型 wheel。已安装的包列表位于 private/corpus/spoken/nlp-environment.txt。从项目根目录运行。

```sh
private/nlp-env/bin/python scripts/annotate-corpus.py private/corpus/spoken/processed.json private/corpus/spoken/nlp-annotations.jsonl --self-check
```

请指定新的输出路径。模型和配套的标注文件须保密。用于计算偏移量的规范化显示文本须原样保留。

## 整合最终选文 {#final-passage-integration}

文本变更后，重新标注每篇材料的定稿。纳入元数据前，检查偏移量、来源材料的使用权及编辑用途。保留录音标识、署名及因质量问题而暂缓使用的状态。[范围测试](../../../tests/reading-annotations.test.ts)
