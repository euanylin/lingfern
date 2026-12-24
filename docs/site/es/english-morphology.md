---
title: "Raíces, afijos y flexión en inglés"
description: "Sigue la búsqueda de relaciones entre palabras de una misma familia y el uso de categorías y cambios ortográficos para ordenar los análisis posibles."
---

Los analizadores [Francés](../../../public/licenses/french-morphology/README.md), [Italiano, Español y Portugués](../../../public/licenses/romance-morphology/README.md) y [Alemán, Ruso, Polaco, Húngaro y Finés](../../../public/licenses/paradigm-morphology/README.md) utilizan el mismo recorrido de grafo. Cada notificación enlazada documenta los datos, filtros, licencias y pasos de reconstrucción.

## Algoritmo {#algorithm}

Lingfern adapta el [traversal de Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) de Avinash Bhojanapalli. El [aviso original MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt) acompaña la implementación. Lingfern mantiene la búsqueda en anchura sobre enlaces a padres y utiliza el tamaño familiar en inglés como señal de clasificación. Rastrea el historial de categorías y anclajes de cada camino, permite que múltiples caminos lleguen a la misma base y reconstruye constituyentes, compuestos e inflexiones en TypeScript. El navegador funciona sin servicios en Python ni Rust.

## Datos {#data}

El índice morfológico en inglés adaptado en `content/morphology-en.json` se distribuye bajo [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). El [licencia completa](../../../public/ipa/CC-BY-SA-3.0.txt) está disponible en línea. Los materiales originales mantienen sus respectivas condiciones.

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia (2021), [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). Lingfern utiliza [English v1](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/eng) de MorphyNet y los contribuyentes de Wiktionary, [CC BY-SA 3.0](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license). Lingfern filtra los cambios ortográficos, verifica transiciones de categorías, agrupa las bases licenciadas por prefijo y mantiene las excepciones inflecciónales.
- Khuyagbaatar Batsuren · [SIGMORPHON 2022 shared task](https://aclanthology.org/2022.sigmorphon-1.11/), [datos de entrenamiento a nivel de palabra en inglés](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv), [CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). La tarea integra el trabajo de los contribuyentes de Wiktionary, UniMorph, MorphyNet y Universal Dependencies. Lingfern extrae los límites de compuestos y verifica los miembros contra el léxico. Formas unidas adicionales utilizan componentes recurrentes y evidencia diccionarial. La estructura de árbol y el ranking de candidatos son adaptaciones de Lingfern.
- [Abre WordNet en inglés 2025](https://github.com/globalwordnet/english-wordnet/releases/tag/2025-edition) y WordNet de Princeton. Lingfern extrae clases de palabras, inflexiones y relaciones léxicas para validar y complementar el índice. Consulte los [créditos del diccionario](../../../public/dictionary/oewn-2025/README.md), [CC BY 4.0](../../../public/dictionary/oewn-2025/LICENSE.md) y la [licencia de WordNet de Princeton](../../../public/dictionary/oewn-2025/WNDB_License.txt).

## Reproducir la compilación {#reproduction}

Coloque los siguientes cuatro archivos públicos en un directorio local fuera del árbol de fuentes. El compilador verifica sus digests SHA-256 antes de su uso.

- [eng.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.derivational.v1.tsv)
- [eng.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.inflectional.v1.tsv)
- [eng.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv)
- [english-wordnet-2025-json.zip](https://en-word.net/static/english-wordnet-2025-json.zip)

Desde la raíz del proyecto, ejecuta `node scripts/morphology-lexicon.mjs /path/to/files --check` para comparar el índice compilado byte a byte. Omite `--check` para regenerarlo. La compilación normal y la aplicación utilizan el índice commitado. Ambos funcionan sin necesidad de estas descargas.

## Evaluación {#evaluation}

Ejecuta `node_modules/.bin/vitest run tests/morphology.test.ts tests/structure-tree.test.ts` para verificar la estructura constituyente, la anclaje, la ortografía, la categoría y los controles del editor. Ejecuta `node scripts/morphology-benchmark.mjs --index` para comprobar la reconstrucción ortográfica y los enlaces de anclaje entre las derivaciones, compuestos e formas irregulares incluidas. Esto incluye resultados de nodo único y no evalúa la precisión lingüística.

Para un diagnóstico separado de segmentación, guarda los [etiquetas del test de inglés de SIGMORPHON](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.test.gold.tsv) fuera del árbol de origen y ejecuta `node scripts/morphology-benchmark.mjs /path/to/eng.word.test.gold.tsv`. El compilador nunca lee este archivo. El diagnóstico verifica secuencias exactas de etiquetas de hojas para palabras en minúsculas en ASCII. Reporta coincidencias de primera elección y coincidencias con cualquier candidato por separado. Las fuentes tienen superposición con MorphyNet. Las etiquetas no evalúan el orden de anclaje, las clases sintácticas ni interpretaciones alternativas. En particular, una forma irregular puede tener un único segmento superficial y un lema subyacente diferente.
