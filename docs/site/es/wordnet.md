---
title: "Datos de Open English WordNet en el diccionario de inglés"
description: "Consulta el origen de las definiciones y los ejemplos, la suma de comprobación del archivo y el alcance de la búsqueda sin conexión."
---

El archivo original `english-wordnet-2025-json.zip` se encuentra en `2025-edition` en <https://en-word.net/downloads>.
El valor SHA-256 del archivo original es `7d749f6e2c39e6970e4997839dcf6e42fd281f3c2fae0171d2192bae8cfa4b51`.

Las entradas JSON se agrupan por lema normalizado y carácter inicial. Se conservan el identificador y la definición de cada acepción y, si lo hay, el primer ejemplo en texto plano. Se omiten los ejemplos tomados de citas y las relaciones léxicas. Consulta los recuentos en `manifest.json`. El texto del diccionario se distribuye bajo CC BY 4.0. Antes de reutilizarlo, lee `LICENSE.md` y el archivo `WNDB_License.txt` de los datos originales. Se acredita a [Open English WordNet](https://en-word.net/), [Princeton WordNet](https://wordnet.princeton.edu/) y [Lingfern](https://lingfern.com/). Las definiciones breves para el curso de `content/dictionary-course.json` son de Lingfern y no forman parte de Open English WordNet (OEWN).

El diccionario sin conexión incluye los archivos de palabras y formas, además del índice `headwords.json`. El índice reúne los lemas de OEWN, las formas que se pueden consultar y el vocabulario del curso, sin duplicados ni definiciones. La aplicación incluye un índice complementario para grafías como `24/7` y `km/h`. Una vez instalado el diccionario, la búsqueda y las sugerencias funcionan sin conexión.
