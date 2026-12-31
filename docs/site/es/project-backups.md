---
title: "Copia de seguridad y restauración del código fuente"
description: "Crea y verifica una instantánea del proyecto, restáurala en un directorio nuevo y comprueba la cadena de copias, los límites de conservación y el espacio disponible."
---

`npm run backup` guarda el proyecto local. Consulta los espacios disponibles con `npm run backup -- --status` y conserva la cadena completa de copias anteriores. Los [perfiles del navegador](../../../README.md#readme-backup), los secretos, las pruebas privadas y los datos de producción necesitan copias aparte.

Haz una copia antes de editar y otra antes de entregar. Anota cada nombre que devuelva el comando. Para trasladar datos de aprendizaje, usa el [ZIP del perfil](../../../README.md#readme-backup), las [exportaciones de Escritura](../../../docs/writing.md#storage-and-exchange) y los recursos o el archivo de claves cifrado que hayas guardado por separado.

## Restauración {#restore}

Asigna a la variable de la consola `SNAPSHOT` solo el nombre del directorio con fecha y hora UTC que aparece al final de la ruta de la copia de seguridad. Asigna a `DESTINATION` la ruta de un directorio nuevo dentro de otro existente.

```sh
node scripts/backup.mjs --restore "$SNAPSHOT" "$DESTINATION"
```

Elige un directorio de destino que aún no exista. La restauración compara los archivos de origen con los valores hash del manifiesto antes de crear el directorio y comprueba también las copias. Contrasta los archivos restaurados con valores hash guardados de forma independiente antes de retirar los originales. Reinstala las dependencias, configura las credenciales por separado y vuelve a compilar el sitio.

## Conservación de copias de seguridad {#retention}

`npm run backup` conserva hasta 30 instantáneas completas. Solo reutiliza archivos sin cambios después de verificarlos. Si falta una copia heredada o está dañada, la nueva instantánea toma el archivo del directorio de trabajo sin alterar la copia anterior. Al llegar al límite, la rotación comprueba primero los archivos que necesita la segunda instantánea más antigua. Una vez guardada la nueva, la segunda pasa a ser una base completa con su nombre original y solo se elimina la más antigua. Reserva espacio para una copia completa. Nunca borres a mano un directorio del que dependan otras instantáneas.

La copia, la restauración y la consolidación comparten un bloqueo. Identifica a su propietario antes de quitar un bloqueo obsoleto. Si se interrumpe la rotación, vuelve a ejecutar la copia. Revisa por separado las cadenas desconectadas. La rotación automática omite las instantáneas incompletas y las carpetas con otros nombres.

## Consolidación de copias de seguridad {#consolidation}

Obtén aprobación explícita antes de ejecutar `node scripts/backup.mjs --compact`. Si otra cadena depende de alguna de estas instantáneas, el comando se detiene sin hacer cambios. El comando verifica la última instantánea completa, guarda una copia independiente y elimina de forma permanente todas las instantáneas originales de esa cadena. Conserva las demás cadenas y los directorios incompletos. Cualquier eliminación adicional requiere otra aprobación. Después, ejecuta `npm run backup` para guardar los cambios pendientes.

[Pruebas de recuperación](../../../tests/backup.test.mjs)
