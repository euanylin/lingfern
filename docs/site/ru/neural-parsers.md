---
title: "Повторная сборка пакетов нейросетевых анализаторов"
description: "Сравните зависимости Stanza и Hol-CCG, подготовьте входные файлы и проверьте воспроизводимость сборки пакетов для браузера."
---

[Редактор](../../../docs/structure-tree.md#选择英语离线分析器) выбирает установленный английский анализатор по типу дерева. Два пакета Stanza решают разные задачи, но обоим, как и AJ-BERT, нужен пакет UDPipe. У Hol-CCG собственный токенизатор. [Локальные морфологические словари](../../../docs/tree-analyzers.md) поставляются отдельно от синтаксических моделей.

На поддерживаемых устройствах автоматический выбор предпочтительно выбирает полностью установленный [AJ-BERT parser](../../../scripts/tree-neural/aj-bert/README.md) для английских деревьев конституэнтного анализа. Модель на 24 слое использует прямые ядра WebAssembly, девять упакованных кусков и отдельную установку UDPipe. Шаги ONNX, приведённые ниже, касаются остальных моделей.

## Исходные данные для точного воспроизведения сборки {#inputs-for-an-exact-rebuild}

- Hol-CCG использует [ревизию источника 0213ca8](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26) и [точку сохранения RoBERTa-base на 5d8a7ea](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4). Используются правила деревьев из исходной модели.
- Stanza constituency использует файлы модели на английском языке [pinned English model files](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models). Каталог контрольной точки — это локальный каталог модели `en`, содержащий `constituency/ptb3-revised_charlm.pt`, `pretrain/conll17.pt` и как `forward_charlm/1billion.pt`, так и `backward_charlm/1billion.pt`.
- Для зависимостей Stanza использует [другую редакцию английской модели](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models). Поместите `pos/ewt_nocharlm.pt`, `depparse/ewt_nocharlm.pt` и `pretrain/conll17.pt` в отдельный каталог `en`. [Экспортер](../../../scripts/tree-neural/export_dependency.py) проверяет SHA-256 всех трёх файлов перед загрузкой.
- Установите зависимости Stanza и Hol-CCG на Python в отдельных локальных средах. При загрузке оригинальных файлов моделей используйте только проверенные фиксированные контрольные точки.
- Проверьте независимо от Apache-2.0-объявления репозитория модели [векторные термины CoNLL 2017](../../../public/resources/tree-dependency-v1/README.md#word-vectors-and-noncommercial-use). Оба пакета Stanza используют эти векторные эмбеддинги. Перед любым выпуском убедитесь, что назначение и распространение соответствуют [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).
- Браузер использует зафиксированный вариант ONNX Runtime Web для CPU на основе WASM и токенизаторы Hugging Face. Внешние модули: `dist/ort.wasm.bundle.min.mjs` и `dist/tokenizers.min.mjs`, с удалёнными ссылками на source-map. Используйте исходный файл `dist/ort-wasm-simd-threaded.wasm` из той же npm-сборки ONNX Runtime. При упаковке Node запускает `scripts/portable-wasm.mjs` для проверки хеша файла и замены путей сборки в диагностических сообщениях относительными путями той же длины. Исполняемый код и веса модели не меняются.

## Подготовка и проверка {#stage-and-verify}

Создайте отдельные Python-среды с соответствующими ограничениями.

```sh
# Hol-CCG
python -m pip install 'torch==2.13.0' 'transformers==5.14.1' 'onnx==1.23.2' 'numpy==2.5.5'
# Stanza constituency
python -m pip install 'stanza==1.15.1' 'torch==2.15.0' 'onnx==1.23.2' 'numpy==2.5.5'
# Stanza dependency (Python 3.13)
python -m pip install 'stanza==1.15.1' 'torch==2.15.0' 'onnx==1.23.0' 'numpy==2.5.5'
```

Используйте совпадающие файлы WASM, bundle и токенизатора из зафиксированных пакетов для браузера.

```sh
npm pack onnxruntime-web@1.31.1 @huggingface/tokenizers@0.2.0
```

Запускайте каждый экспортер в отдельной среде Python. Из корня репозитория укажите примеры на проверенные локальные входные данные и свежие директории экспорта и подготовки вне приложения. `$ort_wasm` — это исходный файл ONNX Runtime WASM. Для Hol-CCG `$checkpoint` должен также содержать файлы токенизатора.

```sh
python scripts/tree-neural/export_hol_ccg.py "$checkpoint" "$exported"
python scripts/tree-neural/package_models.py hol-ccg "$exported" "$ort_wasm" "$staged" --checkpoint "$checkpoint"

python scripts/tree-neural/export_stanza.py "$stanza_en" "$stanza_exported"
python scripts/tree-neural/package_models.py stanza "$stanza_exported" "$ort_wasm" "$stanza_staged"

python scripts/tree-neural/export_dependency.py "$dependency_en" "$dependency_exported"
python scripts/tree-neural/package_models.py dependency "$dependency_exported" "$ort_wasm" "$dependency_staged"
```

Работающий модуль на английском языке с зависимостями использует исходный вывод UDPipe для границ слов, лемматизаций и резервных значений. Два сессии ONNX используют один векторный таблицу, квантированный по строкам. Worker расширяет только строки для этого предложения, преобразует индексы XPOS теггера в словарь парсера и декодирует дерево максимального покрытия с одним корнем. См. [уведомление о пакете](../../../public/resources/tree-dependency-v1/README.md) и [проверки декодера](../../../tests/tree-dependency-decoder.test.mjs). Сохраняйте граф, метаданные, куски векторов и время выполнения вместе. Для отката локально удалите только зависимость Stanza в отсутствующем контенте. Независимый пакет UDPipe продолжает работать.

При интеграции подтверждённого пакета сохраняйте его атрибуцию в README и лицензии. Пересоздайте офлайн-манифест и каталог выполнения с помощью `npm run offline:manifest` и `npm run resources:catalogue`, затем повторно запустите проверки raw-sentence и офлайн-редактора. Stanza и Hol-CCG используют отдельные подтверждённые загрузки библиотек. См. [пакеты ресурсов](../../../community-content.md#reference-resources) и [девять видов регрессий](../../../tests/tree-nine-form-audit.test.ts).
