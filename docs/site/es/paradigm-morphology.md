---
title: "Análisis de formas mediante paradigmas flexivos"
description: "Localiza las tablas de flexión del alemán, ruso, polaco, húngaro y finés y consulta las limitaciones al identificar la base de una forma flexionada."
---

Los diccionarios adaptados en `content/morphology-{de,ru,pl,hu,fi}.json`, los recuentos de caracteres en `content/morphology-paradigm-profiles.json` y las entradas de prueba derivadas de fuentes son compartidos bajo [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). El [texto completo](../../../public/ipa/CC-BY-SA-3.0.txt) está disponible en línea. Credite a los proyectos y contribuyentes siguientes y a los contribuyentes de Lingfern, identifique las modificaciones y mantenga los términos de compartir igual en las adaptaciones de estos datos.

## Fuentes {#sources}

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). Lingfern utiliza la versión [v1](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a) para derivaciones en alemán, ruso, polaco, húngaro y finés, así como para inflexiones en ruso, húngaro y finés. Debe reconocer a los editores de Wiktionary que contribuyeron.
- Khuyagbaatar Batsuren · [tarea compartida de SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/). Los [conjuntos de entrenamiento a nivel de palabra en ruso y húngaro](https://github.com/sigmorphon/2022SegmentationST/tree/ac161e1107e423577e922b05f8c43c6ebad6722a/data) proporcionan evidencia de segmentación y pares de compuestos exactos. Las etiquetas de desarrollo y prueba se utilizan únicamente por el comando de comparación opcional.
- El proyecto [UniMorph](https://unimorph.github.io/) y sus contribuyentes. [Alemán](https://github.com/unimorph/deu/tree/d226d2112d3490d8f04ece10d4538123d4297a39) y [húngaro](https://github.com/unimorph/hun/tree/20d5e04211bbab3dd689c99637356a8eab7c5fd7) agradecen a Wiktionary en inglés. La conversión húngara fue realizada por Christo Kirov, Ryan Cotterell y Khuyagbaatar Batsuren, y la validación por Judit Ács y Gábor Bella. La versión [Ruso](https://github.com/unimorph/rus/tree/50dcabfd0a04bd4d187ffb0d5cdd54af94863dec) y [finlandés](https://github.com/unimorph/fin/tree/fe0a2707244ed2ce2fe5d92a4a57c92271b32e1f) agradecen a los contribuyentes de Wikipedia.
- [UniMorph Polish](https://github.com/unimorph/pol/tree/021f30fde6529be8433ec2f0e41b062f1c694c4c) · `pol.xz` · [Słownik gramatyczny języka polskiego (SGJP)](https://sgjp.pl/). Autores · Marcin Woliński, Zygmunt Saloni, Robert Wołosz, Włodzimierz Gruszczyński, Danuta Skowrońska & Zbigniew Bronk. Conversión a UniMorph · Witold Kieraś. Saloni et al., *Słownik gramatyczny języka polskiego*, 3.ª edición (2015). Woliński & Kieraś, *The On-Line Version of Grammatical Dictionary of Polish* (LREC 2016). El archivo de Wikcionario `pol` se reserva para comparaciones.
- La recorrida adapta el trabajo de Avinash Bhojanapalli [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs). El aviso original [MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt) acompaña a la implementación.

## Cambios y limitaciones {#modifications-and-limits}

Lingfern normaliza el ortografía a NFC y mantiene palabras simples, derivaciones tipogradas, paquetes de características y ediciones específicas de léxico atestadas. Elimina duplicados, excluye paradigmas multiterminos y negativos no soportados, agrupa ediciones idénticas y comprime cada diccionario por separado. El conteo de caracteres define el orden de búsquedas posibles en scripts latinos. Nunca establecen una derivación. Las suposiciones de compuestos, extensiones productivas y lecturas competentes se marcan como inciertas.

- La búsqueda en alemán considera mayúsculas y minúsculas. El compilador reconstruye partículas separables a partir de evidencia de infinitivo, excluye compuestos truncados y añade formas modernas y no marcadas en dativo junto con las formas que sobreviven en -e. El analizador distingue un elemento vinculante de un sufijo de caso y maneja un marcador participial discontinuo.
- La búsqueda en ruso acepta la falta de la marca ё como opción de respaldo. El compilador moderniza las acentuaciones finales duras, rellena los huecos entre fuentes y filtra etiquetas de tiempo truncadas que duplican participios pasados. Un sufijo reflexivo puede seguir a una forma finita independientemente atestada. Los sustantivos enlazados mantienen sus formas completas y los stems superficiales alrededor de о o е. Las formas suplentes se enumeran por separado.
- Los tags para formas en segunda persona en -sz y -cie se alinean con singular y plural. Las formas sintéticas no pretéritas de verbos perfectivos reciben el futuro. Los participles afirmativos y los sustantivos verbales mantienen sus acentuaciones. El compilador también excluye participios activos negativos con una etiqueta FINAL NEG ausente.
- Hungario utiliza posesivos atestados con marcadores de caso, incluyendo sufijos asimilados. Finlandés permite el caso antes de la posesión y secuencias de clítics limitados. El compilador filtra ejemplos que citen palabras posesionadas o declinadas como nuevas lemas. Se extiende las clases de inflexión finlandés seleccionadas a käsi, vuosi, kieli, päivä y sade. Los sustantivos agentes en finlandés utilizan clases separadas para -aja/-äjä y -ija/-ijä.
- `scripts/morphology-supplements.mjs` lista paradigmas adicionales, correcciones tipificadas y relaciones dadas una prioridad menor. Estas analizaciones describen lecturas seleccionadas de palabras aisladas. Significados léxicos, dialectos, nombres, compuestos inusuales y formas altamente productivas pueden requerir un análisis manual.

## Reproducir la compilación {#reproduction}

Utiliza la versión de Node y las dependencias del proyecto junto con el comando `xz`. Guarda los bytes originales bajo los nombres base en `scripts/morphology-paradigms-sources.json`. Lista URLs inmutables y valores SHA-256. Las entradas del build 16 son las cinco tablas de derivación de MorphyNet, sus tres tablas de inflexión (mantener el ZIP ruso intacto), dos archivos de entrenamiento de SIGMORPHON, y UniMorph `deu`, `rus`, `pol.xz`, `hun`, `fin.1` y `fin.2`. No descomprime ni renombres los dos entradas comprimidas.

```sh
node --max-old-space-size=4500 scripts/morphology-paradigms.mjs /path/to/files --check
node scripts/morphology-paradigms-benchmark.mjs --check
node scripts/morphology-paradigms-benchmark.mjs --review --check
node scripts/morphology-paradigms-benchmark.mjs --evaluation
node scripts/morphology-paradigms-benchmark.mjs --index
node scripts/morphology-paradigms-benchmark.mjs --projections
node scripts/morphology-paradigms-benchmark.mjs ru /path/to/files/rus.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs hu /path/to/files/hun.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs de /path/to/files/deu.inflectional.v1.tsv
node scripts/morphology-paradigms-benchmark.mjs pl /path/to/files/pol
```

Omitir `--check` en el compilador para regenerar todos los diccionarios y el perfil de búsqueda. Las compilaciones normales y el análisis en tiempo de ejecución no necesitan acceso a estos repositorios.

Regresión, revisión y muestras de origen no filtradas utilizan vocabularios anotados disjuntos en cada idioma. El conjunto de revisión verifica ejemplos de origen tras filtrar casos competidores y compuestos no marcados. El conjunto no filtrado mantiene estos conflictos para su diagnóstico. Las comparaciones opcionales SIGMORPHON miden las secuencias de hojas, que no pueden establecer conexiones internas, categorías o precisión inflextiva. Los archivos separados de MorphyNet en alemán y de UniMorph en polaco miden el superpuesto del diccionario de sustantivos por lema, ortografía, caso y número. Las fuentes de entrada tienen superposición.
