---
title: "Ресурсы Stanza для анализа зависимостей в английском языке"
description: "Найдите источники разметчика EWT, анализатора и общих векторов слов. Уточните роль UDPipe и условия лицензий отдельных компонентов."
---

В этот дополнительный пакет входят [английские модели Stanford NLP](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models) из набора ресурсов Stanza v1.15.0. В [репозитории моделей](https://huggingface.co/stanfordnlp/stanza-en) указана лицензия Apache-2.0. См. также [уведомление Stanza](../../../public/licenses/stanza/LICENSE), [лицензию Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0) и [ONNX Runtime Web 1.31.1](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE).

Lingfern переводит в формат ONNX две модели EWT без посимвольной языковой модели — теггер и графовый анализатор зависимостей. Часть параметров квантуется. Обе модели используют общую таблицу английских векторов слов CoNLL 2017 с построчным квантованием. Отдельно устанавливаемый [пакет UDPipe](../../../public/resources/tree-parser-v1/README.md) определяет границы токенов и леммы. В браузере Web Worker оценивает возможные связи и выбирает дерево зависимостей с одним корнем. Затем редактор сверяет его с исходным предложением. Все вычисления выполняются локально.

## Векторы слов и некоммерческое использование {#word-vectors-and-noncommercial-use}

Filip Ginter, Jan Hajič, Juhani Luotolahti, Milan Straka, Daniel Zeman (2017). [CoNLL 2017 Shared Task – Automatically Annotated Raw Texts and Word Embeddings](https://hdl.handle.net/11234/1-1989). LINDAT/CLARIN. В [исходной записи](https://lindat.mff.cuni.cz/repository/xmlui/handle/11234/1-1989) для векторов указана лицензия [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).

Английские векторы слов взяты из [ресурсов для предварительного обучения Stanza](https://stanfordnlp.github.io/stanza/word_vectors.html). Lingfern хранит словарь в метаданных, а каждый 100-мерный вектор — в виде 8-битных целых чисел со знаком и отдельного коэффициента масштаба для каждой строки. На обработанные векторы по-прежнему распространяется лицензия CC BY-NC-SA 4.0. Необходимо указывать авторов и внесённые изменения, использовать данные только в некоммерческих целях и распространять производные материалы на тех же условиях. Дополнительный пакет Stanza для анализа составляющих также использует английские векторы CoNLL 2017.
