---
title: "Preparación de audios de inglés en Colab"
description: "Elige el proceso según la procedencia de las grabaciones, prepara el audio en un entorno exclusivo y revisa el ámbito de uso de conjuntos como FLEURS."
---

Usa la CLI de Colab configurada y un entorno autorizado exclusivo para la tarea. Respeta las [restricciones del corpus](../../../content/corpus/README.md#review-scope) sobre datos públicos, privacidad, hardware y admisión. Consulta [Contenido de la comunidad](../../../community-content.md) para crear paquetes locales. Al revisar los registros, verifica los hashes del manifiesto y del código.

## Elegir el proceso adecuado para cada fuente {#choose-a-source-specific-pipeline}

Lee los manifiestos de entrada y comprueba qué fuentes están en suspenso. Reutiliza los datos obtenidos solo si coinciden el contenido byte a byte y el alcance de la recopilación.

| Fuente | Orden de procesamiento |
|---|---|
| LibriSpeech test-clean y cinco programas de la NOAA y la NASA con sus grabaciones | `listening-expansion-colab.py` → `listening-asr-colab.py` → `listening-original-text-colab.py` → `listening-agency-colab.py` → `listening-agency-asr-colab.py` → `listening-candidates-colab.mjs`. Ejecuta los pasos en el mismo espacio de trabajo. El último requiere los resultados de ambas fuentes. Guarda el script de alineación en `/content/spoken-align.py` y coloca `spoken-listening-clips.mjs` en la misma carpeta que `listening-candidates-colab.mjs`. |
| FLEURS Inglés | `fleurs-listening-allowlist.json` → `python3 -E listening-fleurs-colab.py --stage self-test` → `--stage acquire --workers 4`. La adquisición deja a todos los candidatos pendientes |
| LibriSpeech train-clean-360 | `listening-diverse-scope.json` → `python3 -E listening-diverse-colab.py --stage self-test` → `--stage run`. Pasa `--partition train-clean-360` al preparar los candidatos, exportar y verificar en local. |
| LibriSpeech train-clean-100 | `python3 -E listening-scale-colab.py --stage acquire` → `--stage text` → `--stage asr` → `listening-scale-candidates-colab.py` → `python3 -E listening-scale-export.py --stage export --source-parts` |

Para `train-clean-100` y `train-clean-360`, coloca `listening-scale-colab.py`, `listening-original-text-colab.py` y `listening-asr-colab.py` en el mismo directorio que los demás scripts de la partición correspondiente. El reconocimiento automático del habla requiere una GPU compatible con CUDA en ambas particiones. El script principal de `train-clean-360` requiere una GPU A100.

Conserva los FLAC originales completos, las transcripciones, los metadatos, los datos de la edición y los justificantes de derechos. Decodifica íntegramente los originales y conserva las comprobaciones de los scripts sobre el servidor oficial fijado, la extracción, la identidad y los requisitos de la fuente.

El reconocimiento de voz independiente sirve de diagnóstico. Registra la revisión del modelo, los hashes de los archivos, las dependencias, los ajustes y el dispositivo. Mantén `word_timestamps=True`, la detección de actividad vocal (VAD) desactivada y el ancho de haz en 1 salvo que una modificación revisada cuente con nuevos datos comparativos. Reutiliza los diagnósticos en caché solo si coinciden los hashes del modelo, las opciones y la fuente. Elige el hardware según el rendimiento medido.

## Evaluar la idoneidad del audio preparado {#qualify-prepared-audio}

Mantén las grabaciones candidatas en privado y pendientes hasta que se admita la fuente. Registra la obra original y el texto exacto. Comprueba por separado los derechos del texto y de la grabación en cada región. Documenta la correspondencia continua entre la transcripción y las pruebas, la decodificación completa, los límites en muestras y tiempo, los márgenes técnicos y el contexto. Deja en suspenso las obras de fuerte contenido religioso en su totalidad y los materiales de contexto incierto. Revisa por separado la música de los programas de las agencias y las voces de terceros. Conserva la transcripción original en mayúsculas y vincula cada texto visible al segmento exacto del original. Evita empalmes y rellenos.

Comprueba la idoneidad para enseñar y puntuar, y que los materiales de una misma actividad procedan de obras distintas. Tras la instalación, prueba sin conexión la reproducción, el desplazamiento por el audio y el guardado y la recuperación de respuestas. Registra el dispositivo y el entorno reales. La coincidencia con el ASR, la decodificación, la licencia del conjunto de datos y la reproducción solo acreditan su respectivo aspecto. Conserva los metadatos de escucha y las restricciones de uso de las fuentes. La admisión exige comprobar fuentes, derechos, alineación, medios y valor didáctico.

## Alcance de los datos públicos de FLEURS en inglés {#fleurs-english-public-input-scope}

La [lista pública de fuentes autorizadas](../../../scripts/fleurs-listening-allowlist.json) determina qué se puede descargar. Cada artículo original requiere pruebas independientes de procedencia y derechos. Identifica los originales antes de contar obras distintas. Mantén en suspenso todas las filas pendientes. [Ficha de la fuente](https://huggingface.co/datasets/google/fleurs/blob/d7c758a6dceecd54a98cac43404d3d576e721f07/README.md)

Para una nueva tarea de FLEURS, coloca la lista autorizada, el script de adquisición y `listening-scale-colab.py` en `/content/lingfern-listening-diverse-20261011/processing-code/fleurs/`. Ejecuta allí los comandos de FLEURS y conserva los archivos sin cambios. El reconocimiento de voz requiere también `listening-asr-colab.py` y una GPU A100. La exportación requiere `listening-scale-export.py`.

Sube solo la lista pública autorizada y los scripts de procesamiento al entorno de la tarea. Ejecuta los comandos con la CLI de Colab configurada, sin Drive ni datos privados del alumnado.

```sh
python3 -E listening-fleurs-colab.py --stage self-test
python3 -E listening-fleurs-colab.py --stage acquire --workers 4
```

Se necesitan las tres particiones. Los bytes y los hashes deben coincidir exactamente. Conserva los archivos originales, los metadatos, los resultados de la decodificación completa, los hashes de archivos y registros, las exclusiones, los hashes del código y los registros de los trabajos. La ejecución de `python3 -E listening-fleurs-asr-colab.py --stage run --workers 4` requiere autorización aparte. Tras verificar los originales y sus metadatos, el script realiza el diagnóstico con la revisión fijada del modelo. La opción `--stage self-test` comprueba los límites locales. Registra el modelo, las opciones, las dependencias, los vínculos con las fuentes, las muestras de CPU y GPU tras el calentamiento, los fallos y los tiempos.

Para diagnosticar la GPU, comprueba que el entorno de ejecución tenga acceso a las bibliotecas CUDA y cuDNN. Ejecuta y documenta una prueba de calentamiento con el modelo exacto que vas a usar. [Requisitos publicados de GPU](https://github.com/SYSTRAN/faster-whisper#gpu)

## Autocomprobación y registros de ejecución en la nube {#self-check-and-cloud-evidence}

Ejecuta `python3 -E listening-scale-colab.py --stage self-test` en la nube con las dependencias para PyAV y las pruebas de decodificación de todas las tramas de audio. Separa la adquisición, el texto y la fuente, el reconocimiento de voz (ASR), la codificación y decodificación y las restricciones por problemas de significado o de audio. Registra por fase la ruta y el SHA del código utilizado y la duración. Fija el código de cada fase antes de exportar. Conserva los trabajos interrumpidos, las salidas inmutables y las exclusiones aplicadas en cada caso.

Antes de exportar LibriSpeech, crea `processing-code/phase-code-manifest.json` en el directorio de la tarea, `/content/lingfern-listening-scale-20261009` para `train-clean-100` o `/content/lingfern-listening-diverse-20261011/librispeech-360` para `train-clean-360`. Para cada fase (`acquire`, `text`, `asr`, `candidates`), crea un objeto JSON con la ruta relativa del script ejecutado en `path`, que debe empezar por `processing-code/`, y su hash en minúsculas en `sha256`.

Si hace falta, limita los procesos en segundo plano y las transferencias. No muestres el estado privado de la CLI. Exporta el archivo original completo o sus partes con sus hashes, junto con resultados, manifiestos, exclusiones, páginas de origen y derechos y pruebas del diagnóstico.

Para FLEURS, ejecuta `python3 -E listening-fleurs-export.py --stage export` en Colab cuando estén listos los diagnósticos de las tres particiones.

## Verificar los archivos recuperados en local {#local-retrieval-verification}

Sustituye las rutas de ejemplo por rutas privadas y elige nombres de salida nuevos. Asigna a `FLEURS_MANIFEST_SHA256` y `SCALE_MANIFEST_SHA256` los hashes de los manifiestos que registraste por separado en Colab para cada exportación.

Para test-clean, usa el archivo conjunto y el registro de control correspondiente. Incluye un solo registro de ASR por cada candidato no excluido y una ficha por cada uno de los cinco programas de la NOAA y la NASA. Guarda los scripts de escucha en el mismo directorio. Python debe admitir `hashlib.file_digest` y `tarfile.data_filter`.

```sh
python3 -E scripts/listening-colab-check.py --self-test
python3 -E scripts/listening-colab-check.py private/test-clean.zip private/test-clean-manifest.json private/test-clean-checked private/test-clean-verification.json
```

Si exportas por separado los datos de la NOAA o la NASA, contrasta el manifiesto, cada fichero del archivo, las fuentes, el audio y los derechos con la salida de los scripts de la agencia. No uses el verificador de test-clean para estas exportaciones. La integridad del archivo por sí sola no permite admitir la fuente.

Verifica los originales completos de FLEURS y las pruebas correspondientes con estos comandos.

```sh
python3 -E scripts/listening-fleurs-export.py --stage self-test
python3 -E scripts/listening-fleurs-export.py --stage check --parts private/fleurs-parts --destination private/fleurs-checked --manifest-sha256 "$FLEURS_MANIFEST_SHA256"
```

Si la CLI no puede transferir las partes grandes, conserva las ya verificadas. Recupera de la lista autorizada los mismos seis ficheros oficiales (archivos comprimidos y TSV). Comprueba que los tamaños y los hashes SHA coincidan exactamente con los de la nube y pasa `--original-sources private/fleurs-originals` al comando de verificación. Recupera originales idénticos byte a byte sin preprocesar un corpus sustitutivo en local. Se cotejan todas las pruebas, cada original completo y cada grabación original con los metadatos y diagnósticos exactos. Conserva los registros de procedencia incierta y las restricciones. Los originales privados y las pruebas en la nube requieren recuperación independiente porque las instantáneas del proyecto no los incluyen.

Usa estos comandos para verificar la exportación por lotes.

```sh
python3 -E scripts/listening-scale-export.py --stage self-test
python3 -E scripts/listening-scale-export.py --stage check --parts private/scale-parts --destination private/scale-checked --original-archive private/train-clean-100.tar.gz --manifest-sha256 "$SCALE_MANIFEST_SHA256"
```

En `--stage check`, `--data-only` permite continuar si no se indica el archivo original y el manifiesto no enumera partes exportadas del original. Para verificar las partes del original exportadas con `--source-parts`, omite `--original-archive` y su ruta. Si indicas un archivo, el programa omite la comprobación de esas partes. Si `completeSourceArchivePending` vale `true` en `scale-local-verification.json`, verifica el archivo original y su contenido antes de aceptar los datos.

Para train-clean-360, pasa `--partition train-clean-360` al preparar los candidatos, exportar y verificar en local. Antes de exportar, fija el código utilizado para la adquisición, el texto, el ASR y los candidatos, así como todos los scripts auxiliares, incluso en las fases reanudadas. Usa un destino nuevo y verifica cada parte, el ZIP reconstruido, todos sus ficheros y la suma de comprobación oficial del original. Un archivo oficial recuperado en local e idéntico byte a byte sirve de prueba de origen. Registra el resultado de cada original. Excluye los clips en suspenso de la preparación final y de los grupos temáticos.

Una vez recuperados y verificados los resultados, libera solo el entorno de la tarea cuando esté inactivo. Registra el estado real del trabajo y si se ha liberado el entorno. Publica las fuentes admitidas únicamente mediante el procedimiento aprobado de empaquetado y publicación.

## Reanudar la descarga y el seguimiento del origen de FLORES {#download-recovery-and-flores-provenance-continuation}

Conserva las descargas parciales con un hash incorrecto y los originales existentes. Coteja los hashes del script de control y del decodificador con el manifiesto de ejecución.

`python3 -E listening-fleurs-provenance-colab.py --stage inspect` recupera el archivo oficial de FLORES y la documentación de derechos del commit fijado, comprueba todos los elementos del tar y conserva el archivo. Revisa la cabecera de metadatos antes de `--stage map`. Este paso une los registros por el valor exacto de `rawTranscription` y conserva las filas sin coincidencia o con varias coincidencias.

## Comprobación de los libros originales y las transferencias {#original-book-and-transfer-checks}

Ejecuta `python3 -E scripts/listening-original-text-colab.py --self-test` antes de reanudar la preparación interrumpida de un libro. Mantén pendientes las fuentes que hayan fallado. Facilita una suma de comprobación verificada para la recuperación parcial y el SHA del manifiesto registrado de forma independiente para los controles locales del lote.
