---
title: "Selección y verificación de corpus de lectura y escucha"
description: "Rastrea la procedencia de textos y grabaciones y comprueba los criterios de admisión y las evidencias que se usan al generar ejercicios en el dispositivo."
---

[Decisión de preparación](../../../content/corpus/runtime-audit.json) · [Objetivos de enseñanza](../../../docs/teaching-coverage-matrix.md) · [Paquetes instalables](../../../public/resources/catalogue.json)

Cuente por separado los artículos, los fragmentos, las grabaciones, los objetivos y los archivos ZIP. En el catálogo, `sources.packs` enumera los paquetes temáticos de lectura y comprensión oral, `offline.groups` indica qué archivos contiene cada recurso sin conexión y `downloads.packs` identifica los recursos que se ofrecen en ZIP. Consulte [Instalar un ZIP](../../../community-content.md#installing-a-zip) para conocer las rutas de instalación y cómo reanudar un lote.

## Alcance de la revisión {#review-scope}

Las decisiones sobre derechos tomadas al recopilar el material siguen vigentes si este no ha cambiado. Revisa las fuentes, ediciones y condiciones de uso nuevas o modificadas, así como las pruebas contradictorias. Deja el material en espera si hay dudas sobre los derechos o el contexto. Registra quién hizo la revisión, su alcance, los hashes y las exclusiones. Puedes usar IA como apoyo. Escuchar las grabaciones es opcional. La coincidencia del reconocimiento automático del habla (ASR) con el texto no basta para confirmar que la grabación corresponda al original o sea adecuada para enseñar. Si usas voz sintética para principiantes, comprueba por separado los derechos sobre el audio generado, identifícalo como sintético y documenta su procedencia.

Para recopilar materiales por lotes, use un entorno de ejecución de Colab CLI que usted controle. Utilice solo datos públicos y código público autorizados expresamente. No monte Drive ni proporcione credenciales o datos privados. Elija el equipo en función del rendimiento medido y el coste. Recupere y verifique los resultados antes de liberar el entorno. En cada lote, los nuevos fragmentos aptos de otras fuentes deben superar en número a los fragmentos aptos de Wikiquote. Las citas diarias proceden exclusivamente de Wikiquote en inglés. Se excluyen los textos bíblicos y de marcado carácter religioso.

## Recuperación y trazabilidad de las fuentes {#recovery-and-provenance}

Al trasladar el espacio de trabajo, haga una copia de seguridad independiente de `private/corpus/spoken/`. Guarde juntos el índice que permite reanudar la tarea, las grabaciones, el HTML original y los créditos. [Informe de recopilación](../../../content/corpus/spoken-report.json)

Ejecute una sola instancia del [programa de procesamiento](../../../scripts/spoken-process.mjs) a la vez. Reanude las tareas interrumpidas desde el último punto de control. [Prueba de recuperación](../../../tests/spoken-process-batch.test.mjs)

## Referencias de las fuentes {#source-references}

- <https://commons.wikimedia.org/wiki/Category:Spoken_English_Wikipedia>
- <https://www.mediawiki.org/wiki/API:Categorymembers>
- <https://www.mediawiki.org/wiki/API:Imageinfo>
- <https://api.wikimedia.org/core/v1/wikipedia/en/revision/82457296/html> (respuesta de revisión completa verificada)
- <https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use>

Mantenga la licencia de cada grabación. Compruebe los derechos del texto y los requisitos de atribución por separado de los derechos del audio. Los contenidos con licencia CC BY-SA conservan la condición de compartir bajo la misma licencia. La licencia general del proyecto no sustituye estas condiciones.

## Diagnóstico y actualización opcionales {#optional-diagnostics-and-refresh}

Para comprobar una muestra, ejecute `HF_HUB_OFFLINE=1 "$HOME/.local/share/uv/tools/mlx-whisper/bin/python" scripts/spoken-audit.py 1000` con el transcriptor de mlx-audio-notes instalado y el modelo en caché. Compare el número de pares disponibles con el de pares revisados en el [informe de auditoría](../../../content/corpus/spoken-audit-report.json). Python y los pesos del modelo solo se necesitan en el entorno de preparación.

Compruebe qué procesos de recopilación están activos y actualice solo los metadatos solicitados. Conserve los archivos originales, las revisiones y las exclusiones. Las grabaciones anteriores con licencia CC BY o CC BY-SA conservan sus condiciones de atribución y, cuando corresponda, de compartir bajo la misma licencia. La actualización del catálogo no debe reincorporar grabaciones rechazadas.

Para preparar materiales en la nube, consulte las instrucciones de [lectura y Wikiquote](../../../scripts/wikiquote-colab-cli.md) y de [comprensión oral](../../../scripts/listening-colab.md). Para los paquetes locales, consulte [Paquetes temáticos](../../../community-content.md). Las comprobaciones previas a la publicación figuran en la [guía de publicación](../../../docs/release-runbook.md).
