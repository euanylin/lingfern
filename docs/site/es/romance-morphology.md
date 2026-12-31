---
title: "Morfología del italiano, el español y el portugués"
description: "Compara las fuentes de derivación y flexión de las tres lenguas y el tratamiento de cambios ortográficos, formas irregulares y pronombres clíticos."
---

Lingfern distribuye los diccionarios adaptados en `content/morphology-{it,es,pt}.json` y los recuentos de caracteres en `content/morphology-profiles.json` bajo la licencia [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). Puedes leer el [texto completo de la licencia](../../../public/ipa/CC-BY-SA-3.0.txt) sin conexión. Cita los proyectos de origen, a sus colaboradores y a quienes contribuyen a Wiktionary, Wikipedia y Lingfern, indica los cambios y conserva las condiciones de CompartirIgual aplicables a las adaptaciones de estos datos.

## Fuentes y cambios {#sources-and-changes}

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). Los archivos de derivación y flexión del [italiano](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/ita), [español](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/spa) y [portugués](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/por) aportan pares de base y derivado, categorías, afijos y formas flexionadas procedentes de Wiktionary. [Licencia de origen](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license).
- Colaboradores de [UniMorph](https://unimorph.github.io/). Lingfern completa las formas verbales que faltan a partir de los paradigmas del [italiano](https://github.com/unimorph/ita/blob/fa2cc6ce173643e748bd8f4162709365bdc98805/README.md), el [español](https://github.com/unimorph/spa/blob/b9655efb0e5ce0f99809badaa7f4e93017ab8430/README.md) y el [portugués](https://github.com/unimorph/por/blob/fc2778e08e2da476d9d2f27f15f218b1cbb25ad5/README.md). Cada versión enlazada indica la atribución y las condiciones de CC BY-SA 3.0.
- Khuyagbaatar Batsuren y el [equipo de la tarea compartida de SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/). Los datos de entrenamiento de [italiano](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/ita.word.train.tsv) y [español](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/spa.word.train.tsv) aportan ejemplos de palabras completas y límites entre morfemas, incluidos posibles compuestos italianos. [Licencia y atribución de las fuentes originales](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). El portugués no utiliza datos de SIGMORPHON.
- El algoritmo común de búsqueda en anchura de nodos padre adapta [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) de Avinash Bhojanapalli. La implementación incluye el [aviso de licencia MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt).

Lingfern normaliza Unicode, asigna conjuntos de rasgos y filtra las categorías incompatibles y los pares opacos. Añade algunas alternancias ortográficas y formas irregulares, y agrupa las transformaciones reversibles por lema. Las frecuencias cuantizadas de las secuencias de tres caracteres de estos diccionarios determinan el orden de consulta local. La clasificación es orientativa. Las lecturas inferidas o en competencia pueden requerir correcciones.

Algunas reglas se basan en las siguientes referencias gramaticales. No se adjuntan tablas ni grabaciones adicionales.

- La concordancia de los participios italianos sigue la [descripción de Treccani](https://www.treccani.it/enciclopedia/participio_%28La-grammatica-italiana%29/). Los auxiliares y las combinaciones de pronombres se basan en [Zanichelli](https://staticmy.zanichelli.it/catalogo/assets/a03.9788808128300.pdf#page=24), [Collins](https://www.collinsdictionary.com/it/coniugazione/italiano/avere) y [Treccani](https://www.treccani.it/enciclopedia/pronomi-personali_%28La-grammatica-italiana%29/).
- La acentuación de las formas españolas con pronombres enclíticos sigue la [guía ortográfica de la RAE](https://www.rae.es/diccionario-estudiante/docs/ortografia.pdf#page=16).
- Para las formas irregulares del portugués se consultan [morrer en Infopédia](https://www.infopedia.pt/dicionarios/verbos-portugueses/morrer) y las entradas de [repor](https://dicionario.priberam.org/conjugar/reposto) y [eleger](https://www.dicionario.priberam.org/conjugar/eleger) en Priberam.
- La ortografía y los enclíticos del portugués siguen las explicaciones de Ciberdúvidas sobre [la terminación de pretérito -ámos](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-norma-e-as-terminacoes--amos-e--amos/27730), [la unión de pronombres](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/pronomes-pessoais/6149) y [las formas -lo y -no](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-origem-de--lo-e--no-pronome-pessoal--o/34400).

## Reproducir la compilación {#reproduction}

Usa las URL y los valores SHA-256 de `scripts/morphology-romance-sources.json`. Guarda en un mismo directorio local los 12 archivos necesarios con los nombres del manifiesto. Incluye las dos partes de los datos de flexión del español, el archivo de portugués `pt.inflectional.v1.tsv` y los archivos de UniMorph sin extensión `ita`, `spa` y `por`. Los 4 archivos de desarrollo y prueba son opcionales y se excluyen de la compilación.

Ejecuta estos comandos desde la raíz del repositorio con el entorno de Node.js del proyecto. Para regenerar los índices, quita `--check` del comando de compilación. La validación utiliza datos públicos y casos sintéticos de regresión en el equipo.

```sh
node scripts/morphology-romance.mjs /path/to/files --check
node scripts/morphology-romance-benchmark.mjs --check
node scripts/morphology-romance-benchmark.mjs --evaluation --check
node scripts/morphology-romance-benchmark.mjs --index
node scripts/morphology-romance-benchmark.mjs it /path/to/files/ita.word.test.gold.tsv
node scripts/morphology-romance-benchmark.mjs es /path/to/files/spa.word.test.gold.tsv
```

Las comprobaciones opcionales SIGMORPHON miden secuencias de hojas exactas para el alfabeto en minúsculas soportado. Los datos de origen tienen superposiciones con otros diccionarios. Estas comparaciones no pueden validar el orden de los nodos padre, la categoría ni las características gramaticales.
