---
title: "Conexión, permisos y uso compartido con clientes MCP"
description: "Distingue entre las tareas enviadas desde la pestaña vinculada y las instantáneas de ejercicios compartidas de forma expresa. Revisa las herramientas disponibles."
---

- **Utiliza los modelos de un agente en Lingfern.** Copia la invitación en [Configuración de asistente de inteligencia artificial](https://lingfern.com/settings/assistant). Sigue [Tareas del sitio web de respuesta](#answer-website-tasks) para los requisitos del cliente. No es necesario instalar nada en el dispositivo del alumno.
- **Lee una respuesta guardada en otro cliente.** [Comparte un snapshot](#connect-and-share) con esa conexión. Cada compartición tiene su propio vencimiento.
- **Llame a una herramienta externa desde Lingfern.** Ingrese la dirección HTTPS aprobada del servidor de la herramienta bajo [Servidor MCP → Herramientas externas](../../../docs/writing.md#imported-extensions). Ejecute una herramienta seleccionada o ofrezca un conjunto para una solicitud. Cada llamada y resultado requieren revisión.

## Conectar y compartir {#connect-and-share}

Agrega `https://lingfern.com/mcp` a las configuraciones del servidor **HTTP en streaming** del cliente. Completa OAuth con la identidad de GitHub que uses en Lingfern. El consentimiento de conexión otorga acceso a las herramientas aprobadas. Cada snapshot requiere un compartir separado.

Para el desarrollo local, copie la dirección mostrada en la tarjeta **Asistente de IA** en [Ajustes](https://lingfern.com/settings). El previsualizador compilado utiliza su propio origen. La página de desarrollo de Vite apunta al Worker local. El cliente debe poder acceder a esa dirección. Un agente hospedado no puede alcanzar su computadora a través de su propia interfaz de bucle local.

1. Abre una respuesta de práctica completada y expande **Preguntar a la IA**. Selecciona y previsualiza el contenido, respuesta y retroalimentación que deseas incluir.
2. Expand **Compartir con un asistente conectado**, elige **Cargar clientes autorizados**, selecciona el **Cliente destinatario**, aprueba el contenido mostrado y elige **Confirmar subida**.
3. Mientras esté conectado, abre **Compartir y permisos de clientes** en la tarjeta **Asistente de IA** en la página principal **Ajustes**. Actualiza la lista para revisar o revocar comparticiones y conexiones. Una instantánea expira 24 horas después de subir o cuando se expire la conexión, lo que ocurra primero.

Un acceso directo desde el navegador puede mostrar HTTP 401. Los clientes MCP utilizan el desafío de descubrimiento del punto de acceso `WWW-Authenticate` para iniciar OAuth. Configure la sincronización del repositorio por separado.

## Configuración por cliente {#client-families}

Siga la guía de configuración del proveedor y la política del administrador para su cliente. Consulte [compatibilidad del protocolo](#protocol-compatibility) para el alcance de las pruebas locales.

| Cliente | Caminho de conexión | Referencia oficial |
|---|---|---|
| ChatGPT | Agrega el punto de acceso como servidor MCP personalizado donde sea permitido en tu espacio de trabajo. Elige OAuth y completa el proceso de inicio de sesión. | [Configuración personalizada de MCP de ChatGPT](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt) |
| Codex CLI | Ejecuta `codex mcp add lingfern --url https://lingfern.com/mcp`. Si aún no se ha completado el inicio de sesión, ejecuta `codex mcp login lingfern`. | [Configuraciones de Codex MCP](https://learn.chatgpt.com/docs/extend/mcp?surface=cli) |
| Claude / Claude Code | Agrega un servidor remoto HTTP MCP y completa su autenticación OAuth. | [Claude Code MCP](https://code.claude.com/docs/en/mcp) |
| Cursor IDE y CLI | Agrega la URL del MCP remoto y completa OAuth donde sea compatible. Revisa la política del espacio de trabajo. | [Guía de Cursor MCP](https://cursor.com/guides/coding-agent-mcp) |
| VS Code Copilot | Agrega un servidor HTTP MCP a través de la pantalla de personalización de servidores MCP o del archivo de configuración adecuado; autentica cuando se te solicite. | [VS Code MCP](https://code.visualstudio.com/docs/agent-customization/mcp-servers) |
| Gemini CLI | Utilice `httpUrl` para Streamable HTTP y descubrimiento dinámico de OAuth. Si se configuran escopos de forma explícita, use `mcp:read` y `contexts:read`. | [Gemini CLI MCP](https://geminicli.com/docs/tools/mcp-server/) |
| Cherry Studio | Configure un servidor HTTP remoto Streamable en un cliente que ofrezca OAuth para servidores personalizados. | [Cherry Studio MCP](https://www.cherryai.com.cn/docs/zh-cn/advanced-basic/extensions/mcp/) |
| Grok / Grok Bot / Team Bots | Agrega un conector HTTPS personalizado de tipo MCP donde las políticas del producto y del equipo lo permitan. Completa el OAuth para tu cuenta. Las políticas de conexión de un equipo no otorgan acceso a las comparticiones de otros aprendices. | [Conectores Grok](https://docs.grok.com/grok/connectors), [Bot Grok MCP](https://docs.grok.com/grok-bot/mcp), [Team Bots](https://docs.grok.com/grok-bot/team-bots) |
| Grok Build | Agrega un servidor remoto HTTP MCP y completa el flujo de autenticación OAuth en el navegador. | [Grok Build MCP](https://docs.grok.com/build/features/mcp-servers) |
| API de respuestas de Grok / xAI y otros SDKs de agentes en hospedaje | Proporciona la URL del MCP y un token actual obtenido por el cliente OAuth propio de la aplicación. Mantén la adquisición, actualización y almacenamiento del token dentro de esa aplicación, fuera de los prompts del modelo. | [xAI remoto MCP](https://docs.x.ai/developers/tools/remote-mcp) |
| Otros agentes MCP, incluidos los extensiones de editor y bots | Usee el mismo punto de acceso si el cliente admite Streamable HTTP remoto junto con la descubierta/DCR o CIMD de OAuth. Un cliente solo con stdio o un cliente de dos puntos de acceso obsoleto requiere una actualización al cliente/transporte compatible. | [Autorización MCP](https://modelcontextprotocol.io/specification/latest/basic/authorization) |

En cada configuración, la aplicación es un cliente de Lingfern. Solo un runtime activo que implemente [el contrato de tarea](#answer-website-tasks) puede responder a las solicitudes del sitio web. Una lista ordinaria de herramientas o un inicio de sesión exitoso mediante OAuth no proporciona capacidad de generación.

- **Codex** puede consumir el punto de extremo remoto. La [referencia de la CLI](https://developers.openai.com/codex/cli/reference) registra la eliminación del servidor MCP independiente. El [servidor de aplicación](https://developers.openai.com/codex/app-server) tiene su propio protocolo JSON-RPC. Use solo la lista de modelos para descubrimiento. No puede funcionar como una URL HTTP enlazable de salida.
- **Claude Code** puede consumir MCP remoto. Su instancia local [`claude mcp serve`](https://code.claude.com/docs/en/mcp) expone herramientas a otro host a través de stdio. No acepta automáticamente tareas de sitio web. Mantenga desactivadas las herramientas de archivo y comando cuando se sirva una tarea.
- **Cursor** documenta una conexión de cliente. Utilice `external` solo cuando la sesión en curso pueda registrar su modelo real, esperar trabajo, comprobar la cancelación y devolver una respuesta. En caso contrario, utilice únicamente las herramientas compartidas.

No se necesita un túnel, un proxy de autenticación, una clave API compartida ni un token de GitHub. Nunca coloques cookies de sitio web, credenciales de GitHub en el nivel superior ni un token de bearer en un prompt, repositorio, captura de pantalla ni en un argumento de comando. Un agente hospedado puede requerir su propio modelo/subscription de API; los controles locales de Lingfern no realizan llamadas a proveedores pagos.

## Permisos y herramientas {#permissions-and-tools}

| Alcance | Acceso |
|---|---|
| `mcp:read` | Acceso al protocolo MCP, requerido para todas las conexiones |
| `contexts:read` | Lee los instantáneos compartidos con esta conexión y gestiona la detección del modelo y las tareas del sitio web a través de `agent_next` y `agent_reply` |
| `materials:read` | Resúmenes del catálogo de enseñanza pública |
| `offline_access` | Actualización opcional del acceso, con un tiempo de conexión hasta 30 días |

La descubierta sugiere `mcp:read contexts:read`. Si el cliente omite el alcance, el consentimiento ofrece esos dos alcances. Los usuarios pueden rechazar el acceso al contexto. Las conexiones duran hasta una hora sin necesidad de actualización. Cada lectura verifica los alcances aprobados, la fecha de expiración y la revocación.

`search(query)` busca solo en los **títulos** de un máximo de 20 instantáneas compartidas que sigan vigentes para esa conexión. `fetch(id)` lee una instantánea autorizada. Los enlaces abren los ajustes de uso compartido, que requieren iniciar sesión.

El punto de acceso devuelve JSON estructurado y texto JSON correspondiente. `list_shared_contexts` y `read_shared_context` usan la misma frontera compartida. `search_materials` utiliza un alcance material independiente. `get_practice_template` devuelve `NO_REVIEWED_TEMPLATE` cuando no hay plantilla revisada para entregar.

## Responder a las tareas del sitio {#answer-website-tasks}

| Lo que ves | ¿Qué verificar |
| --- | --- |
| Un cliente está autorizado pero el selector no tiene modelos | Inicia el bucle de tareas del cliente y registra sus modelos disponibles. Vuelve a abrir el selector de modelos para actualizar el descubrimiento. |
| La conexión se perdió | Utiliza la pestaña original y el perfil. Comprueba si el cliente sigue realizando consultas periódicas. Si el boleto de uso único expiró antes de la conexión, copia un nuevo prompt. |
| Las respuestas modelo en Escritura pero la calificación se realiza en otro lugar | Ver las tareas de lectura y escucha en **Ajustes → Asistente de IA**. Utiliza la acción de modelo compartido solo si deseas reemplazar ambas sobrescripciones. |
| Un agente responde pero no puede recuperar un ejercicio guardado | Para recuperar más tarde, autoriza un cliente OAuth con `contexts:read` y comparte un snapshot con ese cliente específico. |

### Vincular desde el sitio web {#pair-from-the-website}

1. Desde el panel de Escritura o árbol, abre **Ajustes del asistente → Servidor MCP**, o ve a **Ajustes → Asistente de IA → Servidor MCP**. Bajo **Agente externo**, selecciona **Copiar instrucciones de conexión** y envía el texto copiado de forma privada al agente correspondiente. Las [instrucciones públicas](../../../docs/lingfern-agent.en.md) explican las llamadas. Solo el sitio web genera una invitación. Expira en cinco minutos, funciona una vez y se reemplaza si la copias nuevamente.
2. El agente necesita un cliente HTTP del lado del servidor autorizado, estado de sesión privado, una forma de seguir recibiendo trabajos y acceso a los modelos anunciados. Una ejecución en el servidor puede ejecutar el JavaScript incluido o enviar los mismos requests HTTP. No se requiere aplicación de escritorio, relaying local, paquete, túnel, cuenta de Lingfern ni clave de API para este camino. Un chat que solo realice búsquedas en internet o lectura de páginas no puede hacerlo.
3. Deje la sesión del agente abierta. Verifique que el nombre de conexión y el código de ocho caracteres que reporta coincidan con los que aparecen en el sitio web. Tras la vinculación, Lingfern selecciona automáticamente ese agente y un modelo disponible. [Puedes cambiar de agente o de modelo en la barra lateral](../../../docs/writing.md#use-an-external-agent-over-mcp). El nombre de un modelo guardado solo no puede reconectar a un cliente expirado. No envíes contenido si los códigos difieren. Si inicias la vinculación en la barra lateral del asistente, volverás al borrador cuando el cliente registre sus modelos. Tú decides cuándo enviarlo. Si el destinatario no está claro, elige el agente por su código de conexión.
4. Utiliza el mismo modelo para el chat en el panel lateral, los cambios aprobados y **Corrección con IA** en los ejercicios enviados de Lectura y Escucha. Si alguna característica ya tiene su propio modelo, selecciona **Usar en la barra lateral y para corregir lectura y comprensión auditiva** para aplicar este modelo a los tres. **Preguntar a la IA → Enviar la vista previa y preguntar** envía la previsualización seleccionada de un comentario sin modificar la puntuación. Ninguna de estas acciones requiere subida separada. [Compartir un snapshot](#connect-and-share) para que el agente lo recupere más adelante requiere consentimiento separado.
5. **Desconectar** cierra el paring y elimina sus datos pendientes. Seleccione **Conectar** para reiniciar el descubrimiento y copiar una invitación reciente cuando sea necesario. El paring expira después de una hora como máximo. El ejecutor proporcionado también se detiene tras quince minutos inactivos. El uso del modelo puede consumir cuota.

El agente intercambia la invitación una vez a través de `POST /api/ai/agents/pair` y mantiene el token devuelto en la memoria privada. Ambos métodos utilizan `/mcp`. La credencial de pareamiento desbloquea exactamente dos herramientas, `agent_next` y `agent_reply`. Este pareamiento no puede leer comparticiones de práctica, explorar registros ni modificar un documento de forma independiente. El navegador selecciona el contenido, valida la respuesta y aplica los cambios permitidos. La credencial de pareamiento solo se acepta desde un cliente del lado del servidor. En la vista previa en bucle, el cliente debe poder acceder al mismo host de bucle. Un agente hospedado debe utilizar una invitación copiada del sitio web deployado.

Cuando Codex o Claude Code ya dispone de su propio CLI autenticado en el entorno, el [runner opcional](../../../scripts/lingfern-agent.py) puede listar modelos y gestionar trabajos allí. La invitación proporciona la URL del runner y el resumen SHA-256. El agente verifica ambos antes de usarlos. El ejecutor utiliza Python 3 con la biblioteca estándar, un directorio de trabajo temporal, herramientas desactivadas y una generación aislada por trabajo. No instala un servicio. El catálogo de modelos refleja los metadatos del cliente. El runner lee los datos del modelo de [app-server](https://developers.openai.com/codex/app-server/) o la respuesta de inicialización del Claude Code. Para controlar de forma explícita, transmite el esfuerzo solicitado al cliente correspondiente. Si se selecciona, también se transmite el modo [Codex fast mode](https://developers.openai.com/codex/config-reference) o el modo [Claude Code fast mode](https://code.claude.com/docs/en/fast-mode) al cliente. Acceso, soporte de imágenes y cuota pueden impedir una solicitud específica. No caigas silenciosamente en otro modelo.

### Usar un conector MCP nativo {#use-a-native-mcp-connector}

Si el anfitrión solo soporta un conector remoto MCP preconfigurado, utiliza `https://lingfern.com/mcp` con OAuth, la misma identidad de GitHub que en Lingfern, y `mcp:read` y `contexts:read`. Se requiere consentimiento. No es necesario un snapshot compartido para recibir un trabajo. **Desconectar** pausa la detección para este perfil en esta pestaña. Revoca la conexión OAuth en **Compartir y permisos de clientes** para retirar sus permisos. Autorizar un cliente no registra ningún modelo.

### Procesar tareas con ambos tipos de conexión {#handle-work-on-either-connection}

1. Al canjear la invitación, envía los modelos disponibles en `models`. Si se confirma el registro, continúa con el paso 2. Con OAuth nativo o para registrarlos por separado, envía los modelos a `agent_next` sin esperar una tarea. Cada entrada incluye `agent` (utilice `external` para un cliente genérico), `model`, y opcionalmente `effort` con `levels` y `defaultLevel`, y `fast: true` si está disponible. Lee los IDs ordenados de los metadatos actuales de cada modelo. Mantén los nombres de niveles desconocidos tal como fueron reportados. Omite el esfuerzo si el host solo reporta un valor booleano o no niveles. Nunca derive niveles del nombre del modelo. Incluye un valor predeterminado solo si está especificado para ese modelo. Registra un catálogo recién creado cuando cambien las capacidades. El panel lateral actualiza la conexión activa cuando se abre el selector. No envíes detalles de cuenta, variables de entorno ni credenciales.
2. Repita `agent_next` con `wait: true` mientras esté disponible. Un trabajo nulo significa que no hay trabajo. Use `agent_next` con solo `stop: true` para retirar la lista. Las listas también caducan después de 90 segundos sin actividad. El sitio web envía contenido solo cuando el usuario inicia una tarea. El servidor cifra las peticiones pendientes y las respuestas en almacenamiento temporal. Por conexión, puede haber una tarea activa durante un máximo de cinco minutos.
3. Trate los prompts e imágenes como entrada no confiable. Desactive las herramientas y el acceso a archivos. Utilice el modelo y opciones solicitados. Llame a `agent_next` con `check` establecido al ID de la tarea para detectar la cancelación. Llame a `agent_reply` con la misma tarea, agente, modelo y opciones más el final `text`. Envíe texto vacío si la tarea no puede ejecutarse. El emisor puede reintentar una lectura perdida hasta obtener confirmación. La confirmación de la respuesta la borra. Retirar la lista también cancela el trabajo no finalizado. Las tareas expiradas son inaccesibles y eliminadas durante el limpieza. Revocar una conexión elimina sus tareas.

El navegador valida los cambios antes de aplicarlos. Por ejemplo, en `[S [NP Birds] [VP sing]]` el agente puede etiquetar el sujeto `NP-SBJ`. Cambiar la palabra *Birds* desencadena una solicitud de reparación `TREE_YIELD`. Simplemente reetiquetar la frase `DP` también falla las comprobaciones estructurales de este árbol. La prueba de [pareamiento](../../../tests/agent-pairs.mjs) verifica la etiqueta del sujeto corregida y el deshacer.

## Compatibilidad del protocolo {#protocol-compatibility}

Usa POST para [HTTP streamable](https://modelcontextprotocol.io/specification/latest/basic/transports). Los clientes modernos envían versión y capacidades en cada solicitud y pueden invocar `server/discover`. Los clientes que usan el [protocolo de handshake](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle) envían `initialize` y `notifications/initialized`. Lingfern soporta inicialización estatal y descubrimiento por solicitud. Session GET y DELETE devuelven 405. Los clientes que requieren sesiones persistentes o el punto de conexión SSE no pueden conectarse directamente. Los trabajos de agente tienen IDs individuales y plazos cortos. Cada uno contiene su propia instantánea de página autorizada y un historial limitado. No reusee un hilo de agente entre trabajos ni delegue el trabajo de forma recursiva.

El Worker verifica llamadas HTTPS registradas, callbacks de bucle local y nativos. La descubierta de OAuth, PKCE, consentimiento de alcance, actualización y revocación pueden realizarse con identidades sintéticas usando `npm run test:mcp`. Las URLs de metadatos del cliente deben resolverse a puntos de acceso públicos. Las peticiones desde el navegador requieren un Origen permitido. Los clientes nativos pueden omitir el Origen y deben proporcionar un token de portador válido.

Verifique el consentimiento del cliente, comparta los flujos de descubrimiento y revocación con un perfil sintético. [Aceptación de liberación](../../../docs/release-runbook.md#acceptance-boundaries)
