---
title: "Diccionarios morfológicos del malayo y el indonesio"
description: "Examina la integración de MALINDO Morph y Wordnet Bahasa y los límites del análisis de afijos, reduplicaciones y formas ambiguas en ambas lenguas."
---

Los colaboradores de Lingfern adaptaron el diccionario compartido de `content/morphology-malindo.json` a partir de las fuentes siguientes. Los datos adaptados se distribuyen bajo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) con el [texto completo de la licencia](../../../public/licenses/lingfern/CC-BY-4.0.txt) y el aviso de derechos de autor y permisos de Wordnet Bahasa. Al redistribuirlos, conserva estos créditos, indica los cambios e incluye los avisos aplicables.

## Fuentes y cambios {#sources-and-changes}

- [MALINDO Morph · 2024](https://github.com/matbahasa/MALINDO_Morph/tree/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3), Hiroki Nomoto, Hannah Choi, David Moeljadi & Francis Bond. [Documentación y declaración de licencia · CC BY 4.0](https://github.com/matbahasa/MALINDO_Morph/blob/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3/readme.md). Nomoto et al. (2018), *MALINDO Morph*. Nomoto (2020), [Towards genuine stemming and lemmatization in Malay/Indonesian](https://www.anlp.jp/proceedings/annual_meeting/2020/pdf_dir/F4-3.pdf).
- [Wordnet Bahasa](https://github.com/omwn/omw-data/tree/406bf83b3c507a3d1f26e88252d5d66893fd36bf/wns/msa) de Open Multilingual Wordnet. Derechos de autor 2011–2015 Francis Bond y colaboradores. El [aviso original de la licencia MIT](../../../public/licenses/malindo-morphology/Wordnet-Bahasa-MIT.txt) enumera a todos los titulares de los derechos de autor. Los campos de lema del indonesio y del malayo estándar permiten comprobar por separado la lengua y la categoría gramatical de cada palabra. Se excluyen las definiciones.
- Lingfern selecciona filas revisadas de MALINDO (`cc` y `ec`) de Kamus, Leipzig, Frogstory-David y Melayu-Standard-Lisan. Filtra grafías y análisis no admitidos, coteja las formas y familias con ambos léxicos y aplica reglas de ortografía y categoría. Reconstruye la forma superficial para verificar cada ruta, une las idénticas y comprime el resultado. El identificador de origen puede remitir a la forma activa o a la base de una forma generada.
- Un tema transitivo puede admitir una forma sin afijos y una pasiva. Algunas terminaciones productivas se mantienen con menor confianza en las dos lenguas. La consulta comprueba la reduplicación regular de sustantivos conocidos y la unión de pronombres o partículas con una base admitida. Lingfern determina los árboles, el orden, los cambios de grafía, las preferencias de idioma y las interpretaciones. La homografía, las formas lexicalizadas, el habla coloquial, las lagunas léxicas y las uniones ambiguas pueden exigir una elección manual.

## Recompilación sin conexión {#offline-rebuild}

Usa la versión de Node.js del proyecto. Descarga `malindo_dic_2024.tsv`, `wn-data-ind.tab` y `wn-data-zsm.tab` desde las URL indicadas en `scripts/morphology-malindo-sources.json`. Guarda los tres archivos en la misma carpeta sin cambiar sus nombres ni su contenido. En la raíz del repositorio, ejecuta `node scripts/morphology-malindo.mjs /path/to/files --check` con la ruta de esa carpeta para verificar las sumas de comprobación y comparar el resultado byte a byte con la versión del repositorio. Omite `--check` para volver a generar el paquete. La compilación y el análisis no requieren conexión.

Datos anotados para la evaluación externa opcional · [UniMorph Indonesian](https://github.com/unimorph/ind) · Clara Vania, Totok Suhardijanto & Zahroh Nuriah. Estos datos no se usan en la compilación ni se incluyen en el diccionario distribuido.
