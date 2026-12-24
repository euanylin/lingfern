---
title: "Compatibilidad de documentos de Word al importar y exportar"
description: "Comprueba qué elementos de un DOCX se pueden editar, qué formato se conserva al exportar y cuándo conviene cotejar el resultado con el original."
---

Utiliza **Archivos → Abrir** o arrastra un documento de Word a [Escritura](../../../docs/writing.md). El editor paginado lee directamente el paquete de Word. Una copia separada en Markdown proporciona búsqueda, exportación de texto y contexto del Asistente. Abrir un archivo no modifica el original.

## Edición y exportación {#editing-and-export}

Usa **Insertar → Imagen**, coloca una imagen en una página o pégala en el cursor. Escritura incorpora archivos PNG, JPEG, GIF, WebP, BMP y SVG estáticos en su formato original. Para un árbol de estructura, elige **SVG** en el diálogo de exportación del árbol. Los archivos SVG deben ser autónomos y no deben superar 2 MiB. No se admiten scripts, animaciones ni recursos externos.

Elige **DOCX** para conservar el medio original. Utiliza un lector que tenga soporte nativo para el formato incorporado. Lectores antiguos pueden no mostrar SVG ni WebP. **Imprimir o guardar como PDF** utiliza el renderizador de impresión del navegador.

| Contenido | Comportamiento |
| --- | --- |
| DOCX no cambiado | Guardar como Word descarga los bytes originales. |
| Estricto Open XML | Las mapas de escritura asignan espacios nominales estrictos a espacios abiertos transitivos en la copia de trabajo. La primera edición mantiene el paquete original para recuperación. |
| Palabra 97–2003 DOC | El navegador convierte los archivos binarios compatibles en DOCX. Puede mantener texto formateado, tablas, secciones, encabezados, pies de página e imágenes incorporadas. Guarde el DOC original separadamente. Campos complejos, objetos de dibujo, historial de revisiones y el diseño de página pueden cambiar. Archivos encriptados o protegidos para escritura pueden fallar al importarse. |
| DOCX editable | El editor paginado guarda el paquete actual de Word. Soporta formato de párrafo y de carácter, configuración de página, tablas, imágenes y enlaces. |
| Imágenes | Las imágenes grandes pueden omitirse del texto en Markdown. Las imágenes incorporadas permanecen en el archivo DOCX. Al abrir el archivo, las imágenes enlazadas no se descargan. |
| Extracción de texto | Si la conversión a HTML falla pero el motor de Word puede leer el documento, Escritura utiliza el texto principal aceptado para la búsqueda y la exportación en Markdown. Este fallo omite el formato, encabezados, pies de página y notas. Cualquier daño en la fuente, como una parte de la nota al pie ausente, puede impedir que otra aplicación abra el archivo exportado. Utiliza **Editar una copia del texto** para crear un nuevo DOCX a partir del texto recuperado. |
| Ediciones del texto del asistente | La escritura puede rellenar páginas en blanco, revisar texto, dividir o unir párrafos ordinarios, e insertar encabezados, listas, enlaces y tablas simples. Conserva el paquete original para su recuperación. Se mantienen sin cambios secciones, encabezados, pies de página y medios en el archivo. |
| Formato de asistente | El Asistente puede aplicar diferentes configuraciones a títulos, párrafos y frases cortas. Puede cambiar el tipo de letra, el tamaño, el énfasis, el color, el resaltado, subíndice o superíndice, alineación, dirección, espaciado, sangrías y configuraciones de paginación. La configuración de página requiere una sección única y no una selección. |
| Texto de palabra fuera del cuerpo | Pregunte explícitamente sobre el encabezado, pie de página, notas al pie de página, notas al final o comentarios para incluir su texto plano referenciado. El Asistente puede reemplazar una frase única dentro de un párrafo cuando la formateación del origen es inequívoca. Se excluyen campos y historial de revisiones de estos cambios específicos. |
| Límites del asistente | Documentos protegidos, campos, revisiones, límites de formato ambiguos y cambios dentro de objetos complejos pueden impedir una escritura segura. Escritura verifica el paquete antes de guardar un cambio del asistente. Si la escritura segura falla, el original permanece en su lugar. Revise el texto propuesto o descárguelo en formato Markdown. |
| Gráficos | La escritura crea tipos de gráficos comunes con una hoja de cálculo incorporada. Reabre el panel de gráficos para editar las series, títulos, leyenda o colores. Los libros de trabajo externos y los gráficos importados complejos tienen soporte limitado para la edición. |
| Revisión y diseño | Archivados archivos DOCX y documentos con cambios trazados habilitados se abren para lectura con paginación y zoom cuando el renderizador los soporta. Para editarlos, cambia las restricciones en la aplicación de autorización si tienes permiso. |
| Recuperación | Si el editor no puede abrir de forma segura un paquete guardado, intenta nuevamente o descarga el DOCX y Markdown por separado. Cuando **Editar una copia del texto** esté disponible, crea un documento separado a partir del texto extraído. Los datos de diseño y revisión permanecen asociados al original. El JSON portátil incluye los paquetes guardados de Word. |
| Otros formatos | HTML, RTF, ODT, DOC y print/PDF aplican opciones de fuente y tamaño soportadas. Las fuentes y glyph disponibles afectan la renderización. Markdown y texto plano transportan texto sin fuentes ni diseño de página. Utilice DOCX para preservar gráficos editables, revisar anotaciones y diseños complejos. |

Elige **Guardar como → Word (.docx) → Guardar** y conserva el archivo original. Abre de nuevo la exportación en la aplicación receptora. Compara las interrupciones de página, encabezados y pies de página, orientación de sección, campos, cambios rastreados y etiquetas de gráficos con el origen. Verifica el diseño de impresión con las fuentes indicadas instaladas.

## Almacenamiento local y validación {#local-storage-and-validation}

**Guardar** guarda el borrador actual en este navegador. **Guardar como** crea un archivo separado. Para mover un documento de Word editable, exporte en formato DOCX. Para mantener el documento guardado junto con su paquete original cuando esté disponible, utilice JSON de documento único. Para conservar los puntos de control locales, utilice un [respaldo de escritura o perfil](../../../docs/writing.md#storage-and-exchange).

El [límite de sincronización](../../../docs/writing.md#github-sync) se aplica a la revisión codificada, incluidos los paquetes de Word y las imágenes incrustadas. El documento puede abrirse y guardarse localmente aunque la revisión supere 220,000 bytes en UTF-8. Si el editor indica que la revisión es solo local, guarda una copia exportada.

Los archivos Word deben tener un tamaño máximo de 24,000,000 bytes. Un paquete DOCX puede contener hasta 350 entradas y expandirse hasta 32,000,000 bytes. Los puntos de control y los backups de escritura o perfiles pueden incluir tanto el paquete original como el editado. Utilice exportaciones en formato JSON o DOCX de documento único cuando un espacio de trabajo grande alcance su límite de backup.

Escritura compara [árboles de EigenPal en formato OOXML](https://github.com/eigenpal/docx-editor) antes de la edición. Pueden diferir los listados de espacios de nombres y el orden de las propiedades de corrida entre aplicaciones. El editor verifica texto, formato y estructura, y copia partes del paquete no modificadas desde la fuente. La importación binaria de DOC utiliza [documents.js](https://github.com/ExaDev/documents.js).

Abrir y editar un archivo funciona localmente. Con el sincronización automática habilitado, las revisiones compatibles pueden subir después de guardar. Revise el texto seleccionado, los archivos adjuntos y el destino antes de enviar una solicitud a un asistente o herramienta externa.
