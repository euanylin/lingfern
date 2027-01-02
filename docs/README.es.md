<a id="readme-top"></a>

# Lingfern

**[Sitio web ↗](https://lingfern.com)** · **[Documentación ↗](https://lingfern.com/docs)**<br>
[Desarrollo](#readme-development) · [Licencias](#readme-license)

<a id="readme-languages"></a>

<details>
<summary>Idiomas</summary>

<table>
<tbody>
<tr><td><a href="../README.md">English</a></td><td><a href="README.zh-CN.md">简体中文</a></td></tr>
<tr><td><a href="README.zh-Hant.md">繁體中文</a></td><td><a href="README.ja.md">日本語</a></td></tr>
<tr><td><a href="README.ko.md">한국어</a></td><td><a href="README.fr.md">Français</a></td></tr>
<tr><td><a href="README.es.md">Español</a></td><td><a href="README.de.md">Deutsch</a></td></tr>
<tr><td><a href="README.pt.md">Português</a></td><td><a href="README.it.md">Italiano</a></td></tr>
<tr><td><a href="README.ru.md">Русский</a></td><td><a href="README.ar.md">العربية</a></td></tr>
<tr><td><a href="README.hi.md">हिन्दी</a></td><td><a href="README.id.md">Bahasa Indonesia</a></td></tr>
</tbody>
</table>

</details>

Lingfern es una aplicación para practicar inglés, analizar palabras y oraciones y escribir desde el navegador. Genera ejercicios de lectura y escucha en tu dispositivo a partir de textos y grabaciones para estudiantes de 16 años en adelante con objetivos de A1 a C2. Descarga los materiales que necesites para estudiar sin conexión y sin cuenta.

- **[Hoy](https://lingfern.com/today)** · Elige un nivel para lectura y otro para escucha. Practica por separado o combina ambas destrezas, revisa tus respuestas o retoma una sesión.
- **[Biblioteca](https://lingfern.com/library)** · Consulta definiciones y usos en inglés. Compara los sonidos de dos idiomas entre los 13 que ofrece la tabla fonética IPA.
- **[Árbol de estructura](https://lingfern.com/library/trees)** · Explora la sintaxis inglesa en siete vistas y la formación de palabras en 26 idiomas. Edita el árbol y expórtalo a JSON, SVG, PDF o LaTeX.
- **[Escritura](https://lingfern.com/writing)** · Edita DOCX y Markdown en el mismo editor paginado. Recupera versiones anteriores o importa el texto de un PDF.

El navegador guarda tus borradores y tu historial de aprendizaje. La [sincronización opcional con GitHub](#readme-sync) utiliza un repositorio privado dedicado que tú controlas. Para obtener comentarios de la IA, configura un proveedor de API o vincula un [agente externo](#readme-agents) mediante MCP.

<details>
<summary>Árbol sintáctico y borrador</summary>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../public/docs-media/es/syntax-dark.webp">
  <img src="../public/docs-media/es/syntax.webp" width="760" alt="Árbol de constituyentes de The birds sing. con The y birds en la misma rama">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../public/docs-media/es/word-dark.webp">
  <img src="../public/docs-media/es/word.webp" width="760" alt="La barra de formato sobre la página titulada A walk by the river">
</picture>

</details>

<details>
<summary>Código y pruebas locales</summary>

La interfaz [`src/app`](../src/app) usa React y TypeScript. [`src/core`](../src/core) genera los ejercicios, [`src/data`](../src/data) guarda los perfiles en IndexedDB y [`src/sw.ts`](../src/sw.ts) permite el acceso sin conexión. [`worker`](../worker) gestiona el inicio de sesión, la sincronización y las solicitudes de IA.

Comprueba enlaces y comandos con `npm run check:repo`. Tras la [compilación local](#readme-development), ejecuta `npm run test:worker -- --isolated` para verificar las rutas y los recursos en un Worker aislado.

</details>

<a id="readme-contents"></a>

<details>
<summary>Índice</summary>

1. [Primeros pasos](#readme-start)
2. [Práctica y prueba](#readme-practice)
3. [Lectura y controles de audio](#readme-workspace)
4. [Historial y progreso](#readme-history)
5. [Biblioteca](#readme-library)
   - [Árbol de estructura](#readme-syntax-tree)
6. [Descargas sin conexión e importación de ZIP](#readme-offline)
7. [Perfiles y copias de seguridad](#readme-backup)
8. [Sincronización automática con GitHub](#readme-sync)
9. [Escritura, IA y MCP](#readme-ai)
   - [Claves de API y modelos](#readme-keys)
   - [Agentes externos y evaluación](#readme-agents)
   - [Herramientas MCP y contenido compartido](#readme-tools)
10. [Idioma y apariencia](#readme-preferences)
11. [Datos y privacidad](#readme-privacy)
12. [Ejecución local y contribuciones](#readme-development)
13. [Licencias y créditos](#readme-license)

</details>

<a id="readme-start"></a>

## Primeros pasos

1. Abre [Lingfern](https://lingfern.com) y sigue la introducción. Elige el idioma, tu objetivo y tus intereses. Ajusta por separado los niveles iniciales de lectura y comprensión oral. Puedes omitir las opciones que no sean obligatorias. Para terminar, pulsa **Guardar e ir a Hoy**.
2. En [Hoy](https://lingfern.com/today), elige **Lectura**, **Comprensión auditiva** o **Práctica combinada**. En la vista previa, selecciona **Práctica** o **Prueba**. La práctica combinada empieza con la lectura y continúa con la comprensión auditiva. Las dos sesiones se guardan vinculadas.
3. Usa la [Biblioteca](https://lingfern.com/library) para consultar y descargar; [Ajustes](https://lingfern.com/settings), para preferencias, perfiles y conexiones opcionales.

La opción predeterminada de la [documentación](https://lingfern.com/docs) es **Idioma del navegador**. Al cambiar de idioma en el menú, se mantienen el artículo y la sección.

Elige **Guardar este idioma sin conexión** para consultar artículos e imágenes y buscar en la documentación sin conexión. Espera a que aparezca **Disponible sin conexión** antes de desconectarte. Si falla la opción **Actualizar copia sin conexión**, podrás seguir leyendo la copia anterior. Descarga los materiales de práctica por separado en la Biblioteca.

<a id="readme-practice"></a>

## Práctica y prueba

En Hoy, elige temas, materiales y tipos de preguntas por separado para lectura y comprensión oral, o conserva **Automático**. Para ajustar el nivel inicial de cada destreza, ve a Ajustes → [Cambiar los puntos de partida y los intereses](https://lingfern.com/start). Las elecciones se guardan por perfil. Según el material hay opción múltiple, huecos, selección de pruebas textuales, emparejamiento, tablas, secuencias y respuestas abiertas.

Puedes elegir varios temas y tipos de preguntas. Si solo eliges un material, añade otro de una obra distinta o deja que Lingfern seleccione los materiales.

Para una lección importada, selecciona todos sus materiales, hasta 32. Si la lección incluye respuestas breves, deja **Tipo de pregunta** en **Automático**. En los demás casos, también puedes seleccionar todos los tipos de la lección original. Si superas el límite o no puedes guardar la selección, usa **Buscar actividades** en Hoy para buscar el título. La lista te permite iniciar o reanudar la práctica sin la opción **Prueba**.

La vista previa puede indicar el motivo de la selección automática. **Volver a estudiar** indica errores seguidos en la misma destreza. **Practicar de nuevo** puede aparecer si te equivocas, usas una pista, consultas el diccionario o pides reproducir el mismo audio varias veces. Reanudarlo tras una pausa o volver a intentarlo tras un fallo también cuenta como otra solicitud. **Repaso** indica que ha llegado el momento de repasar.

- **Práctica** · Ejemplos, tres pistas (objetivo, indicio, lengua), diccionario y autoevaluación cuando estén disponibles.
- **Prueba** · El mismo ejercicio sin ayuda ni IA; comentarios tras finalizar. Permite repetir y desplazarse por el audio.

Las preguntas objetivas tienen puntuación y explicaciones. En las respuestas abiertas puedes consultar los comentarios integrados o autoevaluarte. Tras entregar la práctica, también puedes solicitar la **Corrección con IA** en línea. En las preguntas abiertas, **Omitir pregunta** conserva el borrador. Pulsa **Continuar respondiendo** para retomarlo antes de la entrega.

<a id="readme-workspace"></a>

## Lectura y controles de audio

- Selecciona texto para consultar el diccionario o resaltar; guarda notas sobre el material.
- La tarjeta de respuestas localiza preguntas sin activar la entrada. En móvil, el panel de respuestas se expande y cambia de tamaño; en escritorio, el texto se desplaza con la página y el panel de respuestas por separado.
- En comprensión auditiva aparecen en orden todos los grupos y preguntas de la grabación actual. Puedes pausar el audio, repetirlo o saltar a otro punto. Al cambiar de pregunta dentro de la misma grabación, la reproducción continúa y se conservan tus borradores.
- Los borradores se guardan mientras respondes. Envía las respuestas tras la última pregunta. Puedes reanudar una sesión sin terminar o confirmar **Reiniciar** para sustituirla. Si falla el guardado, usa la opción que aparezca para volver a intentarlo, recuperar el borrador o exportarlo antes de salir.
- Responde a cada actividad en una sola pestaña. Si en otra pestaña se guardó una respuesta distinta, copia lo que aún no hayas guardado antes de pulsar **Reintentar** para cargar las respuestas guardadas.

<a id="readme-history"></a>

## Historial y progreso

Abre el [Historial](https://lingfern.com/progress) desde Hoy para revisar sesiones y respuestas o reanudar una sesión. Tras confirmar, puedes eliminar una sesión o un registro sincronizado independiente. Al eliminar una sesión combinada se borran sus dos partes vinculadas. Confirma la hora de finalización si aparece la opción de corrección.

Al eliminar una práctica se conserva el registro de los materiales que viste o escuchaste. Tras la sincronización, otros dispositivos lo usan para evitar repeticiones. **Reiniciar** borra las consultas de esa práctica sin afectar a las demás.

En el historial, pulsa la flecha junto al título para ver las respuestas guardadas. El título de un registro completo abre las preguntas originales, los comentarios y la puntuación. El título de un resumen sincronizado puede iniciar otro intento de inmediato.

Para volver a intentarlo, despliega el registro y elige **Práctica** si aparece. Se retoma el borrador disponible para las mismas preguntas fuera de la práctica combinada o se inicia otro intento. El resultado original se conserva. Si repites una prueba entregada con todas sus preguntas, se mantienen las reglas de la prueba.

Despliega también los resúmenes relacionados con el mismo ejercicio. Antes de desconectarte, sigue las indicaciones para descargar el material que falte. Si solo quedan los resúmenes sincronizados, al repetir el ejercicio pueden cambiar las opciones de respuesta o los pasos que debes ordenar. Sin el enunciado original, también puede cambiar la palabra que falta.

En **Ajustes → [Compañero del día](https://lingfern.com/settings/growth)**, elige entre 40 diseños, personalízalos o importa uno propio. Las respuestas que envías en los ejercicios y las consultas guardadas ayudan a crecer a tu compañero. Al tocar a tu compañero se reproduce una animación sin sumar progreso. [Guía y ejemplos en chino](growth.md)

Cada cita diaria enlaza a su fuente. Puedes ampliar los textos largos y recargar la página para ver otra cita.

<a id="readme-library"></a>

## Biblioteca

En la [Biblioteca](https://lingfern.com/library), abre **Referencia** para acceder a estas herramientas.

- **[Diccionario](https://lingfern.com/library/dictionary)** · Escribe una palabra y pulsa Intro o elige una sugerencia para ver las definiciones en inglés. En los ejercicios de lectura puedes consultar las palabras que selecciones. Guarda las acepciones en la página del diccionario.
- **[Diccionario de uso del inglés](https://lingfern.com/library/grammar)** · Búsqueda por palabra clave, navegación alfabética y explicaciones desplegables.
- **[Tabla fonética IPA](https://lingfern.com/library/ipa)** · Elige uno de los 13 idiomas en la vista sencilla. En la vista detallada puedes destacar los sonidos de un idioma o comparar dos. Desmarca todos para escuchar los sonidos en la tabla de referencia sin abrir el panel de detalles.
- **[Árbol de estructura](https://lingfern.com/library/trees)** · Analiza en tu dispositivo la sintaxis del inglés con siete tipos de árbol y la formación de palabras en 26 idiomas.

El diccionario de uso muestra las explicaciones en el idioma de la interfaz y recurre al inglés cuando falta una traducción. Los ejemplos, patrones y contrastes están en inglés.

Elige Cambridge, Oxford Learner’s Dictionaries, Wiktionary o Merriam-Webster para búsquedas externas. Los enlaces abren el sitio del proveedor; los de uso emplean Cambridge Grammar.

Abre los [Marcadores](https://lingfern.com/library/saved) desde el diccionario. Usa ★/☆ junto a una definición para guardarla o quitarla. Usa el [Historial](https://lingfern.com/library/history) situado en la parte superior de la biblioteca para volver a abrir consultas del diccionario, de uso o del AFI y árboles de estructura guardados con nombre. Si dos dispositivos guardaron árboles distintos con el mismo nombre, despliega la entrada para descargar las otras copias en JSON.

<a id="readme-syntax-tree"></a>

### Árbol de estructura

**Árbol sintáctico** · Introduce una oración, un árbol entre corchetes o paréntesis, un esquema con sangría o notación de dependencias. Pulsa **Intro** para dibujar o **Mayús+Intro** para añadir una línea. También puedes pegar una derivación CCGbank AUTO para conservar sus categorías y ramas. Los árboles entre corchetes o paréntesis y los esquemas con sangría se analizan localmente.

El idioma se detecta en tu dispositivo. Si no hay un analizador local para el idioma y el tipo de árbol, al pulsar **Intro** se envía el texto al asistente configurado. Escribir o cambiar de vista no envía nada. **Revisar al generar** está desactivado por defecto. Actívalo para enviar el árbol generado a la IA para su revisión.

Si está disponible la opción **Movimiento**, actívala y arrastra el constituyente hasta su nuevo nodo padre. Cada vez que mueves el mismo constituyente, queda otra huella con el mismo índice. En un árbol de dependencias cambia el núcleo y se conserva el orden de las palabras. Pulsa Escape para salir. Un clic derecho o una pulsación prolongada abre el menú del nodo. Con ambos nodos visibles, activa **Estilo → Flechas de movimiento** para seguir el movimiento desde la huella o copia hasta la siguiente posición. Si hace falta, la flecha pasa por debajo de la última fila.

**Árbol morfológico** · Introduce una palabra de uno de los 26 idiomas disponibles, como `árboles` o `学生们`, una segmentación o pasos como `happy → happiness`. Pulsa **Enter**, elige una interpretación y edita la etiqueta del nodo. El icono de conversación abre el asistente con habilidades propias de cada modo. El análisis local no requiere una clave de API.

Si una palabra corta o compartida por varios idiomas se detecta mal, selecciona **Teoría → Idioma analizado**. Si faltan indicios en el diccionario y las reglas, la palabra puede quedar sin dividir.

Abre **Teoría** para elegir un ajuste predefinido, modificar hipótesis concretas y comparar los dos árboles. Los nodos ocultos se conservan en el análisis. Los ajustes teóricos guardados también se sincronizan con GitHub.

Los borradores sin nombre quedan en el dispositivo. **Guardar** añade una instantánea con nombre al historial. Exporta JSON para seguir editando o SVG, PNG, WebP, JPEG o PDF para presentar el árbol. [Guía de árboles de estructura en chino](structure-tree.md)

En **Exportar**, haz clic en la extensión junto al nombre del archivo y elige **LaTeX**.

- **Insertar el árbol en un artículo** — Pulsa **Copiar preámbulo** y pega el contenido antes de `\begin{document}`. Después pulsa **Copiar código del árbol** y pega el código donde quieras que aparezca el árbol.
- **Compilar el árbol por separado** — Pulsa **Copiar documento completo** y pega el contenido en un archivo `.tex` vacío o pulsa **Descargar** para guardar el mismo código fuente. Compila el archivo con XeLaTeX.

Si el nombre de archivo sugerido es largo, Lingfern lo acorta y añade un identificador breve. Puedes cambiarlo antes de guardar sin modificar el árbol.

<a id="readme-offline"></a>

## Descargas sin conexión e importación de ZIP

En **Contenido sin conexión**, busca recursos o explora **Lectura**, **Comprensión auditiva** y **Referencias**. Selecciona los paquetes y pulsa **Descargar**. Para liberar espacio, selecciona los paquetes instalados y pulsa **Eliminar**. Los recursos instalados funcionan sin conexión en este dispositivo.

En los ejercicios de escucha automáticos se descargan primero las grabaciones necesarias. Con **Guardado parcial** ya puedes hacer el ejercicio. Espera a que aparezca **Instalado** para usar todo el paquete sin conexión. Si la descarga se interrumpe, selecciona el paquete y pulsa **Descargar** o **Eliminar**.

Los modelos para inglés están en **Contenido sin conexión → Referencias → Árbol sintáctico**. Para los árboles de constituyentes, la selección automática busca entre los modelos instalados y compatibles en el orden **AJ-BERT · Alta precisión** (en móviles, tabletas y ordenadores compatibles), Stanza y Charniak. Si se elige AJ-BERT y falla el análisis, se omite Stanza para esa oración y se intenta con Charniak si está disponible. Para dependencias da prioridad a Stanza sobre UDPipe. AJ-BERT y los dos paquetes de Stanza necesitan UDPipe. Para CCG se usa Hol-CCG. Si el modelo falla, se puede recurrir a las reglas integradas sin conexión. Comprueba el resultado.

La selección manual en **Analizador** se guarda por tipo de árbol y perfil en este dispositivo hasta que vuelvas al modo automático. **Reglas integradas** omite los modelos. Instalar o cambiar de modelo conserva el árbol. Usa **Volver a analizar** si aún no has editado el árbol generado. **Árbol actual** indica qué analizador se usó.

Para instalar un ZIP compatible, usa **Importar recursos → Importar ZIP**. Conserva el archivo para reinstalarlo o usarlo en otro dispositivo. AJ-BERT, los dos paquetes de Stanza y Hol-CCG solo se ofrecen por descarga directa. Si se interrumpe la importación de varios ZIP, vuelve a importar solo los que falten.

Si tu navegador lo permite, instala Lingfern o añádelo a la pantalla de inicio para usarlo como aplicación web.

<a id="readme-backup"></a>

## Perfiles y copias de seguridad

Cambia de perfil en **Ajustes → Copia de seguridad**. Al exportar el ZIP, usa el nombre sugerido `lingfern-YYYY-MM-DD` o elige otro. El nombre guardado dentro del ZIP será el del perfil restaurado. Cambiar el nombre del archivo descargado no modifica ese dato. Si varios perfiles tienen el mismo nombre, comprueba la fecha y hora de creación o el número antes de cambiar de perfil o eliminarlo.

El ZIP normal guarda el borrador actual y, si hay espacio, las pistas abiertas por pregunta y la opción de usar el idioma del navegador. Conserva el original. Al volver a comprimirlo puedes perder los vínculos con los borradores sincronizados y el resumen de preguntas omitidas. Para recuperar sin conexión las alternativas visibles y las pistas abiertas en los ejercicios pendientes, marca **Guardar otras respuestas y pistas por pregunta (las versiones antiguas no importan este ZIP)** al exportar. El ZIP ampliado conserva estos datos al volver a comprimirlo.

Revisa el nombre y el número de registros antes de importar. Al confirmar, se activa el nuevo perfil independiente. Eliminar un perfil local requiere confirmación. Los demás perfiles y las copias del repositorio remoto se conservan. Si eliminas el último perfil, se crea uno local nuevo. Si cambia algún documento guardado mientras el cuadro de confirmación está abierto, incluso en la papelera, revisa el aviso actualizado y vuelve a confirmar.

El ZIP del perfil **no está cifrado**. Contiene sesiones, respuestas y borradores, marcadores, historial de consultas, comentarios, preferencias, diseños e imágenes del compañero del día y documentos de escritura, incluidos la papelera y el historial de versiones. Guárdalo en privado. Reinstala los recursos y el audio por separado. Las claves de API tienen su propia exportación cifrada.

La copia JSON del espacio de escritura restaura copias de los documentos y las extensiones transferibles. Ambas copias excluyen los chats y los borradores de árboles sin nombre. Guarda la contraseña por separado del archivo de claves cifrado.

Antes de cambiar de dispositivo, exporta los árboles importantes por separado en JSON. Exporta también los documentos grandes en DOCX. Los chats guardados se pueden sincronizar. Usa una copia de seguridad para trasladar todo el historial de versiones.

<a id="readme-sync"></a>

## Sincronización automática con GitHub

1. En Ajustes, elige **Conectar GitHub**. Si se te pide elegir un perfil, selecciona **Copiar el perfil actual para esta cuenta** para sincronizar una copia de los datos actuales o recién restaurados. **Cambiar al perfil de la cuenta** abre el perfil de la cuenta sin combinar los datos locales.
2. Si ya hay un repositorio vinculado, comprueba su nombre y el estado de la sincronización. Para la primera vinculación, crea un repositorio **privado** exclusivo con un archivo README. Autoriza a la GitHub App a acceder solo a ese repositorio. Vuelve a Ajustes, pulsa **Buscar repositorios autorizados**, selecciona el repositorio y pulsa **Verificar repositorio**. Revisa los datos antes de pulsar **Confirmar vinculación**. La sincronización automática puede empezar en cuanto elijas el perfil o confirmes la vinculación.
3. Se sincronizan los resúmenes de aprendizaje, marcadores, historial de consultas, preferencias, diseños e imágenes del compañero del día y eliminaciones compatibles. Al activar la sincronización también se suben las [versiones de documentos](writing.md#github-sync) que cumplen el límite de tamaño, con imágenes incrustadas y archivos de Word. Los cambios sin conexión se envían al volver a conectarte.

En los ejercicios que se pueden sincronizar, tanto pendientes como terminados, se pueden subir el texto completo del material, las preguntas y las soluciones disponibles, junto con tus borradores y respuestas enviadas. Esto incluye los registros anteriores que queden en el dispositivo. La lección y el registro de respuestas se sincronizan por separado hasta un límite de 4.096.000 unidades de código UTF-16 cada uno en formato JSON. Si alguno lo supera, usa el ZIP del perfil para transferir el ejercicio completo.

Con tu historial de aprendizaje se sincronizan los chats de IA guardados en Escritura y los asociados a árboles con nombre o a diseños del compañero. El documento vinculado puede subirse con su chat. Sincroniza los ejercicios pendientes y los borradores en el primer dispositivo y continúa desde Hoy o el historial en el otro. Git puede conservar copias eliminadas.

Las respuestas a distintos huecos de una pregunta pueden combinarse por separado. Si dos dispositivos modificaron el mismo hueco y se pueden verificar ambos cambios, despliega **Otras respuestas sincronizadas** para elegir la respuesta que quieres conservar.

Si no se puede combinar un borrador restaurado con seguridad, se guarda en este dispositivo y la copia sincronizada queda intacta. Compara ambas antes de entregar las respuestas.

Si un chat requiere más de 6000 fragmentos de mensaje o si el documento vinculado o la instantánea del árbol son demasiado grandes para la primera sincronización, el chat se conserva solo en este dispositivo. Las revisiones de más de 220.000 bytes en UTF-8 también se guardan en local. Exporta los documentos grandes por separado. Si un cambio guardado no entra en la cola de sincronización, pulsa **Reintentar** en Escritura.

Al terminar una prueba vinculada a un dispositivo, se pueden sincronizar el resumen de resultados, los enunciados y las respuestas enviadas. La prueba completa y el audio instalado se quedan en el dispositivo original. Usa el ZIP del perfil para transferir el registro completo.

La tarjeta muestra el estado actual y la fecha y hora de la última sincronización correcta. En Ajustes puedes pulsar **Sincronizar ahora / Reintentar**, pausar la sincronización automática o desvincular el repositorio. Si aparece la sección **Conflictos de sincronización**, elige **Exportar diagnóstico de conflictos** para descargar un resumen sin las respuestas ni los comentarios originales.

**Desconectar la identidad de GitHub** cierra las sesiones en todos los dispositivos, desactiva las vinculaciones de sincronización, elimina los elementos compartidos activos y revoca los permisos OAuth de los clientes MCP de esta cuenta. Desconecta por separado los agentes emparejados en el navegador. Los registros locales y archivos del repositorio permanecen. Sigue las instrucciones si no se confirma la revocación en GitHub. También puedes revocar un elemento o conexión MCP sin desconectar la identidad.

<a id="readme-ai"></a>

## Escritura, IA y MCP

Edita y exporta documentos locales en [Escritura](https://lingfern.com/writing). En el asistente, usa `+` para explorar las habilidades y los paquetes, `/` para elegir una habilidad y `@` para elegir un paquete.

Abre archivos DOCX y Markdown en el mismo editor paginado. Recupera borradores anteriores desde el historial de versiones. En la lista de documentos y la papelera puedes pegar varias líneas de texto o fórmulas en el buscador.

Al importar un PDF o adjuntarlo al asistente, Lingfern lee la capa de texto página a página. No hay límites fijos de tamaño del archivo, número de páginas ni cantidad total de texto extraído. Aplica primero el OCR a las páginas escaneadas. Los PDF grandes requieren suficiente memoria y espacio de almacenamiento local. Si el texto supera el tamaño máximo de la solicitud o la ventana de contexto del modelo, abre el PDF en el editor y selecciona el pasaje que quieras enviar.

Describe con tus propias palabras lo que quieres cambiar. Los cambios claros se pueden aplicar directamente y deshacer. Si prefieres comparar opciones, pide alternativas y elige una en el chat.

Revisa los cambios antes de aceptarlos y conserva el original si el documento tiene un [diseño complejo en Word](writing-docx.md).

<a id="readme-keys"></a>

### Claves de API y modelos

En **[Ajustes → Asistente de IA](https://lingfern.com/settings/assistant)**, añade una clave de API o selecciona **Servidor MCP → Agente externo**.

La tarjeta **Asistente de IA** muestra el modelo del panel, la conexión del agente y si las correcciones usan otros modelos. Ábrela para ver qué modelos se usan y gestionar las claves de API y las herramientas externas. Copia las instrucciones en el sitio que vayas a usar. La dirección MCP coincide con la de la tarjeta. La vista previa local solo funciona si el cliente puede acceder a ella.

En OpenAI y servicios compatibles, elige Chat Completions o Responses en **API**. Anthropic y Gemini usan sus propios protocolos.

Para un [proveedor personalizado](writing.md#choose-a-model-source), introduce la URL base HTTPS pública con la ruta que exija el proveedor. Omite los parámetros de consulta y los sufijos `/models`, `/chat/completions` y `/responses`. Elige Bearer, `api-key` o `x-api-key` según sus indicaciones. Verifica la dirección antes de reutilizar una clave.

La lista de modelos solo confirma el acceso al catálogo. Usa **Probar generación** para comprobar una respuesta breve, los argumentos de una herramienta o una corrección de ejemplo. Las pruebas emplean datos ficticios y pueden consumir cuota. No ejecutan herramientas externas ni guardan notas.

Para desactivar una clave sin perder las asignaciones de modelos, abre **Editar clave**, desmarca **Activar** y guarda. Vuelve a marcar la opción para usarla de nuevo.

En **Copia cifrada de claves**, escribe una frase de contraseña, elige **Copia en GitHub** y confirma el repositorio privado vinculado al perfil. La sincronización automática excluye las claves. Para restaurarlas, descarga `lingfern-api-keys.json` de la raíz del repositorio. Introduce la frase original, pulsa **Importar claves cifradas** y selecciona el archivo. La importación sustituye las claves con el mismo ID y se cancela sin cambios si los nuevos ID hacen que el perfil supere las 100 claves.

<a id="readme-agents"></a>

### Agentes externos y evaluación

En la web, pulsa **Copiar instrucciones de conexión** y envía las instrucciones copiadas en privado al agente antes de que pasen cinco minutos. No necesitas instalar nada ni usar una clave API. El agente debe poder enviar solicitudes HTTP desde el servidor y seguir recibiendo tareas. Tras la vinculación, Lingfern selecciona automáticamente ese agente y un modelo disponible. Antes de enviar la solicitud, comprueba el código de conexión en la pestaña original. Si caduca la invitación, vuelve a copiar las instrucciones. Leer los ejercicios compartidos requiere otra autorización OAuth.

Si inicias la vinculación en la barra lateral del asistente, volverás al borrador cuando el cliente registre sus modelos. Tú decides cuándo enviarlo. Si el destinatario no está claro, elige el agente por su código de conexión.

La [plantilla](lingfern-agent.en.md) no incluye una invitación. Si las instrucciones copiadas no incluyen un ticket, usa un cliente con soporte nativo para MCP y OAuth. Con OAuth, el agente no recibe un código de vinculación. Comprueba el cliente autorizado y el modelo en Lingfern antes de enviar una solicitud.

Una conexión sirve para la barra lateral y para corregir lectura y comprensión auditiva. Lingfern conserva el modelo elegido si está disponible. En caso contrario, utiliza el modelo predeterminado del agente o, si no lo hay, el primero de la lista. Para sustituir las selecciones individuales, pulsa **Usar en la barra lateral y para corregir lectura y comprensión auditiva**. Tras la entrega, **Corrección con IA** puntúa las respuestas abiertas. **Consultar a la IA** envía solo lo que marques en la vista previa. Puedes guardar los comentarios como nota sin cambiar la puntuación.

Los asistentes del árbol y del compañero del día usan el modelo de escritura. Puedes asignar modelos distintos a la lectura y la escucha. Los modelos de API y los agentes externos comparten el mismo selector de modelos. El control de **Esfuerzo de razonamiento** y el botón con el rayo de **Modo rápido** solo aparecen si el modelo admite la función correspondiente. El modo rápido puede tener un coste adicional. [Guía de escritura e IA en inglés](writing.md)

<a id="readme-tools"></a>

### Herramientas MCP y contenido compartido

- Añade la dirección HTTPS autorizada de una [herramienta MCP](writing.md#imported-extensions) en **Servidor MCP → Herramientas externas**. Ejecútala manualmente o elige **Ofrecer en la próxima solicitud**. Revisa cada llamada y su resultado por separado. El modelo puede usar los resultados que apruebes para solicitar otras llamadas.
- En respuestas guardadas compatibles, selecciona objetivo, material/extracto, pregunta, respuesta y comentarios. Previsualiza, copia, exporta Markdown/JSON o usa el uso compartido del sistema cuando exista. Pega/importa los comentarios recibidos, revísalos y guárdalos aparte; respuestas y puntuaciones originales no cambian.
- Conecta un cliente **Streamable HTTP + OAuth** a `https://lingfern.com/mcp` y comparte una instantánea de forma explícita con esa conexión. El acceso compartido caduca a las **24 horas** o antes si caduca la conexión. En Ajustes puedes gestionar y revocar tanto el acceso a las instantáneas compartidas como las conexiones de los clientes. Los clientes autorizados pueden buscar y leer las instantáneas compartidas con ellos. Para buscar resúmenes de materiales públicos necesitan un permiso distinto. El permiso de lectura de contenido compartido también permite al cliente recibir las tareas que le envíes y responder a ellas. [Configuración y herramientas (inglés)](mcp-clients.md).

<a id="readme-preferences"></a>

## Idioma y apariencia

Catorce idiomas; tema claro/oscuro/sistema; navegación de texto, iconos o mixta independiente para móvil/escritorio; diccionario externo predeterminado; puntos de partida e intereses modificables; teclado, pantalla táctil y reducción de movimiento.

Cambia los colores en **Ajustes** → **Paleta**. Hay **33 paletas**: **Predeterminado** y 32 alternativas, incluida **Helecho**, todas con colores claros y oscuros. El modo sistema/claro/oscuro se guarda aparte. La paleta se aplica a todo el sitio, la introducción y las páginas instaladas sin conexión, incluidos el logotipo y el helecho de Boston predeterminado de Hoy.

Los materiales ingleses permanecen en inglés. Las instrucciones revisadas A1–A2 cuentan con traducción; B1–C2 y About siguen en inglés.

**Buscar actualizaciones → Actualizar ahora** recarga conservando el progreso guardado.

En [Acerca de](https://lingfern.com/settings/about) encontrarás cómo usar la aplicación sin conexión, qué se envía al sincronizar o usar la IA y los enlaces, créditos y licencias del proyecto. Las fuentes de cada material aparecen en sus detalles.

<a id="readme-privacy"></a>

## Datos y privacidad

Los registros permanecen en el almacenamiento del sitio de este navegador. Exporta una copia antes de borrar datos o cambiar de dispositivo. GitHub es opcional y su sincronización no sustituye una copia completa.

Sin publicidad ni telemetría activada por defecto. Al usar la IA, el proveedor de API o el agente externo que elijas recibe el contexto de tu solicitud. El asistente de escritura puede incluir hasta diez mensajes anteriores de la misma conversación. Revocar no borra copias ya recibidas por otro servicio. Los resultados describen el desempeño en tareas, no un nivel MCER certificado ni una nota de examen.

<a id="readme-development"></a>

## Ejecución local y contribuciones

Usa la versión Node.js de [`.nvmrc`](../.nvmrc) y ejecuta desde la raíz:

```sh
npm ci
npm run build
npm run preview
```

Abre la [vista previa local](http://127.0.0.1:8787/today). El aprendizaje local no necesita credenciales de GitHub/Cloudflare.

- [Desarrollo y comprobaciones (inglés)](development.md)
- [Formato ZIP comunitario](../community-content.md)
- [Clientes MCP (inglés)](mcp-clients.md)
- [Issues](https://github.com/euanylin/lingfern/issues)

Incluye pasos para reproducir fallos, sin adjuntar registros privados ni credenciales.

<a id="readme-license"></a>

## Licencias y créditos

El código desarrollado por Lingfern se distribuye bajo [Apache-2.0](../LICENSE). La documentación y los demás contenidos originales de Lingfern que no son código se distribuyen bajo [CC BY 4.0](../LICENSES/CC-BY-4.0.txt). Conserva los créditos aplicables y el enlace al proyecto. Los materiales de terceros mantienen sus propias condiciones y el logotipo se rige por una [política de marca](../BRAND.md) específica.

- [Licencias](../LICENSING.md)
- [Créditos de contenidos y dependencias de ejecución](../public/THIRD_PARTY_NOTICES.md)
- [Avisos de dependencias de desarrollo](../Dependency_Notices.md)

[Volver arriba](#readme-top)
