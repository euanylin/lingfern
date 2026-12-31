---
title: "Bases y sufijos del turco"
description: "Descubre qué raíces, clases y alternancias fonéticas aportan TRmorph y Turkish Morphology Lexicon y cómo se reconstruye el índice sin conexión."
---

Lingfern genera el índice local del turco a partir de dos recursos léxicos.

- [TRmorph](https://github.com/coltekin/TRmorph/tree/fbceb1133fbdc51bd63693d448b7cb75672e2256), de Çağrı Çöltekin, aporta clases de temas y verbos, alternancias fonéticas excepcionales, expresiones temporales, pronombres y nombres. [Aviso original de la licencia MIT](../../../public/licenses/turkish-morphology/TRmorph-LICENSE.txt)
- [Turkish Morphology Lexicon](https://github.com/turkish-nlp-suite/turkish-morph-lexicon/tree/680cbe5b56ba98c875408d8af4214c056b567297), de turkish-nlp-suite, aporta raíces de sustantivos, verbos, adjetivos y pronombres, adverbios de una sola palabra, compuestos posesivos y nombres propios. [Aviso original de la licencia MIT](../../../public/licenses/turkish-morphology/TMorph-LICENSE.txt)

El compilador selecciona entradas de una palabra de las categorías admitidas, unifica las mayúsculas y minúsculas según la ortografía turca, conserva los circunflejos y convierte en marcas las alternancias anotadas del tema. Agrupa pares idénticos de lema y categoría conservando el origen. El índice de nombres reconoce el tema de un nombre propio antes del apóstrofo y puede corroborar un sustantivo completo registrado aparte. Lingfern genera y ordena localmente las cadenas de sufijos. Una entrada léxica avala una lectura, sin garantizar todas las formas intermedias o interpretaciones generadas.

## Volver a compilar sin conexión {#rebuilding-offline}

Guarda los archivos de `scripts/morphology-tr-sources.json` fuera de la aplicación con los nombres indicados. Desde la raíz del repositorio, ejecuta `node scripts/morphology-tr.mjs /path/to/files` en el entorno de Node.js del proyecto para regenerar el paquete. Añade `--check` para comprobar los hashes de origen, ambos avisos y el paquete distribuido. Las compilaciones habituales usan el paquete incluido. Los corpus de evaluación y los analizadores externos se mantienen aparte.
