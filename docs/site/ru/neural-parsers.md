---
title: "Повторная сборка пакетов нейросетевых анализаторов"
description: "Сравните зависимости Stanza и Hol-CCG, подготовьте входные файлы и проверьте воспроизводимость сборки пакетов для браузера."
---

[Редактор](../../../docs/structure-tree.md#选择英语离线分析器) выбирает установленный английский анализатор по типу дерева. Два пакета Stanza решают разные задачи, но обоим, как и AJ-BERT, нужен пакет UDPipe. У Hol-CCG собственный токенизатор. [Локальные морфологические словари](../../../docs/tree-analyzers.md) поставляются отдельно от синтаксических моделей.

На совместимых устройствах при автоматическом выборе для английских деревьев составляющих предпочтение отдаётся полностью установленному [анализатору AJ-BERT](../../../scripts/tree-neural/aj-bert/README.md). Его модель из 24 слоёв использует вычислительные ядра WebAssembly, девять упакованных фрагментов и отдельно установленный UDPipe. Инструкции по ONNX ниже относятся к другим моделям.

## Исходные данные для точного воспроизведения сборки {#inputs-for-an-exact-rebuild}

- Hol-CCG использует [зафиксированный исходный код](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26), [контрольную точку RoBERTa-base](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4) и правила размеченного синтаксического корпуса исходной модели.
- Для анализа составляющих Stanza использует [закреплённые файлы английской модели](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models). Каталог контрольной точки — это локальный каталог модели `en` с файлами `constituency/ptb3-revised_charlm.pt`, `pretrain/conll17.pt`, `forward_charlm/1billion.pt` и `backward_charlm/1billion.pt`.
- Для зависимостей Stanza использует [другую редакцию английской модели](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models). Поместите `pos/ewt_nocharlm.pt`, `depparse/ewt_nocharlm.pt` и `pretrain/conll17.pt` в отдельный каталог `en`. [Экспортер](../../../scripts/tree-neural/export_dependency.py) проверяет SHA-256 всех трёх файлов перед загрузкой.
- Установите зависимости Stanza и Hol-CCG на Python в отдельных локальных средах. При загрузке оригинальных файлов моделей используйте только проверенные фиксированные контрольные точки.
- Оба пакета Stanza используют векторы слов CoNLL 2017. Изучите [условия их использования](../../../public/resources/tree-dependency-v1/README.md#word-vectors-and-noncommercial-use) отдельно от указания Apache-2.0 в репозитории модели. Перед публикацией сверьте предполагаемое использование и распространение с условиями [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).
- Браузер использует зафиксированный вариант ONNX Runtime Web для CPU на основе WASM и токенизаторы Hugging Face. Внешние модули: `dist/ort.wasm.bundle.min.mjs` и `dist/tokenizers.min.mjs`, с удалёнными ссылками на source-map. Используйте исходный файл `dist/ort-wasm-simd-threaded.wasm` из той же npm-сборки ONNX Runtime. При упаковке Node запускает `scripts/portable-wasm.mjs` для проверки хеша файла и замены путей сборки в диагностических сообщениях относительными путями той же длины. Исполняемый код и веса модели не меняются.

## Подготовка и проверка {#stage-and-verify}

Создайте отдельные Python-среды с соответствующими ограничениями.

```sh
# Hol-CCG
python -m pip install -r scripts/tree-neural/requirements/hol-ccg.txt
# Stanza constituency
python -m pip install -r scripts/tree-neural/requirements/stanza-constituency.txt
# Stanza dependency
python -m pip install -r scripts/tree-neural/requirements/stanza-dependency.txt
```

Используйте совпадающие файлы WASM, bundle и токенизатора из зафиксированных пакетов для браузера.

```sh
packages=$(mktemp -d)
xargs npm pack --pack-destination "$packages" < scripts/tree-neural/requirements/browser.txt
printf '%s\n' "$packages"
```

Каждый скрипт экспорта запускайте в отдельной среде Python из корня репозитория. Подставьте в примеры пути к проверенным локальным данным и новым каталогам экспорта и подготовки вне приложения. В `$ort_wasm` укажите путь к исходному файлу WASM из ONNX Runtime. Для Hol-CCG каталог `$checkpoint` должен также содержать файлы токенизатора.

Активируйте виртуальное окружение Hol-CCG. Укажите в `PYTHONPATH` абсолютный путь к каталогу, который содержит пакет `holccg` в локальной копии исходного кода указанной ревизии. Перед экспортом тот же интерпретатор Python проверит импорт и расположение пакета.

```sh
(
  set -e
  export PYTHONPATH="/absolute/path/to/holccg-parent"
  python - <<'PY'
import os
from pathlib import Path
import holccg
from holccg import InferenceOptions, Parser

if not Path(holccg.__file__).resolve().is_relative_to(Path(os.environ["PYTHONPATH"]).resolve()):
    raise SystemExit("Unexpected holccg source")
PY
  python scripts/tree-neural/export_hol_ccg.py "$checkpoint" "$exported"
  python scripts/tree-neural/package_models.py hol-ccg "$exported" "$ort_wasm" "$staged" --checkpoint "$checkpoint"
)
```

```sh
python scripts/tree-neural/export_stanza.py "$stanza_en" "$stanza_exported"
python scripts/tree-neural/package_models.py stanza "$stanza_exported" "$ort_wasm" "$stanza_staged"

python scripts/tree-neural/export_dependency.py "$dependency_en" "$dependency_exported"
python scripts/tree-neural/package_models.py dependency "$dependency_exported" "$ort_wasm" "$dependency_staged"
```

Воркер английского анализатора зависимостей получает из исходного вывода UDPipe границы слов, леммы и резервный вариант разбора. Два сеанса ONNX используют общую таблицу векторов с построчным квантованием. Воркер распаковывает только строки, нужные для текущего предложения, сопоставляет индексы XPOS разметчика со словарём анализатора и строит остовное дерево максимального веса с одним корнем. См. [сведения о пакете](../../../public/resources/tree-dependency-v1/README.md) и [проверки декодера](../../../tests/tree-dependency-decoder.test.mjs). Храните граф, метаданные, фрагменты таблицы векторов и среду выполнения вместе. Чтобы вернуться к UDPipe на этом устройстве, в разделе «**Офлайн-содержимое**» удалите только пакет анализа зависимостей Stanza. Отдельный пакет UDPipe продолжит работать.

При подключении проверенного пакета сохраните README со сведениями об авторах и файлы лицензий. Заново создайте манифест офлайн-ресурсов и каталог ресурсов приложения командами `npm run offline:manifest` и `npm run resources:catalogue`, затем повторите проверки разбора исходных предложений и работы редактора без сети. При загрузке из библиотеки каждый пакет Stanza и Hol-CCG проверяется отдельно. См. [пакеты ресурсов](../../../community-content.md#reference-resources) и [регрессионные тесты девяти представлений дерева](../../../tests/tree-nine-form-audit.test.ts).
