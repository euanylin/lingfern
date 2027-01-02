---
title: "Validación de versiones y recuperación de Lingfern"
description: "Guía de mantenimiento para verificar permisos y versiones candidatas, registrar el despliegue y la sincronización del código y determinar el alcance de la recuperación."
---

Usa este procedimiento para una publicación autorizada o para recuperar el sitio en producción. Comprueba qué código está en producción y el estado del despliegue. [Configuración local y comprobaciones](../../../docs/development.md)

## Alcance de la validación {#acceptance-boundaries}

Reutiliza los resultados ya validados solo si el código, la configuración y el comportamiento comprobados siguen siendo los mismos. La aceptación habitual del sitio incluye pruebas locales de regresión de accesibilidad y de diseño adaptable. Se requiere una matriz separada para dispositivos físicos, operadores o corrección solo cuando el mantenedor defina ese alcance.

Valida el inicio de sesión real y la sincronización entre dispositivos con una cuenta y un repositorio de prueba autorizados. Comprueba el aislamiento de cuentas, los cambios simultáneos sin conexión, los reintentos y la eliminación. Usa recursos compartidos de prueba de corta duración para verificar que MCP permite descubrirlos, gestiona su caducidad y revocación y rechaza los tokens Bearer no válidos. La observación prolongada hasta la caducidad natural, la recuperación tras perder una clave y el rendimiento de la red en todo el país requieren pruebas específicas.

Las revisiones pedagógicas y de las fuentes solo acreditan la cobertura de las combinaciones de tareas y fuentes examinadas. Informa por separado del desempeño observado en la práctica, del nivel de competencia y de los resultados de aprendizaje. [Matriz de cobertura pedagógica](../../../docs/teaching-coverage-matrix.md)

