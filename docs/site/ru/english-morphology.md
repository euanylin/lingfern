---
title: "Корни, аффиксы и словоизменение в английском языке"
description: "Проследите, как анализатор находит связи между однокоренными словами и ранжирует варианты разбора с учётом частей речи и правописания."
---

Аналитики [Французский](../../../public/licenses/french-morphology/README.md), [итальянский, испанский и португальский](../../../public/licenses/romance-morphology/README.md) и [немецкий, русский, польский, венгерский и финский](../../../public/licenses/paradigm-morphology/README.md) используют одинаковый обход графа. Каждый связанный документ описывает данные, фильтрацию, лицензии и шаги по пересборке.

## Алгоритм {#algorithm}

Lingfern адаптирует [перебор Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) Авинаша Бхоянапалли. В реализации сопровождается [оригинальное уведомление MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt). Lingfern сохраняет обход в ширину по ссылкам на родителей и использует размер английской семьи в качестве сигнала ранжирования. Отслеживает категорию и историю сопряжения каждого пути, позволяет нескольким путям достигать одного базового элемента, и восстанавливает промежуточные составные части, соединения и формы в TypeScript. Браузер работает без сервисов на Python или Rust.

## Данные {#data}

Адаптированный указатель английской морфологии в `content/morphology-en.json` распространяется по лицензии [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). [Полный текст](../../../public/ipa/CC-BY-SA-3.0.txt) доступен без сети. Для исходных материалов действуют их собственные условия.

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia (2021), [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). Lingfern использует [English v1](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/eng) из MorphyNet и вкладников Wiktionary, [CC BY-SA 3.0](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license). Lingfern фильтрует изменения орфографии, проверяет переходы между категориями, группирует разрешённые основания по префиксам и сохраняет исключения, связанные с инфлексией.
- Khuyagbaatar Batsuren · [SIGMORPHON 2022 shared task](https://aclanthology.org/2022.sigmorphon-1.11/), [английские данные на уровне слов](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv), [CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). Задача объединяет работы вики-сообщества Wiktionary, UniMorph, MorphyNet и Universal Dependencies. Lingfern выделяет границы сложных слов и проверяет их составляющие по лексикону. Дополнительные соединённые формы используют повторяющиеся компоненты и данные из словаря. Структура дерева и ранжирование кандидатов — адаптации Lingfern.
- [Открыть English WordNet 2025](https://github.com/globalwordnet/english-wordnet/releases/tag/2025-edition) и Princeton WordNet. Lingfern извлекает классы слов, их формы и лексические отношения для проверки и дополнения индекса. См. [сведения о словарях](../../../public/dictionary/oewn-2025/README.md), [CC BY 4.0](../../../public/dictionary/oewn-2025/LICENSE.md) и [лицензию Princeton WordNet](../../../public/dictionary/oewn-2025/WNDB_License.txt).

## Воспроизведение сборки {#reproduction}

Расположите следующие четыре публичных файла в локальном каталоге, находящемся вне дерева источников. Компилятор проверяет их контрольные суммы SHA-256 перед использованием.

- [eng.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.derivational.v1.tsv)
- [eng.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.inflectional.v1.tsv)
- [eng.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv)
- [english-wordnet-2025-json.zip](https://en-word.net/static/english-wordnet-2025-json.zip)

Из корня проекта запустите `node scripts/morphology-lexicon.mjs /path/to/files --check`, чтобы сравнить скомпилированный индекс байт за байтом. Пропустите `--check`, чтобы пересоздать его. Обычное построение и приложение используют коммитированный индекс. Оба работают без этих загрузок.

## Оценка {#evaluation}

Запустите `node_modules/.bin/vitest run tests/morphology.test.ts tests/structure-tree.test.ts` для проверки структуры синтаксических единиц, привязки, орфографии, категорий и редактирования. Запустите `node scripts/morphology-benchmark.mjs --index` для проверки восстановления орфографии и привязки к узлам в рамках объединённых производных, составных форм и неправильных форм. Включает результаты с одним узлом и не оценивает лингвистическую точность.

Для отдельного диагностирования сегментации сохраните [SIGMORPHON English test labels](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.test.gold.tsv) вне исходного дерева и запустите `node scripts/morphology-benchmark.mjs /path/to/eng.word.test.gold.tsv`. Компилятор никогда не читает этот файл. Диагностика проверяет точные последовательности меток листьев для слов из нижнего регистра ASCII. Отображает отдельно совпадения с первым выбором и совпадения с любым кандидатом. Источники пересекаются с MorphyNet. Метки не оценивают порядок прикрепления, классы слов или альтернативные интерпретации. В частности, неправильная форма может иметь один поверхностный сегмент и другой подлежащий леммат.
