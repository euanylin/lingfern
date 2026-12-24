---
title: "Selección y verificación de corpus de lectura y escucha"
description: "Rastrea la procedencia de textos y grabaciones y comprueba los criterios de admisión y las evidencias que se usan al generar ejercicios en el dispositivo."
---

[Decisión de preparación](../../../content/corpus/runtime-audit.json) · [Objetivos de enseñanza](../../../docs/teaching-coverage-matrix.md) · [Paquetes instalables](../../../public/resources/catalogue.json)

Contar artículos, extractos, grabaciones, metas y archivos ZIP por separado. En el catálogo, `sources.packs` muestra paquetes temáticos para lectura y escucha. `offline.groups` describe los archivos en cada recurso offline, y `downloads.packs` indica cuáles de esos recursos tienen un ZIP. Para las rutas de instalación y cómo reanudar un lote, vea [Instalación de un ZIP](../../../community-content.md#installing-a-zip).

## Alcance de la revisión {#review-scope}

Las decisiones sobre derechos en el momento de la colección se refieren a materiales no modificados. Fuentes, ediciones, términos o evidencias contradictorias nuevas o modificadas requieren revisión. Derechos no resueltos o contexto permanecen en espera. Registra el revisor, el alcance, los hashes y las exclusiones. La revisión asistida por IA es aceptada. Audición es opcional. El acuerdo de reconocimiento del habla (ASR) por sí solo no establece alineación de fuentes ni adecuación pedagógica. Para el habla de principiantes, los grabados sintéticos requieren derechos de salida separados, etiquetado y proveniencia.

La adquisición en lote utiliza un entorno de ejecución CLI de Colab propiedad del usuario, con datos y código públicos explicitamente permitidos. No se requiere montaje de Drive, credenciales ni entradas privadas. La elección del hardware depende del rendimiento medido y del costo. Obtener y verificar los resultados antes de liberar ese entorno. Los nuevos fragmentos elegibles no de Wikiquote deben superar en número los fragmentos elegibles de Wikiquote en el lote de adquisición. Wikiquote en inglés es la única fuente diaria de citas. Se mantienen las exclusiones para la Biblia y materiales fuertemente religiosos.

## Recuperación y trazabilidad de las fuentes {#recovery-and-provenance}

Haga una copia de seguridad de `private/corpus/spoken/` por separado al mover el espacio de trabajo. Mantenga juntos el índice recuperable, los grabados, el HTML crudo y los créditos. [Informe de adquisición](../../../content/corpus/spoken-report.json)

Ejecutar un solo [procesador](../../../scripts/spoken-process.mjs) a la vez. Recuperar el trabajo interrumpido desde sus puntos de control. [Pruebas de recuperación](../../../tests/spoken-process-batch.test.mjs)

## Referencias de las fuentes {#source-references}

- <https://commons.wikimedia.org/wiki/Category:Spoken_English_Wikipedia>
- <https://www.mediawiki.org/wiki/API:Categorymembers>
- <https://www.mediawiki.org/wiki/API:Imageinfo>
- <https://api.wikimedia.org/core/v1/wikipedia/en/revision/82457296/html> (respuesta de revisión completa verificada)
- <https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use>

Mantenga las licencias individuales de grabación inalteradas. Los derechos sobre el texto y la atribución son independientes de los derechos sobre el audio; el contenido bajo CC BY-SA mantiene sus condiciones de share-alike. Una licencia proyectual general no debe reemplazar esos términos.

## Diagnóstico y actualización opcionales {#optional-diagnostics-and-refresh}

Para un diagnóstico en scope, ejecuta `HF_HUB_OFFLINE=1 "$HOME/.local/share/uv/tools/mlx-whisper/bin/python" scripts/spoken-audit.py 1000` con el transcriptor mlx-audio-notes instalado y el modelo cargado. Compara los pares disponibles con el conteo auditado real en el [informe de auditoría](../../../content/corpus/spoken-audit-report.json). Python y los pesos del modelo pertenecen al entorno de preparación.

Actualiza solo el metadato solicitado tras verificar los recolectores activos. Preserva los bytes originales, las revisiones y las exclusiones. Los grabaciones antiguas bajo CC BY/CC BY-SA mantienen sus propias condiciones de atribución y share-alike; no se permiten grabaciones rechazadas en el metadato del directorio actualizado.

Utilice el flujo de trabajo de [lectura y Wikiquote](../../../scripts/wikiquote-colab-cli.md) y el flujo de trabajo de [escucha](../../../scripts/listening-colab.md) para la preparación del cloud. Consulte [empaquetamiento de temas](../../../community-content.md) para los paquetes locales, y el [guion de lanzamiento](../../../docs/release-runbook.md) para las verificaciones de publicación.
