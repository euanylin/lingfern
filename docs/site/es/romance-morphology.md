---
title: "Morfología del italiano, el español y el portugués"
description: "Compara las fuentes de derivación y flexión de las tres lenguas y el tratamiento de cambios ortográficos, formas irregulares y pronombres clíticos."
---

Lingfern distribuye los diccionarios adaptados `content/morphology-{it,es,pt}.json` y los recuentos de caracteres en `content/morphology-profiles.json` bajo [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). El [licencia completa](../../../public/ipa/CC-BY-SA-3.0.txt) está disponible en línea. Credite a los proyectos de origen, a sus contribuyentes, a los contribuyentes de Wiktionary y de Wikipedia y a los contribuyentes de Lingfern, identifique los cambios y mantenga los términos de compartir igualmente aplicables a los datos adaptados.

## Fuentes y cambios {#sources-and-changes}

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). Los archivos de derivación e inflexión de la versión 1 para [Italiano](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/ita), [Español](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/spa) y [Portugués](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/por) proporcionan pares de padres derivados de Wiktionary, categorías, afixos y formas inflaccionadas. [Licencia de origen](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license).
- [UniMorph](https://unimorph.github.io/) contribuyentes. Lingfern rellena las celdas de verbos faltantes en los paradigmas para [Italiano](https://github.com/unimorph/ita/blob/fa2cc6ce173643e748bd8f4162709365bdc98805/README.md), [Español](https://github.com/unimorph/spa/blob/b9655efb0e5ce0f99809badaa7f4e93017ab8430/README.md) y [Portugués](https://github.com/unimorph/por/blob/fc2778e08e2da476d9d2f27f15f218b1cbb25ad5/README.md). Cada versión vinculada incluye su atribución y los términos CC BY-SA 3.0.
- Khuyagbaatar Batsuren · [tarea compartida SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/). Los splits de entrenamiento de [Italiano](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/ita.word.train.tsv) y [Español](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/spa.word.train.tsv) proporcionan evidencia de palabras completas y de fronteras, incluyendo candidatos de compuestos en italiano. [Licencia de origen y atribución de fuentes](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). El portugués no utiliza ningún split de SIGMORPHON.
- La búsqueda en amplitud de padre compartido adapta [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) de Avinash Bhojanapalli. Su [notificación MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt) acompaña la implementación.

Lingfern normaliza Unicode, mapea paquetes de características, filtra categorías en conflicto y pares opacos, agrega alternativas ortográficas y formas irregulares seleccionadas, y compila reescrituras reversibles agrupadas por lema. Deriva conteos de trigramas de caracteres cuantizados a partir de estos diccionarios para ordenar búsquedas locales. Lecturas inferidas o competentes pueden necesitar corrección. El orden de lectura es un heurístico.

Las siguientes referencias gramaticales incluyen reglas individuales. No se adjuntan tablas ni grabaciones adicionales.

- Los participles italianos siguen la [descripción de acuerdo del Treccani](https://www.treccani.it/enciclopedia/participio_%28La-grammatica-italiana%29/). Las formas auxiliares y los pronombres combinados siguen [Zanichelli](https://staticmy.zanichelli.it/catalogo/assets/a03.9788808128300.pdf#page=24), [Collins](https://www.collinsdictionary.com/it/coniugazione/italiano/avere) y [Treccani](https://www.treccani.it/enciclopedia/pronomi-personali_%28La-grammatica-italiana%29/).
- La acentuación de las formas con enclíticos sigue la [guía ortográfica de la RAE](https://www.rae.es/diccionario-estudiante/docs/ortografia.pdf#page=16).
- Las formas irregulares en portugués fueron verificadas contra [Infopédia para morrer](https://www.infopedia.pt/dicionarios/verbos-portugueses/morrer) y Priberam para [repor](https://dicionario.priberam.org/conjugar/reposto) y [eleger](https://www.dicionario.priberam.org/conjugar/eleger).
- La ortografía portuguesa y los enclíticos se basan en las discusiones de Ciberdúvidas sobre [el acento final -ámos](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-norma-e-as-terminacoes--amos-e--amos/27730), [la adhesión de pronombres](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/pronomes-pessoais/6149) y [las formas -lo y -no](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-origem-de--lo-e--no-pronome-pessoal--o/34400).

## Reproducir la compilación {#reproduction}

Utiliza las URLs marcadas y los valores SHA-256 en `scripts/morphology-romance-sources.json`. Coloca los doce inputs de compilación bajo sus nombres de manifest en un único directorio local. Incluya las partes de inflexión en español, el archivo portugués llamado `pt.inflectional.v1.tsv` y los archivos UniMorph sin extensión `ita`, `spa` y `por`. Los cuatro archivos de desarrollo y prueba son opcionales y no se incluyen en la compilación.

Desde la raíz del repositorio con Node 24, ejecuta los siguientes comandos. Omite `--check` en el comando del compilador para regenerar los índices. La validación lee los datos públicos y los casos de regresión sintéticos localmente.

```sh
node scripts/morphology-romance.mjs /path/to/files --check
node scripts/morphology-romance-benchmark.mjs --check
node scripts/morphology-romance-benchmark.mjs --evaluation --check
node scripts/morphology-romance-benchmark.mjs --index
node scripts/morphology-romance-benchmark.mjs it /path/to/files/ita.word.test.gold.tsv
node scripts/morphology-romance-benchmark.mjs es /path/to/files/spa.word.test.gold.tsv
```

Las comprobaciones opcionales SIGMORPHON miden secuencias de hojas exactas para el alfabeto en minúsculas soportado. Los datos de origen tienen superposiciones con otros diccionarios. Estas comparaciones no pueden validar el orden de los padres, la categoría ni las características gramaticales.
