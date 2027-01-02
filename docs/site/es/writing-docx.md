---
title: "Compatibilidad de documentos de Word al importar y exportar"
description: "Comprueba qué elementos de un DOCX se pueden editar, qué formato se conserva al exportar y cuándo conviene cotejar el resultado con el original."
---

Elige **Archivos → Abrir** o arrastra un documento de Word a [Escritura](../../../docs/writing.md). El editor paginado lee directamente el paquete de Word. Las búsquedas y la exportación de texto usan una copia local en Markdown que puede incluir notas. Filtrar el contenido para el asistente deja intactos el original y la copia. Si la selección incluye texto oculto o no se puede ubicar con certeza en el cuerpo, no se envía.

## Edición y exportación {#editing-and-export}

Usa **Insertar → Imagen**, coloca una imagen en una página o pégala en el cursor. Escritura incorpora archivos PNG, JPEG, GIF, WebP, BMP y SVG estáticos en su formato original. Para un árbol de estructura, elige **SVG** en el diálogo de exportación del árbol. Los archivos SVG deben ser autónomos y no deben superar 2 MiB. No se admiten scripts, animaciones ni recursos externos.

Elige **DOCX** para conservar los archivos multimedia originales. Usa un lector compatible con el formato incrustado. Es posible que algunos lectores antiguos no muestren imágenes SVG o WebP. **Imprimir o guardar como PDF** usa el motor de impresión del navegador.

Al exportar a HTML, RTF u ODT, las imágenes BMP y SVG estáticas se convierten a PNG. Las imágenes grandes pueden reducirse.

| Contenido | Comportamiento |
| --- | --- |
| DOCX sin cambios | Guardar como Word descarga los bytes originales. |
| Strict Open XML | En la copia de trabajo, Escritura convierte los espacios de nombres Strict compatibles en sus equivalentes de Transitional Open XML. Al hacer el primer cambio, conserva el paquete original para poder recuperarlo. |
| Word (.doc) | El navegador convierte los archivos binarios compatibles en DOCX. Puede conservar el texto con formato, las tablas, las secciones, los encabezados y pies de página y las imágenes en línea con el texto. Guarda por separado el DOC original. Los campos complejos, los objetos de dibujo, el historial de revisiones y el diseño de página pueden cambiar. La importación puede fallar si el archivo está cifrado o protegido contra escritura. |
| DOCX editable | El editor paginado guarda el paquete actual de Word. Soporta formato de párrafo y de carácter, configuración de página, tablas, imágenes y enlaces. |
| Imágenes | Las imágenes grandes pueden omitirse del texto en Markdown. Las imágenes incorporadas permanecen en el archivo DOCX. Al abrir el archivo, las imágenes enlazadas no se descargan. |
| Extracción de texto | Si la conversión a HTML falla pero el motor de Word puede leer el documento, Escritura utiliza el cuerpo del documento tal como queda al aceptar los cambios para la búsqueda y la exportación en Markdown. En este caso se omiten el formato, los encabezados y pies de página y las notas. Cualquier daño en el archivo original, como la ausencia de un componente de las notas al pie, puede impedir que otra aplicación abra el archivo exportado. Utiliza **Editar una copia del texto** para crear un nuevo DOCX a partir del texto recuperado. |
| Cambios de texto del asistente | Escritura puede rellenar páginas en blanco, revisar texto, dividir o unir párrafos ordinarios, e insertar títulos, listas, enlaces y tablas simples. Conserva el paquete original para su recuperación. Las secciones, los encabezados y pies de página y los elementos multimedia que no se hayan modificado se conservan en el archivo. |
| Texto seleccionado | Si el asistente puede localizar la selección con precisión, puede editar el texto de un enlace, el texto junto a una imagen o un pasaje con varios formatos. El texto se conserva sin cambios si la selección incluye una imagen o su texto alternativo, o si no está claro qué fuente o tamaño conservar. |
| Formato con el asistente | El asistente puede dar formatos distintos a títulos, párrafos y frases cortas. Puede cambiar la fuente, el tamaño, el énfasis, el color, el resaltado, los subíndices y superíndices, la alineación, la dirección, el espaciado, las sangrías y la paginación. Para configurar la página debe haber una sola sección y ningún texto seleccionado. |
| Texto fuera del cuerpo | Abre el archivo en Escritura, quita la selección e indica el encabezado, pie de página, nota al pie, nota final o comentario en la solicitud. Distingue entre el encabezado del documento y el de la tabla. El asistente puede recibir texto plano que se pueda identificar con certeza y sustituir una frase que aparezca una sola vez en un párrafo si el formato es inequívoco. Se excluyen el texto oculto, los campos y el historial de revisiones. |
| Límites del asistente | Documentos protegidos, campos, revisiones, límites de formato ambiguos y cambios dentro de objetos complejos pueden impedir una escritura segura. Escritura verifica el paquete antes de guardar un cambio del asistente. Si la escritura segura falla, el original permanece en su lugar. Revisa el texto propuesto o descárgalo en formato Markdown. |
| Gráficos | Escritura crea gráficos de los tipos habituales con una hoja de cálculo incorporada. Reabre el panel de gráficos para editar las series, títulos, leyenda o colores. Los libros de trabajo externos y los gráficos importados complejos tienen soporte limitado para la edición. |
| Revisión y diseño | Los archivos DOCX protegidos y los documentos con el control de cambios activado se abren en modo de solo lectura, con paginación y zoom si el visor los admite. Para editarlos, cambia las restricciones en la aplicación en la que se creó el documento si tienes permiso para hacerlo. |
| Recuperación | Si el editor no se carga, vuelve a intentarlo. Guarda el texto que aún no hayas enviado antes de elegir **Recargar la página**. La vista de solo lectura permite descargar por separado el DOCX y el texto Markdown guardados. Si aparece **Editar una copia del texto**, puedes crear un documento independiente con el texto extraído. El diseño y los datos de revisión se conservan en el original. |
| Otros formatos | HTML, RTF, ODT, DOC y la impresión o exportación a PDF aplican las fuentes y tamaños compatibles. Las fuentes y los glifos disponibles influyen en el resultado. Markdown y el texto plano no conservan las fuentes ni el diseño de página. Usa DOCX para mantener los gráficos editables, las marcas de revisión y los diseños complejos. |

