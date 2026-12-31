---
title: "Construcción y evaluación del índice morfológico francés"
description: "Consulta las fuentes de MorphyNet para el francés, el filtrado y la conversión de las entradas, sus licencias y el método de evaluación del índice local."
---

## Fuentes y condiciones de uso {#sources-and-terms}

Lingfern distribuye el índice adaptado del francés en `content/morphology-fr.json` bajo la licencia [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). Puedes leer el [texto completo de la licencia](../../../public/ipa/CC-BY-SA-3.0.txt) sin conexión. Cita los proyectos de origen y a quienes contribuyen a Wiktionary y Lingfern, indica los cambios y conserva las condiciones de CompartirIgual aplicables a las adaptaciones de estos datos.

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/), [datos del francés](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/fra). La [licencia de origen](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license) cubre los pares de palabras, las categorías, las flexiones y las segmentaciones derivados de Wiktionary.
- Khuyagbaatar Batsuren, [equipo de la tarea compartida de SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/), [datos de entrenamiento para la segmentación de palabras en francés](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv), [CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). La tarea usa datos de Wiktionary, MorphyNet, UniMorph y Universal Dependencies. Lingfern identifica los límites entre los componentes de palabras compuestas, las palabras enteras y las bases recurrentes.
- [Paradigmas del francés aportados por los colaboradores de UniMorph](https://github.com/unimorph/fra/tree/f672f8cceb2d5f5a1e2241b5622c8845f8274635), [CC BY-SA 3.0](https://github.com/unimorph/fra/blob/f672f8cceb2d5f5a1e2241b5622c8845f8274635/README.md). Lingfern solo completa las formas que faltan de los verbos ya registrados en el léxico flexivo.
- El francés comparte con el [analizador de inglés](../../../public/licenses/english-morphology/README.md) la búsqueda en anchura por los enlaces a los nodos superiores. Esta adaptación de [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs), de Avinash Bhojanapalli, se rige por la [licencia MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt).

Lingfern normaliza Unicode, asigna rasgos gramaticales, descarta las entradas contradictorias y los análisis opacos, añade formas irregulares y registra los cambios de grafía. Agrupa las transformaciones admitidas por paradigma. El analizador reconstruye los árboles y ordena las alternativas en el dispositivo. Conviene revisar las relaciones inferidas y las lecturas ambiguas. La cobertura varía según el lema, la grafía, el registro y el análisis.

## Reproducir la compilación {#reproduction}

Coloque estos cuatro archivos juntos fuera del repositorio. El compilador verifica cada SHA-256 antes de su uso.

- [fra.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.derivational.v1.tsv)
- [fra.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.inflectional.v1.tsv)
- [fra.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv)
- [fra](https://raw.githubusercontent.com/unimorph/fra/f672f8cceb2d5f5a1e2241b5622c8845f8274635/fra)

Desde la raíz del proyecto ejecuta `node scripts/morphology-french.mjs /path/to/files --check` para comparar el índice byte a byte. Omite `--check` para regenerarlo. La aplicación y las compilaciones normales utilizan los datos compilados sin contactar con las fuentes.

## Evaluación {#evaluation}

Ejecuta `node scripts/morphology-french-benchmark.mjs` para las pruebas de regresión locales o añade `--index` para comprobar la estructura y la ortografía de todo el índice incluido. Para evaluar la segmentación por separado, indica la ruta del archivo original de [etiquetas de prueba del francés](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.test.gold.tsv). El compilador nunca lee ese archivo. Las etiquetas solo cubren secuencias de nodos hoja. Comparten fuentes con el índice y no evalúan el orden de adjunción ni la elección de la lectura.
