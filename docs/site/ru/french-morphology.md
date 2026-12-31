---
title: "Сборка и оценка французского морфологического индекса"
description: "Изучите французские данные MorphyNet, фильтры и преобразования словарных статей и процедуру повторной сборки и оценки индекса."
---

## Источники и условия использования {#sources-and-terms}

Lingfern распространяет адаптированный индекс французского языка в `content/morphology-fr.json` по лицензии [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). [Полный текст лицензии](../../../public/ipa/CC-BY-SA-3.0.txt) доступен без подключения к интернету. Укажите исходные проекты и участников Викисловаря и Lingfern и опишите внесённые изменения. При адаптации этих данных сохраняйте требование о распространении на тех же условиях.

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/), [данные для французского языка](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/fra). [Лицензия источника](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license) распространяется на пары слов, категории, формы словоизменения и сведения о членении слов из Wiktionary.
- Khuyagbaatar Batsuren, [команда совместной задачи SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/), [обучающая выборка для сегментации французских слов](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv), [CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). Источники данных — Wiktionary, MorphyNet, UniMorph и Universal Dependencies. Lingfern выделяет границы частей сложных слов, целые слова и повторяющиеся основы.
- [Парадигмы французского языка от участников UniMorph](https://github.com/unimorph/fra/tree/f672f8cceb2d5f5a1e2241b5622c8845f8274635), [CC BY-SA 3.0](https://github.com/unimorph/fra/blob/f672f8cceb2d5f5a1e2241b5622c8845f8274635/README.md). Lingfern добавляет недостающие формы только для глаголов, уже включённых в словарь словоизменения.
- Анализаторы французского и [английского языков](../../../public/licenses/english-morphology/README.md) используют общий поиск в ширину по ссылкам на родительские узлы. На эту адаптацию [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) автора Avinash Bhojanapalli распространяется [лицензия MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt).

Lingfern нормализует текст в Unicode, сопоставляет грамматические признаки, исключает противоречивые записи и непрозрачные разборы, добавляет нерегулярные формы и фиксирует изменения написания. Допустимые преобразования группируются по парадигмам. Анализатор восстанавливает деревья и упорядочивает варианты на устройстве. Предполагаемые связи и неоднозначные разборы требуют проверки. Охват зависит от леммы, написания, регистра речи и разбора.

## Воспроизведение сборки {#reproduction}

Поместите эти четыре файла в одну папку вне репозитория. Перед использованием компилятор проверит хеш SHA-256 каждого файла.

- [fra.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.derivational.v1.tsv)
- [fra.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.inflectional.v1.tsv)
- [fra.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv)
- [fra](https://raw.githubusercontent.com/unimorph/fra/f672f8cceb2d5f5a1e2241b5622c8845f8274635/fra)

Из корня проекта запустите `node scripts/morphology-french.mjs /path/to/files --check`, чтобы побайтово сравнить индексы. Уберите `--check`, чтобы создать индекс заново. Приложение и обычные сборки используют скомпилированные данные без обращения к источникам.

## Оценка {#evaluation}

Запустите `node scripts/morphology-french-benchmark.mjs` для локальной регрессионной проверки. Добавьте `--index`, чтобы проверить структуру и орфографию по всему встроенному индексу. Для отдельной проверки сегментации укажите путь к исходной [тестовой разметке французских слов](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.test.gold.tsv). Компилятор не читает этот файл. Разметка охватывает только последовательности листьев и основана на тех же источниках, что и индекс. Она не позволяет оценить порядок присоединения или выбор варианта разбора.
