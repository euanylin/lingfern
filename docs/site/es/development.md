---
title: "Desarrollo local y comprobaciones de Lingfern"
description: "Inicia una vista previa, verifica el sitio compilado y diagnostica problemas de carga o de conversión de documentos en el entorno de desarrollo."
---

## Vista previa local {#local-preview}

Siga los comandos de [configuración](../../../README.md#readme-development) para un entorno construido [Hoy](http://127.0.0.1:8787/today). Utilice Node.js desde [`.nvmrc`](../../../.nvmrc) y ejecute los comandos en la raíz del repositorio. Utilice perfiles sintéticos.

Para edición en tiempo real, ejecuta `npm run dev` en un segundo terminal. Vite redirige las solicitudes de API, MCP y OAuth al Worker en `127.0.0.1:8787`. Cada puerto tiene su propio almacenamiento en el navegador. Para editar junto con Playwright, usa `npm run dev -- --port 5197 --strictPort` para que el servidor de fixtures pueda utilizar 5173.

En la vista local predeterminada, una solicitud a `/api/session` devuelve HTTP 503 con `AUTH_NOT_CONFIGURED`. [Verificación del trabajador](../../../scripts/check-worker.mjs) confirma esta respuesta. Los perfiles locales, Hoy y Acerca siguen funcionando. Utiliza `npm run test:mcp` para el cliente aislado y los flujos de pareamiento.

## Comprobaciones {#checks}

```sh
npm run check -- --plan
npm run check
npm run check -- --full --browser
```

[Selección](../../../scripts/local-check.mjs) utiliza rutas no aprobadas. Usa `--full` para incluir trabajo aprobado, `--browser` para la cobertura de interacciones y `--serial` para limitar a un trabajador a Vitest y Playwright. El ejecutor de pruebas integrado de Node mantiene sus propias configuraciones de concurrencia. La comprobación local completa ejecuta lint, pruebas portables, validación de exportación de fuentes, la compilación, comprobaciones de assets, un ensayo de despliegue y un Worker aislado. No publica la compilación.

| Verificaciones separadas | Cuándo usarlo |
| --- | --- |
| `npm run check:repo` · `npm run check:workflow` | Documentación antes de la instalación de dependencias o cambios en el flujo de trabajo mismo |
| `npm run test:source-evidence` | Preparación de fuentes con copias originales conservadas fuera del checkout público |
| `npm run test:worker -- --isolated` | Inicia un Worker temporal local usando el sitio completo, verifica las rutas públicas y privadas y asegúrate de que los ZIPs de recursos estén correctamente cargados sin utilizar el puerto de vista previo. |
| `npm run test:worker` · `npm run test:first-screen` | Comprueba la vista previa en ejecución en 8787 contra `dist` y mide Today en contextos de Chrome nuevos para todos los 14 idiomas. |
| `npm run test:sync` · `npm run test:mcp` | Ejercita al Worker local, bases de datos temporales D1 y proveedores simulados. Añade `-- --check-share-expiry` al test de MCP para verificar la expiración. |
| `npm run worker:types -- --check` | Después de cambios en la configuración del Worker o en Wrangler |
| `npm run test:e2e -- tests/browser/writing` | Escribir contra la construcción actual. Dejar 5173 libre para fixtures de prueba |
| `npm run test:offline` · `npm run test:update` | Fijos en modo offline y recuperación de actualizaciones. Para comparar una versión anterior use `node tests/sw-update.mjs --previous-dist=/path/to/previous/dist` |

La suite completa para navegador local requiere Chrome y el motor web Playwright WebKit. Instale el último con `npx playwright install webkit`. Compile antes de ejecutar `npm run test:e2e`. La suite puede reutilizar una vista en ejecución en 8787 y un servidor **test-fixtures** en 5173. Un servidor Vite regular en 5173 sirve datos diferentes. Mantén la construcción estable durante las pruebas. Ejecuta `npm run test:offline` por separado con el puerto 8788 disponible.

Utiliza `node tests/sw-update.mjs --assistant-recovery --previous-dist=/path/to/previous/dist` con un build distinto que incluya configuraciones compartidas de modelo y MCP. Esto activa una actualización real del servicio worker en un perfil de navegador temporal, verifica la clave cifrada, las opciones de modelo global y de lectura, y el punto de conexión MCP en modo offline, luego compara la clave recuperada con una respuesta sintética.

### Paquetes de producción {#production-bundles}

Ejecuta `npm run build` seguido de `npm run check:dist`. La comprobación de [recursos](../../../scripts/check-dist.mjs) verifica el service worker y los archivos públicos. El límite predeterminado en JavaScript es de 500,000 bytes por archivo en `dist/assets`, incluyendo los módulos workers. El diseño del diagrama, el analizador y los fragmentos de Graphviz tienen límites separados de 600,000, 680,000 y 850,000 bytes respectivamente. [Grupos de fragmentos](../../../scripts/build-chunks.ts) mantienen los datos de características y el código del editor detrás de sus importaciones lentas. [División del motor](../../../scripts/bundle-modules.ts) maneja dependencias ESM preempaquetadas. Después de cambiar estas dependencias, realiza pruebas de edición de Word, importación de PDF y recuperación offline contra la vista previa generada.

### Guías y página «About» {#guides-and-about}

La [guía en inglés](../../../README.md) y las guías traducidas en idioma 13, que se encuentran en la sección `docs/README.*.md`, comparten los mismos destinos y puntos de referencia. La guía en chino simplificado utiliza `zh-CN` en su nombre de archivo y `zh-Hans` en las [cadenas de interfaz](../../../src/locales/zh-Hans/messages.json). Asocie los nombres de control con cada idioma. Ejecute `npm run check:repo` para verificar los enlaces, comandos y etiquetas.

[Acerca de](../../../src/app/About.tsx) muestra la misma [copia en inglés](../../../src/app/aboutCopy.ts) en todos los idiomas. El enlace de regreso y los [metadatos](../../../src/shared/seo.ts) siguen el idioma de la interfaz. Revise el [catálogo de créditos](../../../content/about-credits.json) y las notificaciones de origen junto con ellos. Un cambio en About, sus créditos, una notificación recibida o un ajuste de idioma `seo.json` afecta al sitio generado. Después de construirlo, ejecuta `npx vitest run tests/aboutCredits.test.ts tests/seo.test.ts` y `npm run test:e2e -- tests/browser/about`. Incluye las [verificaciones offline](../../../tests/offline/about.spec.ts) para enlaces de licencia locales.

El índice del paquete [indirect package index](../../../content/about-packages.json) proviene de los mapeos de fuentes del build del navegador y de los módulos que aportan código al service worker y al servidor. Ejecuta `node scripts/about-packages.mjs` después de un build para comparar el índice. Cuando cambien las dependencias, ejecuta `node scripts/about-packages.mjs --write`, revisa la diferencia y vuelve a construir. El [script de auditoría](../../../scripts/about-packages.mjs) mantiene notificaciones separadas para las copias del mismo paquete. Es necesario revisar los componentes WebAssembly, los fuentes, los datos y los iconos por separado, utilizando las notificaciones correspondientes a cada componente.

### Mantenimiento del sitio de documentación {#documentation-site}

La lista pública se encuentra en `docs/site/catalogue.json`. Añade cada tutorial en Markdown al directorio `docs/site/<locale>` de cada idioma. Incluye `title` y `description` en los metadatos iniciales. Mantén estables e iguales en todos los idiomas los identificadores de artículo y de sección, como `{#check}`. Usa datos ficticios en las capturas de `public/docs-media`. Excluye los registros privados, las notas históricas y las fuentes restringidas.

Actualiza a la vez la referencia original y sus traducciones. Revisa los enlaces, el código y los ejemplos antes de cambiar el valor SHA-256 `digest` del archivo fuente y la fecha `updated`. Ejecuta `npm run build` y `npm run test:worker -- --isolated`. Prueba `/docs` con el idioma del navegador y con la selección manual. Comprueba que el artículo se abre sin JavaScript y que los enlaces de sección funcionan tras recargar la página.

### Solicitudes del asistente {#assistant-requests}

Escribir, estructuras de árboles, creación de compañeros y evaluación de práctica comparten el [selección de modelo](../../../src/app/api/AssistantModels.tsx). Para los modelos de API, las cuatro rutas de asistentes permiten límites opcionales al proveedor. Anthropic Messages requiere `max_tokens`. El Worker utiliza el valor del catálogo de modelos, consulta el modelo cuando es necesario y recurre a 8192 solo si ni el catálogo ni el modelo proporcionan un valor. El cliente detiene una solicitud tras cinco minutos sin datos. Los flujos activos no tienen límite de tiempo global. Respuestas, eventos y argumentos de herramientas individuales still tienen guardas de memoria. Un stop basado en longitud de proveedor requiere un retry manual.

Ejecuta `node tests/assistant-worker.mjs` desde la raíz del proyecto. El [test del Worker local](../../../tests/assistant-worker.mjs) intercepta cada solicitud de upstream. Incluye las cuatro rutas de inteligencia artificial, incluyendo respuestas, además de un servidor de herramienta SDK, lista exacta de permisos, formato JSON y respuestas en flujo, división de Unicode, errores de proveedor, fallback de herramientas y solicitudes concurrentes. No requiere claves ni ejecución de vista previa. Utilice los suites de navegador para el comportamiento de documentos, árboles, compañeros y calificación.

[Pairing de sitio web](../../../worker/agentPairs.ts) y [clientes OAuth](../../../docs/mcp-clients.md#use-a-native-mcp-connector) comparten la [implementación de la cola de tareas](../../../worker/agents.ts) con tablas separadas y autorización. Un código de uso único establece solo un destinatario de tarea. El acceso desde el navegador requiere un cookie HttpOnly del mismo origen y un grupo por pestaña, por perfil. El Worker hashifica la invitación, el token del cliente y la prueba del navegador antes de almacenarla. Los cuerpos de tareas pendientes y las respuestas utilizan AES-GCM con el destinatario, el trabajo y la dirección como datos adicionales. Cada cola acepta un solo trabajo no vencido. Un reclamo cambia su estado de forma atómica. Un lote [D1](https://developers.cloudflare.com/d1/worker-api/d1-database/#batch) aplica el estado de la cola y las partes cifradas juntas. El reconocimiento elimina sus fragmentos cifrados. [Requisitos para la implementación](../../../worker/identity-setup.md#writing-mcp-connections)

Ejecuta `npm run test:mcp` con un sitio web completo para probar OAuth, la conexión de sitio web, la validación de opciones, la entrega de respuestas y la cancelación. El [prueba en navegador aislado](../../../tests/agent-pairs.mjs) intercede todas las solicitudes dirigidas a la orígen público y ejecuta el [código de configuración confiable](../../../docs/lingfern-agent.en.md) con un agente simulado. El [adaptador de CLI de prueba](../../../tests/browser/agent-pairing.spec.ts) utiliza Python 3 con ejecutables sintéticos en un PATH privado. Ni uno ni otro demuestra acceso a un modelo externo. El [servidor de aplicación Codex](https://developers.openai.com/codex/app-server) proporciona metadatos. La generación utiliza [Codex exec](https://developers.openai.com/codex/cli/reference) o [Claude Code print mode](https://code.claude.com/docs/en/cli-reference) solo cuando el agente correspondiente ejecuta el helper opcional. No incluir datos de tarea ni de imagen en los argumentos del proceso.

[Pedir propiedad](../../../src/app/api/request.ts) y [validación](../../../src/app/api/turn.ts) siguen los patrones de cancelación y reparación en Vercel's [chat](https://github.com/vercel/ai/blob/main/packages/ai/src/ui/chat.ts) y [parser de herramientas](https://github.com/vercel/ai/blob/main/packages/ai/src/generate-text/parse-tool-call.ts). Una solicitud cancelada o sustituida no puede completar un turno posterior. Un fallo en la validación puede desencadenar una corrección. Una interrupción de transporte finaliza el turno.

El [decodificador compartido](../../../src/shared/providerStream.ts) verifica la finalización antes de devolver una acción. Para cambios en el protocolo de arriba, compara el [manejo de la opción de OpenAI](https://github.com/openai/openai-node/blob/main/src/lib/ChatCompletionStream.ts), los [bloques de contenido de Anthropic](https://github.com/anthropics/anthropic-sdk-typescript/blob/main/src/lib/MessageStream.ts) y el [manejo de líneas en eventsource-parser](https://github.com/rexxars/eventsource-parser/blob/main/src/parse.ts). El editor sigue verificando el destino y la revisión antes de guardar.

La descubrimiento de catálogos sigue [paginación de Claude](https://platform.claude.com/docs/en/api/models/list) y [tokens de página de Gemini](https://github.com/googleapis/googleapis/blob/master/google/ai/generativelanguage/v1beta/model_service.proto) en la URL del proveedor original. Las puertas de acceso personalizadas pueden proporcionar una lista, `data` o `models`. El descubrimiento nunca sigue una URL proporcionada por el servidor.

El [proxy de salida](../../../worker/externalMcp.ts) implementa un subconjunto limitado de [HTTP Streamable](https://modelcontextprotocol.io/specification/latest/basic/transports/streamable-http). Realiza pruebas de descubrimiento modernas de forma independiente de [la inicialización y gestión de sesiones legacy](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports). El navegador no utiliza un token de servidor persistente. El [SDK oficial](https://github.com/modelcontextprotocol/typescript-sdk) gestiona el tráfico de entrada MCP y proporciona el servidor de pruebas. Su [validador de navegador](https://github.com/cfworker/cfworker/tree/main/packages/json-schema) verifica entradas y salidas estructuradas en un trabajador web con tiempo limitado. Dialectos desconocidos y referencias no resueltas bloquean la ejecución o el intercambio de resultados. `tests/mcp-transport.test.ts` incluye el adaptador y `tests/browser/assistant-runtime.spec.ts` ejerce la interfaz gráfica con un servidor local de SDK y un modelo sintético.

El [planner](../../../src/app/api/toolLoop.ts) tiene un registro por turno. Chat Completions, Mensajes, Respuestas y resultados de herramientas nacionales compatibles con Gemini se registran por ID de llamada. Los planes de texto y los IDs de proveedores omitidos utilizan un proceso separado con evidencia aprobada. Para protocolos de razonamiento que necesitan estado privado, el adaptador realiza una pasada nueva con evidencia revisada. El adaptador de respuestas no requiere almacenamiento y lee el snapshot de salida completado. Las pruebas del [planificador](../../../tests/provider-runtime.test.ts) abarcan argumentos divididos, destinatarios inválidos, llamadas duplicadas, cancelaciones y lecturas interrumpidas. Una acción de página permanece separada del planificación y pasa por sus propias validaciones y revisiones.

### Compañero de la página Hoy {#todays-companion}

Utiliza `node scripts/growth-resources.mjs --check` para comparar el [formato y ejemplos](../../../docs/growth.md) con el esquema en tiempo de ejecución y los dibujos incorporados. Para actualizarlos, ejecuta `node scripts/growth-resources.mjs --overview`. Esto también genera diseños 40 en cuatro puntos de crecimiento para `output/playwright/growth/overview.html` y tres hojas PNG, junto con dos ejemplos ZIP importables y un prompt de producción de ejemplo. Utiliza Chrome aislado y datos sintéticos.

Para comprobaciones dirigidas, ejecuta `npx vitest run tests/growth*.test.ts` y `npm run test:e2e -- tests/browser/growth`. El conjunto offline realiza pruebas de recuperación de arte y imágenes. Utiliza un stub de modelo local para pruebas de creación, cancelación y reintentos. Revisa el archivo de perfil y los recorridos de sincronización por separado del formato de trabajo portátil.

### Pruebas reproducibles de actualización {#repeatable-update-matrix}

Registra los inputs reales de ambas versiones, cada una procedente de un checkout independiente con su propio archivo de bloqueo. Utiliza el [matrix runner](../../../tests/sw-update-matrix.mjs) si el checkout más antiguo no lo tiene.

```bash
node tests/sw-update-matrix.mjs --record /absolute/dist COMMIT_SHA NODE_VERSION LOCKFILE_SHA256 'npm run build'
LINGFERN_SW_TEST_DIST=/absolute/candidate/dist node tests/sw-update-matrix.mjs /absolute/previous/dist /absolute/previous-retained/dist
```

Proporciona un sucesor de pestaña separada de retención solo cuando la construcción anterior comparte los cuatro chunks lentos (Dictionary, TreeDiagram, IpaChart y GrammarLookup) con el candidato. Los trabajadores que esperan en la misma construcción no pueden demostrar la recuperación entre versiones.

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

## Mantenimiento {#maintenance}

Para dependencias nuevas, actualiza [Sobre créditos](../../../content/about-credits.json), ejecuta `npm run notices` y verifica `npx vitest run tests/aboutCredits.test.ts`. Asegúrate de que los enlaces de origen y las copias offline de la licencia estén presentes en el sitio compilado. Documenta cualquier recurso adaptado así como los paquetes instalados.

[Deteción de lenguaje por árbol](../../../src/shared/tree-language.ts) utiliza el modelo ELD de tamaño extra pequeño de forma local. Comprueba `npx vitest run tests/tree-language.test.ts tests/tree-analyzers.test.ts` al cambiar la detección o la selección del [analizador](../../../docs/tree-analyzers.md).

Regenera el lexicon de árbol con `npm run tree:lexicon`. Revisa una extracción modificada con `scripts/build-dictionary.py --clause-frames <source-zip> --check`. Los anclajes ambiguos y las categorías no resueltas requieren revisión contextual. [Reconstrucción del modelo](../../../scripts/tree-neural/README.md) · [Paquetes de recursos](../../../community-content.md#reference-resources)

[Recuperación de fuentes](../../../docs/project-backups.md) · [Copias de seguridad de perfiles](../../../README.md#readme-backup) · [Configuración de identidad](../../../worker/identity-setup.md) · [Lanzamiento y recuperación](../../../docs/release-runbook.md)
