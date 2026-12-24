---
title: "Construcción y evaluación del índice morfológico francés"
description: "Consulta las fuentes de MorphyNet para el francés, el filtrado y la conversión de las entradas, sus licencias y el método de evaluación del índice local."
---

## Fuentes y condiciones de uso {#sources-and-terms}

Lingfern distribuye su índice francés adaptado en `content/morphology-fr.json` bajo [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). El [texto de la licencia](../../../public/ipa/CC-BY-SA-3.0.txt) está disponible en línea. Debe citar los proyectos de origen, los contribuyentes de Wiktionary y los contribuyentes de Lingfern, identificar los cambios y conservar los términos de compartir bajo condiciones aplicables al dato adaptado.

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/), [Francés v1](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/fra). La [licencia de origen](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license) cubre pares, categorías, inflexiones y segmentación derivadas de Wiktionary.
- Khuyagbaatar Batsuren · [tarea compartida de SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/), [división de entrenamiento de palabras en francés](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv), [CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). La tarea se basa en Wiktionary, MorphyNet, UniMorph y Universal Dependencies. Lingfern utiliza esta división para los límites de compuestos, palabras completas y evidencia de estems recurrentes.
- [UniMorph contribuyentes, paradigmas franceses](https://github.com/unimorph/fra/tree/f672f8cceb2d5f5a1e2241b5622c8845f8274635), [CC BY-SA 3.0](https://github.com/unimorph/fra/blob/f672f8cceb2d5f5a1e2241b5622c8845f8274635/README.md). Lingfern mantiene celdas vacías para los verbos registrados en el lexicon de inflexión.
- Lingfern comparte un recorrido en anchura de enlaces de padre con el [analyzer de inglés](../../../public/licenses/english-morphology/README.md), adaptado de [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) por Avinash Bhojanapalli. El [aviso de MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt) se aplica a esa adaptación.

Lingfern normaliza el Unicode, mapea características gramaticales, filtra entradas contradictorias y análisis opacos, complementa formas irregulares, registra cambios en la ortografía superficial y agrupa reescrituras licenciadas por paradigma. El analizador reconstruye árboles y clasifica alternativas en el dispositivo. Las relaciones inferidas y las lecturas ambigüas requieren revisión. La cobertura varía según el lema, la ortografía, el registro y el análisis.

## Reproducir la compilación {#reproduction}

Coloque estos cuatro archivos juntos fuera del repositorio. El compilador verifica cada SHA-256 antes de su uso.

- [fra.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.derivational.v1.tsv)
- [fra.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.inflectional.v1.tsv)
- [fra.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv)
- [fra](https://raw.githubusercontent.com/unimorph/fra/f672f8cceb2d5f5a1e2241b5622c8845f8274635/fra)

Desde la raíz del proyecto ejecuta `node scripts/morphology-french.mjs /path/to/files --check` para comparar el índice byte a byte. Omite `--check` para regenerarlo. La aplicación y las compilaciones normales utilizan los datos compilados sin contactar con las fuentes.

## Evaluación {#evaluation}

Ejecuta `node scripts/morphology-french-benchmark.mjs` para el conjunto de regresión local, o añade `--index` para comprobaciones de estructura y ortografía a través del índice empaquetado. Para un diagnóstico separado de segmentación, pasa la ruta al archivo de etiquetas originales [frances](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.test.gold.tsv). El compilador nunca lee ese archivo. Las etiquetas de segmentación solo cubren secuencias de hojas. Comparten fuentes subyacentes con el índice y no evalúan el orden de anclaje ni la elección de lectura.
