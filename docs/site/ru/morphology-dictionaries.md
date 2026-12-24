---
title: "Источники и охват морфологических словарей"
description: "Проверьте данные для 13 языков, включая японский и современный литературный арабский, принципы отбора слов, ограничения анализа и сборку индексов."
---

Lingfern распространяет скомпилированные данные для этих тринадцати языков по лицензии [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). [Текст лицензии](../../../public/ipa/CC-BY-SA-4.0.txt) доступен без сети. Ниже для каждого компонента указаны исходные условия. Пакеты данных отделены от кода приложения и материалов оценки.

## Английский Викисловарь {#english-wiktionary}

© [contributeнты English Wiktionary](https://en.wiktionary.org/wiki/Wiktionary:Copyrights), используемые по лицензии CC BY-SA 4.0. Для цитирования по статье используйте слово-заголовок на [English Wiktionary](https://en.wiktionary.org/wiki/Special:Search), раздел языка и его вкладку **View history**. Адрес: `https://en.wiktionary.org/wiki/HEADWORD#LANGUAGE`, где слово-заголовок закодирован по URL и пробелы заменены на подчёркивания. Для вариантов с приставками и альтернативными написаниями обратитесь к связанному лемме и к записям, относящимся к полному написанию. [Пример записи](https://en.wiktionary.org/wiki/学校#Japanese) и [история редактирования](https://en.wiktionary.org/w/index.php?title=学校&action=history).

Файлы языков обработаны после извлечения [kaikki.org](https://kaikki.org/dictionary/) из 2026-10-01 архива Wiktionary на английском языке, извлечённых 2026-10-30 с помощью [Wiktextract](https://github.com/tatuylonen/wiktextract/tree/19f9a3006a405fb7bfb40193dca41c7117a009a5) и [wikitextprocessor](https://github.com/tatuylonen/wikitextprocessor/tree/6f96ddf5f3466707f1869fe6618390fd77dfd109). Спасибо Тату Юлонену и внесшим вклад в инструмент для извлечения. Ниже приведены исходные URL-адреса, которые могут ссылаться на более новую версию.

- [Тагальский язык](https://kaikki.org/dictionary/Tagalog/kaikki.org-dictionary-Tagalog.jsonl.gz) · `tl`
- [суахили](https://kaikki.org/dictionary/Swahili/kaikki.org-dictionary-Swahili.jsonl.gz) · `sw`
- [вьетнамский](https://kaikki.org/dictionary/Vietnamese/kaikki.org-dictionary-Vietnamese.jsonl.gz) · `vi`
- [тайский](https://kaikki.org/dictionary/Thai/kaikki.org-dictionary-Thai.jsonl.gz) · `th`
- [персидский](https://kaikki.org/dictionary/Persian/kaikki.org-dictionary-Persian.jsonl.gz) · `fa`
- [Хинди](https://kaikki.org/dictionary/Hindi/kaikki.org-dictionary-Hindi.jsonl.gz) · `hi`
- [урду](https://kaikki.org/dictionary/Urdu/kaikki.org-dictionary-Urdu.jsonl.gz) · `ur`
- [тамильский](https://kaikki.org/dictionary/Tamil/kaikki.org-dictionary-Tamil.jsonl.gz) · `ta`
- [иврит](https://kaikki.org/dictionary/Hebrew/kaikki.org-dictionary-Hebrew.jsonl.gz) · `he`
- [Корейский](https://kaikki.org/dictionary/Korean/kaikki.org-dictionary-Korean.jsonl.gz) · `ko`
- [Японский](https://kaikki.org/dictionary/Japanese/kaikki.org-dictionary-Japanese.jsonl.gz) · `ja`
- [китайский](https://kaikki.org/dictionary/Chinese/kaikki.org-dictionary-Chinese.jsonl.gz) · `zh`
- [Арабский](https://kaikki.org/dictionary/Arabic/kaikki.org-dictionary-Arabic.jsonl.gz) · `ar`

Lingfern фильтрует записи по языку, письменному стандарту и используемым лексическим классам, нормализует орфографию, выбирает формы глаголов и структурированные сложные слова, приставы и повторения, объединяет дублирующиеся записи и сжимает данные. Пакет китайского языка также включает счёт позиций символов и варианты соответствий. Пакет урду включает явные урдийские написания, взятые из головных слов на хинди. Пакет арабского языка использует дополнительные произношения функциональных слов. Индексы не содержат определений и примеров. Структуры и ранжировки генерируются Lingfern.

## Японский язык {#japanese}

Данное приложение использует [JMdict](https://www.edrdg.org/dokuwiki/doku.php?id=wiki_index.php_jmdict-edict_dictionary_project), авторское право принадлежит Джеймсу Уильяму Бриену и группе по разработке электронных словарей, в соответствии с [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). См. [условия лицензирования EDRDG](https://www.edrdg.org/edrdg/licence.html), [локальную копию в формате HTML](../../../public/licenses/multilingual-morphology/EDRDG-licence.txt) и [локальную документацию проекта в формате wiki](../../../public/licenses/multilingual-morphology/JMdict-documentation.txt).

Английская версия была преобразована в формат JSON скриптом [scriptin/jmdict-simplified](https://github.com/scriptin/jmdict-simplified) в релизе [3.6.2+20261215195728](https://github.com/scriptin/jmdict-simplified/releases/download/3.6.2%2B20261215195728/jmdict-eng-3.6.2%2B20261215195728.json.zip). Lingfern выбирает письменные формы, произношения, классы слов, распространённые формы и классы глаголов и прилагательных, а затем объединяет их с данными Японской Википедии. Не распространяет значения из JMdict.

## Современный литературный арабский язык {#modern-standard-arabic}

[Camel Morph MSA v1.0](https://github.com/CAMeL-Lab/camel_morph) © 2024 от [New York University Abu Dhabi](https://nyuad.nyu.edu) распространяется по лицензии [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Текст лицензии локально](../../../public/licenses/lingfern/CC-BY-4.0.txt).

Christian Khairallah, Salam Khalifa, Reham Marzouk, Mayar Mohamadein Nassar and Nizar Habash (2024). [Camel Morph MSA. A Large-Scale Open-Source Morphological Analyzer for Modern Standard Arabic](https://aclanthology.org/2024.lrec-main.240/). LREC-COLING 2024.

Lingfern выбирает и сжимает стержни текста, правильное написание лемм, корни слов, проверенные шаблоны, грамматические особенности, информацию о клитиках, таблицы совместимости и лексические значения из [официальной базы данных](https://raw.githubusercontent.com/CAMeL-Lab/camel_morph/aaa39653c2a53ebacf087f0b98e7f7cfb55cca81/official_releases/lrec-coling2024_release/databases/camel-morph-msa/camel_morph_msa_v1.0.db). В результате этого процесса исключаются данные, связанные с фамилиями, записи, не соответствующие правилам, а также примечания. Программное обеспечение предоставляет собственный код для поиска, реализации и ранжирования. Комбинированный пакет данных включает дополнительные варианты произношения из Wiktionary, указанные выше.

## Воспроизведение сборки {#reproduction}

Оригинальные имена файлов, исходные адреса и хэши SHA-256 присутствуют в `scripts/morphology-dictionaries-sources.json` в распределении источников Lingfern. Сохраняйте оригинальные файлы вне приложения. Распакуйте зафиксированный файл JMdict на английском языке как `jmdict-eng.json`. Из корня репозитория Node 24 может воссоздать и проверить упакованные данные в автономном режиме.

```sh
node scripts/morphology-dictionaries.mjs /path/to/sources --check
```

Обычное построение приложения и локальные анализаторы не отправляют запросов к источникам сервисов.
