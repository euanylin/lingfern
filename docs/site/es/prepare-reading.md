---
title: "Textos de lectura y citas de Wikiquote con Colab CLI"
description: "Procesa los pasajes y las citas por separado, acota la muestra de datos públicos y verifica los registros de procedencia antes de integrar los resultados."
---

Sigue las [restricciones del corpus](../../../content/corpus/README.md#review-scope) en materia de privacidad, hardware, muestreo y aceptación. Para crear paquetes locales, consulta la [guía de contenido de la comunidad](../../../community-content.md). Guarda los manifiestos de adquisición de Wikiquote, los hashes de las fuentes y las decisiones de exclusión en `private/wikiquote/`.

## Delimitar el trabajo con datos públicos {#prepare-a-scoped-public-workload}

1. Comprueba los derechos y bloqueos antes de elegir obras en los [registros de fuentes](../../../content/corpus/README.md#recovery-and-provenance). Mantén el bloqueo de PG4710. Sube únicamente datos públicos incluidos expresamente en la lista de entradas autorizadas.
2. Comprueba las entradas y salidas del script de control. Para Wikiquote utiliza los scripts de empaquetado y ejecución que se muestran a continuación, las listas de ediciones y obras autorizadas y la búsqueda de coincidencias textuales exactas.
3. El primer comando verifica el ZIP de Wikiquote. Si falta, añade `--inputs private/wikiquote/colab/inputs` al comando. En ese directorio independiente, restaura el archivo `content/corpus/gutenberg.json` fijado para los 35 libros, `content/corpus/raw/` y los datos de `private/wikiquote/` (`inventory.py`, `disambiguation-pageids.json`, `expansion/`) a partir de copias verificadas. Conserva intacto el corpus de trabajo. En local, `--self-test` usa archivos ZIP sintéticos para comprobar rutas, manifiesto, integridad del contenido y protección contra la sobrescritura de resultados. El analizador de citas se prueba en la nube.

```sh
python3 -E scripts/wikiquote-colab-bundle.py
python3 -E scripts/wikiquote-colab-run.py --self-test
```

Compara los hashes del paquete y del manifiesto con los valores fijados en el script de control. Separa la comprobación local de las pruebas de ejecución en la nube.

Para las lecturas ajenas a Wikiquote, los tres scripts requieren los archivos de origen, las licencias y los registros conservados. Copia `reading-expansion-colab.py` sin modificarlo en `/content/reading-expansion-colab-scope-reviewed.py` antes de ejecutar `reading-expansion-additional-colab.py` o `reading-expansion-scope-colab.py`. La comprobación del alcance solo acepta el conjunto exacto de 2424 párrafos y los metadatos del registro correspondiente. Verifica por separado las fuentes y los derechos de uso de todo material nuevo.

## Ejecutar en un entorno exclusivo de la tarea {#execute-on-a-task-owned-runtime}

Utiliza la CLI de Colab configurada y el archivo de estado privado `private/colab-cli/sessions.json`. Consulta la ayuda de la CLI instalada, comprueba que la sesión pertenece a la tarea y verifica su estado antes de asignar su identificador a `LINGFERN_COLAB_SESSION`. Mantén las credenciales en privado y no montes Drive.

```sh
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" upload -s "$LINGFERN_COLAB_SESSION" private/wikiquote/colab/public-corpus-bundle.zip /content/public-corpus-bundle.zip
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" exec -s "$LINGFERN_COLAB_SESSION" -f scripts/wikiquote-colab-run.py --timeout 1800
```

En el entorno real de la nube, completa las comprobaciones de integridad de las fuentes, las exclusiones, la preparación y, cuando corresponda, el filtrado de material religioso. Conserva los límites originales, los identificadores raíz de citas y obras, las pruebas exactas de licencia y edición y el resultado de cada candidato (admitido, pendiente o excluido). Revisa por separado el sentido y la procedencia. La sola comprobación estructural no basta para aceptar una cita.

Si falla una transferencia, conserva las partes verificadas y el comprobante del intento fallido. Para grandes volúmenes de datos públicos de entrada y salida, usa las herramientas de transferencia por bloques de tamaño limitado. Mantén las comprobaciones de integridad y de rutas, conserva los resultados de la nube y espera a que termine el procesamiento antes de cambiar el hardware.

## Recuperar e integrar los resultados y liberar el entorno {#retrieve-integrate-and-release}

Recupera desde la línea de comandos el archivo comprimido, el manifiesto detallado por fichero, los hashes del código, los registros de exclusión y procedencia y los datos de ejecución, equipo y tiempos. Verifica cada parte, el archivo reconstruido, cada fichero que contiene y las sumas de comprobación oficiales disponibles para las entradas. Comprueba que cada entrada tenga un resultado documentado. Conserva los originales cuyo procesamiento haya fallado o cuyo uso esté en espera.

Incorpora al flujo de temas y recursos solo resultados revisados y con derechos de uso acreditados. Verifica la ejecución en la nube y realiza las comprobaciones pertinentes de fuentes, paquetes, generador, puntuación, funcionamiento tras la instalación y sin conexión y recuperación. Mantén el límite de citas de Wikiquote por sesión durante la generación ordinaria.

Una vez recuperados y verificados los resultados necesarios, libera únicamente el entorno reservado para la tarea y solo si está inactivo.

```sh
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" stop -s "$LINGFERN_COLAB_SESSION"
```

Registra la ejecución real, la recuperación de los resultados y la liberación del entorno en el diario privado con fecha. Antes de cualquier publicación autorizada, verifica por separado los derechos y la aceptación del contenido en el producto.