Elige las [comprobaciones locales](../../../docs/development.md#checks) según las funciones afectadas. Cuando corresponda, comprueba los fallos de transacción e importación, los conflictos, la eliminación y la reproducción de eventos, el aislamiento de cuentas, la caducidad y la revocación de permisos y la recuperación tras una actualización sin conexión. Registra por separado los resultados de las pruebas simuladas y los obtenidos con el proveedor real.

## Autorización y orden de ejecución {#authorization-and-order}

El encargo de publicar el sitio autoriza esta secuencia. Ejecuta las comprobaciones locales correspondientes, despliega directamente en Cloudflare y verifica el resultado. Luego sincroniza el mismo código con GitHub sin activar GitHub CI. Aplica la excepción limitada para la comprobación de la rama main solo si es necesario. Usa la vista previa local para preparar y verificar el sitio en local.

Si los únicos cambios afectan a documentación que no se incluye en la compilación ni en los recursos que sirve el sitio, usa las [pruebas del repositorio](../../../tests/repository.test.mjs). Publicar únicamente el código fuente requiere una autorización aparte. La excepción para la comprobación de main solo se aplica al proceso verificado de publicación del sitio.

Los ajustes generan [instrucciones de conexión](../../../src/app/api/agentPrompt.ts) según los métodos disponibles. La compilación extrae el conector HTTP de los clientes alojados de la [guía del agente](../../../docs/lingfern-agent.en.md). [Acerca, sus créditos y las descripciones en otros idiomas](../../../docs/development.md#guides-and-about) también están incluidos en el sitio, así como los avisos bajo `public/`.

Mantén desactivados los flujos Checks y Deploy en GitHub. Conserva sus [controles de verificación](../../../tests/ci-verification.test.mjs) y limita los permisos de las credenciales al mínimo necesario. Para activar, lanzar o volver a ejecutar un flujo se requiere autorización expresa del responsable del proyecto. Añade `[skip ci]` al mensaje del commit como precaución adicional.

Obtén autorización expresa y separada para cambiar recursos, cuenta o dominio, realizar migraciones incompatibles, rotar secretos, restaurar datos de producción, ejecutar acciones destructivas o ampliar las excepciones a las protecciones. En una publicación ordinaria, conserva la cuenta, el Worker, el dominio, las vinculaciones y los secretos vigentes. Nunca solicites valores de secretos en el chat.

## 1. Preparar el código fuente exacto {#1-prepare-the-exact-source}

1. Revisa la copia de trabajo, el último commit de la rama remota, la protección de ramas y el estado de Cloudflare. Conserva los cambios sin confirmar y el historial de Git. No utilices reset, clean ni force-push. Sigue el [procedimiento de copia de seguridad del proyecto](../../../docs/project-backups.md) antes de editar y antes de entregar, salvo que el responsable lo excluya expresamente.
2. Completa las [comprobaciones locales](../../../docs/development.md#checks) correspondientes sin modificar el código durante las pruebas.
3. Revisa qué archivos permite exportar `scripts/release-files.mjs`. La orden `npm run release:files -- --check` comprueba el código permitido sin copiarlo. Si necesitas exportarlo para publicar, indica una ruta absoluta nueva. Usa el inventario que genera el script a partir del código revisado.
4. Registra los hashes del código, la configuración y las migraciones, las versiones de Node y del archivo de bloqueo, el catálogo de recursos, las opciones de compilación y el tamaño y SHA de cada archivo publicado. Excluye originales y evidencias privados, credenciales, perfiles reales, datos del navegador, copias de seguridad, dependencias y resultados de diagnóstico. Conserva los avisos de terceros y respeta las restricciones de publicación de cada fuente. Las fuentes sin cambios no requieren otra revisión general de derechos.
5. Para publicar el sitio, compila una sola vez a partir del código revisado. Ejecuta `npm run check:dist`, `npm run deploy:check` y `npm run test:worker -- --isolated` sobre el resultado. Si no han cambiado los archivos de entrada ni los de salida, reutiliza los resultados de las [comprobaciones locales](../../../docs/development.md#checks). La simulación del despliegue comprueba el empaquetado. Más abajo se describen las pruebas de preproducción y producción.

## 2. Conservar la configuración de producción {#2-preserve-production-configuration}

Contrasta la [configuración del Worker](../../../wrangler.jsonc) con los [controles de publicación](../../../scripts/release-config.mjs) y las [pruebas de aislamiento local](../../../tests/repository.test.mjs). La [configuración de identidad](../../../worker/identity-setup.md) explica las URL de redirección, los permisos y la gestión de claves.

En una publicación ordinaria, no vuelvas a ejecutar migraciones ya aplicadas ni exportes datos privados de producción. Si cambian esos componentes, revisa los requisitos de migración y recuperación. Revertir el código no deshace los cambios en D1 ni en las claves.

## 3. Desplegar y verificar {#3-deploy-and-verify}

Para publicar desde el equipo local, utiliza la sesión existente de Cloudflare y llama a las [funciones de despliegue protegidas](../../../scripts/deploy-verified.mjs) con operaciones autenticadas de Wrangler. El punto de entrada de la CLI y `npm run deploy` requieren un entorno protegido de GitHub Actions. [Pruebas de preproducción, paso a producción y reversión](../../../tests/deployment.test.mjs)

1. Registra el despliegue y la configuración actuales. Pasa el identificador de la versión activa del Worker a `capturePublicEntry`. En `/today`, `X-Lingfern-Version` debe coincidir con ese identificador. Las respuestas de `/today` y `/sw.js` deben tener contenido. Guarda los tamaños en bytes y los hashes para comprobarlos durante la recuperación.
2. Compara el sitio de preproducción y el publicado con los mismos archivos de compilación ya verificados y cerrados a cambios. Antes de aceptar el resultado, vuelve a comprobar si hubo cambios simultáneos.
3. Comprueba los controles afectados en producción con perfiles aislados y datos sintéticos. Verifica según corresponda la actualización de la aplicación instalada, el funcionamiento sin conexión y la conservación de los datos. Mantén los recursos inmutables que necesitan las instantáneas instaladas compatibles. No consultes ni sobrescribas registros de estudiantes reales.

Cloudflare elige el Worker y su conjunto de recursos según la solicitud. Una verificación ordinaria exitosa cubre las ubicaciones que gestionaron las pruebas. Las solicitudes relacionadas podrían usar brevemente versiones diferentes durante cambios de tráfico. [Desviación de versión de Cloudflare y recursos estáticos](https://developers.cloudflare.com/workers/versions-and-deployments/version-skew/)

Si hay un fallo, el proceso común solo puede revertir su propio despliegue de preproducción o producción identificado por una marca única. Verifica el identificador original del Worker en `/today` y compara los tamaños en bytes y los hashes de ambas respuestas con los valores guardados. No sobrescribas el despliegue de otra persona. Si se agota el tiempo o el resultado es incierto, revisa la operación en curso antes de repetir una carga, un cambio de tráfico o un push. Ante una suspensión, credenciales inválidas o permisos denegados, detén los cambios. Sigue las indicaciones del proveedor sobre reintentos o restablecimiento sin cambiar de cuenta ni de token.

## 4. Sincronizar GitHub sin ejecutar la CI {#4-synchronize-github-without-ci}

Tras la aceptación en producción, sincroniza el mismo código revisado mediante un único commit nuevo con la marca `[skip ci]`. Haz una transferencia en bloque y una comparación completa del árbol remoto. Investiga los cambios inesperados en el estado de los flujos de trabajo antes de continuar.

Si la comprobación obligatoria `checks` bloquea la actualización de main, la autorización vigente cubre únicamente la siguiente excepción.

1. Guarda el SHA completo del último commit de main y la respuesta íntegra sobre la protección de la rama.
2. Registra el cambio y flexibiliza temporalmente solo el requisito `checks` para el fast-forward concreto ya verificado. Mantén las demás protecciones, su aplicación a los administradores y las prohibiciones de force-push, eliminación de la rama y elusión de las reglas por los administradores.
3. Usa únicamente fast-forward sin forzar el envío. Detente si cambia el último commit o alguna regla de protección, o si hay conflictos.
4. Sea cual sea el resultado, restablece de inmediato el requisito original en `finally`. Compara las respuestas completas de protección de rama de antes y después. Si falla la restauración, la tarea sigue pendiente y hay que resolverla de inmediato.

No crees PR redundantes ni estados de éxito ficticios. Verifica con una sola consulta acotada que el SHA del código no tenga ejecuciones de Actions. Elimina solo las ramas terminadas de esta tarea que tengan autorización expresa y tras comprobar el SHA previsto. Si la sincronización con GitHub falla después de la aceptación en Cloudflare, corrige la sincronización sin volver a desplegar ni revertir el sitio.

Registra las pruebas que identifican el código y la compilación exactos, la versión y el despliegue de Cloudflare, los resultados de la validación de recursos y rutas, el commit de GitHub, el número de ejecuciones de los flujos, el restablecimiento de las protecciones y cualquier recuperación. Para la respuesta final sigue la [regla de entrega de la vista previa local](../../../AGENTS.md).

## Límites de la recuperación {#recovery-boundaries}

| Fallo | Alcance de recuperación | Prueba requerida |
|---|---|---|
| Fallo de la interfaz o del Worker | El proceso protegido revierte solo su propio despliegue fallido. Una reversión manual necesita autorización expresa de su alcance | Despliegue anterior correcto, archivo de entrada, Service Worker y recursos verificados. Revocaciones conservadas |
| Esquema incompatible | Detén las escrituras afectadas. Aplica una corrección revisada o restaura en un entorno aislado con autorización independiente | Se conservan las sesiones y revocaciones oficiales. Revertir el código no deshace los cambios en D1 |
| Falta un recurso inmutable | Restaura los bytes originales y el catálogo autorizados | Los hashes coinciden exactamente y las instantáneas instaladas compatibles vuelven a abrirse de forma segura |
| Pérdida o rotación de claves | Aplica planes separados para la clave de tokens y la de contenido compartido | Los permisos vencidos o revocados no se reactivan. Las instantáneas del proyecto no contienen claves |
| Fallo del navegador o del perfil | Exporta los datos conservados, compruébalos e impórtalos en un perfil nuevo | Perfil original intacto. Respuestas, instantáneas y restricciones estrictas del dispositivo conservadas |
| Servicio remoto caído o cuota agotada | Conserva los ID de los lotes pendientes y el estado de los reintentos limitados | Los ejercicios instalados, el guardado local y la exportación siguen disponibles |

Consulta la [guía de copias de seguridad del proyecto](../../../docs/project-backups.md) para restaurar el código fuente local y comprobar qué archivos se excluyen y cuántas copias se conservan.
