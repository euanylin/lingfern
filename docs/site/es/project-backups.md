---
title: "Copia de seguridad y restauración del código fuente"
description: "Crea y verifica una instantánea del proyecto, restáurala en un directorio nuevo y comprueba la cadena de copias, los límites de conservación y el espacio disponible."
---

`npm run backup` devuelve un punto de recuperación. Verifique la capacidad con `npm run backup -- --status`. Mantenga la cadena padre intacta. [Perfiles de navegador](../../../README.md#readme-backup), secretos, evidencia privada y datos de producción necesitan planes de recuperación separados.

Ejecuta el comando antes de editar y nuevamente antes de la entrega. Registra el nombre del snapshot que devuelve. Un árbol de trabajo inalterado puede devolver el mismo nombre dos veces. Reconstructe el sitio a partir de la fuente restaurada después de volver a instalar las dependencias. Para mover los datos de un aprendiz, utiliza [el archivo ZIP de perfil](../../../README.md#readme-backup), [las exportaciones de escritura](../../../docs/writing.md#storage-and-exchange) y cualquier recurso guardado por separado o el archivo clave cifrado.

## Restauración {#restore}

```sh
node scripts/backup.mjs --restore <UTC-snapshot-name> <new-destination>
```

Verifique los archivos restaurados contra hashes independientes antes de retirar cualquier origen. Reinstale las dependencias y configure las credenciales por separado.

## Conservación de copias de seguridad {#retention}

`npm run backup` conserva las instantáneas completas más recientes de 30. Un proyecto que no ha cambiado utiliza la instantánea más reciente. En condiciones de capacidad máxima, una copia de seguridad modificada verifica los archivos necesarios para convertir la segunda instantánea en una copia completa del estado original. Tras guardar el nuevo snapshot, publica esa referencia bajo su nombre original y retira solo el snapshot más antiguo. Deja espacio para una referencia completa. Nunca elimines un directorio padre manualmente.

Backup, restauración y consolidación comparten un mismo bloqueo. Verifica el dueño antes de eliminar un bloqueo obsoleto. Ejecuta nuevamente el backup tras una rotación interrumpida. Historias desconectadas requieren inspección. Snapshots incompletos y carpetas de backup con nombre distinto no están dentro de la rotación automática.

## Consolidación de copias de seguridad {#consolidation}

Obtén aprobación explícita antes de `node scripts/backup.mjs --compact`. Esto retira permanentemente todos los puntos de recuperación anteriores. Se requiere aprobación separada para la eliminación. Captura los cambios pendientes con `npm run backup` a continuación.

[Pruebas de recuperación](../../../tests/backup.test.mjs)
