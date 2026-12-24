---
title: "Validación de versiones y recuperación de Lingfern"
description: "Guía de mantenimiento para verificar permisos y versiones candidatas, registrar el despliegue y la sincronización del código y determinar el alcance de la recuperación."
---

Utilice este procedimiento para la publicación autorizada o recuperación de producción. Verifique el origen en vivo y el estado de despliegue. [Configuración local y comprobaciones](../../../docs/development.md)

## Alcance de la validación {#acceptance-boundaries}

Reutilice la evidencia aceptada solo cuando el origen, la configuración y el comportamiento que cubre sigan siendo coincidentes. La aceptación rutinaria del sitio web incluye accesibilidad local y regresiones en respuesta. Se requiere una matriz separada para dispositivos físicos, operadores o corrección solo cuando el mantenedor defina ese alcance.

Validar la identidad real y la sincronización entre dispositivos con una cuenta sintética autorizada y un repositorio. Incluya aislamiento de cuentas, cambios ofline concurrentes, reintentos y eliminación. Utilice acciones sintéticas de vida breve para verificar la expiración, descubrimiento, revocación y rechazo del portador de MCP. Observaciones con expiración natural prolongada, recuperación tras pérdida de clave y rendimiento de red nacional requieren su propia evidencia.

La enseñanza y las auditorías de fuentes establecen soporte para las combinaciones de tarea y fuente inspectadas. Reportar el comportamiento de práctica medido independientemente de la capacidad o resultados de aprendizaje. [Matriz de cobertura de enseñanza](../../../docs/teaching-coverage-matrix.md)

