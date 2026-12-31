---
title: "Fuentes y criterios de las lecturas complementarias"
description: "Localiza los textos por institución y revisa su ámbito de uso, la clasificación por temas y los requisitos para incluirlos en los paquetes de lectura."
---

[Índice de lectura](../../../content/corpus/additional.json) · [Mapa temático](../../../content/corpus/additional-topics.json) · [Ciclo del agua](../../../content/corpus/usgs-water-cycle.json) · [Revisión de las fuentes de los artículos de revistas](../../../content/corpus/reading-expansion-source-review.json)

## Organismos de origen {#agency-sources}

Ejecuta `node scripts/additional-corpus.mjs --test` para hacer comprobaciones locales sin recopilar datos. Si dispones del archivo conservado, ejecuta `node scripts/additional-corpus.mjs` desde la raíz del proyecto para reconstruir los registros de la NASA, la NOAA y el USGS. Los datos de la NASA y la NOAA que falten se obtendrán de sitios oficiales autorizados. Para reconstruir solo los registros del USGS, usa `node scripts/additional-corpus.mjs --usgs`.

Mantenga las citas y los fragmentos incompletos dependientes de diagramas fuera del banco. No presente extractos ni tareas generadas como publicaciones oficiales de una agencia.

Contrasta las copias archivadas en `raw/` con los [registros de procedencia](../../../content/corpus/additional/provenance.json) y las condiciones de `policies/`. Las páginas enlazadas pueden cambiar. Excluye de los extractos la navegación, los contenidos multimedia de terceros y las marcas.

La NASA permite la reutilización con fines informativos o editoriales si se cita la fuente y no se da a entender que la NASA respalda el uso. Respeta su política oficial y las restricciones específicas sobre contenidos multimedia de terceros, identificadores y atribución de contenidos generados por IA. Salvo indicación contraria, la NOAA permite copiar y distribuir su información pública si se cita la fuente y se evita toda atribución engañosa de autoría o respaldo al Gobierno. A los materiales de ninguna de estas fuentes se les aplica una nueva licencia de Lingfern ni CC0. Su origen gubernamental no implica que todos sean de dominio público en todo el mundo. Aquí no se distribuyen imágenes, grabaciones, diagramas, vídeos ni marcas de terceros.

Usa la revisión archivada de las fuentes para comprobar los párrafos incluidos, las exclusiones, los créditos y los hashes. Examina cada ejercicio con el esquema del corpus y las comprobaciones del generador. Evalúa por separado la admisión de una fuente, los niveles de los estudiantes, la reproducción con los recursos instalados y la verificación del despliegue.