Elige **Guardar como → Word (.docx) → Guardar** y conserva el archivo original. Abre el archivo exportado en la aplicación de destino. Compara con el original los saltos de página, los encabezados y pies de página, la orientación de las secciones, los campos, las marcas de revisión y las etiquetas de los gráficos. Comprueba el diseño de impresión con las fuentes previstas instaladas.

## Almacenamiento local y validación {#local-storage-and-validation}

**Guardar** conserva el borrador actual en este navegador. **Guardar como** crea un archivo aparte. Para trasladar un documento de Word editable, expórtalo en DOCX. Para conservar el documento guardado junto con el paquete original cuando esté disponible, usa el JSON de un solo documento. Si también quieres conservar las versiones locales, usa una [copia de seguridad de Escritura o del perfil](../../../docs/writing.md#storage-and-exchange).

El [límite de sincronización](../../../docs/writing.md#github-sync) se aplica a la revisión codificada, incluidos los paquetes de Word y las imágenes incrustadas. El documento puede abrirse y guardarse localmente aunque la revisión supere 220.000 bytes en UTF-8. Si el editor indica que la revisión es solo local, guarda una copia exportada.

Los archivos de Word admiten hasta 24 000 000 bytes. Un paquete DOCX puede contener hasta 350 entradas y ocupar hasta 32 000 000 bytes una vez descomprimido. Las versiones guardadas y las copias de seguridad de Escritura o del perfil pueden incluir el paquete original y el modificado. Si el espacio de trabajo alcanza el límite de la copia de seguridad, exporta los documentos por separado en JSON o DOCX.

Antes de editar, Escritura compara los [árboles OOXML de EigenPal](https://github.com/eigenpal/docx-editor). Las aplicaciones pueden usar listas equivalentes de espacios de nombres y ordenar de forma distinta las propiedades de los segmentos de texto. El editor comprueba el texto, el formato y la estructura, y copia del original las partes intactas del paquete. La importación de archivos DOC binarios usa [documents.js](https://github.com/ExaDev/documents.js).

Los archivos se abren y se editan en el dispositivo. Si la sincronización automática está activada, las versiones que cumplan los requisitos pueden subirse después de guardarlas. Comprueba el texto seleccionado, los adjuntos y el destinatario antes de enviar una solicitud a un asistente o a una herramienta externa.
