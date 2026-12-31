---
title: "Морфология итальянского, испанского и португальского языков"
description: "Сравните источники данных о словообразовании и словоизменении и способы обработки вариантов написания, нерегулярных форм и клитик."
---

Lingfern распространяет адаптированные словари в `content/morphology-{it,es,pt}.json` и частоты символов в `content/morphology-profiles.json` по лицензии [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). [Полный текст лицензии](../../../public/ipa/CC-BY-SA-3.0.txt) доступен без подключения к интернету. Укажите исходные проекты, их участников и участников Викисловаря, Википедии и Lingfern и опишите внесённые изменения. При адаптации этих данных сохраняйте требование о распространении на тех же условиях.

## Источники и изменения {#sources-and-changes}

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). Файлы словообразования и словоизменения для [итальянского](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/ita), [испанского](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/spa) и [португальского](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/por) содержат пары производящих и производных слов, категории, аффиксы и словоформы из Wiktionary. [Лицензия источника](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license).
- [UniMorph](https://unimorph.github.io/) разработчики. Lingfern заполняет отсутствующие глагольные формы в парадигмах для [Итальянский](https://github.com/unimorph/ita/blob/fa2cc6ce173643e748bd8f4162709365bdc98805/README.md), [Испанский](https://github.com/unimorph/spa/blob/b9655efb0e5ce0f99809badaa7f4e93017ab8430/README.md) и [Португальский](https://github.com/unimorph/por/blob/fc2778e08e2da476d9d2f27f15f218b1cbb25ad5/README.md). Каждая связанная версия содержит информацию об авторах и условиями использования CC BY-SA 3.0.
- Khuyagbaatar Batsuren и [команда совместной задачи SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/). Обучающие выборки для [итальянского](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/ita.word.train.tsv) и [испанского](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/spa.word.train.tsv) дают сведения о целых словах и границах морфем, включая возможные сложные слова итальянского языка. [Лицензия и авторство исходных данных](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). Для португальского данные SIGMORPHON не используются.
- Общий алгоритм поиска родительских узлов в ширину адаптирован из [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) Авинаша Бходжанапалли (Avinash Bhojanapalli). К реализации прилагается [уведомление о лицензии MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt).

Lingfern нормализует текст в Unicode, сопоставляет наборы признаков, исключает несовместимые категории и пары с неясной связью, добавляет отдельные варианты написания и нерегулярные формы. Обратимые преобразования группируются по леммам. Квантованные частоты триграмм символов из словарей определяют порядок локального поиска. Ранжирование приблизительно. Предполагаемые и конкурирующие разборы иногда нужно исправлять.

Следующие ссылки на грамматику содержат индивидуальные правила. Дополнительные таблицы или записи не включены.

- Согласование итальянских причастий следует [описанию Treccani](https://www.treccani.it/enciclopedia/participio_%28La-grammatica-italiana%29/). Для форм вспомогательных глаголов и сочетаний местоимений используются [Zanichelli](https://staticmy.zanichelli.it/catalogo/assets/a03.9788808128300.pdf#page=24), [Collins](https://www.collinsdictionary.com/it/coniugazione/italiano/avere) и [Treccani](https://www.treccani.it/enciclopedia/pronomi-personali_%28La-grammatica-italiana%29/).
- Постановка знака ударения в испанских формах с энклитическими местоимениями следует [руководству RAE по орфографии](https://www.rae.es/diccionario-estudiante/docs/ortografia.pdf#page=16).
- Нерегулярные формы португальского языка сверяются со [статьёй morrer в Infopédia](https://www.infopedia.pt/dicionarios/verbos-portugueses/morrer) и статьями [repor](https://dicionario.priberam.org/conjugar/reposto) и [eleger](https://www.dicionario.priberam.org/conjugar/eleger) в Priberam.
- Правила написания и присоединения энклитик в португальском опираются на разъяснения Ciberdúvidas об [окончании прошедшего времени -ámos](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-norma-e-as-terminacoes--amos-e--amos/27730), [присоединении местоимений](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/pronomes-pessoais/6149) и [формах -lo и -no](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-origem-de--lo-e--no-pronome-pessoal--o/34400).

## Воспроизведение сборки {#reproduction}

Используйте адреса URL и значения SHA-256 из `scripts/morphology-romance-sources.json`. Поместите 12 файлов для сборки в один локальный каталог под именами из манифеста. Включите обе части данных о словоизменении в испанском языке, португальский файл `pt.inflectional.v1.tsv` и файлы UniMorph без расширения `ita`, `spa` и `por`. Четыре файла для разработки и тестирования необязательны и не участвуют в сборке.

Выполните следующие команды в корне репозитория в среде Node.js, заданной для проекта. Чтобы пересоздать индексы, уберите `--check` из команды компиляции. Проверка использует локальные копии открытых данных и синтетические примеры для регрессионных тестов.

```sh
node scripts/morphology-romance.mjs /path/to/files --check
node scripts/morphology-romance-benchmark.mjs --check
node scripts/morphology-romance-benchmark.mjs --evaluation --check
node scripts/morphology-romance-benchmark.mjs --index
node scripts/morphology-romance-benchmark.mjs it /path/to/files/ita.word.test.gold.tsv
node scripts/morphology-romance-benchmark.mjs es /path/to/files/spa.word.test.gold.tsv
```

Дополнительные проверки SIGMORPHON для поддерживаемых строчных букв оценивают точное совпадение последовательности листовых узлов. Часть исходных данных встречается и в других словарях. Эти сравнения не позволяют проверить порядок родительских узлов, категорию или грамматические признаки.
