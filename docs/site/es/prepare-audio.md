---
title: "Preparación de audios de inglés en Colab"
description: "Elige el proceso según la procedencia de las grabaciones, prepara el audio en un entorno exclusivo y revisa el ámbito de uso de conjuntos como FLEURS."
---

Utilice el CLI de Colab configurado y un entorno de ejecución autorizado por la tarea. Siga las [restricciones del corpus](../../../content/corpus/README.md#review-scope) para entradas públicas, privacidad, hardware y aceptación. El [contenido de la comunidad](../../../community-content.md) posee el empaquetado local. Verifique los hashes del manifiesto y del código al interpretar los registros de preparación.

## Elegir el proceso adecuado para cada fuente {#choose-a-source-specific-pipeline}

Lee los manifestos de entrada y los repositorios de origen. Reutiliza adquisiciones que coincidan con los bytes y alcance requeridos.

| Alcance | Fases existentes, en orden de dependencia |
|---|---|
| LibriSpeech prueba-clean | `listening-expansion-colab.py` → `listening-asr-colab.py` → `listening-original-text-colab.py` → `listening-candidates-colab.mjs` |
| Ajustado los pares de programa/audios de la agencia oficial | `listening-agency-colab.py` → `listening-agency-asr-colab.py` → `listening-candidates-colab.mjs` |
| FLEURS Inglés | `fleurs-listening-allowlist.json` → `listening-fleurs-colab.py --stage self-test` → `--stage acquire --workers 4`. La adquisición deja a todos los candidatos pendientes |
| LibriSpeech train-clean-360 | `listening-diverse-scope.json` → `listening-diverse-colab.py --stage self-test` → `--stage run`. Utilice `--partition train-clean-360` para etapas de escala aplicables |
| LibriSpeech train-clean-100 | `listening-scale-colab.py --stage acquire` → `--stage text` → `--stage asr` → `listening-scale-candidates-colab.py` → `listening-scale-export.py --stage export --source-parts` |

Mantener la totalidad del original FLAC, transcripción, metadatos, edición y evidencia de derechos. Descodificar completamente los originales y conservar las guardas fijas de host oficial, extracción, identidad y requisitos de fuente.

ASR independiente es diagnóstico. Registra la revisión del modelo y los hashes de los archivos, las dependencias, los ajustes y el dispositivo. Conserva `word_timestamps=True`, VAD desactivado y el tamaño de beam 1 en el modelo escalado existente a menos que haya nueva evidencia de comparación tras un cambio revisado. Usar diagnósticos cached solo cuando los hashes del modelo, las opciones y la fuente coincidan. Elija el hardware basándose en el rendimiento medido.

## Evaluar la idoneidad del audio preparado {#qualify-prepared-audio}

Mantenga a los candidatos privados y pendientes a través de la admisión de origen. Registre el trabajo original y el texto exacto, separe el texto regional y los derechos de grabación, alinee el transcripción continua/evidencia, decodificación completa, muestra y límites de tiempo, márgenes técnicos y contexto de origen. Mantén obras fuertemente religiosas y contextos no resueltos tal como se mantienen. Revisa separadamente la música de agencia y voces de terceros. Preserva transcripciones en mayúsculas y asocia el texto mostrado a los espacios originales exactos. Evita unir o rellenar.

Comprueba el teaching y la puntuación admitidos, raíces originales distintas para la misma operación, y la instalación de reproducción offline, búsqueda y guardado/recuperación de respuestas. Registra el dispositivo real y el entorno de prueba. El acuerdo de ASR, la decodificación, la licencia del conjunto de datos y la reproducción cubren solo su propio alcance. Se mantiene la metadatos de audición y los retiros de origen. La admisión utiliza la fuente, los derechos, la alineación, los medios y las verificaciones de enseñanza enumeradas aquí.

## Alcance de los datos públicos de FLEURS en inglés {#fleurs-english-public-input-scope}

La [lista de permitidos pública](../../../scripts/fleurs-listening-allowlist.json) regula la adquisición. Cada artículo subyacente necesita derechos e indicio de origen independientes. Cuenta solo con obras distintas tras identificar sus raíces. Mantén todas las filas pendientes en espera. [Tarjeta de origen](https://huggingface.co/datasets/google/fleurs/blob/d7c758a6dceecd54a98cac43404d3d576e721f07/README.md)

Sube solo la lista de permisos pública fija y los scripts de procesamiento al entorno de ejecución propiedad del trabajo; ejecuta a través del CLI de Colab configurado, sin Drive ni entradas privadas de aprendiz:

```sh
python3 listening-fleurs-colab.py --stage self-test
python3 listening-fleurs-colab.py --stage acquire --workers 4
```

Requiere las tres particiones y conservación exacta de bytes y hashes. Preserva los arquitectos originales, metadatos, resultados completos de descompresión, hashes de archivos y registros, exclusiones, hashes de código y registros de tareas. El `listening-fleurs-asr-colab.py --stage run --workers 4` autorizado por separado utiliza diagnósticos de revisión fija tras verificar los archivos originales y los metadatos. Su `--stage self-test` comprueba las fronteras locales. Mantenga el modelo, las opciones, las dependencias, los enlaces de origen, las muestras calentadas de CPU/GPU, los fallos y los tiempos junto con el registro de ejecución.

Para diagnóstico de GPU, verifica las bibliotecas CUDA y cuDNN visibles al tiempo de ejecución y registra un periodo de calentamiento utilizando el modelo exacto. [Requisitos publicados de GPU](https://github.com/SYSTRAN/faster-whisper#gpu)

## Autocomprobación y registros de ejecución en la nube {#self-check-and-cloud-evidence}

Ejecuta `listening-scale-colab.py --stage self-test` en la nube donde están disponibles las dependencias reales de PyAV/marco completo. Mantén separadas las fases de adquisición, texto/fuente, reconocimiento del hablante (ASR), codificación/descodificación y procesamiento semántico/retención de medios, cada una con rutas de código de procesamiento reales (SHA) y tiempos de ejecución. Congela el código de la fase de fijación antes de la exportación. Guarda trabajos interrumpidos y salidas de fase inmutables con las exclusiones aplicadas a cada uno.

Utilice ayudantes de fondo/transferencia limitados cuando sea necesario, sin imprimir el estado privado de la línea de comandos. Exporte el archivo original completo o las partes basadas en hash junto con los resultados procesados, manifestos, exclusiones, páginas de origen/ derechos y evidencia diagnóstica. `--data-only` es recuperación incompleta de fuentes originales, no aceptación completa.

## Verificar los archivos recuperados en local {#local-retrieval-verification}

Para el archivo de prueba limpio fijo, utiliza Python 3.12+ y el ledgers de prueba limpio correspondiente:

```sh
python3 scripts/listening-colab-check.py --self-test
python3 scripts/listening-colab-check.py <downloaded-zip> <manifest-json> <new-private-destination> <verification-json>
```

Las exportaciones de agencias requieren su propio verificación exacta de manifest/miembro/fuente/audio/derechos contra las salidas del motor de la agencia; no ejecute el verificador fijo de prueba-limpio en ellas ni considere la integridad general del archivo como aceptación de fuente.

Para FLEURS completar originales y pruebas:

```sh
python3 scripts/listening-fleurs-export.py --stage self-test
python3 scripts/listening-fleurs-export.py --stage export
python3 scripts/listening-fleurs-export.py --stage check --parts <downloaded-parts> --destination <new-private-directory> --manifest-sha256 <independently-recorded-cloud-manifest-sha>
```

Si el transporte de parte grande del CLI falla, mantén las partes verificadas. Recupera los mismos seis bytes del archivo oficial/TSV del conjunto permitido fijo, verifica los tamaños exactos en la nube/oficiales y SHA, y pasa `--original-sources <verified-original-directory>` a comprobar. Esta es una recuperación byte-a-byte del original, no un preprocesado de corpus de reemplazo local. La verificación comprueba todos los miembros de evidencia, cada archivo original completo y cada miembro de audio original, contra metadatos/diagnósticos literales, preservando raíces no resueltas y suspensiones. Los originales privados y la evidencia en la nube necesitan recuperación separada; los instantáneos de proyecto no los incluyen.

Para la exportación de la escala:

```sh
python3 scripts/listening-scale-export.py --stage self-test
python3 scripts/listening-scale-export.py --stage check --parts <downloaded-directory> --destination <new-private-directory> --original-archive <complete-original-tar> --manifest-sha256 <independently-recorded-cloud-manifest-sha>
```

Para train-clean-360, pasar `--partition train-clean-360` a los candidatos, exportar y verificar localmente. Congelar la adquisición real, el texto, el sistema de reconocimiento del hablante (ASR) y el código del candidato, así como todos los auxiliares antes de la exportación, incluyendo cualquier fase reanudada. Utilice un destino nuevo y verifique cada parte, el ZIP reconstruido, cada miembro y el digest oficial original. Un archivo ZIP oficial idéntico en bytes recuperado localmente proporciona evidencia de origen. Registra el resultado de cada clip original y los clips mantenido fuera del grupo final y de los temas.

Después de recuperar y verificar los resultados requeridos, libera solo el entorno de ejecución inactivo correspondiente a la tarea. Registra el estado real del trabajo y libera el estado. Publica solo fuentes aprobadas a través del procedimiento oficial de empaquetado y liberación.

## Reanudar la descarga y el seguimiento del origen de FLORES {#download-recovery-and-flores-provenance-continuation}

Guarda los parciales con hash incorrecto y los originales existentes. Verifica los hashes del driver y del decodificador contra su manifest de ejecución.

`listening-fleurs-provenance-colab.py --stage inspect` obtiene el archivo oficial original de FLORES y la documentación de derechos de commit corregidos, verifica todos los miembros del tar y conserva el archivo. Inspeccione el encabezado de metadatos antes de `--stage map`, que une el literal `rawTranscription` y mantiene filas sin emparejar y ambigüas.

## Comprobación de los libros originales y las transferencias {#original-book-and-transfer-checks}

Ejecuta `python3 scripts/listening-original-text-colab.py --self-test` antes de reanudar la preparación del libro interrumpido. Mantén pendientes las fuentes fallidas. Proporciona un checksum verificado para recuperación parcial y un SHA registrado independientemente para comprobaciones locales. `--data-only` deja pendiente la verificación de miembros originales.
