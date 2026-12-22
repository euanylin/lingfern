---
title: "Morfología del malayo y el indonesio"
description: "Examina los datos que comparten el malayo y el indonesio y las limitaciones de cada idioma."
---

Los contribuyentes de Lingfern adaptaron el diccionario compartido en `content/morphology-malindo.json` a partir de las fuentes siguientes. Los datos adaptados se proporcionan en [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) junto con los [términos completos](../../../public/licenses/lingfern/CC-BY-4.0.txt) y la notificación de derechos de autor y permiso de Wordnet Bahasa. Mantenga estos créditos, identifique las modificaciones e incluya las notificaciones correspondientes al redistribuir.

## Fuentes y cambios {#sources-and-changes}

- [MALINDO Morph · 2024](https://github.com/matbahasa/MALINDO_Morph/tree/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3), Hiroki Nomoto, Hannah Choi, David Moeljadi & Francis Bond. [Documentación y declaración de licencia · CC BY 4.0](https://github.com/matbahasa/MALINDO_Morph/blob/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3/readme.md). Nomoto et al. (2018), *MALINDO Morph*. Nomoto (2020), [Towards genuine stemming and lemmatization in Malay/Indonesian](https://www.anlp.jp/proceedings/annual_meeting/2020/pdf_dir/F4-3.pdf).
- [Wordnet Bahasa](https://github.com/omwn/omw-data/tree/406bf83b3c507a3d1f26e88252d5d66893fd36bf/wns/msa) de Open Multilingual Wordnet. Derechos de autor 2011–2015 Francis Bond y contribuyentes. El [aviso original de MIT](../../../public/licenses/malindo-morphology/Wordnet-Bahasa-MIT.txt) lista a todos los titulares de derechos de autor. Los campos de lemma en indonesio y malayo estándar proporcionan evidencia separada sobre la pertenencia lingüística y los morfemas. Se excluyen las definiciones.
- Lingfern selecciona filas verificadas de MALINDO (`cc` y `ec`) de Kamus, Leipzig, Frogstory-David y Melayu-Standard-Lisan. Filtrar ortografía y análisis no soportados, coincide formas y familias con los dos léxicos, aplica reglas de ortografía y categoría, verifica cada ruta reconstruyendo su superficie, fusiona rutas idénticas y comprime el resultado. Los IDs de fuentes identifican la evidencia para una ruta. Un ID puede referirse a la forma activa o al host subyacente de una forma generada.
- Un stem transitivo puede licenciar una forma sin morfología y una pasiva. Algunos acentos productivos se mantienen con confianza reducida entre los dos idiomas. Repeticiones regulares de sustantivos conocidos y pronombres o partículas adjuntos se verifican contra un anfitrión licenciado en el momento de la consulta. Lingfern proporciona los árboles resultantes, el orden, los cambios ortográficos, las preferencias lingüísticas y las interpretaciones. Superposiciones ortográficas, formas léxicas, lenguaje coloquial, diccionarios incompletos y anclajes inciertos pueden requerir una elección manual.

## Recompilación sin conexión {#offline-rebuild}

Utiliza la versión de Node del proyecto. Guarda los bytes exactos de `malindo_dic_2024.tsv`, `wn-data-ind.tab` y `wn-data-zsm.tab` desde las URLs fijadas en `scripts/morphology-malindo-sources.json` bajo esos nombres de archivo. Ejecuta `node scripts/morphology-malindo.mjs /path/to/files --check` en la raíz del repositorio para verificar los hashes y reproducir los bytes guardados. Omitir `--check` para regenerar el paquete. No se utiliza red durante la compilación ni el análisis.

Datos anotados para la evaluación externa opcional · [UniMorph Indonesian](https://github.com/unimorph/ind) · Clara Vania, Totok Suhardijanto & Zahroh Nuriah. Estos datos no se usan en la compilación ni se incluyen en el diccionario distribuido.
