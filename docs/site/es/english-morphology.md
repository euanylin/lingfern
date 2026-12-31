---
title: "Raíces, afijos y flexión en inglés"
description: "Sigue la búsqueda de relaciones entre palabras de una misma familia y el uso de categorías y cambios ortográficos para ordenar los análisis posibles."
---

Los analizadores de [francés](../../../public/licenses/french-morphology/README.md), [italiano, español y portugués](../../../public/licenses/romance-morphology/README.md) y [alemán, ruso, polaco, húngaro y finés](../../../public/licenses/paradigm-morphology/README.md) recorren el grafo del mismo modo. Cada enlace detalla los datos, los filtros, las licencias y los pasos para reconstruir el diccionario.

## Algoritmo {#algorithm}

Lingfern adapta el [recorrido de Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) de Avinash Bhojanapalli e incluye el [aviso original de la licencia MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt). La búsqueda en anchura sigue los enlaces a los nodos superiores. El tamaño de la familia léxica en inglés influye en el orden de los resultados. Se registran la categoría y el orden de unión de cada ruta, y varias pueden llegar a la misma base. TypeScript reconstruye los constituyentes intermedios, los compuestos y las formas flexionadas. El navegador funciona sin servicios de Python ni Rust.

## Datos {#data}

El índice morfológico del inglés adaptado en `content/morphology-en.json` y la tabla de consulta del diccionario derivada de él en `src/shared/dictionary-inflections.json` se distribuyen bajo la licencia [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). Puedes leer el [texto completo de la licencia](../../../public/ipa/CC-BY-SA-3.0.txt) sin conexión. Los materiales originales conservan sus respectivas condiciones.

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia (2021), [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). Los [datos del inglés](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/eng) de MorphyNet y los colaboradores de Wiktionary tienen licencia [CC BY-SA 3.0](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license). Lingfern filtra cambios ortográficos, comprueba las transiciones de categoría, agrupa las bases admitidas por afijo y conserva las excepciones flexivas.
- Khuyagbaatar Batsuren y el [equipo de la tarea compartida SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/), [datos de entrenamiento por palabra en inglés](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv), [CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). La tarea integra el trabajo de los colaboradores de Wiktionary, UniMorph, MorphyNet y Universal Dependencies. Lingfern extrae los límites internos de los compuestos y comprueba sus componentes en el léxico. Otras formas unidas se basan en componentes recurrentes y datos del diccionario. La estructura de los árboles y la clasificación de los candidatos son adaptaciones de Lingfern.
- [Open English WordNet](https://github.com/globalwordnet/english-wordnet/releases/tag/2025-edition) y Princeton WordNet. Lingfern extrae las categorías gramaticales, las formas flexionadas y las relaciones léxicas para verificar y completar el índice. Consulta los [créditos del diccionario](../../../public/dictionary/oewn-2025/README.md), la [licencia CC BY 4.0](../../../public/dictionary/oewn-2025/LICENSE.md) y la [licencia de Princeton WordNet](../../../public/dictionary/oewn-2025/WNDB_License.txt).

## Reproducir la compilación {#reproduction}

Guarda los cuatro archivos públicos siguientes en un mismo directorio local fuera del árbol de código fuente. El compilador comprueba sus sumas SHA-256 antes de usarlos.

- [eng.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.derivational.v1.tsv)
- [eng.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.inflectional.v1.tsv)
- [eng.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv)
- [english-wordnet-2025-json.zip](https://en-word.net/static/english-wordnet-2025-json.zip)

Desde la raíz del proyecto, ejecuta `node scripts/morphology-lexicon.mjs /path/to/files --check` para comparar el índice compilado byte a byte. Omite `--check` para regenerarlo. La compilación normal y la aplicación utilizan el índice incluido en el repositorio y no requieren estas descargas.

## Evaluación {#evaluation}

Ejecuta `node_modules/.bin/vitest run tests/morphology.test.ts tests/structure-tree.test.ts` para comprobar la estructura de los constituyentes, la adjunción, la ortografía, la categoría y el funcionamiento del editor. Ejecuta `node scripts/morphology-benchmark.mjs --index` para verificar la reconstrucción ortográfica y las relaciones de adjunción en los derivados, compuestos y formas irregulares incluidos. La comprobación incluye árboles de un solo nodo y no mide la precisión lingüística.

Para diagnosticar la segmentación por separado, guarda las [etiquetas de la prueba de inglés de SIGMORPHON](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.test.gold.tsv) fuera del árbol de código fuente y ejecuta `node scripts/morphology-benchmark.mjs /path/to/eng.word.test.gold.tsv`. El compilador nunca lee este archivo. El diagnóstico comprueba la secuencia exacta de las etiquetas de las hojas en palabras formadas por letras ASCII minúsculas. Informa por separado de las coincidencias con el primer análisis y con al menos uno de los análisis. Las fuentes se solapan con las de MorphyNet. Las etiquetas no evalúan el orden de adjunción, las categorías gramaticales ni las interpretaciones alternativas. Una forma irregular puede tener un único segmento superficial y un lema subyacente diferente.
