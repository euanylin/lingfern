---
title: "Análisis de formas mediante paradigmas flexivos"
description: "Localiza las tablas de flexión del alemán, ruso, polaco, húngaro y finés y consulta las limitaciones al identificar la base de una forma flexionada."
---

Lingfern distribuye los diccionarios adaptados en `content/morphology-{de,ru,pl,hu,fi}.json`, los recuentos de caracteres en `content/morphology-paradigm-profiles.json` y las entradas de prueba derivadas de las fuentes bajo la licencia [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). Puedes leer el [texto completo de la licencia](../../../public/ipa/CC-BY-SA-3.0.txt) sin conexión. Cita los proyectos y colaboradores indicados a continuación y a quienes contribuyen a Lingfern, indica los cambios y conserva las condiciones de CompartirIgual aplicables a las adaptaciones de estos datos.

## Fuentes {#sources}

- Khuyagbaatar Batsuren, Gábor Bella y Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). Lingfern usa [estos archivos](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a) para la derivación en alemán, ruso, polaco, húngaro y finés, y para la flexión en ruso, húngaro y finés. Reconoce la autoría de los colaboradores de Wiktionary.
- Khuyagbaatar Batsuren y el [equipo de la tarea compartida SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/). Los [conjuntos de entrenamiento por palabra en ruso y húngaro](https://github.com/sigmorphon/2022SegmentationST/tree/ac161e1107e423577e922b05f8c43c6ebad6722a/data) proporcionan indicios de segmentación y pares exactos para los compuestos. Solo el comando opcional de comparación utiliza las etiquetas de desarrollo y prueba.
- El proyecto [UniMorph](https://unimorph.github.io/) y sus colaboradores. Las versiones en [alemán](https://github.com/unimorph/deu/tree/d226d2112d3490d8f04ece10d4538123d4297a39) y [húngaro](https://github.com/unimorph/hun/tree/20d5e04211bbab3dd689c99637356a8eab7c5fd7) reconocen la aportación de Wiktionary en inglés. Christo Kirov, Ryan Cotterell y Khuyagbaatar Batsuren convirtieron los datos del húngaro, validados por Judit Ács y Gábor Bella. Las versiones en [ruso](https://github.com/unimorph/rus/tree/50dcabfd0a04bd4d187ffb0d5cdd54af94863dec) y [finés](https://github.com/unimorph/fin/tree/fe0a2707244ed2ce2fe5d92a4a57c92271b32e1f) reconocen la aportación de los colaboradores de Wikipedia.
- [UniMorph Polish](https://github.com/unimorph/pol/tree/021f30fde6529be8433ec2f0e41b062f1c694c4c) · `pol.xz` · [Słownik gramatyczny języka polskiego (SGJP)](https://sgjp.pl/). Autores · Marcin Woliński, Zygmunt Saloni, Robert Wołosz, Włodzimierz Gruszczyński, Danuta Skowrońska & Zbigniew Bronk. Conversión a UniMorph · Witold Kieraś. Saloni et al., *Słownik gramatyczny języka polskiego*, 3.ª edición (2015). Woliński & Kieraś, *The On-Line Version of Grammatical Dictionary of Polish* (LREC 2016). El archivo de Wikcionario `pol` se reserva para comparaciones.
- El algoritmo de recorrido adapta [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) de Avinash Bhojanapalli. El [aviso original de la licencia MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt) acompaña a la implementación.

## Cambios y limitaciones {#modifications-and-limits}

Lingfern normaliza la grafía a NFC y conserva palabras individuales, derivaciones clasificadas, conjuntos de rasgos y cambios documentados para cada lema. El compilador elimina filas duplicadas y paradigmas pluriverbales o negativos no admitidos, agrupa cambios idénticos y comprime cada diccionario por separado. Las frecuencias de caracteres solo ordenan las consultas en alfabeto latino. Los compuestos hipotéticos, las extensiones productivas y las lecturas en competencia se marcan como inciertos.

- En alemán, la búsqueda no distingue mayúsculas de minúsculas. El compilador recupera las partículas separables a partir del infinitivo, excluye los compuestos truncados y añade las formas modernas de dativo sin marca junto a las que conservan la -e. El analizador distingue los elementos de enlace de los sufijos de caso y reconoce la marca discontinua del participio.
- En ruso se admite е por ё si faltan los dos puntos. El compilador adapta el signo duro final a la grafía moderna, completa lagunas entre fuentes y filtra etiquetas temporales truncadas que duplican participios de pasado. El posfijo reflexivo puede seguir a una forma personal documentada por separado. Los sustantivos compuestos conservan las formas completas de sus componentes y los temas que aparecen a ambos lados de о o е. Las formas supletivas revisadas figuran aparte.
- En polaco, la segunda persona en -sz se etiqueta como singular y en -cie como plural. Las formas sintéticas de no pasado de los verbos perfectivos se clasifican como futuro. Los participios afirmativos y los sustantivos verbales conservan su declinación. Se excluyen los participios activos negativos sin la etiqueta NEG final.
- El húngaro utiliza posesivos documentados con marcas de caso exteriores, incluidos los sufijos asimilados. En finés, el caso puede preceder al posesivo y las secuencias de clíticos están limitadas. Se descartan ejemplos que tratan formas posesivas o declinadas como nuevos lemas. Las clases flexivas seleccionadas se aplican también a käsi, vuosi, kieli, päivä y sade. Los nombres de agente fineses en -aja/-äjä y en -ija/-ijä pertenecen a clases distintas.
- `scripts/morphology-supplements.mjs` recoge paradigmas adicionales, correcciones por tipo y relaciones de menor prioridad. El análisis cubre algunas lecturas de palabras aisladas. Los sentidos lexicalizados, los dialectos, los nombres, los compuestos raros y las formas muy productivas pueden requerir un análisis manual.

En alemán, -en puede ser un sufijo derivativo si constan los dos sustantivos y la relación entre ellos. El participio no lleva ge- tras un prefijo inseparable. En los adjetivos en -er o -em, un sustantivo con mayúscula inicial justo después del adjetivo puede orientar la elección de la forma concordante. El editor muestra hasta seis lecturas por orden de prioridad. Si una lectura admite varias estructuras, al final de la lista pueden aparecer hasta dos árboles más.

En húngaro, los límites marcados con + permiten recuperar alternancias de raíz y derivaciones en -ik documentadas. Si un sustantivo tiene paradigma propio y un componente breve cambia de raíz en plural, puede aparecer primero la palabra entera. El compuesto sigue disponible. Si también consta una derivación a partir del núcleo verbal, el árbol completo del compuesto precede a la lectura marcada con MorphyNet. Ambas conservan el modificador.

## Reproducir la compilación {#reproduction}

Usa el entorno Node.js y las dependencias del proyecto junto con `xz`. Guarda los archivos con sus nombres originales y compruébalos con las URL y las sumas SHA-256 de `scripts/morphology-paradigms-sources.json`. El compilador lee 16 archivos. MorphyNet aporta una tabla de derivación por cada una de las cinco lenguas y tres de flexión para ruso, húngaro y finés. También se necesitan dos archivos de entrenamiento de SIGMORPHON y seis de UniMorph (`deu`, `rus`, `pol.xz`, `hun`, `fin.1`, `fin.2`). Conserva intactos el ZIP de ruso y el XZ de polaco.

```sh
node --max-old-space-size=4500 scripts/morphology-paradigms.mjs /path/to/files --check
node scripts/morphology-paradigms-benchmark.mjs --check
node scripts/morphology-paradigms-benchmark.mjs --review --check
node scripts/morphology-paradigms-benchmark.mjs --evaluation --check
node scripts/morphology-paradigms-benchmark.mjs --index
node scripts/morphology-paradigms-benchmark.mjs --projections
node scripts/morphology-paradigms-benchmark.mjs ru /path/to/files/rus.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs hu /path/to/files/hun.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs de /path/to/files/deu.inflectional.v1.tsv
node scripts/morphology-paradigms-benchmark.mjs pl /path/to/files/pol
```

Omite `--check` para regenerar los diccionarios y el perfil de búsqueda. La compilación habitual y el análisis local no requieren acceso a los repositorios de origen.

Con `--check` se aplican los mismos límites a cada conjunto de cada lengua. La primera lectura debe coincidir en al menos 170 de 200 casos. Se admiten como máximo 3 segmentaciones erróneas por cada 100 palabras de control.

Para cada idioma, los vocabularios anotados de las muestras de regresión, revisión y diagnóstico son disjuntos. La revisión excluye las formas con varias interpretaciones de caso y los compuestos sin límites marcados. La muestra sin filtrar los conserva para el diagnóstico. SIGMORPHON solo permite comparar secuencias de hojas, sin verificar la estructura interna, la categoría gramatical ni la flexión. Los archivos independientes de MorphyNet para alemán y UniMorph para polaco miden la coincidencia de los sustantivos por lema, grafía, caso y número. Las fuentes originales se solapan.
