---
title: "Ресурсы Stanza для анализа зависимостей в английском языке"
description: "Как Stanza выбирает главное слово для каждого зависимого и на каких условиях доступны векторы слов."
---

Для английских деревьев зависимостей автоматический выбор начинается со Stanza. [UDPipe](../../../public/resources/tree-parser-v1/README.md) определяет границы слов и леммы. Локальный теггер EWT и графовый анализатор оценивают возможные связи. Редактор сверяет полученное дерево с одним корнем с исходным предложением.

- [Stanford NLP](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models) · [Stanza](https://huggingface.co/stanfordnlp/stanza-en) · [Уведомления](../../../public/licenses/stanza/LICENSE) · [Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0) · [ONNX Runtime Web](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE)

## Векторы слов и некоммерческое использование {#word-vectors-and-noncommercial-use}

Оба анализатора Stanza используют английские векторы CoNLL. Каждая строка из 100 элементов содержит знаковые восьмибитные значения со своим коэффициентом масштабирования. Для адаптированных векторов сохраняется лицензия [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Указывайте авторство и изменения, используйте векторы только в некоммерческих целях и распространяйте производные материалы на тех же условиях.

Filip Ginter, Jan Hajič, Juhani Luotolahti, Milan Straka & Daniel Zeman (2017). [CoNLL 2017 Shared Task – Automatically Annotated Raw Texts and Word Embeddings](https://hdl.handle.net/11234/1-1989). [LINDAT/CLARIN](https://lindat.mff.cuni.cz/repository/xmlui/handle/11234/1-1989) · [Stanza](https://stanfordnlp.github.io/stanza/word_vectors.html)
