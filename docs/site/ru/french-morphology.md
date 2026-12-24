---
title: "Сборка и оценка французского морфологического индекса"
description: "Изучите французские данные MorphyNet, фильтры и преобразования словарных статей и процедуру повторной сборки и оценки индекса."
---

## Источники и условия использования {#sources-and-terms}

Адаптированный французский указатель в `content/morphology-fr.json` распространяется Lingfern по лицензии [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). [Текст лицензии](../../../public/ipa/CC-BY-SA-3.0.txt) доступен без сети. Укажите исходные проекты, участников Wiktionary и Lingfern и внесённые изменения. Соблюдайте условия распространения на тех же условиях.

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/), [французский v1](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/fra). Лицензия [источника](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license) охватывает пары, категории, глагольные формы и сегментацию, полученные из Wiktionary.
- Khuyagbaatar Batsuren · [SIGMORPHON 2022 shared task](https://aclanthology.org/2022.sigmorphon-1.11/), [разделение на слова на французском языке](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv), [CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). Задача использует данные из Wiktionary, MorphyNet, UniMorph и Universal Dependencies. Lingfern использует этот разбор для определения границ сложных слов, целых слов и доказательств повторяющихся стволов.
- [Вкладники UniMorph, французские парадигмы](https://github.com/unimorph/fra/tree/f672f8cceb2d5f5a1e2241b5622c8845f8274635), [CC BY-SA 3.0](https://github.com/unimorph/fra/blob/f672f8cceb2d5f5a1e2241b5622c8845f8274635/README.md). Lingfern сохраняет пустые ячейки для глаголов, зафиксированных в лексике инфлексии.
- Lingfern передаёт широкий поход по ссылкам на родителей [анализатору английского языка](../../../public/licenses/english-morphology/README.md), адаптированный из [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) Авинаша Бхоянапали. Условие [MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt) применимо к этой адаптации.

Lingfern нормализует Unicode, отображает грамматические признаки, фильтрует конфликтные записи и неоднозначные анализы, дополняет неправильные формы, фиксирует изменения в поверхностной орфографии и группирует авторизованные переписки по парадигмам. Анализатор восстанавливает деревья и ранжирует варианты на устройстве. Вычисленные отношения и неоднозначные интерпретации требуют проверки. Покрытие варьируется в зависимости от леммы, орфографии, стиля и анализа.

## Воспроизведение сборки {#reproduction}

Соберите эти четыре файла вместе вне репозитория. Компилятор проверяет каждый SHA-256 перед использованием.

- [fra.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.derivational.v1.tsv)
- [fra.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.inflectional.v1.tsv)
- [fra.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv)
- [fra](https://raw.githubusercontent.com/unimorph/fra/f672f8cceb2d5f5a1e2241b5622c8845f8274635/fra)

Из корня проекта запустите `node scripts/morphology-french.mjs /path/to/files --check`, чтобы сравнить индекс byte за byte. Пропустите `--check`, чтобы пересоздать его. Программа и обычные сборки используют скомпилированные данные без обращения к исходным материалам.

## Оценка {#evaluation}

Запустите `node scripts/morphology-french-benchmark.mjs` для локального набора регрессии, или добавьте `--index` для проверки структуры и орфографии в рамках индекса. Для отдельного диагностирования сегментации передайте путь к оригинальным [французским тестовым меткам](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.test.gold.tsv). Компилятор никогда не читает этот файл. Ярлыки для сегментации касаются только последовательностей листьев. Они используют одни и те же базовые источники, что и индекс, и не оценивают порядок прикрепления или выбор чтения.
