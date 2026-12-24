---
title: "Datos de Open English WordNet en el diccionario de inglés"
description: "Descubre cómo se organizan las acepciones y los ejemplos de la edición de 2025 para la consulta sin conexión y qué atribuciones requiere la fuente."
---

Fuente: <https://en-word.net/downloads> — `2025-edition`, `english-wordnet-2025-json.zip`.
SHA-256 del archivo original: `7d749f6e2c39e6970e4997839dcf6e42fd281f3c2fae0171d2192bae8cfa4b51`.

Esta es una adaptación para Lingfern: los elementos JSON se agrupan por palabra principal normalizada y primer carácter; se mantienen los IDs de sentido, definiciones y ejemplos en texto plano iniciales; se omite el uso de ejemplos entre comillas. Se omite la información sobre relaciones léxicas. Véase `manifest.json` para los conteos. El texto del diccionario está licenciado bajo CC BY 4.0; lee `LICENSE.md` y el heredado `WNDB_License.txt` antes de reutilizarlo. Attribución: [Open English WordNet](https://en-word.net/), [Princeton WordNet](https://wordnet.princeton.edu/) y [Lingfern](https://lingfern.com/). Definiciones simples específicas del curso en `content/dictionary-course.json` son borradores de desarrollo de Lingfern, autorizados de forma independiente y no forman parte de OEWN.

Estos archivos se sirven desde la fuente Lingfern. `headwords.json` es un índice de sugerencias de búsqueda deduplicado generado a partir de las raíces de OEWN, formas consultables y términos de los cursos de Lingfern; no contiene definiciones. El paquete de diccionario offline verificado incluye este índice, los buckets de palabras y el archivo de formas, por lo que las búsquedas y sugerencias funcionan sin un servicio de diccionario en tiempo real.