Elige [verificaciones locales](../../../docs/development.md#checks) para el comportamiento afectado. Incluye fallos de transacción y de importación, conflictos, eliminación y retransmisión, aislamiento de cuentas, vencimiento y revocación, y recuperación de actualizaciones en línea donde sea aplicable. Registra los resultados sintéticos y de proveedor real por separado.

## Autorización y orden de ejecución {#authorization-and-order}

Solicitar una publicación en sitio autoriza esta secuencia. Ejecute los controles locales aplicables, verifique un despliegue directo en Cloudflare, luego sincronice la misma fuente con GitHub sin CI de GitHub. Utilice solo la excepción de control principal limitado cuando sea necesario. La preparación y verificación locales utilizan la vista previa local.

Para trabajos de documentación fuera de la construcción y los assets servidos del sitio web, utiliza las [pruebas del repositorio](../../../tests/repository.test.mjs). Una publicación de origen independiente requiere su propio alcance autorizado. La excepción main-check a continuación está limitada a la secuencia verificada de liberación del sitio web.

Los ajustes generan [instrucciones de conexión](../../../src/app/api/agentPrompt.ts) según los métodos disponibles. La compilación extrae el conector HTTP de los clientes alojados de la [guía del agente](../../../docs/lingfern-agent.en.md). [Acerca, sus créditos y las descripciones en otros idiomas](../../../docs/development.md#guides-and-about) también están incluidos en el sitio, así como los avisos bajo `public/`.

Mantén "Checks" y "Deploy" desactivados en GitHub. Preserva sus [guardas de verificación](../../../tests/ci-verification.test.mjs) y utiliza secretos de menor privilegio. Habilitar, desencadenar o reejecutar un flujo de trabajo requiere autorización explícita del mantenedor. Utiliza `[skip ci]` como guardia adicional en el commit.

Cambios en recursos/cuentas/dominios, nuevas migraciones incompatibles, rotación de secretos, restauración de datos de producción, acciones destructivas o bypasses de protecciones ampliadas requieren su propio alcance explícito. La publicación rutinaria mantiene el cuenta existente, el trabajador, el dominio, los enlaces y los secretos estables. N jamás solicites valores de secretos en chat.

## 1. Preparar el código fuente exacto {#1-prepare-the-exact-source}

1. Revisa el checkout, el puntero remoto actual, la protección de ramas y el estado de Cloudflare. Preserva el trabajo no commitado y la historia de Git. No utilices reset, clean ni force-push. Sigue el [procedimiento de copia de seguridad del proyecto](../../../docs/project-backups.md) antes de realizar modificaciones y antes de la entrega, a menos que el mantenedor excluya expresamente las copias de seguridad.
2. Complete las [verificaciones locales](../../../docs/development.md#checks) correspondientes en la fuente estable.
3. Revise el borde de exportación actual en `scripts/release-files.mjs`. `npm run release:files -- --check` verifica la fuente permitida sin realizar una copia. Si la publicación requiere una exportación, pase un nuevo destino absoluto. Utilice el inventario resuelto por el script a partir de la fuente revisada.
4. Registra hashes de fuentes, versiones de Node/lockfile, hashes de configuración y migración, catálogo de recursos, banderas de compilación y el tamaño/SHA de cada archivo publicado. Excluye originales privados, evidencias, credenciales, perfiles reales, datos del navegador, respaldos, dependencias y salidas de diagnóstico. Mantenga las notificaciones de terceros y los registros de fuentes precisas; las fuentes no modificadas no requieren un nuevo examen de derechos general.
5. Para el lanzamiento de un sitio web, compila una vez a partir de la fuente revisada. Ejecuta `npm run check:dist`, `npm run deploy:check` y `npm run test:worker -- --isolated` sobre ese resultado. Reutiliza estos resultados de [comprobaciones locales](../../../docs/development.md#checks) cuando los inputs y el output no han cambiado. La comprobación de pruebas verifica el empaquetado. Las validaciones en entorno de staging y producción siguen a continuación.

## 2. Conservar la configuración de producción {#2-preserve-production-configuration}

Revise la configuración del [Worker](../../../wrangler.jsonc) contra la [guardia de liberación](../../../scripts/release-config.mjs) y los [pruebas de aislamiento local](../../../tests/repository.test.mjs). La [configuración de identidad](../../../worker/identity-setup.md) abarca callbacks, permisos y manejo de claves.

No ejecute nuevamente migraciones existentes ni exporte datos privados de producción para una liberación ordinaria. Revise los requisitos de migración y recuperación cuando esos caminos cambien realmente; el rollback del código no anula cambios en D1 ni en claves.

## 3. Desplegar y verificar {#3-deploy-and-verify}

Utiliza el inicio de sesión local de Cloudflare con las [funciones de liberación protegidas](../../../scripts/deploy-verified.mjs). La entrada del CLI y `npm run deploy` requieren un contexto protegido de GitHub Actions. Para una liberación local, utiliza las funciones compartidas con operaciones autenticadas de Wrangler. [Pruebas de staging, promoción y rollback](../../../tests/deployment.test.mjs)

1. Registra la implementación actual, la configuración y los hashes de entrada y Service Worker.
2. Verifica el candidato y el sitio promocionado contra la misma versión sellada. Revisa nuevamente los cambios concurrentes antes de aceptar el resultado.
3. Verifique los controles en producción afectados y los ajustes relevantes de actualización, fuera de línea o preservación de datos en perfiles sintéticos aislados. Preserve los recursos inmutables necesarios para las versiones instaladas soportadas. No inspeccione ni sobrescriba registros reales de aprendices.

Cloudflare elige el Worker y su conjunto de recursos según la solicitud. Una verificación ordinaria exitosa cubre las ubicaciones que gestionaron las pruebas. Las solicitudes relacionadas podrían usar brevemente versiones diferentes durante cambios de tráfico. [Desviación de versión de Cloudflare y recursos estáticos](https://developers.cloudflare.com/workers/versions-and-deployments/version-skew/)

En caso de fallo, el pipeline compartido puede restaurar solo la despliegue marcado únicamente por él y debe verificar la entrada/SW original. Nunca sobrescriba el despliegue de otro operador. Después de un tiempo de espera o resultado desconocido, revisa la operación existente antes de reintentar una subida, cambio de tráfico o push. Detén las mutaciones en caso de suspensión, credenciales inválidas o denegación de permisos; sigue las indicaciones del proveedor respecto al reintentado o reinicio sin cambiar de cuenta o tokens.

## 4. Sincronizar GitHub sin ejecutar la CI {#4-synchronize-github-without-ci}

Tras la aceptación en producción, sincroniza la fuente revisada idéntica en un commit forward marcado `[skip ci]`. Utiliza un solo traslado en lote y una comparación completa del árbol remoto. Revisa cambios inesperados en el estado de la cadena antes de continuar.

Si los bloques de contexto requeridos `checks` se mantienen y bloquean el flujo principal, la aprobación general cubre solo esta excepción limitada:

1. Captura la exacta cabeza principal actual y la respuesta completa de protección de ramas.
2. Registre el cambio y quite solo el contexto requerido `checks` para el avance rápido verificado. Mantenga la supervisión del administrador y todos los demás ajustes de protección, incluidas las prohibiciones contra force-push, eliminación y bypass del administrador.
3. Avanza rápidamente sin fuerza; detén si hay cabeza modificada o reglas de conflicto.
4. Restablezca inmediatamente el requisito original en `finally` en cada resultado y compara la respuesta completa de protección antes/después. Un fallo al restablecer es trabajo incompleto que requiere resolución inmediata.

No cree un PR redundante ni un estado de éxito sintético. Confirme cero ejecuciones de Actions para el SHA de origen con una lectura limitada. Elimine solo ramas completadas propiedad de tareas que estén autorizadas y que pasen por comprobaciones de SHA esperado. Un fallo en la sincronización con GitHub tras una aceptación saludable en Cloudflare es una tarea de fuente-sincronización, no un motivo para reemplazar o desplegar de nuevo el sitio.

Registra la prueba exacta de origen/build, versión de Cloudflare y despliegue, aceptación de activos y rutas, commit de GitHub, número de ejecuciones de workflow, restauración de protección y cualquier recuperación. Utiliza la [regla de entrega local previa](../../../AGENTS.md) para la respuesta final.

## Límites de la recuperación {#recovery-boundaries}

| Fallo | Alcance de recuperación | Prueba requerida |
|---|---|---|
| Frontend/Worker mal diseñado | Pipeline protegido recupera su propio intento fallido; se requiere un rollback manual separado con alcance explícito | Corregir la versión anterior, entrada/SW/resources y mantener las revocaciones |
| Esquema incompatibles | Detener escrituras afectadas; revisar el parche forward o aprobación separada de restauración aislada | Sesiones y revocaciones autorizadas conservadas; el rollback del código no anula D1 |
| Recurso inmutable faltante | Restaurar bytes aprobados inmutables bytes/catálogo | Hashes exactos y snapshots instalados compatibles se abren de forma segura |
| Clave perdida/rotada | Plan separado de token/clave de compartir | No reactivación de concesiones vencidas o revocadas; los instantáneos de proyecto no contienen claves |
| Fallo del navegador/perfil | Exportar datos conservados; validar e importar a un nuevo perfil | Perfil original inalterado; respuestas/muestras y restricciones estrictas por dispositivo conservados |
| Interrupción remota/limite de cuota | Mantener IDs de lote pendientes y estado de reintentos acotado | Instalado aprendizaje, guardado local y exportación continúa |

Utilice la [guía de respaldo de proyectos](../../../docs/project-backups.md) para la restauración de las fuentes locales, las excepciones y la retención de datos.
