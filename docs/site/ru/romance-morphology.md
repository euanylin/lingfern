---
title: "Морфология итальянского, испанского и португальского языков"
description: "Сравните источники данных о словообразовании и словоизменении и способы обработки вариантов написания, нерегулярных форм и клитик."
---

Lingfern распространяет адаптированные словари `content/morphology-{it,es,pt}.json` и частоты символов из `content/morphology-profiles.json` по лицензии [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). [Полный текст лицензии](../../../public/ipa/CC-BY-SA-3.0.txt) доступен без сети. Укажите источники проектов, их участников, вклады Wiktionary и Wikipedia, а также участников Lingfern, определите изменения и сохраните соответствующие условия share-alike для адаптированных данных.

## Источники и изменения {#sources-and-changes}

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). Файлы версии 1 для деривации и инфлексии для [Итальянский](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/ita), [Испанский](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/spa) и [Португальский](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/por) содержат пары родителей, категории, приставки и инфлектированные формы, полученные из Wiktionary. [Лицензия источника](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license).
- [UniMorph](https://unimorph.github.io/) разработчики. Lingfern заполняет отсутствующие глагольные формы в парадигмах для [Итальянский](https://github.com/unimorph/ita/blob/fa2cc6ce173643e748bd8f4162709365bdc98805/README.md), [Испанский](https://github.com/unimorph/spa/blob/b9655efb0e5ce0f99809badaa7f4e93017ab8430/README.md) и [Португальский](https://github.com/unimorph/por/blob/fc2778e08e2da476d9d2f27f15f218b1cbb25ad5/README.md). Каждая связанная версия содержит информацию об авторах и условиями использования CC BY-SA 3.0.
- Khuyagbaatar Batsuren · [SIGMORPHON 2022 shared task](https://aclanthology.org/2022.sigmorphon-1.11/). Тренировочные разбиения на слова [Итальянский](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/ita.word.train.tsv) и [Испанский](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/spa.word.train.tsv) предоставляют данные о целых словах и границах, включая итальянские сложные слова. [Источник лицензии и привязка к оригиналу](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). Португальский язык не использует разбиение SIGMORPHON.
- Общее поисковое дерево по ширине, основанное на [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs), разработано Авинашем Бхоянапалли. В реализации сопровождается [уведомление MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt).

Lingfern нормализует Unicode, отображает наборы признаков, фильтрует конфликтующие категории и неоднозначные пары, добавляет выбранные варианты написания и неправильные формы, а также собирает обратимые переформулировки, сгруппированные по лемме. Из этих словарей вычисляются количественные значения триграмм из символов, для упорядочения локальных поисков. Вычисленные или конкурирующие варианты произношения могут потребовать корректировки. Порядок чтения — это эвристика.

Следующие ссылки на грамматику содержат индивидуальные правила. Дополнительные таблицы или записи не включены.

- Итальянские причастия согласуются по [описанию Трекани](https://www.treccani.it/enciclopedia/participio_%28La-grammatica-italiana%29/). Дополнительные формы и соединённые прономы согласуются по [Zanichelli](https://staticmy.zanichelli.it/catalogo/assets/a03.9788808128300.pdf#page=24), [Collins](https://www.collinsdictionary.com/it/coniugazione/italiano/avere) и [Treccani](https://www.treccani.it/enciclopedia/pronomi-personali_%28La-grammatica-italiana%29/).
- Ударение в испанских формах с энклитиками следует [правилам орфографии RAE](https://www.rae.es/diccionario-estudiante/docs/ortografia.pdf#page=16).
- Неправильные формы португальского языка были проверены по [Infopédia для morrer](https://www.infopedia.pt/dicionarios/verbos-portugueses/morrer) и Priberam для [repor](https://dicionario.priberam.org/conjugar/reposto) и [eleger](https://www.dicionario.priberam.org/conjugar/eleger).
- Правописание португальского языка и энклитики основано на обсуждениях Ciberdúvidas по теме [прошлого окончания -ámos](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-norma-e-as-terminacoes--amos-e--amos/27730), [прикреплению местоимений](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/pronomes-pessoais/6149) и [формам -lo и -no](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-origem-de--lo-e--no-pronome-pessoal--o/34400).

## Воспроизведение сборки {#reproduction}

Используйте закреплённые URL-адреса и значения SHA-256 в `scripts/morphology-romance-sources.json`. Разместите двенадцать входных элементов сборки под их именами манифестов в одном локальном каталоге. Включите обе части инфлексии на языке испанский, файл португальского языка, названный `pt.inflectional.v1.tsv`, и файлы UniMorph без расширения `ita`, `spa` и `por`. Четыре файла для разработки и тестирования являются опциональными и исключены из компиляции.

Из корня репозитория с Node 24, выполните следующие команды. Уберите `--check` из команд компилятора, чтобы пересоздать индексы. Проверка читает публичные данные и синтетические случаи регрессии локально.

```sh
node scripts/morphology-romance.mjs /path/to/files --check
node scripts/morphology-romance-benchmark.mjs --check
node scripts/morphology-romance-benchmark.mjs --evaluation --check
node scripts/morphology-romance-benchmark.mjs --index
node scripts/morphology-romance-benchmark.mjs it /path/to/files/ita.word.test.gold.tsv
node scripts/morphology-romance-benchmark.mjs es /path/to/files/spa.word.test.gold.tsv
```

Опциональные проверки SIGMORPHON измеряют точные последовательности листьев для поддерживаемого алфавита в нижнем регистре. Источные данные пересекаются с другими словарями. Эти сравнения не могут подтвердить порядок родителей, категорию или грамматические характеристики.
