---
title: "Cursos comunitarios en ZIP para uso sin conexión"
description: "Verifica las fuentes, licencias y atribuciones, prepara un curso importable y comprueba que los textos y audios de cada tema estén disponibles sin conexión."
---

## Instalar un archivo ZIP {#installing-a-zip}

En [Biblioteca](https://lingfern.com/library), elige **Importar recurso → Importar ZIP**. Selecciona hasta 100 arquitecturas a la vez. Lingfern verifica el número de archivos y el límite de 100 MiB por archivo antes de comenzar. Luego, verifica e instala un archivo a la vez. Si un archivo posterior falla o lo cancelas, las instalaciones completas siguen disponibles. Verifica el número de paquetes instalados y vuelve a intentar solo los paquetes faltantes.

| Lo que tienes | ¿Dónde usarlo? |
| --- | --- |
| Un tema o lección de comunidad en ZIP | Importe el archivo original en el perfil que utilizará las lecciones. Guarde el ZIP para recuperación. |
| Un ZIP del catálogo actual de descargas públicas | Ínscalelo sin reempaquetarlo. El navegador comprueba el archivo contra el catálogo y verifica los archivos individuales. Los recursos públicos instalados se comparten entre perfiles en ese navegador. |
| Un recurso marcado **Descarga directa solo, sin ZIP** | Seleccionarlo bajo **Contenido sin conexión** y elegir **Descargar**. Esto incluye AJ-BERT, ambos paquetes Stanza y Hol-CCG. |
| Un perfil, archivo de escritura o acompañante | Restáurarlo en [Copia de seguridad](../../../README.md#readme-backup), [Escritura](../../../docs/writing.md#storage-and-exchange) o [el editor complementario](../../../docs/growth.md), respectivamente. |

## Crear un ZIP de una lección de la comunidad {#building-a-community-lesson-zip}

Utiliza el ejemplo del [paquete probado](../../../tests/communityPack.test.ts) y el esquema de [lección](../../../src/shared/content.ts). Coloca los archivos en la raíz del archivo. Usa JSON con UTF-8, entradas almacenadas ordinarias o comprimidas, y sin directorio externo. El [validador](../../../src/data/communityPack.ts) acepta hasta 2,000 entradas y 300 MiB expandidos.

| Archivo | Contenido requerido |
| --- | --- |
| `manifest.json` | `format` es `lingfern-community-content`, `version` es `1` y `language` es `en`. Proporcióname un `id` de 1–64 letras minúsculas, dígitos y guiones que comience con una letra o dígito. Indica el objetivo de la lección `levels` y el total `materialCount` a lo largo de las lecciones. En `files`, asigna a cada otro camino su versión descomprimida `bytes` y su formato hexadecimal minúsculo `sha256`. |
| `sources.json` | Lista de fuentes 1–100 con IDs únicos. Cada uno necesita `id`, `title`, `author`, `license` y `attribution`. Utilice HTTPS para un `sourceUrl` opcional. |
| `lessons.json` | Muestra hasta 50 lecciones con IDs únicos y al máximo 100 materiales en total. Cada lección debe tener un `sourceId` válido y cada material debe tener un `rootId`. Solo un paquete que contenga un corpus de lectura o de voz validado puede proporcionar una lista de lecciones vacía. |
| Entradas opcionales | `dictionary.json` puede contener hasta 1,000 entradas con un término, definición, ejemplo y ID de fuente. Referencie cada archivo multimedia del contenido y verifique su hash. Utilice rutas como `media/clip-1.mp3` o `media/map.png`. |

El importador verifica referencias y medios y marca las lecciones importadas como bocetos. Un importación exitosa establece la compatibilidad del archivo solo. Verifica separadamente los permisos del origen y la adecuación pedagógica. A continuación se describen los formatos especiales de corpus y sus notificaciones requeridas.

## Descargar lecturas y audios por tema {#reading-and-listening-topic-downloads}

Mantenga la evidencia requerida por la [guía del corpus](../../../content/corpus/README.md). Antes de reconstruir un paquete de referencia modificado, agregue cualquier versión anterior aún necesaria por clientes compatibles a [la lista de retención](../../../content/retained-resource-packs.json). Reconstruya y verifique a partir de entradas revisadas con `npm run corpus:rebuild-packs`. Esto elimina arquitecturas obsoletas.

Utiliza una nueva URL con versión cada vez que cambien los bytes del archivo ZIP. Sigue el [guía de liberación](../../../docs/release-runbook.md) para colocar los recursos exactos con su catálogo.

### Reproducir los archivos de entrada del paquete {#reproducing-package-inputs}

Utiliza el [packager de contexto de enseñanza](../../../scripts/teaching-source-packs.mjs) con `private/corpus/teaching-contexts/inputs.json`. Para [expansión de tema](../../../scripts/topic-expansion-packs.mjs), conserva las capturas originales, el audio recuperado, los créditos, la alineación y los [comprobantes de revisión](../../../docs/history/README.md) separadamente de los instantáneos del proyecto. Verifica los inputs con `--check` antes de reconstruirlos.

Para un conjunto de entrada en bulk, sustituya su directorio de exportación verificado y el número de shards conservados. Compruebe los bytes resultantes contra la evidencia del paquete disponible.

```sh
CORPUS_BULK_EXPORT=/path/to/verified/export
RETAINED_READING_SHARDS=8
node scripts/topic-expansion-packs.mjs \
  "$CORPUS_BULK_EXPORT/reading-complete" "$CORPUS_BULK_EXPORT/reading-reviewed" \
  "$CORPUS_BULK_EXPORT/listening-recovered" --append-after="$RETAINED_READING_SHARDS" --bulk-reading \
  --listening-review="$CORPUS_BULK_EXPORT/listening-adjudication.json" --check
```

## Estructura de un paquete temático {#topic-package-structure}

[Registros de lectura](../../../src/core/corpus.ts) · [Registros de escucha](../../../src/core/spokenCorpus.ts) · [Validación de ZIP](../../../src/data/zip.ts) · [Validación del paquete](../../../src/data/communityPack.ts) · [Catálogo](../../../src/shared/resourceCatalogue.ts)

Mantén las citas separadas y preserva las identidades de trabajo subyacentes en los grabados. Los derechos de autor, la calidad del audio y el apoyo a una pregunta son decisiones independientes. Conserva los informes de revisión y los materiales retidos dentro de su alcance original. Mantener los ZIP originales para recuperación tras restaurar un perfil de alumno.

## Recursos de consulta {#reference-resources}

El [validador de recursos públicos](../../../src/data/resourcePack.ts) acepta el archivo actual `lingfern-public-resources` para el grupo y la versión indicados. Los límites son de 20 MiB en formato comprimido y 40 MiB en formato expandido. Consulte el [catálogo de ejecución](../../../public/resources/catalogue.json) para encontrar los archivos ZIP que pueden descargarse, en la carpeta `downloads.packs`. También pueden encontrar listas de archivos individuales en la carpeta `offline.groups`, y paquetes de temas en la carpeta `sources.packs`. Un paquete que se haya mantenido para clientes antiguos no necesita ser instalable desde el catálogo actual.

[Descargas e importaciones ZIP](../../../README.md#readme-offline) · [Modelos de sintaxis](../../../README.md#readme-syntax-tree) · [Reconstrucción de modelos](../../../scripts/tree-neural/README.md) · [Empaquetador](../../../scripts/resource-packs.mjs)
