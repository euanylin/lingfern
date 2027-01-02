---
title: "Desarrollo local y comprobaciones de Lingfern"
description: "Inicia una vista previa, verifica el sitio compilado y diagnostica problemas de carga o de conversión de documentos en el entorno de desarrollo."
---

## Vista previa local {#local-preview}

Sigue los [pasos de configuración](../../../README.md#readme-development) para compilar el sitio y abrir la página [Hoy](http://127.0.0.1:8787/today) en local. Usa la versión de Node.js indicada en [`.nvmrc`](../../../.nvmrc) y ejecuta los comandos desde la raíz del repositorio. Utiliza perfiles con datos ficticios.

Para ver los cambios en tiempo real, ejecuta `npm run dev` en otro terminal. Vite reenvía las solicitudes de API, MCP y OAuth al Worker en `127.0.0.1:8787`. Cada puerto tiene sus propios perfiles locales. Si has configurado el inicio de sesión con GitHub, volverás al puerto 8787 al iniciar sesión.

Para enviar solicitudes de IA o vincular un agente, abre la aplicación en `127.0.0.1` por el puerto 8787 o 5173. Si ejecutas Playwright, reserva el 5173 para el servidor de pruebas y usa `npm run dev -- --port 5197 --strictPort` solo para previsualizar la interfaz.

En la vista local predeterminada, una solicitud a `/api/session` devuelve HTTP 503 con `AUTH_NOT_CONFIGURED`. [Las pruebas del Worker](../../../scripts/check-worker.mjs) confirman esta respuesta. Los perfiles locales, Hoy y Acerca siguen funcionando. Utiliza `npm run test:mcp` para el cliente aislado y los flujos de pareamiento.

## Comprobaciones {#checks}

```sh
npm run check -- --plan
npm run check
npm run check -- --full --browser
```

La [selección de pruebas](../../../scripts/local-check.mjs) se basa en los archivos con cambios aún no incluidos en un commit de Git. Usa `--full` para incluir los cambios ya registrados en Git, `--browser` para la cobertura de interacciones y `--serial` para limitar Vitest y Playwright a un proceso cada uno. El ejecutor de pruebas integrado de Node mantiene sus propias configuraciones de concurrencia. La comprobación local completa ejecuta lint, pruebas portables, validación de la exportación del código fuente, la compilación, comprobaciones de assets, un ensayo de despliegue y un Worker aislado. No publica la compilación.

Las pruebas de preparación de materiales usan la biblioteca estándar de Python. Si `python3` no está disponible, se omiten las comprobaciones que requieren Python. Ejecuta los scripts de verificación con `python3 -E`, sin `-O` ni `-OO`, para mantener activas las aserciones incluso si se ha definido `PYTHONOPTIMIZE`.

| Verificaciones independientes | Cuándo usarlas |
| --- | --- |
| `npm run check:repo` | Comprueba los enlaces, los comandos y las etiquetas de la documentación. Puedes hacerlo antes de ejecutar `npm ci`. |
| `npm run check:workflow` | Instala las dependencias con `npm ci` y prueba los cambios en los procesos de copia de seguridad, verificación y publicación. |
| `npm run test:source-evidence` | Preparación de fuentes con copias originales conservadas fuera del checkout público |
| `npm run test:worker -- --isolated` | Inicia un Worker local temporal con el sitio compilado. Comprueba las rutas públicas y restringidas y los archivos ZIP de recursos sin ocupar el puerto de vista previa. |
| `npm run test:worker` · `npm run test:first-screen` | Compara la vista previa del puerto 8787 con `dist` y mide la carga de «Hoy» en un contexto nuevo de Chrome para cada uno de los 14 idiomas. |
| `npm run test:sync` · `npm run test:mcp` | Prueba la sincronización y MCP con un Worker local, bases de datos D1 temporales y proveedores simulados. Añade `-- --check-share-expiry` a la prueba de MCP para comprobar la caducidad del contenido compartido. |
| `npm run worker:types -- --check` | Después de cambios en la configuración del Worker o en Wrangler |
| `npm run test:e2e -- tests/browser/writing` | Prueba las funciones de escritura con la vista previa del sitio compilado en el puerto 8787 y el servidor de datos de prueba en el 5173. |
| `npm run test:offline` · `npm run test:update` | Prueba los datos sin conexión y la recuperación tras una actualización. Para comparar con una compilación anterior, usa `node tests/sw-update.mjs --previous-dist=/path/to/previous/dist`. |

La suite completa para navegador local requiere Chrome y el motor web Playwright WebKit. Instala WebKit con `npx playwright install webkit`. Compila antes de ejecutar `npm run test:e2e`. La suite puede reutilizar una vista en ejecución en 8787 y un servidor **test-fixtures** en 5173. Un servidor Vite regular en 5173 sirve datos diferentes. No modifiques la compilación durante las pruebas. Ejecuta `npm run test:offline` por separado con el puerto 8788 disponible. Cada copia local del proyecto guarda los datos de las pruebas de navegador y sin conexión en su propio directorio `output/test-fixtures`.

Utiliza `node tests/sw-update.mjs --assistant-recovery --previous-dist=/path/to/previous/dist` con un build anterior distinto que incluya configuraciones compartidas de modelo y MCP. Esto activa una actualización real del servicio worker en un perfil de navegador temporal, verifica la clave cifrada, las opciones de modelo global y de lectura, y el punto de conexión MCP en modo offline, luego prueba la clave recuperada con una respuesta simulada.

### Paquetes de producción {#production-bundles}

Ejecuta `npm run build` seguido de `npm run check:dist`. La comprobación de [recursos](../../../scripts/check-dist.mjs) verifica el service worker y los archivos públicos. Cada archivo JavaScript de `dist/assets` puede ocupar hasta 500.000 bytes, incluidos los workers de tipo módulo y los archivos de diagramas. La [agrupación de módulos](../../../scripts/build-chunks.ts) permite cargar los datos de cada función y el código del editor bajo demanda. [División del motor](../../../scripts/bundle-modules.ts) maneja dependencias ESM preempaquetadas. Después de cambiar estas dependencias, realiza pruebas de edición de Word, importación de PDF y recuperación offline contra la vista previa generada.

Si se interrumpe la actualización de los paquetes de descarga, conserva `content/resource-packs.json.retiring.tmp` y vuelve a ejecutar `npm run packs:build` con los mismos archivos de entrada. Si un ZIP que no figura en el catálogo bloquea la actualización, comprueba su origen antes de moverlo.

### Guías y página «About» {#guides-and-about}

La [guía en inglés](../../../README.md) y las 13 guías traducidas de `docs/README.*.md` comparten los mismos enlaces públicos y anclas. La guía en chino simplificado usa `zh-CN` en el nombre de archivo y `zh-Hans` en los [textos de la interfaz](../../../src/locales/zh-Hans/messages.json). Usa los nombres de los controles de cada idioma. Ejecuta `npm run check:repo` para verificar los enlaces, comandos y etiquetas.

[Acerca de](../../../src/app/About.tsx) muestra el mismo [texto en inglés](../../../src/app/aboutCopy.ts) en todos los idiomas. El enlace de regreso y los [metadatos](../../../src/shared/seo.ts) siguen el idioma de la interfaz. Revise el [catálogo de créditos](../../../content/about-credits.json) junto con los avisos de las fuentes. Cambiar la página Acerca de, sus créditos, un aviso de licencia publicado o el archivo `seo.json` de cualquier idioma afecta al sitio compilado. Después de construirlo, ejecuta `npx vitest run tests/aboutCredits.test.ts tests/seo.test.ts` y `npm run test:e2e -- tests/browser/about`. Incluye las [verificaciones offline](../../../tests/offline/about.spec.ts) para enlaces de licencia locales.

El [índice de dependencias indirectas](../../../content/about-packages.json) se obtiene de los mapas de código fuente de la compilación para el navegador y de los módulos que aportan código al service worker y al servidor. Después de compilar, ejecuta `node scripts/about-packages.mjs` para comparar el índice. Si cambian las dependencias, ejecuta `node scripts/about-packages.mjs --write`, revisa las diferencias y vuelve a compilar. El [script de auditoría](../../../scripts/about-packages.mjs) conserva avisos separados para las copias incluidas de un mismo paquete. Revisa por separado WebAssembly, fuentes, datos e iconos integrados según los avisos de cada componente.

### Mantenimiento del sitio de documentación {#documentation-site}

La lista pública se encuentra en `docs/site/catalogue.json`. Añade cada tutorial en Markdown al directorio `docs/site/<locale>` de cada idioma. Incluye `title` y `description` en los metadatos iniciales. Mantén estables e iguales en todos los idiomas los identificadores de artículo y de sección, como `{#check}`. Usa datos ficticios en las capturas de `public/docs-media`. Excluye los registros privados, las notas históricas y las fuentes restringidas.

Actualiza a la vez la referencia original y sus traducciones. Revisa los enlaces, el código y los ejemplos antes de cambiar el valor SHA-256 `digest` del archivo fuente y la fecha `updated`. Ejecuta `npm run build` y `npm run test:worker -- --isolated`. Prueba `/docs` con el idioma del navegador y con la selección manual. Comprueba que el artículo se abre sin JavaScript y que los enlaces de sección funcionan tras recargar la página.

En los paquetes de modelos, conserva el aviso incluido como `source` y omite `original`. Cada idioma, incluido el inglés, tiene una edición de lectura independiente. Editar el aviso cambiaría la suma de comprobación del paquete.

### Solicitudes del asistente {#assistant-requests}

Escribir, estructuras de árboles, creación de compañeros y evaluación de práctica comparten el [selector de modelo](../../../src/app/api/AssistantModels.tsx). Para los modelos de API, las cuatro rutas de asistentes dejan que el proveedor determine los límites de salida opcionales. Anthropic Messages requiere `max_tokens`. El Worker utiliza el valor del catálogo de modelos, consulta el modelo cuando es necesario y recurre a 8192 solo si ni el catálogo ni el modelo proporcionan un valor. El cliente detiene una solicitud tras cinco minutos sin datos. Los flujos activos no tienen límite de tiempo global. Se mantienen los límites de memoria para cada respuesta almacenada en búfer, evento y conjunto de argumentos de herramientas. Si el proveedor interrumpe la generación por el límite de longitud, debes repetir la solicitud manualmente.

Ejecuta `node tests/assistant-worker.mjs` desde la raíz del proyecto. El [test del Worker local](../../../tests/assistant-worker.mjs) intercepta cada solicitud de upstream. Cubre las cuatro rutas de IA, incluida Responses, además de un servidor de herramienta SDK, coincidencia exacta con la lista de direcciones permitidas, formato JSON y respuestas en flujo, caracteres Unicode repartidos entre bloques de datos, errores de proveedor, fallback de herramientas y solicitudes concurrentes. No requiere claves ni ejecución de vista previa. Usa las pruebas de navegador para comprobar el comportamiento de los documentos, los árboles, los compañeros y la evaluación.

[Pairing de sitio web](../../../worker/agentPairs.ts) y [clientes OAuth](../../../docs/mcp-clients.md#use-a-native-mcp-connector) comparten la [implementación de la cola de tareas](../../../worker/agents.ts) con tablas y autorizaciones independientes. Un código de uso único establece solo un destinatario de tarea. El acceso desde el navegador requiere una cookie HttpOnly del mismo origen y un grupo por pestaña, por perfil. El Worker calcula los hashes de la invitación, del token Bearer del cliente y de la prueba del navegador antes de almacenarlos. Los cuerpos de tareas pendientes y las respuestas utilizan AES-GCM con el destinatario, el trabajo y la dirección como datos adicionales. Cada cola acepta un solo trabajo no vencido. Al tomar una tarea, su estado cambia de forma atómica. Un lote [D1](https://developers.cloudflare.com/d1/worker-api/d1-database/#batch) aplica el estado de la cola y las partes cifradas juntas. La confirmación de recepción elimina sus fragmentos cifrados. [Requisitos para la implementación](../../../worker/identity-setup.md#writing-mcp-connections)

Ejecuta `npm run test:mcp` con el sitio compilado para probar OAuth, la vinculación desde la web, la validación de opciones, la entrega de respuestas y la cancelación. La [prueba de navegador aislado](../../../tests/agent-pairs.mjs) intercepta todas las solicitudes al origen público y ejecuta el [código de configuración](../../../docs/lingfern-agent.en.md) de confianza con un agente simulado. La [prueba del adaptador de línea de comandos](../../../tests/browser/agent-pairing.spec.ts) usa `python3` y ejecutables de prueba en un PATH privado. Ninguna demuestra el acceso a un modelo externo. El [servidor de aplicaciones de Codex](https://developers.openai.com/codex/app-server) proporciona metadatos. Solo se genera contenido mediante [Codex exec](https://developers.openai.com/codex/cli/reference) o el [modo de impresión de Claude Code](https://code.claude.com/docs/en/cli-reference) cuando el agente correspondiente ejecuta la utilidad opcional. No pases datos de tareas ni imágenes como argumentos de proceso.

La [gestión de solicitudes](../../../src/app/api/request.ts) y la [validación](../../../src/app/api/turn.ts) siguen los patrones de cancelación y reparación del [chat de Vercel](https://github.com/vercel/ai/blob/main/packages/ai/src/ui/chat.ts) y de su [analizador de herramientas](https://github.com/vercel/ai/blob/main/packages/ai/src/generate-text/parse-tool-call.ts). Una solicitud cancelada o sustituida no puede completar un turno posterior. Un error de validación permite una sola corrección. Una interrupción del transporte finaliza el turno.

El [decodificador compartido](../../../src/shared/providerStream.ts) verifica la finalización antes de devolver una acción. Si cambia el protocolo del proveedor, compara el [tratamiento de las opciones de respuesta de OpenAI](https://github.com/openai/openai-node/blob/main/src/lib/ChatCompletionStream.ts), los [bloques de contenido de Anthropic](https://github.com/anthropics/anthropic-sdk-typescript/blob/main/src/lib/MessageStream.ts) y el [manejo de líneas en eventsource-parser](https://github.com/rexxars/eventsource-parser/blob/main/src/parse.ts). El editor sigue verificando el destino y la revisión antes de guardar.

La consulta del catálogo sigue la [paginación de Claude](https://platform.claude.com/docs/en/api/models/list) y los [tokens de página de Gemini](https://github.com/googleapis/googleapis/blob/master/google/ai/generativelanguage/v1beta/model_service.proto) en la URL del proveedor original. Las puertas de acceso personalizadas pueden proporcionar una lista, `data` o `models`. El descubrimiento nunca sigue una URL proporcionada por el servidor.

El [proxy de salida](../../../worker/externalMcp.ts) implementa un subconjunto limitado de [Streamable HTTP](https://modelcontextprotocol.io/specification/latest/basic/transports/streamable-http). Realiza pruebas de descubrimiento modernas de forma independiente de [la inicialización y gestión de sesiones legacy](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports). El navegador no utiliza un token de servidor persistente. El [SDK oficial](https://github.com/modelcontextprotocol/typescript-sdk) gestiona el tráfico de entrada MCP y proporciona el servidor de pruebas. Su [validador de navegador](https://github.com/cfworker/cfworker/tree/main/packages/json-schema) verifica entradas y salidas estructuradas en un Web Worker con límite de tiempo. Los dialectos desconocidos o las referencias sin resolver bloquean la ejecución o el intercambio de resultados. `tests/mcp-transport.test.ts` prueba el adaptador y `tests/browser/assistant-runtime.spec.ts` prueba la interfaz compilada con un servidor local del SDK y un modelo sintético.

El [planificador](../../../src/app/api/toolLoop.ts) mantiene un registro por turno. Chat Completions, Messages, Responses y Gemini reenvían los resultados admisibles de las herramientas nativas con el ID de la llamada. Los planes en texto y las llamadas sin ID del proveedor usan otra solicitud con la información aprobada. Si el protocolo de razonamiento necesita un estado privado, el adaptador inicia una solicitud nueva con la información revisada. El adaptador de Responses solicita que no se almacenen datos y lee la salida final completa. Las [pruebas del planificador](../../../tests/provider-runtime.test.ts) cubren los argumentos fragmentados, destinatarios no válidos, llamadas duplicadas, cancelaciones y lecturas interrumpidas. Cada acción de la página se valida por separado y comprueba la revisión antes de ejecutarse.

### Compañero de la página Hoy {#todays-companion}

Utiliza `node scripts/growth-resources.mjs --check` para comparar el [formato y ejemplos](../../../docs/growth.md) con el esquema en tiempo de ejecución y los dibujos incorporados. Para actualizarlos, ejecuta `node scripts/growth-resources.mjs --overview`. Esto también muestra 40 diseños en cuatro etapas de crecimiento en `output/playwright/growth/overview.html` y en tres láminas PNG, junto con dos ejemplos ZIP importables y un prompt de producción de ejemplo. Utiliza Chrome aislado y datos sintéticos.

Para comprobaciones dirigidas, ejecuta `npx vitest run tests/growth*.test.ts` y `npm run test:e2e -- tests/browser/growth`. El conjunto offline realiza pruebas de recuperación de arte y imágenes. Utiliza un stub de modelo local para pruebas de creación, cancelación y reintentos. Revisa el archivo de perfil y los recorridos de sincronización por separado del formato de trabajo portátil.

### Pruebas reproducibles de actualización {#repeatable-update-matrix}

Registra las entradas reales de ambas compilaciones. Usa dos copias de trabajo independientes, cada una con su propio archivo de bloqueo. Si la copia anterior no incluye el [ejecutor de la matriz de pruebas](../../../tests/sw-update-matrix.mjs), usa el de la candidata.

```bash
node tests/sw-update-matrix.mjs --record /absolute/dist COMMIT_SHA NODE_VERSION LOCKFILE_SHA256 'npm run build'
LINGFERN_SW_TEST_DIST=/absolute/candidate/dist node tests/sw-update-matrix.mjs /absolute/previous/dist /absolute/previous-retained/dist
```

Si los cuatro módulos de carga diferida (Dictionary, TreeDiagram, IpaChart y GrammarLookup) tienen los mismos hashes en la compilación anterior y en la candidata, registra otra compilación anterior en la que cambie al menos uno. Pasa su ruta como segundo argumento para probar la pestaña que sigue abierta. En los demás casos basta con la primera ruta. Un Service Worker en espera de la misma compilación no demuestra la recuperación entre compilaciones.

## Conversión local de documentos de Word {#local-word-conversion}

El adaptador opcional para macOS ejecuta convertidores con acceso a red deshabilitado por `sandbox-exec`. Coloque `pandoc` en `PATH`, más `soffice` para entrada DOC o salida DOC/PDF y `pdftotext` para entrada PDF. Los PDFs escaneados necesitan una capa de texto. Utilice formatos distintos y un destino nuevo. Entrada y salida deben caber cada una dentro de 24 MiB. [Soporte de formato en navegador](../../../docs/writing.md#storage-and-exchange)

```sh
node scripts/writing-convert.mjs source.doc converted.html
node scripts/writing-convert.mjs draft.docx exported.doc
node scripts/writing-convert.mjs draft.md exported.docx
node scripts/writing-convert.mjs source.pdf extracted.md
```

Para la exportación de DOC en navegador mediante LibreOffice, coloca `soffice` en `PATH` y detén la vista previa regular. Inicia estos comandos en terminales separadas. Utiliza un perfil sintético al validar el adaptador.

```sh
npx wrangler dev --env local --local --ip 127.0.0.1 --port 8789
node scripts/writing-doc-preview.mjs
```

Abre `http://127.0.0.1:8787` para probar la exportación a DOC. Si el archivo DOCX generado supera los 4 000 000 bytes, Lingfern usa el conversor integrado.

## Mantenimiento {#maintenance}

Para dependencias nuevas, actualiza [los créditos de la página Acerca de](../../../content/about-credits.json), ejecuta `npm run notices` y verifica `npx vitest run tests/aboutCredits.test.ts`. Asegúrate de que los enlaces de origen y las copias offline de la licencia estén presentes en el sitio compilado. Documenta cualquier recurso adaptado así como los paquetes instalados.

La [detección del idioma en el editor de árboles](../../../src/shared/tree-language.ts) utiliza el modelo ELD de tamaño extra pequeño de forma local. Comprueba `npx vitest run tests/tree-language.test.ts tests/tree-analyzers.test.ts` al cambiar la detección o la selección del [analizador](../../../docs/tree-analyzers.md).

`npm run dictionary:index` genera las sugerencias del diccionario, la tabla de formas flexionadas y los índices de categorías gramaticales. `npm run dictionary:check` los verifica sin escribir archivos.

Regenera el léxico del analizador sintáctico con `npm run tree:lexicon`. Revisa una extracción modificada con `python3 scripts/build-dictionary.py --clause-frames release.zip --check`. Las relaciones sintácticas ambiguas y las categorías no resueltas requieren revisión contextual. [Reconstrucción del modelo](../../../scripts/tree-neural/README.md) · [Paquetes de recursos](../../../community-content.md#reference-resources)

[Recuperación del código fuente](../../../docs/project-backups.md) · [Copias de seguridad de perfiles](../../../README.md#readme-backup) · [Configuración de identidad](../../../worker/identity-setup.md) · [Lanzamiento y recuperación](../../../docs/release-runbook.md)
