---
title: "Copias del perfil y sincronización con GitHub"
description: "Exporta el perfil en ZIP y revisa qué se sincroniza. Prepara por separado los árboles sin nombre, las versiones de documentos y los recursos sin conexión."
---

1. En el dispositivo anterior abre [Ajustes](https://lingfern.com/settings) → **Copia de seguridad**. Verifica el perfil y pulsa **Descargar copia de seguridad**. Usa un nombre reconocible y protege el ZIP, que no está cifrado.
2. Exporta los árboles sin nombre y los que quieras conservar en JSON y los documentos grandes de Word en DOCX. Para las claves usa **Copia cifrada de claves**. Reinstala los paquetes de recursos y el audio en el nuevo dispositivo.
3. Importa el ZIP en la sección de copias del nuevo dispositivo. Revisa el nombre del perfil y las cantidades. La vista previa cuenta una sola vez cada respuesta disponible, cada material consultado y cada favorito, aunque el ZIP incluya una copia local y otra sincronizada. Restaura los datos en un perfil independiente y comprueba el historial, los favoritos, los escritos y sus revisiones.
4. En Ajustes, elige **Conectar GitHub**. Si se te pide elegir un perfil, selecciona **Copiar el perfil actual para esta cuenta** para sincronizar una copia de los datos actuales o recién restaurados. **Cambiar al perfil de la cuenta** abre el perfil de la cuenta sin combinar los datos locales.
5. Si ya hay un repositorio vinculado, comprueba su nombre y el estado de la sincronización. Para la primera vinculación, crea un repositorio **privado** exclusivo con un archivo README. Autoriza a la GitHub App a acceder solo a ese repositorio. Vuelve a Ajustes, pulsa **Buscar repositorios autorizados**, selecciona el repositorio y pulsa **Verificar repositorio**. Revisa los datos antes de pulsar **Confirmar vinculación**. La sincronización automática puede empezar en cuanto elijas el perfil o confirmes la vinculación.
6. Si el repositorio pertenece a otro perfil, cambia a ese perfil o elige otro repositorio. Con conexión a Internet y la sincronización automática activada, pulsa **Sincronizar ahora** y comprueba la hora en **Última sincronización correcta**.

![Opciones para descargar o restaurar una copia de seguridad debajo del perfil actual](/docs-media/es/backup-sync.webp)

## Verificación de los datos transferidos {#check}

Compara en ambos dispositivos una respuesta enviada, un favorito y un documento. El ZIP del perfil omite los chats del asistente y los árboles sin nombre. La sincronización automática tampoco incluye todo el historial de escritura.

Para recuperar un cambio concreto, [consulta el historial del documento](doc:restore) en el dispositivo anterior.

Completa la sincronización en el primer dispositivo antes de cambiar de dispositivo. Los cambios en distintos huecos, celdas, parejas o apartados de una respuesta escrita se pueden combinar por separado. En las preguntas de ordenación se sincroniza la secuencia completa.

Si dos dispositivos modifican el mismo campo, un número subrayado en la **Hoja de respuestas** indica que hay otra respuesta disponible. Antes de entregar el ejercicio, abre **Otras respuestas sincronizadas** en esa pregunta y elige **Usar esta respuesta** para sustituir solo ese campo. El ZIP guarda únicamente el borrador actual del ejercicio. Vuelve a sincronizar tras restaurarlo. Si faltan registros o la aplicación está desactualizada, es posible que no aparezcan todas las alternativas.

Conserva el ZIP original. Al volver a comprimirlo puedes perder las referencias que vinculan los ejercicios pendientes con sus copias sincronizadas. Si no se puede combinar un borrador restaurado con seguridad, se guarda en este dispositivo y la copia sincronizada queda intacta. Compara ambas antes de entregar las respuestas.

Si entregas la misma práctica en dos dispositivos, Lingfern excluye de las estadísticas las preguntas con respuestas contradictorias. Si falta una respuesta original, algunos conflictos pueden pasar inadvertidos.

Si una pregunta figura como respondida y omitida a la vez y el resumen de omisiones es válido, queda fuera de las estadísticas hasta que se resuelva el conflicto. Este resumen opcional se guarda en el comentario de la entrada `syncEvents.json` del ZIP. Puede perderse si vuelves a comprimir el archivo o exportas los datos con una versión anterior de Lingfern.

Si se han borrado algunos registros y ya no puedes entregar la práctica, selecciona su título en el [Historial](doc:resume) para descargar las respuestas que quedan.

Si eliminas una práctica o una prueba en otro dispositivo o eliges **Reiniciar** allí, la sincronización borra aquí el registro anterior. Solo la pestaña que sigue abierta conserva temporalmente las respuestas que editaste en ella sin enviarlas. Antes de salir, elige **Descargar respuesta actual**. La descarga no restaura ni vuelve a sincronizar el registro. Las pruebas vinculadas al dispositivo no ofrecen esta opción.

Al terminar una prueba vinculada a un dispositivo, se pueden sincronizar el resumen de resultados, los enunciados y las respuestas enviadas. La prueba completa y el audio instalado se quedan en el dispositivo original.

> [!TIP]
> El ZIP del perfil incluye los diseños e imágenes del compañero del día. La sincronización también puede subirlos al repositorio privado. El repositorio privado puede recibir el texto completo de los ejercicios, las preguntas, las soluciones, tus borradores y respuestas enviadas, los documentos compatibles y los chats guardados. Las lecciones importadas de gran tamaño pueden no transferirse por completo. Conserva los datos anteriores y la copia hasta terminar las comprobaciones.
