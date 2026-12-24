---
title: "Autenticación, sincronización con GitHub y MCP"
description: "Verifica el acceso con GitHub, la sincronización de un repositorio privado y las conexiones MCP en un entorno aislado. Revisa los ajustes de producción."
---

Reutilice los binds existentes del aplicativo y del Worker de producción para `https://lingfern.com`. [`wrangler.jsonc`](../../../wrangler.jsonc) lista los binds e identificadores públicos de la App. [Lanzamiento y recuperación](../../../docs/release-runbook.md) define la autorización y [verificaciones del proveedor real](../../../docs/release-runbook.md#acceptance-boundaries). Registre el resultado por despliegue separadamente.

## Desarrollo local {#local-development}

El aprendizaje local no requiere credenciales remotas.

Para una vista previa que utiliza el estado de identidad local, aplique las migraciones actuales a la base de datos emulada:

```sh
npx wrangler d1 migrations apply lingfern-identity-local --env local --local
```

Inicia los [servidores de vista local o de desarrollo](../../../docs/development.md#local-preview). Utiliza un perfil de navegador temporal para pruebas de API y mantiene la misma orígen del frontend al verificar los datos guardados.

La autenticación local requiere un aplicativo de GitHub desarrollado con autorización separada. Su callback es `http://127.0.0.1:8787/api/auth/callback`, y la respuesta de instalación es `/api/auth/setup`. Para una verificación de proveedor real autorizado, seleccione un repositorio privado dedicado con permisos de lectura de metadatos, lectura/escritura de contenido y expiración de token. Mantén fuera del App los permisos de correo, administración, flujo de trabajo, creación y eliminación de repositorios.

Coloca los valores de las variables de desarrollo autorizadas en ignorados `.dev.vars.local`. Mantén los valores del servidor fuera de Git, chats, `VITE_*`, capturas de pantalla y respaldos.

| Variable/ligadura | Propósito |
|---|---|
| `GITHUB_CLIENT_ID` | Identificador del cliente de la aplicación pública |
| `GITHUB_CLIENT_SECRET` | Operaciones de código y tokens del lado del servidor |
| `GITHUB_WEBHOOK_SECRET` | Verificación de webhook con cuerpo sin firmar |
| `TOKEN_ENCRYPTION_KEY` | Bytes estables 32 aleatorios en base64 estándar para tokens de GitHub |
| `SHARE_ENCRYPTION_KEY` | Una clave Base64 de 32 bytes estable diferente para compartimentos temporales, solicitudes de agente y respuestas |
| `GITHUB_APP_SLUG` | Slug público verificado opcional; en caso contrario, utilizar las configuraciones de instalación |
| `SYNC_ENABLED` | Debe ser `true` junto con los binds de identidad requeridos/secretos para la disponibilidad de sincronización |

## Mantenimiento en producción {#production-maintenance}

Los cambios en recursos, dominio, credenciales y migración requieren aprobación concreta. Revise la configuración afectada y conserve los IDs de producción. Almacene secretos en el Worker fuera de las exportaciones de fuentes y de los activos del frontend. Los comandos de entrada secreta pueden subir o desplegar una versión de Worker, por lo que siga el procedimiento de producción aprobado.

Las claves de token y de compartir deben permanecer distintas y estables. Pérdida de la clave de token hace que los tokens de arriba sean inreadables; la rotación de la clave de compartir hace que los snapshots existentes y los payloads pendientes de agentes sean inreadables. Revócalos o expíralos en los concedimientos afectados según un plan de rotación o recuperación revisado. El cifrado gestionado por servidor no es cifrado de punta a punta; el rollback del código no restaura las claves ni los datos D1.

| Punto de terminación | Propósito |
|---|---|
| `/api/auth/callback` | Callback de autorización de GitHub |
| `/api/auth/setup` | Cuenta verificada/instalación/configuración de repositorio |
| `/api/auth/webhook` | Webhook firmado de GitHub |
| `/mcp` | Streamable HTTP MCP para snapshots compartidos, herramientas de catálogo y tareas de agente |
| `GET /api/ai/agents?discover=1` | Disponibilidad de parejas y clientes activos para este navegador y pestaña. Una sesión autenticada también puede detectar clientes autorizados OAuth. |
| `POST /api/ai/agents/pair` | Emite un boleto de uso único, réstalo desde el cliente indicado o desconéctalo del cliente asociado |
| `POST /api/ai/agents/pair/{connectionId}` | Envíe, pase, confirme o cancele un trabajo emparejado con el cookie del navegador y el grupo de pestañas |
| `POST /api/ai/agents/{connectionId}` | Gestionar un trabajo de cliente de OAuth con la sesión del sitio web y el token CSRF |
| `/oauth/authorize`, `/oauth/resume`, `/oauth/token`, `/oauth/register` | Autorización del proveedor, resumen, token y registro del cliente |
| `/.well-known/oauth-authorization-server`, `/.well-known/oauth-protected-resource`, `/.well-known/oauth-protected-resource/mcp` | Descubrimiento de OAuth |

Los webhooks requieren HTTPS y verificación SSL accesibles. Seleccione el evento `repository`; GitHub también proporciona `github_app_authorization`, `installation` y `installation_repositories`. localhost sin protección no puede recibir entregas; no agregue un túnel de acceso.

## Conexiones MCP en el editor {#writing-mcp-connections}

La misma conexión también puede utilizarse para la escritura, la estructuración de árboles, la creación de herramientas y la evaluación de textos leídos o escuchados. La asociación de sitios web, el acceso a ejercicios compartidos mediante OAuth y el acceso a herramientas externas requieren permisos separados. Para obtener información sobre cómo configurar esto, consulte la [guía del cliente](../../../docs/mcp-clients.md).

Para los modelos de [agente externo](../../../docs/mcp-clients.md#answer-website-tasks), aplica las migraciones de [agente OAuth](../../../worker/migrations/0009_mcp_agents.sql) y [pareamiento de sitio](../../../worker/migrations/0010_agent_pairs.sql) al `AUTH_DB` configurado antes de habilitar el sitio. Establece el `SHARE_ENCRYPTION_KEY` establecido anteriormente. Mantenga `/api/*` y `/mcp` dirigidos al Worker, preserve los cookies y encabezados de mismo origen, y evite los cachés. El sitio web y el agente se conectan al origen desplegado. Los estudiantes no necesitan un relé local. Un host estático no puede ejecutar los puntos de extremo.

El sitio web emite invitaciones de uso único a través de `/api/ai/agents/pair`. Existe una URL de MCP, `/mcp`. Un portador de paring puede utilizar solo `agent_next` y `agent_reply`. El Worker compara su prefijo reservado y verifica el digest y la alquiler almacenados, sin recurrir a permisos de cuenta. Los clientes OAuth utilizan el recurso protegido y los ámbitos existentes, incluyendo `mcp:read` y `contexts:read`. Ninguna de las rutas requiere una entrada en la lista de permisos de salida. La vista previa local puede crear sus propias tablas de pareamiento aisladas y una clave de encriptación volátil. Reinicia la sesión después de reiniciar esa vista previa. Nunca habilites `LOCAL_AUTH` en un despliegue público.

Establece `WRITING_MCP_ENDPOINTS` en una lista separada por comas de URLs de puntos de conexión HTTPS de confianza para conexiones de salida desde Writing, estructuras de árboles, artefactos de crecimiento y evaluación de práctica. Utiliza la URL completa, incluyendo el camino, exactamente como se ingresó en **Servidor MCP → Herramientas externas** o la extensión de Writing. Omite los parámetros de consulta, fragmentos, credenciales y puertos explícitos. Una lista permitida vacía desactiva el adaptador de salida. Los usuarios introducen cualquier token de acceso en sus propias configuraciones de conexión. [Configuración del usuario](../../../docs/writing.md#imported-extensions)

Para una prueba local, utiliza `npm run preview -- --var WRITING_MCP_ENDPOINTS:https://tools.example/mcp` sustituyendo la URL del servicio público de confianza. Nunca pases credenciales por la línea de comandos. El proxy verifica la URL exacta y niega los redirecciones. Mantén la ruta de recuperación solo para uso público y el CSP de mismo origen. No puede alcanzar el bucle del usuario o iniciar un ejecutable local. Un servicio stdio requiere un puente HTTP Streamable administrado y autenticado por separado. Nunca exponga una shell general, sistema de archivos o un proxy de red abierto.

Los modelos y los pedidos de herramientas utilizan rutas separadas con el mismo origen. Solo los pedidos de herramientas aprobados pueden transportar el token de autorización temporal del servidor. El Worker debe ver la clave del proveedor seleccionada para construir la autenticación hacia arriba. Mantenga los cuerpos de solicitud y los encabezados de autorización fuera de los registros, cachés y análisis. La ruta del agente utiliza la sesión del sitio web autenticada, protección CSRF y un otorgamiento OAuth separado. Almacena los cargas de trabajo encriptadas hasta que se cancela, se reconoce o se realiza el limpieza por caducidad. Los dos caminos no intercambian credenciales.

## Comprobaciones al cambiar estas rutas {#verification-when-these-paths-change}

Utilice `npm run test:sync` y `npm run test:mcp` con identidades sintéticas aisladas. Registre cualquier evidencia de proveedor real autorizada por separado. [Límites de aceptación](../../../docs/release-runbook.md#acceptance-boundaries)

Permita cinco minutos para la prueba opcional de vencimiento acelerado con `npm run test:mcp -- --check-share-expiry`. [Verificación de ciclo de vida de MCP y compartir](../../../tests/mcp-worker.mjs)
