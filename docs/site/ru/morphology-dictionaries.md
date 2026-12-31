---
title: "Источники и охват морфологических словарей"
description: "Проверьте данные для 13 языков, включая японский и современный литературный арабский, принципы отбора слов, ограничения анализа и сборку индексов."
---

Lingfern распространяет скомпилированные данные для этих тринадцати языков по лицензии [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). [Текст лицензии](../../../public/ipa/CC-BY-SA-4.0.txt) доступен без сети. Ниже для каждого компонента указаны исходные условия. Пакеты данных отделены от кода приложения и материалов оценки.

## Английский Викисловарь {#english-wiktionary}

© [Участники английского Викисловаря](https://en.wiktionary.org/wiki/Wiktionary:Copyrights). Данные используются по лицензии CC BY-SA 4.0. Чтобы узнать авторов статьи, откройте заголовочное слово в [английском Викисловаре](https://en.wiktionary.org/wiki/Special:Search), выберите раздел нужного языка и вкладку **View history**. В адресе `https://en.wiktionary.org/wiki/HEADWORD#LANGUAGE` замените пробелы в заголовочном слове знаками подчёркивания и примените URL-кодирование. Для словоформ и вариантов написания проверьте как статью о самой форме, так и статью о начальной форме по ссылке. [Пример статьи](https://en.wiktionary.org/wiki/学校#Japanese) и [история правок](https://en.wiktionary.org/w/index.php?title=学校&action=history).

Языковые файлы содержат обработанные данные [kaikki.org](https://kaikki.org/dictionary/) из снимка английского Викисловаря от 2026-10-01. Данные извлечены 2026-10-30 с помощью [Wiktextract](https://github.com/tatuylonen/wiktextract/tree/19f9a3006a405fb7bfb40193dca41c7117a009a5) и [wikitextprocessor](https://github.com/tatuylonen/wikitextprocessor/tree/6f96ddf5f3466707f1869fe6618390fd77dfd109). Авторы инструментов извлечения — Tatu Ylonen и другие участники этих проектов. По ссылкам ниже может быть доступен более свежий снимок.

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

Lingfern отбирает статьи по языку, письменности и части речи, нормализует написание, сохраняет формы словоизменения и структурированные данные о словосложении, аффиксах и редупликации. Повторы объединяются перед сжатием. Китайский пакет содержит частоты иероглифов по позициям и соответствия вариантов. В пакет урду входят явно указанные в статьях хинди написания на урду. Арабский пакет включает дополнительные разборы служебных слов. В индексах нет определений и примеров. Структуры и их порядок определяет Lingfern.

## Японский язык {#japanese}

Данное приложение использует [JMdict](https://www.edrdg.org/dokuwiki/doku.php?id=wiki_index.php_jmdict-edict_dictionary_project), авторское право принадлежит Джеймсу Уильяму Бриену и группе по разработке электронных словарей, в соответствии с [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). См. [условия лицензирования EDRDG](https://www.edrdg.org/edrdg/licence.html), [локальную копию в формате HTML](../../../public/licenses/multilingual-morphology/EDRDG-licence.txt) и [локальную документацию проекта в формате wiki](../../../public/licenses/multilingual-morphology/JMdict-documentation.txt).

Lingfern использует [английские данные JMdict в формате JSON](https://github.com/scriptin/jmdict-simplified/releases/download/3.6.2%2B20261215195728/jmdict-eng-3.6.2%2B20261215195728.json.zip) из [scriptin/jmdict-simplified](https://github.com/scriptin/jmdict-simplified). Написания, чтения, части речи, частотные формы и классы глаголов и прилагательных объединяются с японскими данными Викисловаря. Толкования JMdict исключаются.

## Современный литературный арабский язык {#modern-standard-arabic}

[Camel Morph MSA](https://github.com/CAMeL-Lab/camel_morph) © 2024 от [New York University Abu Dhabi](https://nyuad.nyu.edu) распространяется по лицензии [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Текст лицензии локально](../../../public/licenses/lingfern/CC-BY-4.0.txt).

Christian Khairallah, Salam Khalifa, Reham Marzouk, Mayar Mohamadein Nassar and Nizar Habash (2024). [Camel Morph MSA. A Large-Scale Open-Source Morphological Analyzer for Modern Standard Arabic](https://aclanthology.org/2024.lrec-main.240/). LREC-COLING 2024.

Из [официальной базы данных](https://raw.githubusercontent.com/CAMeL-Lab/camel_morph/aaa39653c2a53ebacf087f0b98e7f7cfb55cca81/official_releases/lrec-coling2024_release/databases/camel-morph-msa/camel_morph_msa_v1.0.db) Lingfern отбирает и сжимает основы, написания лемм, корни, проверенные модели, грамматические признаки, сведения о клитиках, таблицы совместимости и лексические веса. Классы имён собственных, резервные записи и толкования исключаются. Сопоставление, построение форм и ранжирование выполняет приложение. Пакет также содержит указанные выше дополнительные разборы из Викисловаря.

## Воспроизведение сборки {#reproduction}

В `scripts/morphology-dictionaries-sources.json` приведены исходные имена файлов, адреса источников и контрольные суммы SHA-256. Храните оригиналы вне приложения. Извлеките указанный английский файл JMdict под именем `jmdict-eng.json`. В корне репозитория выполните следующую команду в среде Node.js проекта для локальной пересборки и проверки пакетов без доступа к сети.

```sh
node scripts/morphology-dictionaries.mjs /path/to/sources --check
```

Обычное построение приложения и локальные анализаторы не отправляют запросов к источникам сервисов.
