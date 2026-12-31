---
title: "Fuentes y cobertura de los diccionarios morfológicos"
description: "Revisa los datos de 13 idiomas, entre ellos el japonés y el árabe estándar moderno, los criterios de selección, los límites del análisis y la reconstrucción de índices."
---

Lingfern distribuye los datos compilados de estos trece idiomas bajo [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). El [texto de la licencia](../../../public/ipa/CC-BY-SA-4.0.txt) está disponible sin conexión. Cada componente citado a continuación conserva sus condiciones originales. Los paquetes se distribuyen por separado del código y del material de evaluación.

## Wikcionario en inglés {#english-wiktionary}

© [colaboradores de Wiktionary en inglés](https://en.wiktionary.org/wiki/Wiktionary:Copyrights). Datos utilizados bajo CC BY-SA 4.0. Para atribuir cada entrada, consulta la palabra en [Wiktionary en inglés](https://en.wiktionary.org/wiki/Special:Search), la sección del idioma correspondiente y la pestaña **View history**. La dirección es `https://en.wiktionary.org/wiki/HEADWORD#LANGUAGE`. Sustituye los espacios por guiones bajos y codifica la palabra para la URL. Para las formas flexionadas y las variantes ortográficas, consulta también el lema enlazado y la entrada de la forma completa. [Ejemplo de entrada](https://en.wiktionary.org/wiki/学校#Japanese) e [historial de edición](https://en.wiktionary.org/w/index.php?title=学校&action=history).

Los archivos por idioma proceden de las extracciones posprocesadas de [kaikki.org](https://kaikki.org/dictionary/). Los datos del volcado de Wiktionary en inglés del 2026-10-01 se extrajeron el 2026-10-30 con [Wiktextract](https://github.com/tatuylonen/wiktextract/tree/19f9a3006a405fb7bfb40193dca41c7117a009a5) y [wikitextprocessor](https://github.com/tatuylonen/wikitextprocessor/tree/6f96ddf5f3466707f1869fe6618390fd77dfd109). Créditos a Tatu Ylonen y a los colaboradores de las herramientas de extracción. Las URL de origen siguientes pueden ofrecer una instantánea más reciente.

- [tagalo](https://kaikki.org/dictionary/Tagalog/kaikki.org-dictionary-Tagalog.jsonl.gz) · `tl`
- [suajili](https://kaikki.org/dictionary/Swahili/kaikki.org-dictionary-Swahili.jsonl.gz) · `sw`
- [vietnamita](https://kaikki.org/dictionary/Vietnamese/kaikki.org-dictionary-Vietnamese.jsonl.gz) · `vi`
- [tailandés](https://kaikki.org/dictionary/Thai/kaikki.org-dictionary-Thai.jsonl.gz) · `th`
- [persa](https://kaikki.org/dictionary/Persian/kaikki.org-dictionary-Persian.jsonl.gz) · `fa`
- [Hindi](https://kaikki.org/dictionary/Hindi/kaikki.org-dictionary-Hindi.jsonl.gz) · `hi`
- [urdu](https://kaikki.org/dictionary/Urdu/kaikki.org-dictionary-Urdu.jsonl.gz) · `ur`
- [tamil](https://kaikki.org/dictionary/Tamil/kaikki.org-dictionary-Tamil.jsonl.gz) · `ta`
- [hebreo](https://kaikki.org/dictionary/Hebrew/kaikki.org-dictionary-Hebrew.jsonl.gz) · `he`
- [Coreano](https://kaikki.org/dictionary/Korean/kaikki.org-dictionary-Korean.jsonl.gz) · `ko`
- [Japonés](https://kaikki.org/dictionary/Japanese/kaikki.org-dictionary-Japanese.jsonl.gz) · `ja`
- [chino](https://kaikki.org/dictionary/Chinese/kaikki.org-dictionary-Chinese.jsonl.gz) · `zh`
- [Árabe](https://kaikki.org/dictionary/Arabic/kaikki.org-dictionary-Arabic.jsonl.gz) · `ar`

Lingfern filtra las entradas por idioma, escritura y categoría, normaliza la grafía y selecciona flexiones e información estructurada sobre composición, afijos y reduplicación. Combina los duplicados y comprime los datos. El paquete chino incluye frecuencias por posición y variantes de caracteres. El urdu incorpora grafías explícitas en urdu de entradas en hindi. El árabe incluye lecturas adicionales de palabras funcionales. Los índices omiten definiciones y ejemplos. Lingfern propone y ordena los análisis.

## Japonés {#japanese}

Esta aplicación utiliza [JMdict](https://www.edrdg.org/dokuwiki/doku.php?id=wiki_index.php_jmdict-edict_dictionary_project), copyright de James William Breen y el Electronic Dictionary Research and Development Group, bajo [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Consulta la [declaración de licencia del EDRDG](https://www.edrdg.org/edrdg/licence.html), la [copia local en formato HTML](../../../public/licenses/multilingual-morphology/EDRDG-licence.txt) y la [documentación local en formato wiki](../../../public/licenses/multilingual-morphology/JMdict-documentation.txt).

Lingfern usa los [datos JSON de JMdict en inglés](https://github.com/scriptin/jmdict-simplified/releases/download/3.6.2%2B20261215195728/jmdict-eng-3.6.2%2B20261215195728.json.zip) de [scriptin/jmdict-simplified](https://github.com/scriptin/jmdict-simplified). Combina grafías, lecturas, categorías, formas frecuentes y clases de verbos y adjetivos con datos del japonés de Wikcionario. Excluye las glosas de JMdict.

## Árabe estándar moderno {#modern-standard-arabic}

[Camel Morph MSA](https://github.com/CAMeL-Lab/camel_morph) © 2024 por [New York University Abu Dhabi](https://nyuad.nyu.edu) está licenciado bajo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Texto de licencia local](../../../public/licenses/lingfern/CC-BY-4.0.txt).

Christian Khairallah, Salam Khalifa, Reham Marzouk, Mayar Mohamadein Nassar and Nizar Habash (2024). [Camel Morph MSA. A Large-Scale Open-Source Morphological Analyzer for Modern Standard Arabic](https://aclanthology.org/2024.lrec-main.240/). LREC-COLING 2024.

Lingfern selecciona y comprime temas, grafías de lemas, raíces, patrones validados, rasgos gramaticales, clíticos, tablas de compatibilidad y pesos léxicos de la [base de datos oficial](https://raw.githubusercontent.com/CAMeL-Lab/camel_morph/aaa39653c2a53ebacf087f0b98e7f7cfb55cca81/official_releases/lrec-coling2024_release/databases/camel-morph-msa/camel_morph_msa_v1.0.db). Excluye las clases de nombres propios, las entradas de respaldo y las glosas. La aplicación realiza la correspondencia, la generación de formas y la ordenación. El paquete incluye también las lecturas de Wikcionario citadas antes.

## Reproducir la compilación {#reproduction}

`scripts/morphology-dictionaries-sources.json` contiene los nombres originales, las direcciones de origen y los hashes SHA-256. Guarda los originales fuera de la aplicación. Extrae el archivo de JMdict en inglés indicado con el nombre `jmdict-eng.json`. Desde la raíz del repositorio, usa el entorno de Node.js del proyecto para ejecutar el siguiente comando y volver a generar y verificar los paquetes sin conexión.

```sh
node scripts/morphology-dictionaries.mjs /path/to/sources --check
```

La compilación normal de la aplicación y los analizadores locales no realizan solicitudes a los servicios de origen.
