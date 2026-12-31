---
title: "Корни, аффиксы и словоизменение в английском языке"
description: "Проследите, как анализатор находит связи между однокоренными словами и ранжирует варианты разбора с учётом частей речи и правописания."
---

Анализаторы [французского](../../../public/licenses/french-morphology/README.md), [итальянского, испанского и португальского](../../../public/licenses/romance-morphology/README.md), а также [немецкого, русского, польского, венгерского и финского](../../../public/licenses/paradigm-morphology/README.md) обходят граф одинаково. По ссылкам приведены источники данных, правила фильтрации, лицензии и порядок повторной сборки словарей.

## Алгоритм {#algorithm}

Lingfern использует адаптированный [алгоритм обхода Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) автора Avinash Bhojanapalli. К реализации прилагается [исходное уведомление о лицензии MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt). Поиск в ширину идёт по ссылкам на родительские узлы. При ранжировании учитывается размер английского словообразовательного гнезда. Для каждого пути сохраняются часть речи и порядок присоединения элементов. Разные пути могут приводить к одной основе. Код на TypeScript восстанавливает промежуточные составляющие, сложные слова и формы словоизменения. Браузеру не нужны службы на Python или Rust.

## Данные {#data}

Адаптированный индекс английской морфологии в `content/morphology-en.json` и составленная на его основе таблица для поиска по словарю в `src/shared/dictionary-inflections.json` распространяются по лицензии [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). [Полный текст лицензии](../../../public/ipa/CC-BY-SA-3.0.txt) доступен без подключения к интернету. Для исходных материалов действуют их собственные условия.

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia (2021), [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). [Английские данные](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/eng) MorphyNet и участников Wiktionary распространяются по лицензии [CC BY-SA 3.0](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license). Lingfern отбирает орфографические изменения, проверяет переходы между частями речи, группирует допустимые основы по аффиксам и сохраняет исключения при словоизменении.
- Khuyagbaatar Batsuren · [SIGMORPHON 2022 shared task](https://aclanthology.org/2022.sigmorphon-1.11/), [английские данные на уровне слов](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv), [CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). Задача объединяет работы вики-сообщества Wiktionary, UniMorph, MorphyNet и Universal Dependencies. Lingfern выделяет границы сложных слов и проверяет их составляющие по лексикону. Дополнительные соединённые формы используют повторяющиеся компоненты и данные из словаря. Структура дерева и ранжирование кандидатов — адаптации Lingfern.
- [Open English WordNet](https://github.com/globalwordnet/english-wordnet/releases/tag/2025-edition) и Princeton WordNet. Lingfern извлекает части речи, словоизменительные формы и лексические связи, чтобы проверить и дополнить индекс. См. [источники словаря](../../../public/dictionary/oewn-2025/README.md), [CC BY 4.0](../../../public/dictionary/oewn-2025/LICENSE.md) и [лицензию Princeton WordNet](../../../public/dictionary/oewn-2025/WNDB_License.txt).

## Воспроизведение сборки {#reproduction}

Расположите следующие четыре публичных файла в локальном каталоге, находящемся вне дерева источников. Компилятор проверяет их контрольные суммы SHA-256 перед использованием.

- [eng.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.derivational.v1.tsv)
- [eng.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.inflectional.v1.tsv)
- [eng.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv)
- [english-wordnet-2025-json.zip](https://en-word.net/static/english-wordnet-2025-json.zip)

Из корня проекта запустите `node scripts/morphology-lexicon.mjs /path/to/files --check`, чтобы сравнить скомпилированный индекс байт за байтом. Пропустите `--check`, чтобы пересоздать его. Обычное построение и приложение используют коммитированный индекс. Оба работают без этих загрузок.

## Оценка {#evaluation}

Запустите `node_modules/.bin/vitest run tests/morphology.test.ts tests/structure-tree.test.ts` для проверки структуры слова, присоединения морфем, орфографии, грамматических категорий и работы редактора. Команда `node scripts/morphology-benchmark.mjs --index` проверяет восстановление написания и связи между морфемами в производных и сложных словах и нерегулярных формах из встроенного индекса. Проверка охватывает и деревья с одним узлом. Лингвистическую точность она не измеряет.

Для отдельной проверки сегментации сохраните [тестовые метки SIGMORPHON для английского языка](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.test.gold.tsv) вне дерева исходников и выполните `node scripts/morphology-benchmark.mjs /path/to/eng.word.test.gold.tsv`. Компилятор не читает этот файл. Для слов из строчных букв ASCII проверяется точное совпадение последовательностей меток листьев. Совпадения с первым вариантом и с любым из вариантов учитываются отдельно. Часть источников совпадает с источниками MorphyNet. Метки не оценивают порядок присоединения, части речи или альтернативные трактовки. Например, неправильная форма может иметь один сегмент на поверхности и другую лемму.
