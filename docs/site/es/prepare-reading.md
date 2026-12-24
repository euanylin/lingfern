---
title: "Textos de lectura y citas de Wikiquote con Colab CLI"
description: "Procesa los pasajes y las citas por separado, acota la muestra de datos públicos y verifica los registros de procedencia antes de integrar los resultados."
---

Sigue las [restricciones del corpus](../../../content/corpus/README.md#review-scope) en cuanto a privacidad, hardware, muestreo y aceptación. El [contenido de la comunidad](../../../community-content.md) posee el empaquetado local. Mantiene los manifestos de adquisición de Wikiquote, los hashes de origen y las decisiones de exclusión bajo `private/wikiquote/`.

## Delimitar el trabajo con datos públicos {#prepare-a-scoped-public-workload}

1. Elige trabajos desde los [registros de origen](../../../content/corpus/README.md#recovery-and-provenance) después de verificar derechos y reservas. Mantén PG4710 reservado. Sube solo entradas públicas explicitamente permitidas.
2. Comprueba las entradas y salidas del operador. Wikiquote utiliza el script de paquete y los scripts de ejecución mostrados a continuación, las listas de ediciones y de trabajo permitidas, y verificadores de coincidencia exacta de texto. Utiliza `reading-expansion-colab.py`, `reading-expansion-additional-colab.py` y `reading-expansion-scope-colab.py` para nuevas lecturas no de Wikiquote donde sus listas de permitidos sean compatibles.
3. Crea el paquete público de Wikiquote y ejecuta su comprobador local de parser/ruta/manifest:

```sh
python3 scripts/wikiquote-colab-bundle.py
python3 scripts/wikiquote-colab-run.py --self-test
```

Compara los hashes del bundle y del manifiesto generados con los valores fijados por el driver. Mantén el autorevisión local separado de la evidencia de ejecución en la nube.

## Ejecutar en un entorno exclusivo de la tarea {#execute-on-a-task-owned-runtime}

Utiliza el CLI de Colab configurado y el archivo de estado privado `private/colab-cli/sessions.json`. Verifica la ayuda del CLI instalado y asegúrate de que el propietario y el estado sean correctos antes de establecer `LINGFERN_COLAB_SESSION` como identificador de sesión del trabajo. Mantén las credenciales privadas y desmonta Drive.

```sh
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" upload -s "$LINGFERN_COLAB_SESSION" private/wikiquote/colab/public-corpus-bundle.zip /content/public-corpus-bundle.zip
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" exec -s "$LINGFERN_COLAB_SESSION" -f scripts/wikiquote-colab-run.py --timeout 1800
```

Ejecuta la integridad completa del código, el screening de exclusión y la preparación, así como el screening religioso-material aplicable en el entorno en la nube real. Preserva los límites originales, las raíces de cita/trabajo, la evidencia exacta de licencia/edición y todos los resultados admitidos, mantenidos o excluidos de cada candidato. Revisar los resultados semánticos/y originales por separado; los candidatos estructurales no son aceptados como citas.

Para un fallo en la transferencia, mantén los fragmentos verificados y el comprobante del intento fallido. Utiliza los ayudantes de transferencia limitados para entradas y salidas públicas grandes. Mantiene las comprobaciones de integridad y ruta, retén la salida generada en la nube y permite que el procesamiento activo finalice antes de cambiar el hardware.

## Recuperar e integrar los resultados y liberar el entorno {#retrieve-integrate-and-release}

Obtenga el archivo, el manifiesto por archivo, los hashes de código, los registros de exclusión y proveniencia, y la evidencia de ejecución, dispositivo y tiempo mediante la interfaz de línea de comandos. Verifique cada parte, el archivo reconstruido, cada miembro y cualquier hash de verificación oficial de entrada. Confirme la conservación de entrada/salida y mantenga los originales fallidos y pendientes.

Utiliza salidas verificadas y con derechos de acceso en el pipeline existente de temas y recursos. Verifica la ejecución en la nube, luego ejecuta las comprobaciones correspondientes de origen, paquete, generador, puntuación, instalado/ofsline y recuperación. Preserva el límite de Wikiquote al nivel de sesión en la generación ordinaria.

Una vez que se hayan recuperado/verificado los outputs requeridos y el runtime propio esté en estado de inactividad, libérelo solo:

```sh
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" stop -s "$LINGFERN_COLAB_SESSION"
```

Registra la ejecución real, la recuperación y la liberación en el diario privado correspondiente. Aplica derechos y aceptación de producto antes de cualquier publicación autorizada.
