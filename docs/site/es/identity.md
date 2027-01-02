---
title: "Autenticación, sincronización con GitHub y MCP"
description: "Verifica el acceso con GitHub, la sincronización de un repositorio privado y las conexiones MCP en un entorno aislado. Revisa los ajustes de producción."
---

Para `https://lingfern.com`, reutiliza la GitHub App y las vinculaciones del Worker de producción. [`wrangler.jsonc`](../../../wrangler.jsonc) enumera las vinculaciones y los identificadores públicos de la aplicación. La guía de [publicación y recuperación](../../../docs/release-runbook.md) explica las autorizaciones y las [pruebas con proveedores reales](../../../docs/release-runbook.md#acceptance-boundaries). Registra los resultados de cada despliegue por separado.

## Desarrollo local {#local-development}

El aprendizaje local no requiere credenciales remotas.

Para una vista previa que utiliza el estado de identidad local, aplique las migraciones actuales a la base de datos emulada:

```sh
npx wrangler d1 migrations apply lingfern-identity-local --env local --local
```

Inicia la [vista previa local o los servidores de desarrollo](../../../docs/development.md#local-preview). Prueba la API con un perfil temporal del navegador. Para verificar los datos guardados, usa el mismo protocolo, host y puerto de la interfaz.

Para iniciar sesión localmente en GitHub, usa una GitHub App de desarrollo con autorización independiente. Configura `http://127.0.0.1:8787/api/auth/callback` como URL de retorno y `/api/auth/setup` como ruta de regreso tras la instalación. Para una prueba autorizada con el proveedor real, usa un repositorio privado exclusivo. Concede solo lectura de Metadata y lectura y escritura de Contents. Activa la caducidad de los tokens. No concedas permisos de correo, administración, flujos de trabajo ni creación o eliminación de repositorios.

Guarda los valores de desarrollo autorizados en `.dev.vars.local`, que Git ignora. No incluyas credenciales del servidor en Git, chats, variables `VITE_*`, capturas de pantalla ni copias de seguridad.

| Variable o vinculación | Propósito |
|---|---|
| `GITHUB_CLIENT_ID` | ID público de cliente de la aplicación de GitHub |
| `GITHUB_CLIENT_SECRET` | Canje de códigos de autorización y gestión de tokens en el servidor |
| `GITHUB_WEBHOOK_SECRET` | Comprobar la firma del webhook con el cuerpo original de la solicitud |
| `TOKEN_ENCRYPTION_KEY` | Clave estable para tokens de GitHub. Codifica 32 bytes aleatorios en Base64 estándar |
| `SHARE_ENCRYPTION_KEY` | Otra clave estable para las instantáneas temporales y las solicitudes y respuestas del agente. Codifica otros 32 bytes aleatorios en Base64 estándar |
| `GITHUB_APP_SLUG` | Identificador corto público y verificado de la aplicación, opcional. Si se omite, se usa la configuración de instalación |
| `SYNC_ENABLED` | La sincronización requiere `true` y todos los enlaces de recursos y secretos necesarios para la autenticación |

## Mantenimiento en producción {#production-maintenance}

Obtén autorización explícita para cambiar recursos, dominios, credenciales o migraciones. Revisa la configuración afectada y conserva los identificadores de producción. Guarda los secretos en el Worker y exclúyelos de las exportaciones de código y los recursos de la interfaz. Los comandos que fijan secretos pueden subir o desplegar el Worker. Sigue el procedimiento de producción autorizado.

Mantén las dos claves separadas y estables. Si se pierde la clave de tokens, los tokens de GitHub guardados quedan ilegibles. Cambiar la clave de uso compartido impide leer las instantáneas y los datos pendientes de los agentes. Revoca los permisos afectados o deja que caduquen según el plan de recuperación revisado. El servidor gestiona el cifrado y puede descifrar los datos. No hay cifrado de extremo a extremo. Revertir el código no recupera las claves ni los datos de D1.

| Endpoint | Propósito |
|---|---|
| `/api/auth/callback` | Callback de autorización de GitHub |
| `GET /api/auth/setup` | Verificar la cuenta y los permisos de la GitHub App instalada y volver a la configuración |
| `POST /api/sync/inspect` | Comprobar que el repositorio seleccionado sea privado y revisar los permisos de acceso, el contenido y la marca de perfil, si existe |
| `POST /api/sync/bind` | Tras la confirmación, volver a verificar el repositorio, crear `profile.json` si falta y guardar la vinculación |
| `/api/auth/webhook` | Webhook firmado de GitHub |
| `/mcp` | MCP mediante Streamable HTTP para instantáneas compartidas, herramientas del catálogo y tareas del agente |
| `GET /api/ai/agents?discover=1` | Consultar la disponibilidad del emparejamiento y los clientes activos del navegador y grupo de pestañas. Con la sesión iniciada también se muestran los clientes OAuth autorizados |
| `POST /api/ai/agents/pair` | Emitir un código de un solo uso, canjearlo desde el cliente previsto o desconectar el cliente emparejado |
| `POST /api/ai/agents/pair/{connectionId}` | Usar la cookie del navegador y el grupo de pestañas para enviar, consultar, confirmar o cancelar una tarea emparejada |
| `POST /api/ai/agents/{connectionId}` | Gestionar una tarea del cliente OAuth con la sesión del sitio y el token CSRF |
| `/oauth/authorize`, `/oauth/resume`, `/oauth/token`, `/oauth/register` | Autorización del proveedor, reanudación de la autorización tras iniciar sesión, emisión de tokens y registro del cliente |
| `/.well-known/oauth-authorization-server`, `/.well-known/oauth-protected-resource`, `/.well-known/oauth-protected-resource/mcp` | Descubrimiento de OAuth |

Usa una URL HTTPS autorizada y accesible para GitHub. Mantén activa la verificación SSL. Selecciona el evento `repository`. GitHub también envía `github_app_authorization`, `installation` y `installation_repositories`. GitHub no puede enviar webhooks directamente a localhost. No añadas un túnel de acceso.

## Conexiones MCP en el editor {#writing-mcp-connections}

Una misma conexión sirve para escribir, crear árboles y compañeros y evaluar ejercicios de lectura o escucha. El emparejamiento con el sitio, la lectura de ejercicios compartidos mediante OAuth y el uso de herramientas externas requieren permisos separados. Consulta la [guía para clientes](../../../docs/mcp-clients.md).

Antes de habilitar [modelos de agentes externos](../../../docs/mcp-clients.md#answer-website-tasks), aplica las migraciones autorizadas del [agente OAuth](../../../worker/migrations/0009_mcp_agents.sql) y del [emparejamiento web](../../../worker/migrations/0010_agent_pairs.sql) a la base configurada en `AUTH_DB`. Configura la clave estable `SHARE_ENCRYPTION_KEY` indicada arriba. Enruta `/api/*` y `/mcp` por el Worker sin caché y conserva las cookies y cabeceras del mismo origen. El sitio y el agente se conectan al origen desplegado. El estudiante no necesita un intermediario local. Un alojamiento exclusivamente estático no puede ejecutar estos endpoints.

El sitio emite invitaciones de un solo uso mediante `/api/ai/agents/pair`. Los clientes se conectan a `/mcp`. El token de emparejamiento solo permite usar `agent_next` y `agent_reply`. El Worker comprueba el prefijo reservado, el hash almacenado y el plazo de validez sin recurrir a los permisos de la cuenta. OAuth usa el recurso protegido y los ámbitos `mcp:read` y `contexts:read`. Ninguna vía exige una entrada en la lista de herramientas externas autorizadas. La vista previa local puede crear tablas de emparejamiento aisladas y una clave temporal. Inicia una nueva sesión al reiniciarla. Nunca actives `LOCAL_AUTH` en un despliegue público.

En `WRITING_MCP_ENDPOINTS`, separa con comas las URL HTTPS de confianza para escritura, árboles, diseños de crecimiento y evaluación de ejercicios. La URL completa, incluida la ruta, debe coincidir con la de **Servidor MCP → Herramientas externas** o la extensión de escritura. Omite parámetros de consulta, fragmentos, credenciales y puertos explícitos. Una lista vacía desactiva las conexiones salientes a herramientas. Cada usuario introduce el token Bearer en su conexión si lo necesita. [Configuración de usuario](../../../docs/writing.md#imported-extensions)

Para una prueba local, sustituye la URL de ejemplo en `npm run preview -- --var WRITING_MCP_ENDPOINTS:https://tools.example/mcp` por la URL pública del servicio de confianza. No pases credenciales por la línea de comandos. El proxy exige una coincidencia exacta de la URL y rechaza las redirecciones. Limita las solicitudes a destinos públicos y conserva la CSP de mismo origen. El proxy no puede acceder a la dirección de bucle local del estudiante ni ejecutar programas en su equipo. Un servicio stdio requiere un puente Streamable HTTP con autenticación y gestión independiente. Nunca expongas un intérprete de comandos de uso general, acceso al sistema de archivos ni un proxy abierto.

Las solicitudes a modelos y herramientas usan rutas separadas del mismo origen. El Worker autentica las solicitudes al modelo con la clave del proveedor elegido. Envía el token de corta duración de cada herramienta solo a su servidor autorizado. Excluye los cuerpos de las solicitudes y las cabeceras de autorización de los registros, la caché y los análisis. Las tareas emparejadas usan la cookie del navegador y el grupo de pestañas. Las de OAuth requieren una sesión iniciada en el sitio, protección CSRF y un permiso propio del cliente. Ambas vías mantienen sus credenciales separadas. Los datos de la tarea permanecen cifrados hasta la cancelación, la confirmación de recepción o la limpieza tras caducar.

## Comprobaciones al cambiar estas rutas {#verification-when-these-paths-change}

Ejecuta `npm run test:sync` y `npm run test:mcp` con identidades de prueba aisladas. Documenta por separado las pruebas autorizadas con servicios reales. Consulta el [alcance de la verificación](../../../docs/release-runbook.md#acceptance-boundaries).

La prueba opcional `npm run test:mcp -- --check-share-expiry` reduce a cinco minutos la vigencia de una instantánea compartida sintética. Reserva tiempo adicional para la preparación y las demás [pruebas de MCP y del ciclo de vida de las instantáneas](../../../tests/mcp-worker.mjs).
