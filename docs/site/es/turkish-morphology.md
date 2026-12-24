---
title: "Bases y sufijos del turco"
description: "Descubre qué raíces, clases y alternancias fonéticas aportan TRmorph y Turkish Morphology Lexicon y cómo se reconstruye el índice sin conexión."
---

Lingfern construye el índice turco local a partir de dos recursos léxicos.

- [TRmorph en fbceb11](https://github.com/coltekin/TRmorph/tree/fbceb1133fbdc51bd63693d448b7cb75672e2256) de Çağrı Çöltekin proporciona clases de raíz, alternaciones sonoras excepcionales, clases de verbos, expresiones temporales, pronombres y nombres. [Notificación original MIT](../../../public/licenses/turkish-morphology/TRmorph-LICENSE.txt)
- [Lexicon de morfología turca en 680cbe5](https://github.com/turkish-nlp-suite/turkish-morph-lexicon/tree/680cbe5b56ba98c875408d8af4214c056b567297) por turkish-nlp-suite proporciona raíces de sustantivos, verbos, adjetivos y pronombres, entradas de adverbios en una sola palabra, compuestos posesivos y nombres propios. [Notificación original MIT](../../../public/licenses/turkish-morphology/TMorph-LICENSE.txt)

El compilador selecciona entradas de una sola palabra de clases léxicas compatibles, normaliza mayúsculas y minúsculas usando la ortografía turca, conserva las circunflechas y convierte las alternancias de raíz anotadas en banderas. Combina pares idénticos de lema y categoría y conserva la fuente de cada entrada. El índice de nombres asigna un stem de nombre propio antes de una apostrofe. También puede verificar un sustantivo completo listado de forma independiente. Lingfern genera y clasifica cadenas de sufijos localmente. Una entrada del diccionario permite un análisis léxico y no certifica cada intermediario o interpretación generada.

## Volver a compilar sin conexión {#rebuilding-offline}

Obtén los archivos enumerados en `scripts/morphology-tr-sources.json` usando sus nombres exactos. Mantiene los originales fuera de la aplicación. Desde la raíz del repositorio con Node 24,, ejecuta `node scripts/morphology-tr.mjs /path/to/files` para reconstruir o agregar `--check` para verificar los hashes de origen, tanto las notificaciones como el paquete incluido. Los builds ordinarios utilizan el paquete incluido. Los corpus de evaluación y analizadores externos están separados de la aplicación.
