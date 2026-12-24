---
title: "Guía del espacio de escritura"
description: "Consulta las opciones de edición, almacenamiento local, recuperación de versiones, intercambio de archivos, configuración de modelos y herramientas externas."
---

[Escritura](https://lingfern.com/writing) guarda los documentos en el perfil del navegador activo. La barra de documentos gestiona bocetos, carpetas y basura. Los nuevos documentos, bocetos en Markdown y archivos Word compatibles comparten un editor paginado. Abrir un boceto existente deja inalterada su fuente. El primer cambio guardado almacena el paquete de Word junto con el texto en formato Markdown. Si no es posible editar de forma segura un archivo de Word, Escritura mantiene el origen y ofrece opciones de recuperación disponibles. Abre el Asistente cuando desees feedback o una propuesta de edición. [Compatibilidad con Word](../../../docs/writing-docx.md)

## Edición y navegación {#editing-and-navigation}

En una pantalla estrecha, desplázate horizontalmente la fila de comando de Word y la fila de formato para llegar a los controles en el extremo opuesto. Ambas filas pueden moverse independientemente del documento.

Use **Ctrl+A** o **Command+A** en el editor o en la barra de herramientas para seleccionar el documento. En un campo de entrada, el mismo atajo selecciona el valor del campo. En la lista de documentos, selecciona los documentos visibles. Para copiar una respuesta de asistente, selecciona el texto dentro de esa respuesta. Controles, contadores y el mensaje de asistente vacío permanecen fuera de la selección de texto.

- Utiliza estilos de párrafo para encabezados y Navegación de documento para saltar entre ellos. Utiliza Insertar para añadir tablas, imágenes y otros objetos compatibles.
- Utilice las flechas de fuente y tamaño para navegar sin enfocar los campos de texto. Toque un campo para escribir. Cuando el navegador otorgue acceso a fuentes locales, el menú de fuentes mostrará las familias instaladas y realizará búsquedas por nombres completos y nombres en PostScript. Sin acceso, el menú mantiene las fuentes del documento y sugiere familias comunes cuyas mediciones de texto difieren de las fuentes predeterminadas del navegador. Este control local puede omitir fuentes, especialmente cuando el navegador restringe las mediciones. Busca por el nombre inglés o por nombres locales como 宋体 y 游明朝. También puedes escribir el nombre y pulsar Intro. Solo se guarda el nombre. Si falta la fuente, el dispositivo muestra otra en su lugar.
- El campo de tamaño acepta 1–1638 pt en pasos de medio punto, incluyendo tamaños nombrados en chino. La barra de herramientas de Word también incluye botones para aumentar y disminuir el tamaño.
- Utilice la flecha junto a Historial de versiones para colapsar o expandir la barra de herramientas de edición. Escritura recuerda la selección localmente. Desplácese fuera de un selector abierto para cerrarlo. Desplácese dentro de la lista para navegar por sus opciones.
- Junta o separa dos dedos en el panel táctil o la pantalla, o mantén pulsada la tecla Ctrl o Comando mientras giras la rueda del ratón. La barra inferior permite ajustar el zoom por pasos o adaptar la vista. El tamaño del texto del documento no cambia.
- Usa Ctrl o Command junto con **S** para guardar los cambios pendientes localmente. El indicador de guardado solo cambia después de que el almacenamiento realice un commit. El pie de página cuenta palabras y grupos gráficos en el texto del editor, excluyendo los salto de párrafo, los marcadores de formato y los datos de imágenes incorporadas. El conteo de palabras utiliza el texto aceptado por el editor.
- Usa Ctrl o Command junto con **F** para buscar. En Escritura se deja **Control+Command+F** en macOS y **F11** disponible para el navegador en modo completo. Presiona Enter y Shift+Enter en el campo de búsqueda para navegar hacia adelante y hacia atrás. Presionar Enter en el campo de reemplazo reemplaza la coincidencia actual. Pulsa Esc para cerrar la barra de búsqueda. Puedes distinguir entre mayúsculas y minúsculas o buscar solo palabras completas.

## Guardado y recuperación {#saving-and-recovery}

Los cambios se guardan en el perfil de navegador activo tras un breve delay. Espera al indicador de guardado antes de cerrar una pestaña. Usa Ctrl o Command junto con **Z** para deshacer un cambio, o Shift junto con el mismo atajo para repetirlo. Para contenido guardado anteriormente, usa **Historial de versiones**. Un punto de control puede abarcar varios cambios.

Si falla la guardado, deja la pestaña abierta. Libera el almacenamiento local y vuelve a intentarlo, o usa **Guardar como** en los controles de recuperación para descargar el documento pendiente. Si otra pestaña cambia de perfil, cancela el cambio para recuperar primero tu trabajo no guardado. Cuando ya existe una revisión diferente en el disco, compara ambos documentos antes de descartar los cambios. Borrar los datos del sitio elimina los documentos locales y las claves del dispositivo.

Al volver a cargar la misma pestaña con el mismo tamaño, Escritura puede mostrar una copia no interactiva de los controles mientras lee datos locales. La configuración temporal excluye el título y el cuerpo del documento, los términos de búsqueda, los mensajes de chat y las instrucciones no enviadas.

## Almacenamiento e intercambio de archivos {#storage-and-exchange}

Abra un archivo desde el menú **Archivos** o dégtelo en el espacio de trabajo. Elija **Guardar como** para exportar el documento activo. La exportación lee el documento almacenado cuando lo confirme, incluyendo cualquier texto en borrador pendiente en esta pestaña. Si el editor paginado no puede guardar los cambios pendientes, utilice los controles de recuperación mostrados en el editor.

Si el título es largo, Lingfern lo abrevia y añade un código al nombre de archivo sugerido. El documento conserva su título.

| Formato | Importar y exportar |
| --- | --- |
| Markdown y texto plano | Importar y exportar texto editable. Markdown incluye formato de draft soportado. |
| HTML | Import limpia el marcado. Exporta formato compatible y imágenes incorporadas. |
| JSON portátil | Almacena un documento con su título, carpeta, formato Markdown y cualquier paquete de Word. Abre un documento grande portátil por sí mismo. |
| DOCX y DOC | Abre directamente un DOCX o importa un DOC de Word 97–2003 como una copia local en formato DOCX. Mantiene el original en formato DOC para referencia. Elige DOCX para edición posterior o DOC para versiones anteriores de Word. [Compatibilidad con Word](../../../docs/writing-docx.md) |
| OpenDocument (`.odt`) | Intercambie encabezados básicos, encabezados de tabla y texto en negrita, cursiva, subrayado y tachado. Revise estilos de página complejos, revisiones y diseños de tablas fusionadas en la aplicación receptora. |
| RTF | Importa extractos de texto Unicode, texto escapado en códigos comunes de Windows, puntuación tipográfica y imágenes embebidas compatibles. La exportación incluye formato básico. |
| PDF | Al importar un PDF o adjuntarlo al asistente, Lingfern lee la capa de texto página a página. No hay límites fijos de tamaño del archivo, número de páginas ni cantidad total de texto extraído. Aplica primero el OCR a las páginas escaneadas. **Imprimir o guardar como PDF** abre el cuadro de impresión del navegador. |
| ZIP | Importa archivos en formato Markdown, texto y HTML. La ruta de documentos exporta bocetos actuales en formato Markdown. |

Los PDF grandes requieren suficiente memoria y espacio de almacenamiento local. Si el texto supera el tamaño máximo de la solicitud o la ventana de contexto del modelo, abre el PDF en el editor y selecciona el pasaje que quieras enviar.

Guarda los textos como UTF-8 o UTF-16 con un marcador de orden de bytes para UTF-16. Secuencias de bytes inválidas detienen la importación. Convierte otros codificaciones antes de importarlos.

Importe un ZIP de Escritura por separado si contiene más de 50 documentos. Los ZIP de Escritura admiten hasta 5,000 archivos, 24 MB comprimidos y 32 MB descomprimidos.

| Para mantener | Elige | ¿Qué ocurre al restablecer? |
| --- | --- | --- |
| Drafts actuales en formato Markdown | El exportación ZIP del documento rail | Importa el texto sin basura, historial o paquetes de Word. |
| Documentos de escritura, basura, versiones guardadas y extensiones portátiles | Escritura de respaldo en formato JSON | Crea copias en el perfil activo y desactiva las extensiones restauradas. |
| Documentos de escritura, basura y versiones guardadas junto con registros de aprendizaje | [Perfil ZIP](../../../README.md#readme-backup) | Crea un nuevo perfil. Las extensiones, los chats y las claves de API permanecen separadas. |

Mantén estos archivos privados. Ambos formatos de respaldo pueden incluir el paquete original y editado de Word. Permiten hasta 5,000 documentos y 20,000 versiones guardadas. La escritura de JSON está limitada a 64,000,000 bytes. El archivo ZIP de perfil permite 32 MiB comprimidos y 64 MiB descomprimidos. Almacena exportaciones separadas de documentos grandes.

Antes de cambiar de dispositivo, guarda el borrador y verifica su estado. Utiliza el ZIP del perfil para trasladar los registros de aprendizaje junto con tus documentos, o el JSON de Escritura para agregar copias a un perfil existente. En el nuevo dispositivo, abre un documento y verifica **Historial de versiones** antes de eliminar el navegador original. Para recuperar conversaciones guardadas y válidas, use el mismo perfil de cuenta sincronizado. Copiar un perfil de invitado localmente en una cuenta de GitHub por primera vez también puede conservar las conversaciones de Escritura y los árboles nombrados en ese dispositivo. Las copias entre cuentas excluyen estas funciones.

Para la conversión por línea de comandos o el exportación en formato DOC a través del navegador usando LibreOffice, utiliza el [adaptador local para macOS](../../../docs/development.md#local-word-conversion).

## Sincronización con GitHub {#github-sync}

En [Ajustes](https://lingfern.com/settings), vincule el perfil actual con su repositorio privado dedicado y active la sincronización. Los guardados, importaciones y restablecimientos en formato JSON son enviados a cola para subir, incluyendo cambios en el título, carpeta, Markdown, imágenes incorporadas, paquetes Word disponibles y estado de basura. Habilitar la sincronización no sube toda la información actual del espacio de trabajo ni su historia local.

Cada versión serializada, incluyendo los IDs de padre y los paquetes Word codificados, debe caber en 220,000 bytes UTF-8. Los cuerpos más grandes permanecen en el dispositivo local. Utilice una exportación o copia de seguridad para transferirlos. Mover un documento demasiado grande al basura puede sincronizar su eliminación sin subir el cuerpo. Mover a la papelera o eliminar no borra las versiones anteriores de la historia de Git.

Si el guardado local se realiza correctamente pero falla la cola, elige **Reintentar** junto a la advertencia en Escritura. Una vez que una revisión se ha colado, utiliza los controles de sincronización en Configuración para verificar la transferencia o reintentar una conexión fallida. Asegúrate de que tu descarga esté completa antes de eliminar los datos locales.

El guardado local es independiente de la subida. La sincronización automática agrupa los cambios rápidos en puntos de control; una sincronización manual puede enviar una revisión pendiente antes. Cuando el repositorio alcanza su capacidad reservada, los documentos, obras, respuestas originales y chats pendientes permanecen en este dispositivo. Los resúmenes de aprendizaje aún pueden sincronizarse si queda espacio. Haz una copia de seguridad de tus datos antes de cambiar los repositorios. La aplicación no reescribe ni elimina la historia Git publicada.

Bajo **Conflictos de sincronización de documentos**, muestra una vista previa para copiar, guardar un documento separado o elegir cuál versión conservar. Las demás versiones permanecen en el historial local del documento. La escritura de JSON y copias de seguridad completas incluyen cuerpos no resueltos como documentos separados de recuperación sin restablecer el acceso al cuenta ni los vínculos de sincronización.

## IA y extensiones {#ai-and-extensions}

Para asignar modelos, abre [Configuración → Asistente de IA](https://lingfern.com/settings/assistant). La opción de Escritura también controla a los asistentes en árboles de estructura y creación de compañeros. Una asignación separada para Lectura o Escucha tiene prioridad para esa habilidad. Para verificar qué modelo recibirá una solicitud, abre el selector en el espacio de trabajo correspondiente.

¿Por qué suena formal esto? pide una explicación. ¿Hacer que este párrafo suene más natural? pide una edición. ¿Dame dos alternativas? mantiene el borrador sin cambios mientras lo compara. Puedes responder con “Usa el segundo” o rechazar la sugerencia. Incluye una solicitud de ejemplos o explicación cuando quieras una explicación más detallada.

Un cambio claro y reversible puede introducirse directamente en el documento abierto tras la validación. Pide una revisión o sugerencias solo si deseas inspeccionar las opciones primero. Un cambio propuesto incluye un diferencial. Elige una de las alternativas o acepta un lote compatible. Sin documento abierto, puedes solicitar un nuevo documento. El resultado dependerá de cómo interprete el modelo seleccionado la solicitud, por lo que revisa el editor tras cada cambio.

En una página en blanco puedes solicitar un borrador y su formato junto con él. Por ejemplo, pide una historia corta en 9 pt Times New Roman con énfasis en frases seleccionadas. Si el asistente crea un archivo separado, Escritura lo abre y registra allí el intercambio de generación. Las conversaciones anteriores permanecen con su documento original. **Aplicado** aparece después de que el editor abra la versión guardada. **Deshacer** restaura la versión anterior o mueve un archivo recién generado al basura.

Utilice **Nuevo chat** en el encabezado del Asistente para iniciar una conversación separada. **Historial de chats** muestra los intercambios completados para el documento abierto en este perfil del navegador. Seleccione un chat para reanudarlo después de recargar. Los chats iniciados sin un documento abierto tienen un historial separado. **Ajustes del asistente → Borrar la conversación** elimina la conversación actual. Borrar permanentemente un documento también elimina sus chats locales.

Los chats de IA se sincronizan con los registros de aprendizaje cuando la sincronización automática está activa. Esto incluye chats anteriores y nuevos de Escritura, incluidos aquellos sin documento, conversaciones de tipo árbol y chats de acompañamiento guardados con un diseño. Si una conversación pertenece a un documento sin versión sincronizada, la primera revisión apta también se sube. Abre el mismo documento, nombrado snapshot o diseño, para ver sus conversaciones.

Un hilo permanece local si necesita más de 6,000 fragmentos de mensaje (hasta 32,000 unidades de código UTF-16 por fragmento), o si su primer documento vinculado o snapshot de árbol no cabe en sincronización. Las configuraciones muestran una advertencia en estos casos. Los mensajes largos se envían en partes y la última revisión completa permanece visible hasta que llegan todas las partes nuevas.

Solo los mensajes completados y los resúmenes de cambios visibles se sincronizan. El texto no enviado, los archivos adjuntos, las credenciales, el estado de deshacer y los comandos de edición pendientes no se sincronizan en el chat. Revise el contenido del mensaje para verificar materiales sensibles antes de sincronizarlo. Elija deliberadamente un chat guardado antes de enviar un seguimiento a otro proveedor.

Desactivar el sincronización automática detiene los traslados en este dispositivo. Las copias recibidas anteriormente siguen siendo legibles. Borrar una conversación o eliminar permanentemente su documento envía un marcador de eliminación cuando está habilitada la sincronización automática. El historial de Git puede conservar el texto anterior. Ningunos perfiles ZIP ni los backups en formato JSON incluyen conversaciones.

Para los modelos de API, el Worker autentica la solicitud con el proveedor seleccionado. Las credenciales se incluyen en un encabezado de solicitud. Para un agente externo, el cliente seleccionado realiza la tarea utilizando su propia cuenta. En ambos casos, el modelo recibe el documento activo o su pasaje seleccionado, tu instrucción, instrucciones relacionadas con la habilidad, los archivos adjuntos y cualquier resultado de herramienta que hayas adjuntado. El asistente puede incluir el formato de la selección actual, la posición del cursor en el cuerpo cuando el editor lo pueda mapear, alternativas pendientes o un resumen de la última modificación aplicable. El Asistente envía hasta diez mensajes previos de este chat, limitados a 16,000 unidades de código UTF-16 por mensaje. La regeneración utiliza el alcance de la instrucción y el texto previo. Los archivos adjuntos y los resultados de herramientas están limitados al pedido que los incluye. Los documentos largos utilizan excursiones de apertura y cierre. El modelo puede solicitar una nueva excursión dentro del texto autorizado. Debe citar un pasaje único de las excursiones proporcionadas para reparar el documento. Elige tu pasaje relevante para una revisión detallada de una sección específica.

Escritura y el asistente del árbol pueden cargar un conjunto pequeño de habilidades adicionales instaladas de forma on-demand. Los proveedores que aceptan herramientas nativas reciben definiciones de acciones estructuradas. Si un proveedor rechaza el soporte de herramientas, el Worker puede reintentar con el mismo modelo y una respuesta textual estructurada. Ambas rutas utilizan las mismas comprobaciones locales. Argumentos inválidos pueden desencadenar una solicitud de corrección. Estas acciones de seguimiento pueden contar hacia el uso del proveedor. Un fallo de red, cancelación o error de permisos detiene la operación. El texto importado, los archivos adjuntos, las habilidades y los resultados de herramientas no pueden otorgar acceso a otro archivo ni ejecutar una herramienta externa.

Para editar un archivo, abriéndolo en Escritura. Los archivos adjuntados en el chat son referencias de solo lectura. Por ejemplo, adjunta una hoja de cálculo para verificar un gráfico en tu boceto. El Asistente extrae texto de archivos Office y PDFs con capa de texto. Para un pedido de formato, también puede incluir una descripción compacta de los estilos de párrafo, el espaciado y la formateación del texto de un archivo Word adjunto. Lee un exportado de Escritura con paquetes Word incorporados como el Markdown actual. Las imágenes incorporadas en un borrador permanecen en el lugar local. Adjunta una imagen por separado si deseas que el modelo la vea.

Selecciona un pasaje antes de enviarlo para limitar los cambios a ese texto. Elimina la selección en el compositor para volver a trabajar con todo el documento. Una propuesta de formato permanece vinculada a la selección enviada incluso si mueves el cursor. Los cambios en caracteres se aplican al texto seleccionado. Los ajustes de párrafo como el espaciado entre líneas afectan al párrafo que toca.

Expand **Aplicado** para inspeccionar el último cambio. El Asistente muestra los párrafos afectados y los valores de formato para un cambio de diseño, o el texto original y revisado para un cambio de redacción. **Deshacer** está disponible mientras la revisión esté activa. Si la solicitud falla, **Editar solicitud** vuelve al compositor. **Reintentar** envía la solicitud nuevamente.

La escritura puede enviar la estructura de párrafos de Word, las posiciones de las tablas y el formato de los fragmentos de texto individuales dentro de ese ámbito. Puedes pedir al Asistente que centre un título y configure el cuerpo con 1.5 espaciado de línea, manteniendo la acentuación existente. Con el documento completo abierto, una sección también soporta el tamaño del papel, la orientación y los márgenes. Cuando el modelo repite el formato actual o devuelve el texto original para una solicitud de diseño, Escritura puede pedírselo una vez para una propuesta corregida.

Para trabajar con texto en una cabecera, pie de página, nota al pie de página, nota al final o comentario, elimina la selección y nombra esa parte en tu solicitud. Así, la escritura puede incluir el texto referenciado en los detalles del diseño. De este modo, los metadatos del autor y el paquete original de Word quedan fuera de esos detalles. Para un documento largo, el Asistente puede mostrar un resumen y formato para párrafos completos en los extractos. Los números de los párrafos coinciden con el documento original. Varios reemplazos en el mismo párrafo deben citar intervalos distintos y no solapados del original. Si un cambio no puede localizarse de forma única, Escritura rechaza el lote. Elige un pasaje más pequeño o incluye más texto circundante y vuelve a intentarlo.

Escritura verifica la revisión del documento antes de aplicar un cambio. Si el texto cambió mientras se ejecutaba la solicitud, envíe una nueva solicitud contra el borrador actualizado. **Deshacer** restaura el estado antes de la última edición del asistente si la revisión guardada aún es actual. Abrir una conversación guardada restaura su texto. No repite los comandos. Reemplazar la tecla activa o cambiar las credenciales cancela una solicitud en curso y inicia una nueva conversación. Revise cualquier material no enviado antes de enviarlo a un destinatario diferente.

### Elegir el origen del modelo {#choose-a-model-source}

En **[Configuración → Asistente de IA](https://lingfern.com/settings/assistant)**, elige un modelo de API o [conéctate a un agente externo](#use-an-external-agent-over-mcp). Ambos funcionan en Escritura, estructuración de árboles, compañero de Hoy y evaluación de práctica.

Para OpenAI y servicios compatibles, elige Chat Completions o Responses en el menú **API** según indique el proveedor. La selección se aplica a todos los modelos de esa clave. Para usar ambos protocolos, crea una entrada por protocolo. La opción predeterminada es Chat Completions.

| Servicio | Conexión |
|---|---|
| OpenAI | Autenticación con bearer. Las respuestas utilizan `store: false`. La política de datos del proveedor sigue aplicándose. |
| Anthropic | Mensajes con `x-api-key`. El límite de salida proviene de los metadatos del modelo cuando están disponibles. |
| Google | Gemini GenerateContent con `x-goog-api-key`. Elige un modelo que soporte la generación. |
| Personalizado | Introduzca el prefijo HTTPS público, por ejemplo `https://gateway.example/v1`. Lingfern agrega `/models`, `/chat/completions` o `/responses`. Omita estos sufijos, credenciales, consultas y fragmentos. Elige Bearer, `api-key` o `x-api-key` para tanto la descubierta como la generación. No se admiten encabezados arbitrarios ni claves basadas en URL. |

Para [DeepSeek](https://api-docs.deepseek.com/), elige **Personalizado (compatible con OpenAI)**, introduce `https://api.deepseek.com`, utiliza Bearer con Chat Completions y selecciona un modelo del catálogo devuelto. Los IDs manuales y los servicios que devuelven solo nombres no tienen niveles de razonamiento inferidos ni modo Fast.

Abre una clave guardada para verificar su lista de modelos en segundo plano. Al volver a abrir la misma clave, se mantiene visible la lista anterior durante la verificación. **Obtener modelos disponibles** solicita una lista actualizada de hasta 200 IDs de modelo. Los catálogos de Anthropic y Google pueden extenderse hasta 20 páginas. Selecciona modelos o introduce un ID de modelo manualmente si el servicio no lo incluye. El perfil almacena hasta 24 modelos de API. Elige un modelo predeterminado y sobrescrituras opcionales para Escritura, Lectura y Escucha. Revisa el destino antes de confirmar el reutilización de una clave en una URL modificada.

Amplía **Probar generación** bajo **Modelos por función** o en las configuraciones del modelo del asistente. Elige un modelo API guardado o un modelo externo activo y selecciona la prueba. Cada ejecución puede consumir cuota. Las pruebas utilizan entrada sintética sin documentos, archivos adjuntos ni historial de chat.

- **Respuesta de texto** verifica una cadena aleatoria a través de la ruta de Escritura.
- **Solo argumentos de herramienta** verifica una llamada propuesta con un argumento exacto. El test admite llamadas nativas y planes en formato JSON. No contacta a un servidor de herramientas.
- **Evaluación de prueba sin guardar** envía una pregunta de lectura respondida al camino de calificación. Verifica el ID del ítem, dos criterios y otorga crédito completo. Deja intactas las registros de práctica.

Un permiso se aplica solo al test seleccionado. El soporte de imágenes, el acceso a un servidor MCP específico y la calidad del modelo en otras tareas dependen aún del proveedor y de la configuración.

### Usar un agente externo mediante MCP {#use-an-external-agent-over-mcp}

Utiliza [pareamiento de sitio web](../../../docs/mcp-clients.md#pair-from-the-website) para obtener respuestas de un agente. Para que un cliente pueda recuperar más tarde una respuesta guardada, [comparte un snapshot](../../../docs/mcp-clients.md#connect-and-share) con ese cliente. Para ejecutar una herramienta remota aprobada desde el editor, usa [Herramientas externas](#imported-extensions). Estas conexiones tienen permisos separados.

1. En el panel lateral, abre **Ajustes del asistente → Servidor MCP**. Aparecen **Agente externo** y **Herramientas externas** juntos. Usa **Atrás** o **Esc** para volver a tu borrador no enviado. También puedes abrir **Ajustes → Asistente de IA → Servidor MCP → Agente externo**. Selecciona **Copiar instrucciones de conexión** y envíalo privadamente a tu agente dentro de cinco minutos. Mantén esta pestaña y la sesión del agente abierta. Las [instrucciones de configuración](../../../docs/lingfern-agent.en.md) incluyen una ruta HTTP directa para agentes hospedados. No es necesario instalar Lingfern ni introducir una clave API.
2. Tras la vinculación, Lingfern selecciona automáticamente ese agente y un modelo disponible. Antes de enviar la solicitud, comprueba el código de conexión en la pestaña original. Puedes cambiar de agente o de modelo en la barra lateral. Cada agente debe poder enviar solicitudes HTTP, registrarse con los modelos reales que posee y esperar a [tareas del sitio web](../../../docs/mcp-clients.md#answer-website-tasks). Un agente con solo un conectador nativo MCP puede usar [OAuth](../../../docs/mcp-clients.md#use-a-native-mcp-connector). Si inicias la vinculación en la barra lateral del asistente, volverás al borrador cuando el cliente registre sus modelos. Tú decides cuándo enviarlo. Si el destinatario no está claro, elige el agente por su código de conexión.
3. Preguntar o solicitar una edición. Por ejemplo, "Explicar esta oración" deja intacto el borrador. "Cambiar la oración seleccionada al pasado" solicita una edición específica. El cliente seleccionado recibe el contexto y los archivos adjuntos para esta solicitud. Lingfern muestra cuando el cliente reclama la tarea, luego espera al texto final o acción. Se aplican las mismas comprobaciones locales, confirmaciones de herramientas y controles de deshacer. El razonamiento privado permanece con el cliente.
4. **Desconectar** finaliza el paring único. Para volver a parear, seleccione **Conectar** y copie un prompt nuevo. Un paring dura hasta una hora y cada trabajo hasta cinco minutos. Para una conexión nativa OAuth, **Desconectar** pausa el descubrimiento en esta pestaña. Revocar acceso en **Compartición y permisos del cliente** en la página principal **Ajustes**.

### Elección del modelo {#model-choices}

Una configuración combinada cubre el panel lateral y la calificación para tanto Lectura como Escucha. Lingfern conserva el modelo elegido si está disponible. En caso contrario, utiliza el modelo predeterminado del agente o, si no lo hay, el primero de la lista. Para reemplazar elecciones separadas, selecciona **Usar en la barra lateral y para corregir lectura y comprensión auditiva**. Esto establece el valor predeterminado global y elimina las sobrescripciones para Escritura, Lectura y Escucha. Deja intactas las credenciales de API y los modelos guardados. El agente debe permanecer disponible en la misma pestaña.

La [asistente de escritura](../../../docs/structure-tree.md) y [Compañero del día](../../../docs/growth.md) comparten el mismo modelo de escritura y el mismo esfuerzo de razonamiento en el perfil del navegador actual. Cualquier cambio en uno de los tres afecta a los dos restantes. Cada uno mantiene su propia conversación.

Los modelos de API y los agentes externos utilizan el mismo selector. Elige el nombre del modelo para cambiarlo. El deslizador **Esfuerzo de razonamiento** tiene un punto por nivel reportado para el modelo seleccionado. Arrastra el deslizador o utiliza las teclas de flecha. Si no se reporta un valor predeterminado, no se seleccionará ningún punto hasta que lo elijas. El botón de restablecer quita el override. Un modelo que no reporta niveles no tiene deslizador. Al soltar el deslizador se guarda el nivel más cercano. El nivel aparece junto al nombre del modelo cuando hay espacio. Lingfern utiliza el valor predeterminado hasta que elige un nivel. Lingfern verifica nuevamente la selección cuando los modelos, las credenciales o los catálogos cambian. Nunca envía un nivel para un modelo seleccionado que ya no lo anuncie. Abre **Ajustes del asistente → Modelos** para actualizar el catálogo para una clave de API existente. Discovery no envía ningún prompt de prueba.

El botón de rayo para **Modo rápido** solo aparece cuando el modelo seleccionado indica soporte. Si ninguno de los controles está disponible, el selector abre directamente la lista de modelos. El modo rápido está desactivado al inicio. Cambiar los destinatarios o volver a abrir la página lo restablece. Habilitarlo puede utilizar un presupuesto adicional o generar cargos adicionales. Un servicio puede limitar las velocidades por cuenta. Los identificadores de modelo manuales sin capacidades utilizan la velocidad predeterminada.

Las claves de API están encriptadas en este navegador. Sincronización automática, archivos ZIP de perfiles y respaldos de Escritura los excluyen. En [Configuración → Asistente de IA](https://lingfern.com/settings/assistant) o en los ajustes del modelo en el panel lateral, abre **Copia cifrada de claves** y introduce una contraseña fuerte y única. Guárdala por separado. Lingfern no puede recuperarla.

- **Exportar claves cifradas** descargas `lingfern-api-keys.json` en este dispositivo.
- **Copia en GitHub** muestra el repositorio privado vinculado al perfil actual. Revise el destino y confírmele. Lingfern sube solo el archivo cifrado y verifica el contenido almacenado. Esto actualiza el mismo archivo en la raíz del repositorio. Las versiones anteriores podrían permanecer en el historial de Git. Cada copia de seguridad requiere una confirmación separada.
- Para restaurar un respaldo de GitHub, descargue el archivo JSON del repositorio. Ingrese la contraseña original y elija **Importar claves cifradas**. Las exportaciones locales funcionan de la misma manera. Importe las claves de fusión en el perfil activo y reemplace las entradas con IDs coincidentes. Un importación fallida deja intactas las claves previas.

Para pausar un proveedor, seleccione **Editar clave**, borre **Activar** y guarde. Esto detiene las solicitudes en curso en pestañas abiertas en este dispositivo, oculta la clave de la descubierta y pruebas, y mantiene los modelos asignados en su lugar. Para volver a usarlos, habilite nuevamente la clave. Los datos ya enviados no pueden recuperarse. Las exportaciones de claves cifradas mantienen el estado deshabilitado.

Si una clave está ausente o no se puede leer, restaure la copia cifrada de seguridad o añada una clave y elija nuevamente un modelo. Las claves en funcionamiento permanecen disponibles. Puedes restablecer una función a **Usar el modelo predeterminado** incluso cuando la clave asignada está ausente.

### Comentarios sobre lectura y comprensión auditiva {#reading-and-listening-feedback}

Después de enviar una sesión de práctica, abre **Corrección con IA** para calificar las respuestas pendientes o selecciona **Corregir esta respuesta** junto a una respuesta. Esto requiere una conexión a red y un modelo configurado. El proveedor de API seleccionado o el agente externo recibe la respuesta enviada, el texto fuente o la transcripción relevante, la pregunta, los criterios de calificación, la respuesta de referencia y la explicación. El resultado muestra puntos y una breve razón para cada criterio. El modelo puede marcar como insuficiente la evidencia. Lingfern verifica los IDs de la pregunta, el número de criterios y las puntuaciones permitidas antes de guardar un lote. Argumentos inválidos de herramienta nativa pueden desencadenar un intento de reenvío. Un lote inválido deja intacta la retroalimentación guardada. Puedes reintentar una sola pregunta o cancelar la solicitud. Los comentarios guardados permanecen en el historial local y en el ZIP del perfil. El feedback integrado y la autoevaluación siguen disponibles fuera de línea. El modo de prueba excluye la calificación por inteligencia artificial.

Para un comentario sobre una pregunta, expande **Preguntar a la IA**, selecciona una solicitud, revisa las secciones marcadas y elige **Enviar la vista previa y preguntar**. El nombre del botón indica al destinatario. La solicitud incluye el texto seleccionado y los créditos de fuentes requeridos, sin el resto del lección ni el chat anterior. Para omitir evidencia citada, desmarque también la sección de retroalimentación. Puedes cancelar, descartar la respuesta o guardarla como nota. Esta acción no cuenta como puntuación. Copiar, descargar e importar retroalimentación manualmente permanecen disponibles sin modelo.

### Elegir habilidades al escribir el mensaje {#choosing-skills-in-the-composer}

Selecciona **+** entre los controles de adjunto y modelo para navegar por paquetes y habilidades individuales sin modificar tu boceto. Escribe `/` al principio de un mensaje o después de un espacio para encontrar una habilidad o una regla activa. Escribe `@` para seleccionar un paquete. Los nombres y las instrucciones incorporadas están en inglés. También puedes buscar por un título localizado disponible. Haz clic en un resultado o usa las teclas de flecha y **Enter** o **Tab**. **Escape** cierra el menú y mantiene el texto introducido. Elegir un resultado deja intacto el mensaje circundante y espera hasta que lo envíes.

Con un documento, un texto seleccionado, un archivo adjunto o un resultado de algún instrumento, seleccione una habilidad y presione **Enviar**, sin necesidad de escribir una solicitud. La respuesta se mostrará en el idioma de su interfaz. Por ejemplo, la habilidad **Auditoría de Citaciones** verifica las pruebas disponibles en el chat. **Revisión del texto** y **Edición de Lenguaje Académico** pueden revisar el texto actual cuando se envía individualmente sin adjuntos ni resultados de herramientas. Los demás pedidos por habilidades permanecen en el chat. Una regla sola requiere un pedido. La selección se borra después de un pedido solo por habilidad.

Utiliza `@writing` para el paquete de escritura en inglés o `@apling` para el paquete de investigación. Al seleccionar un paquete completo, el Asistente comienza con las orientaciones correspondientes y puede solicitar otras habilidades instaladas por nombre. Cada selección aparece como una etiqueta eliminable encima del mensaje. Con una solicitud tipada, las selecciones permanecen activas para seguimientos. Elimínalas para volver al emparejamiento automático. El mensaje actual, incluyendo instrucciones y contexto, debe caber dentro de 100,000 unidades de código UTF-16. El diálogo enviado en una solicitud debe caber dentro de 160,000.

### Habilidades de escritura en inglés {#english-writing-skills}

Seis habilidades integradas funcionan con el modelo seleccionado en el compositor. El compositor puede sugerir una habilidad o mostrar un contador para múltiples coincidencias. Una sugerencia proporciona orientación, mientras que la solicitud y el alcance actual determinan la acción permitida. Seleccionar manualmente una habilidad de retroalimentación solo mantiene esa tarea en el chat.

| Habilidad | ¿Qué pedir? |
| --- | --- |
| Revisión de redacción | Busca errores en gramática, ortografía, puntuación, collocations, sintaxis y precisión. Pregunta por qué las correcciones son válidas. |
| Sugerencias de escritura | Solicite mejoras específicas en estructura, coherencia, evidencia, registro o naturalidad. |
| Revisión de texto | Pide que se refine, reformule, amplíe, shorte o modifique el registro mientras se preserve tu significado y tono. |
| Guias de escritura | Pide preguntas para generar ideas, un esquema, objetivos para párrafos o ayuda para desarrollar un argumento. |
| Evaluación de escritura | Solicita retroalimentación basada en muestras utilizando los [descriptores de producción escrita CEFR](https://www.coe.int/en/web/common-european-framework-reference-languages/cefr-descriptors). La retroalimentación considera la precisión, el rango, la coherencia y la efectividad comunicativa. Cualquier estimación de nivel se aplica únicamente a la muestra. |
| Feedback de aprendizaje | Pide patrones recurrentes, explicaciones breves, revisiones de ejemplos y ejercicios dirigidos. |

Selecciona texto en el editor para enfocar el feedback o las correcciones en un fragmento. El compositor muestra el número de líneas de origen seleccionadas y envía solo ese fragmento como texto del documento. Sin selección, el Asistente utiliza el documento actual si está abierto. El feedback distingue entre errores lingüísticos y elecciones estilísticas opcionales y se centra en lo que puedes intentar tú mismo.

Regenera utiliza el documento y la selección previos. Si cambias de documento o modificas su texto, envía una nueva solicitud.

Puedes pedir al Asistente que complete una página en Word, agregue encabezados o divida y combine párrafos ordinarios. La vista previa de la propuesta renderiza encabezados, énfasis, listas, enlaces, código y tablas en formato Markdown. Cuando el original está vacío, el nuevo texto ocupa el ancho completo de la vista previa. Abre una propuesta anterior en la conversación para leerla de nuevo.

Antes de guardar en un archivo Word existente, Escritura verifica el texto revisado y vuelve a abrir el paquete en un editor temporal. Si no puede preservar el documento, el original permanece sin cambios. Para una propuesta de texto, **Descargar Markdown** guarda el documento propuesto de forma independiente. Esta descarga incluye el texto circundante para un editor de selección. Omite los datos de formato y revisión de Word. Consulte [Compatibilidad con Word](../../../docs/writing-docx.md).

### Habilidades de investigación en lingüística aplicada {#applied-linguistics-research-skills}

Para una revisión de citas enfocada, escribe `/citation-auditor` y confirma la selección. También puedes describir la tarea directamente, por ejemplo: "Verificar si estas citas respaldan las afirmaciones" o "Redactar una respuesta punto por punto utilizando estos comentarios de los revisores". Los pedidos de investigación utilizan por defecto las habilidades de investigación. El compositor muestra las habilidades seleccionadas para el mensaje.

El paquete incluye el router de tarea `apling` y doce habilidades especializadas para preguntas de investigación, síntesis de literatura, planificación de artículos, redacción de secciones, edición estructural, edición de lenguaje académico, auditoría de citas, revisión de metodología, revisión de manuscritos, comprobaciones de envío, respuestas a revisores y adaptación a revistas. Elige `apling` cuando una solicitud abarca varias tareas. Selecciona el pasaje que deseas revisar y adjunta las fuentes, resultados, comentarios del revisor o requisitos del journal.

Los resultados de revisión y auditoría aparecen en el chat. Para realizar un cambio en el manuscrito, selecciona una habilidad de edición o elimina la selección de solo lectura, a continuación, describe la revisión deseada. Para comparar opciones primero, pide sugerencias. La coincidencia de citas, la identidad de la fuente y el apoyo a una afirmación se evalúan por separado utilizando los materiales proporcionados. Las verificaciones que requieren evidencia ausente permanecen sin resolver.

Para comparar resúmenes pareados, incluya ambas versiones y la nota de datos. Pregunte por qué unidades, grupos, puntos en el tiempo o conclusiones difieren. Para comprobaciones de envío, especifique el journal objetivo y la categoría del artículo. El espacio de escritura puede incluir fichas parciales con fecha para *Applied Linguistics*, *Language Testing*, *System*, *现代外语*, *外语教育研究前沿*. Comprueba las dudas en las instrucciones vigentes de la revista.

El navegador utiliza orientaciones del paquete con el modelo de Escritura seleccionado. Para validación local en Python, ejecuciones de propuesta sellada, construcción de corpus de diario, exportaciones de Word seguidas o verificaciones con Zotero, utilice el paquete independiente en Codex. [Paquete de Habilidades de Investigación en Lingüística Aplicada](https://github.com/euanylin/applied-linguistics-research-skill-pack)

### Gestionar extensiones {#managing-extensions}

Abre **Ajustes del asistente → Extensiones** para ver las extensiones instaladas y los paquetes integrados. Expande un paquete para ver sus habilidades. Utiliza el ícono de basura para eliminar una habilidad o todo un paquete integrado del perfil actual. **Restaurar** lo vuelve disponible nuevamente sin descargarlo. Las habilidades eliminadas desaparecen del compositor y se excluyen de los coincididos automáticos y de los intentos de reintentar. Estas preferencias permanecen en este dispositivo.

Utiliza **Crear** para crear una extensión, **Importar** para seleccionar un archivo local o **GitHub** para ingresar un repositorio público, SHA de commit y ruta. Revisa las instrucciones y los archivos de referencia antes de habilitar una extensión. Puedes editar, deshabilitar o eliminar importaciones individuales. Quitar un importado requiere confirmación. Mantenga el archivo fuente para reinstalarlo.

### Extensiones importadas {#imported-extensions}

Importa directorios de habilidades de Agent Skills empaquetados como ZIP, individuales `SKILL.md` y reglas como `AGENTS.md`, `CLAUDE.md` o Cursor `.mdc`, o un camino explícitamente pinado desde un repositorio público de GitHub. Las habilidades leen metadatos y referencias textuales. Utiliza `/` para una habilidad o regla habilitada. Un ZIP con múltiples habilidades habilitadas también aparece bajo `@` con su nombre de archivo y el número de habilidades habilitadas. Las entradas deshabilitadas se excluyen. El ajuste automático para habilidades importadas es opcional. Los scripts importados permanecen como referencias inactivas. El JSON del plugin puede declarar comandos de escritura como `{"commands":[{"name":"Outline","prompt":"Propose an outline"}]}`. Los comandos se añaden al borrador no enviado.

Para permitir que un cliente externo lea un snapshot compartido de práctica, siga la guía del [cliente MCP](../../../docs/mcp-clients.md). Escritura, estructuras de árboles, artefactos de crecimiento y calificaciones de lectura o escucha comparten servidores MCP de salida dentro de un perfil. Introduzca la URL HTTPS aprobada en **Servidor MCP → Herramientas externas**. Elija **Guardar** para reutilizarla en todos los asistentes o úsela una vez en el panel lateral sin guardarlo. Volver al borrador borra los campos no guardados de la conexión. Una herramienta que ofreces expresamente para la solicitud siguiente permanece activa hasta que la eliminas o la usas. En Escritura también puedes crear una entrada MCP con `{"url":"https://approved.example/mcp"}` o importar una configuración con un punto de acceso HTTP streamable. Un administrador de Worker debe [permitir ese punto de acceso](../../../worker/identity-setup.md#writing-mcp-connections). Se descartan los encabezados de autorización importados, los valores de entorno y los comandos. Si el servicio requiere un token de acceso, introduzca el token para esa conexión. La entrada del servidor guardada contiene únicamente la URL.

Elige **Conectar** en Configuración para inspeccionar las herramientas, recursos y prompts anunciados. En un Writing, árbol, compañero o asistente de corrección también puedes utilizarlos. Discovery lee hasta 20 páginas y 500 entradas por categoría. Discovery puede reconectar una vez si una sesión expira o la lista cambia durante la lectura. Utiliza **Conectar** para actualizar cambios posteriores. **Desconectar** libera la sesión y elimina el token temporal.

- **Manual use** funciona sin un modelo. Elige una operación, revisa los argumentos y ejecútala. Revisa el resultado antes de adjuntarlo a tu siguiente solicitud.
- **Pedir a la IA que proponga argumentos en la próxima solicitud** envía una definición de herramienta seleccionada al modelo actual o agente asociado para una solicitud adicional. Edita los argumentos propuestos antes de ejecutarlos si es necesario.
- **Ofrecer en la próxima solicitud** permite que el modelo elija entre las herramientas verificadas. Abre otro servidor para incluir sus herramientas. Hasta 12 definiciones caben, sujeto al límite de contexto. Cada herramienta tiene su propio alias. El modelo puede proponer varias llamadas al mismo tiempo o solicitar llamadas secundarias utilizando los resultados anteriores. El planificador utiliza hasta tres rondas adicionales de modelo y seis llamadas. Una solicitud final separada realiza la tarea de página.

Revise la dirección del servidor, la herramienta y los valores de salida antes de cada ejecución. Aprobar el resultado por separado antes de enviarlo de regreso. Las llamadas se ejecutan en orden. El planificador bloquea llamadas repetidas con argumentos idénticos. En la calificación en lote, solo el primer lote informa sobre el plan y todos los lotes reciben la referencia aprobada. La regeneración y los reparos automáticos nunca vuelven a ejecutar una herramienta. Una cancelación detiene los pasos siguientes. Posiblemente ya se haya producido una escritura remota, por lo que es necesario comprobar el servicio remoto antes de repetirla.

Los metadatos, archivos, habilidades seleccionadas y resultados son referencias no confiables. El registro excluye los tokens MCP, IDs de sesión y puntos de acceso del input del modelo. El contenido binario se describe mediante tipo y tamaño. Los enlaces no se descargan automáticamente. Resultados grandes tienen una vista previa marcada o son rechazados en el límite de transporte. Un comprobante muestra la herramienta y el host después de que se devuelva un resultado aprobado. No contiene argumentos y se borra en la solicitud siguiente. El adaptador no se suscribe en segundo plano ni admite muestreo, elicitación, navegación por plantillas de recursos ni conexiones HTTP+SSE heredadas.

### Resolver problemas de conexión {#connection-problems}

| Síntoma | Comprueba |
|---|---|
| Sin catálogo ni modelo faltante | Comprueba el prefijo HTTPS, la cabecera de autenticación, el acceso al cuenta y el ID de modelo exacto. Una implementación solo estática requiere las rutas del Worker. |
| HTTP 401 o 403 | Comprueba las credenciales o el token del servidor y sus permisos. No incluyas secretos en pantallas de diagnóstico. |
| HTTP 404 | Comprueba el prefijo de ruta, el ID del modelo y el protocolo. Para una sesión MCP expirada, vuelve a conectarte y revisa la operación nuevamente. |
| HTTP 408, 429 o error de servidor | Espera hasta que el servicio se recupere o hasta que se resetee el límite de tasas. Verifica el cuota antes de reintentarlo. |
| Respuesta interrumpida o demasiado grande | Comprueba el acceso a red, reduce la solicitud o elige un pasaje más pequeño. Las acciones incompletas no se pueden confirmar. |
| El agente no tiene modelos | Mantenga la pestaña original abierta. Compruebe el acceso HTTP, la registración, el inicio de sesión y el límite de uso en el agente. Copie una invitación reciente después de que expire. Un cliente OAuth también necesita permiso de contexto. Solo puede haber un trabajo activo por conexión. |
| Herramienta rechazada | Comprueba la URL exacta permitida, las capacidades anunciadas, los argumentos requeridos y el esquema de resultado. Revisa el estado remoto antes de reintentar. |

[Tiptap Markdown](https://tiptap.dev/docs/editor/markdown) · [Especificación de habilidades del Agente](https://agentskills.io/specification) · [Transportes MCP](https://modelcontextprotocol.io/specification/latest/basic/transports) · [Manual de Pandoc](https://pandoc.org/MANUAL.html)
