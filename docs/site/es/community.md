---
title: "Cursos comunitarios en ZIP para uso sin conexión"
description: "Verifica las fuentes, las licencias, los créditos y los requisitos de importación del ZIP. Busca textos y audios por tema."
---

## Instalar un archivo ZIP {#installing-a-zip}

En la [Biblioteca](https://lingfern.com/library), selecciona **Importar recursos → Importar ZIP**. Puedes elegir hasta 100 archivos de 100 MiB como máximo cada uno. Lingfern comprueba primero la cantidad y el tamaño de los archivos. Luego los verifica e instala uno por uno. Si cancelas la operación o se produce un error, los paquetes instalados siguen disponibles. Revisa cuántos se han instalado y vuelve a importar solo los que faltan.

Cada perfil admite hasta 100 paquetes de lectura personalizados y 100 de comprensión auditiva. Si un ZIP contiene ambos tipos de corpus, cuenta para los dos límites. Al alcanzar un límite, abre **Lecciones instaladas**, elige **Eliminar** junto al paquete y confirma. Se quita el paquete completo de este perfil, incluidas las lecciones y los archivos multimedia. El historial de aprendizaje y los demás perfiles se conservan.

| Lo que tienes | ¿Dónde usarlo? |
| --- | --- |
| ZIP de un tema o de lecciones de la comunidad | Importa el archivo original en el perfil que usará las lecciones. Guarda el ZIP para poder recuperarlas. |
| ZIP del catálogo público de descargas vigente | Impórtalo sin volver a empaquetarlo. El navegador coteja el ZIP con el catálogo y verifica cada archivo. Los recursos públicos instalados se comparten entre los perfiles de ese navegador. |
| Recurso marcado como **Solo descarga directa, sin ZIP** | Selecciónalo en **Contenido sin conexión** y pulsa **Descargar**. Es el caso de AJ-BERT, los dos paquetes de Stanza y Hol-CCG. |
| Archivo de un perfil, de Escritura o del compañero | Restáuralo en [Copia de seguridad](../../../README.md#readme-backup), [Escritura](../../../docs/writing.md#storage-and-exchange) o [el editor del compañero](../../../docs/growth.md), respectivamente. |

## Formato ZIP de los cursos comunitarios {#building-a-community-lesson-zip}

Consulta el [ejemplo probado](../../../tests/communityPack.test.ts) y el [esquema de las lecciones](../../../src/shared/content.ts). Coloca los archivos JSON en UTF-8 en la raíz del ZIP. Usa Store o Deflate. Incluye cada archivo multimedia con su ruta, sin añadir una carpeta contenedora ni entradas de directorio independientes. El [validador](../../../src/data/communityPack.ts) admite hasta 2.000 entradas y 300 MiB en total tras la descompresión.

| Archivo | Contenido requerido |
| --- | --- |
| `manifest.json` (≤ 64 KiB) | Asigna a `format` el valor `lingfern-community-content` y a `language` el valor `en`. Usa el valor de `version` del [manifiesto de ejemplo](../../../tests/fixtures/community-zip.ts). El `id` debe tener entre 1 y 64 caracteres (a–z, 0–9 y guiones) y empezar por una letra o un dígito. Indica los niveles de las lecciones en `levels` y el total de materiales de todas ellas en `materialCount`. En `files`, registra para cada ruta restante el tamaño sin comprimir en `bytes` y el hash `sha256` en hexadecimal con letras minúsculas. |
| `sources.json` (≤ 1 MiB) | Incluye entre 1 y 100 fuentes con identificadores únicos. Cada fuente debe tener `id`, `title`, `author`, `license` y `attribution`. Si incluyes `sourceUrl`, usa HTTPS. |
| `lessons.json` | Hasta 5 MiB, 50 lecciones con identificadores únicos y 100 materiales en total. Cada lección requiere un `sourceId` válido, `teaching`, `workedExample` y al menos dos materiales, cada uno con su `rootId`. Añade exactamente tres pistas en `hints` para cada pregunta del primer material. Los campos multilingües requieren las tres claves `en`, `zh-Hans` y `zh-Hant`. La lista solo puede quedar vacía si el paquete incluye un corpus validado de lectura o de comprensión oral. |
| Entradas opcionales | `dictionary.json` (≤ 1 MiB) puede contener hasta 1000 entradas con un término, una definición, un ejemplo y un ID de fuente. Incluye en el contenido una referencia a cada archivo multimedia. Su hash debe coincidir con el del manifiesto. Usa rutas como `media/clip-1.mp3` (≤ 20 MiB) o `media/map.png` (≤ 2 MiB). |

Al preparar `lessons.json`, omite `generation` y el campo `quantity` de cada material. Los campos que incluyas deben superar la validación. Al importar, se ignora `generation` y solo se conserva `quantity` si todos los materiales de la lección incluyen un informe.

En cada lección deben ser únicos los identificadores de materiales, los valores de `rootId` y los identificadores de preguntas, cada uno en su categoría. Los límites en unidades de código UTF-16 son 160 para los identificadores de material, 85 para `rootId` antes de importar y 80 para los identificadores de pregunta y `variantGroup`.

Las opciones de respuesta, los fragmentos de apoyo, los pasos que se deben ordenar y las etiquetas de fila deben ser distintos dentro de cada categoría. No basta con añadir espacios. Para cada hueco, señala la posición exacta de la palabra o expresión en el original. Todas las respuestas válidas deben respetar el límite de palabras de ese hueco.

Para completar frases, rellenar huecos o completar tablas, conserva en `answer` la grafía original de palabras y números, incluidos los guiones opcionales, los saltos de ancho cero y las marcas de dirección. Por lo general, incluye la forma original en `accepted` y añade la visible solo si la corrección las distingue. Cada entrada debe contener caracteres visibles. Conserva el texto fuente para mantener las posiciones de las citas. Evita los caracteres de control como `NUL`. Debe ser posible distinguir las opciones y escribir las respuestas sin caracteres invisibles entre las letras latinas o los dígitos.

En `completion`, cita el número completo, incluido el signo. Si el texto dice `12 500` y solo citas `500`, la importación falla. Distingue el separador decimal árabe `٫` del separador de millares `٬`. Si añades la forma visible por separado, en ella sustituye `٫` por `.` y `٬` por `,`. `-US $5` y `US$-5` cuentan como la misma respuesta, así que incluye solo una de las dos formas en `accepted`. El número mixto `2½` también se puede escribir `2 1/2`. La fracción `21/2` representa veintiún medios.

Al citar `1.2e−3`, incluye el exponente. Distingue `10³` de `103`. Al completar frases o rellenar huecos, si la respuesta es `£5`, se acepta `5` y se rechaza `€5`. La corrección distingue `5%`, `5‰` y `5°`. En `completion` y `gap-fill`, indica la aparición exacta si un número figura con distintas unidades. Aunque solo falten los dígitos, se aplica la unidad contigua. Si el símbolo de moneda, proporción o grado contradice el original, no podrás importar el paquete. Si en `USD 5` solo falta el `5`, se acepta `$5` y se rechaza `€5`. Escribe los códigos de moneda en mayúsculas, como en `CHF 5`.

Si el texto solo indica un número, como `5` en «5 seats», la respuesta no puede añadir un símbolo de moneda, porcentaje o grado. Si la unidad está escrita con palabras y quieres admitir su símbolo, incluye la forma correspondiente en `accepted`.

Si en una pregunta de tipo `completion` solo falta el `5` de `5 percent`, usa `"answer": "5", "accepted": ["5%"]` para admitir tanto `5` como `5%`. Si incluyes ambas formas en `accepted`, la importación falla porque se consideran duplicadas.

Para la corrección con IA, limita la pregunta y la explicación a 4000 unidades de código UTF-16 cada una y cada criterio a 1800. Se usan los criterios y la explicación en el idioma del ejercicio. Lingfern omite las preguntas que superen estos límites o el tamaño máximo de la solicitud. Las respuestas enviadas se pueden seguir consultando.

Varias lecciones pueden compartir un `rootId`. El selector muestra el material una sola vez junto con los nombres de esas lecciones. Se pueden guardar hasta 32 identificadores. El JSON de la configuración, incluidos los temas y los tipos de preguntas, admite hasta 6 000 unidades de código UTF-16. Las lecciones que superen estos límites siguen disponibles en la lista de tareas.

Si la selección automática no cubre todos los materiales de una lección de autor y todas las preguntas cumplen el filtro, la práctica puede usar las preguntas originales. Si hay más de 10.000, se elige una muestra proporcional que conserva la primera y la última pregunta de cada material. Las partes de una pregunta se mantienen juntas y la lección importada sigue intacta.

El importador comprueba las referencias y los archivos multimedia y marca las lecciones importadas como borradores. Un resultado correcto solo confirma la compatibilidad de los archivos. Comprueba por separado los permisos de uso y la idoneidad didáctica. Respeta los avisos exigidos para los formatos especiales de corpus.

## Descargar lecturas y audios por tema {#reading-and-listening-topic-downloads}

Conserva las pruebas que exige la [guía del corpus](../../../content/corpus/README.md). Antes de regenerar un paquete de referencia modificado, añade a [la lista de conservación](../../../content/retained-resource-packs.json) las versiones anteriores que sigan necesitando los clientes compatibles. Usa `npm run corpus:rebuild-packs` para regenerar y verificar los paquetes a partir de las entradas revisadas. El comando elimina los archivos ZIP obsoletos.

Si cambia el contenido del ZIP, asígnale una URL nueva. Prepara los archivos junto con el catálogo correspondiente en el entorno de pruebas siguiendo la [guía de publicación](../../../docs/release-runbook.md).

### Archivos de origen de los paquetes temáticos {#reproducing-package-inputs}

Usa el [empaquetador de contextos didácticos](../../../scripts/teaching-source-packs.mjs) con `private/corpus/teaching-contexts/inputs.json`. Para [ampliar los temas](../../../scripts/topic-expansion-packs.mjs), conserva las capturas originales, el audio recuperado, los créditos, los datos de alineación y los [comprobantes de revisión](../../../docs/history/README.md) por separado de las instantáneas del proyecto. Verifica los datos de entrada con `--check` antes de regenerar los paquetes.

Si procesas los datos por lotes, indica el directorio de exportación verificado del lote y el número de fragmentos conservados. Contrasta los bytes resultantes con los registros de verificación disponibles del paquete.

```sh
CORPUS_BULK_EXPORT=private/corpus/verified-export
RETAINED_READING_SHARDS=8
node scripts/topic-expansion-packs.mjs \
  "$CORPUS_BULK_EXPORT/reading-complete" "$CORPUS_BULK_EXPORT/reading-reviewed" \
  "$CORPUS_BULK_EXPORT/listening-recovered" --append-after="$RETAINED_READING_SHARDS" --bulk-reading \
  --listening-review="$CORPUS_BULK_EXPORT/listening-adjudication.json" --check
```

## Estructura de un paquete temático {#topic-package-structure}

[Registros de lectura](../../../src/core/corpus.ts) · [Registros de escucha](../../../src/core/spokenCorpus.ts) · [Validación de ZIP](../../../src/data/zip.ts) · [Validación del paquete](../../../src/data/communityPack.ts) · [Catálogo](../../../src/shared/resourceCatalogue.ts)

Para Project Gutenberg, Wikipedia y VOA, comprueba que los identificadores de la fuente y de la obra coincidan con los enlaces al original, a la descarga y a la licencia. En Wikipedia, verifica también a qué artículo pertenece la revisión. Los ejercicios nuevos omiten las entradas incoherentes de los paquetes instalados. Los ejercicios guardados se conservan sin cambios.

Guarda cada cita por separado. Si varias grabaciones corresponden a la misma obra, conserva el identificador de la obra en todas ellas. Comprueba por separado los permisos, la calidad del audio y si la fuente respalda cada pregunta. Conserva los informes de revisión y mantén las restricciones sobre los materiales afectados. Guarda los ZIP originales para reinstalar los paquetes tras restaurar el perfil.

## Recursos de consulta {#reference-resources}

El [validador de recursos públicos](../../../src/data/resourcePack.ts) acepta el archivo `lingfern-public-resources` vigente para el grupo y la versión indicados en el catálogo. Cada ZIP de recursos de consulta admite hasta 2.000 entradas, 20 MiB comprimidos y 40 MiB descomprimidos. Cuenta `manifest.json` como una entrada e incluye sus bytes en el total descomprimido. Estos límites de los ZIP no se aplican a los grupos disponibles únicamente mediante descarga directa. En el [catálogo de ejecución](../../../public/resources/catalogue.json), `downloads.packs` enumera los ZIP descargables, `offline.groups` los archivos de cada grupo y `sources.packs` los paquetes temáticos. Es posible que un paquete conservado para clientes antiguos ya no se pueda instalar desde el catálogo actual.

[Descargas e importaciones ZIP](../../../README.md#readme-offline) · [Modelos de sintaxis](../../../README.md#readme-syntax-tree) · [Reconstrucción de modelos](../../../scripts/tree-neural/README.md) · [Empaquetador](../../../scripts/resource-packs.mjs)
