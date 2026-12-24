---
title: "Fuentes y cobertura de los diccionarios morfológicos"
description: "Revisa los datos de 13 idiomas, entre ellos el japonés y el árabe estándar moderno, los criterios de selección, los límites del análisis y la reconstrucción de índices."
---

Lingfern distribuye los datos compilados de estos trece idiomas bajo [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). El [texto de la licencia](../../../public/ipa/CC-BY-SA-4.0.txt) está disponible sin conexión. Cada componente citado a continuación conserva sus condiciones originales. Los paquetes se distribuyen por separado del código y del material de evaluación.

## Wikcionario en inglés {#english-wiktionary}

© [contribuidores del Wiktionary en inglés](https://en.wiktionary.org/wiki/Wiktionary:Copyrights), utilizados bajo CC BY-SA 4.0. Para la atribución por entrada, utilice el término principal en [Wiktionary en inglés](https://en.wiktionary.org/wiki/Special:Search), la sección del idioma y su pestaña **Historial**. La dirección es `https://en.wiktionary.org/wiki/HEADWORD#LANGUAGE` con el término principal URL-encoded y los espacios reemplazados por guiones bajos. Para grafías inflaccionadas y variantes ortográficas, consulte el lema relacionado y la entrada correspondiente a su grafía completa. [Ejemplo de entrada](https://en.wiktionary.org/wiki/学校#Japanese) y [historial de edición](https://en.wiktionary.org/w/index.php?title=学校&action=history).

Los archivos de idioma han sido postprocesados [kaikki.org](https://kaikki.org/dictionary/) extracciones del archivo de reserva 2026-10-01 de Wiktionary en inglés, extraídas el 2026-10-30 usando [Wiktextract](https://github.com/tatuylonen/wiktextract/tree/19f9a3006a405fb7bfb40193dca41c7117a009a5) y [wikitextprocessor](https://github.com/tatuylonen/wikitextprocessor/tree/6f96ddf5f3466707f1869fe6618390fd77dfd109). Crédito a Tatu Ylonen y los contribuyentes de la herramienta de extracción. Las URLs de fuentes a continuación podrían corresponder a una instantánea más reciente.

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

Lingfern filtra entradas por idioma, script y clases léxicas utilizables, normaliza la ortografía, selecciona inflexiones y información estructurada sobre compuestos, prefijos y reduplicaciones, fusiona registros duplicados y comprime los datos. El paquete chino incluye también conteos de posiciones de caracteres y correspondencias de variantes. El paquete urdu incorpora ortografías urdu explícitas a partir de vocablos en hindi. El paquete árabe utiliza lecturas de palabras funcionales complementarias. Los índices omiten definiciones y ejemplos. Las estructuras y clasificaciones propuestas son generadas por Lingfern.

## Japonés {#japanese}

Esta aplicación utiliza [JMdict](https://www.edrdg.org/dokuwiki/doku.php?id=wiki_index.php_jmdict-edict_dictionary_project), copyright de James William Breen y el Grupo de Investigación y Desarrollo de Diccionarios Electrónicos, bajo [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Véase el [declaración de licencia del EDRDG](https://www.edrdg.org/edrdg/licence.html), la [copia local en formato HTML](../../../public/licenses/multilingual-morphology/EDRDG-licence.txt) y la [documentación local en formato wiki](../../../public/licenses/multilingual-morphology/JMdict-documentation.txt).

La edición en inglés fue convertida a JSON por [scriptin/jmdict-simplified](https://github.com/scriptin/jmdict-simplified) en [release 3.6.2+20261215195728](https://github.com/scriptin/jmdict-simplified/releases/download/3.6.2%2B20261215195728/jmdict-eng-3.6.2%2B20261215195728.json.zip). Lingfern selecciona formas escritas, lecturas, clases de palabras, formas comunes y clases de verbos y adjetivos, a continuación, los combina con los datos del Wiktionary japonés. No distribuye los glosses de JMdict.

## Árabe estándar moderno {#modern-standard-arabic}

[Camel Morph MSA v1.0](https://github.com/CAMeL-Lab/camel_morph) © 2024 por [New York University Abu Dhabi](https://nyuad.nyu.edu) está licenciado bajo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Texto de licencia local](../../../public/licenses/lingfern/CC-BY-4.0.txt).

Christian Khairallah, Salam Khalifa, Reham Marzouk, Mayar Mohamadein Nassar and Nizar Habash (2024). [Camel Morph MSA. A Large-Scale Open-Source Morphological Analyzer for Modern Standard Arabic](https://aclanthology.org/2024.lrec-main.240/). LREC-COLING 2024.

Lingfern selecciona y comprime stems, formas lematizadas, raíces, patrones validados, características gramaticales, registros de clíticos, tablas de compatibilidad y pesos lexicales desde la [base de datos oficial](https://raw.githubusercontent.com/CAMeL-Lab/camel_morph/aaa39653c2a53ebacf087f0b98e7f7cfb55cca81/official_releases/lrec-coling2024_release/databases/camel-morph-msa/camel_morph_msa_v1.0.db). Omite las clases de nombres propios, entradas de backoff y glosses. La aplicación proporciona su propio código de coincidencia, realización y clasificación. El paquete combinado incluye las lecturas adicionales de Wiktionary mencionadas anteriormente.

## Reproducir la compilación {#reproduction}

Los nombres originales de los archivos, las direcciones de origen y los digests SHA-256 se encuentran en `scripts/morphology-dictionaries-sources.json` en la distribución de fuentes de Lingfern. Mantén los archivos originales fuera de la aplicación. Descomprime el archivo JMdict inglés fijado como `jmdict-eng.json`. Desde la raíz del repositorio, Node 24 puede reproducir y verificar los datos empaquetados de forma offline.

```sh
node scripts/morphology-dictionaries.mjs /path/to/sources --check
```

La compilación normal de la aplicación y los analizadores locales no realizan solicitudes a los servicios de origen.
