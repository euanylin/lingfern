---
title: "Objetivos y criterios de evaluación de lectura y escucha"
description: "Relaciona cada unidad con sus objetivos, los materiales admitidos, las evidencias y la puntuación. Conoce los límites de los datos de cobertura."
---

Ejecuta `node scripts/teaching-coverage.mjs` para ver por nivel los 36 grupos de objetivos de lectura y escucha. En las [pruebas de cada celda](../../../docs/teaching-coverage-matrix.json), busca el número de unidad seguido de `-R` o `-L` para consultar la fuente, los criterios de puntuación y las pruebas de aplicación a otra obra. Los materiales y las cantidades dependen de las entradas registradas.

Los materiales conservan el original en inglés. En A1–A2, las instrucciones siguen el idioma de la interfaz cuando hay traducción. En B1–C2 se muestran en inglés. Los botones de navegación y de acción siguen el idioma de la interfaz. Estas reglas también se aplican a los ejercicios guardados.

La explicación básica debe permitir que los aprendices comprendan sin depender del idioma materno. En las tareas avanzadas hay que distinguir el alcance de las afirmaciones, a quién se atribuyen, las posturas y los desacuerdos pendientes. Cuando existen múltiples interpretaciones razonables, se debe especificar claramente el criterio de evaluación o permitir una respuesta abierta.

## De las unidades didácticas a los ejercicios {#从单元到练习}

En [Hoy](https://lingfern.com/today), configura por separado la lectura y la comprensión auditiva. Puedes elegir varios temas y tipos de pregunta. Si seleccionas manualmente un solo fragmento, sigue la indicación para añadir otro de una obra distinta o vuelve a la selección automática. Dos fragmentos de la misma obra no demuestran la aplicación a otra obra.

Al revisar las preguntas, contrástalas primero con los objetivos y criterios de evaluación de la unidad. Después, distingue entre [práctica y prueba](../../../docs/README.zh-CN.md#readme-practice). En la práctica hay pistas y, tras enviar las respuestas, puedes pedir que la IA las corrija. Durante la prueba no hay pistas ni ayuda de la IA. Las cifras de cobertura reflejan las combinaciones verificadas de tareas y materiales. No permiten deducir el nivel del estudiante ni cuánto ha aprendido.

## Materiales y alcance de las pruebas {#材料与证据边界}

El curso es gratuito y está dirigido a estudiantes a partir de los 16 años. Las donaciones no afectan al acceso. Cada estudiante elige la dificultad según sus objetivos. La actividad registrada no pierde valor con el tiempo. No hay rachas obligatorias, clasificaciones ni niveles que desbloquear. Conservar las respuestas, reintentar sin conexión y salir de la actividad tiene prioridad sobre los efectos visuales.

Las fuentes son limitadas y se solapan entre objetivos. Distintos fragmentos, destrezas y ventanas pueden corresponder a una misma obra. Para comprobar la aplicación en un contexto nuevo, usa el identificador de la obra y el historial de exposición a ella en todos los objetivos. Si falta material, detén la generación y mantén los bloqueos de fuentes y las restricciones de derechos. La reproducción por software, la decodificación completa y la concordancia con el reconocimiento automático del habla (ASR) son comprobaciones independientes.

## Criterios para incluir materiales extensos {#长材料准入边界}

La tabla sirve de referencia para seleccionar materiales. La longitud por sí sola no determina la dificultad y no interviene en la puntuación. Los textos breves también sirven para practicar objetivos avanzados. La capacidad de relacionar información de varios textos requiere pruebas específicas.

| Objetivo | Número de palabras por lectura | Segundos de audición |
| --- | --- | --- |
| A1 | 10–80 | 5–35 |
| A2 | 50–180 | 20–75 |
| B1 | 150–400 | 45–150 |
| B2 | 300–750 | 90–240 |
| C1 | 500–1200 | 120–360 |
| C2 | 700–1800 o varios textos | 180–480 o múltiples fragmentos |

La [lista de admisión de grabaciones largas](../../../content/corpus/long-listening-admission.json) indica las condiciones de cada fragmento. Distintos cortes de una misma obra cuentan como una sola fuente. Los fragmentos publicados deben conservar los créditos, las notas de cambios, las cláusulas de CompartirIgual aplicables y las restricciones territoriales.

Las [pruebas de admisión de grabaciones largas](../../../tests/spokenLongAdmission.test.ts) comprueban la correspondencia entre obra, grabación y fragmento. La admisión de un texto largo no basta para validar un tipo concreto de pregunta.

## Verificación local {#本地核验}

Instala las dependencias según las [instrucciones de desarrollo](../../../docs/development.md) y ejecuta los comandos desde la raíz del proyecto. La comprobación usa los materiales y paquetes del repositorio. El informe registra los hashes de las fuentes y de las entradas del generador. El script crea el directorio `private/corpus` y conserva los informes existentes. En cada nueva ejecución elige un nombre de archivo distinto con letras minúsculas de la a a la z, cifras y guiones.

| Alcance de verificación | Comandos |
| --- | --- |
| Muestreo por nivel y habilidad, verificación de longitud del material, duración, tipo de pregunta y puntuación | `node scripts/check-starting-points.mjs` |
| Comprobar también si, tras instalar todos los paquetes, se puede practicar el mismo objetivo con otra obra | `node scripts/check-starting-points.mjs --installed --output=private/corpus/starting-point-installed.json` |
| Cálculo de la cobertura según los distintos historiales de aprendizaje | `node scripts/check-starting-points.mjs --coverage --coverage-output=private/corpus/teaching-sample.json` |

El informe de muestreo se guarda por defecto en `private/corpus/starting-point-verification.json`. Con `--output=private/corpus/starting-point-<name>.json` puedes elegir otro nombre de archivo. Ejecuta el cálculo de la cobertura por separado e indica un archivo nuevo con `--coverage-output`.

En el informe de cobertura, `rows` resume los resultados en condiciones habituales y `verifiedPairs` solo incluye pares de ejercicios generados a partir de dos obras distintas para el mismo objetivo y cuya puntuación se ha verificado.

Sin tema, intereses ni objetivo de repaso, los ejercicios de lectura B1–C2 y los de comprensión auditiva con paquetes de grabaciones locales dan prioridad a dos obras que aún no figuran en el historial del estudiante. En lectura, los textos se agrupan por el tema asociado al hash de la fuente o, si no hay etiqueta, por serie de origen. En comprensión auditiva, el hash del paquete instalado permite buscar su tema en el catálogo. Los paquetes fuera de catálogo participan por separado en el sorteo. Si falta material, se pueden usar fragmentos aún no practicados de obras conocidas.

En el primer sorteo, si también hay otras categorías, cada tema disponible entre viajes, vida cotidiana, idiomas, alimentación, medio ambiente y deporte recibe una oportunidad adicional. Si el número de las demás categorías es al menos el doble del número de temas disponibles entre esos seis, cada tema de ese grupo recibe otra oportunidad. El segundo fragmento procede de otra obra adecuada para el mismo objetivo, sin ponderación por tema. La descarga automática solo se activa cuando falta material local. En esa descarga, sin preferencias de interés, todos los temas aptos tienen la misma probabilidad. Las etiquetas de las fuentes sirven para el muestreo y no determinan el tema real de cada fragmento.

Si falta una segunda obra adecuada, en los ejercicios automáticos de comprensión auditiva o de lectura por temas algunos tipos de pregunta pueden sustituirse por un par de ejercicios de completar huecos. En lecturas breves se da prioridad a las tablas y los ejercicios de emparejamiento completos, sin superar los límites de campos de respuesta por texto y por serie completa. Tras instalar material complementario, un ejercicio recuperado solo cuenta como aplicación entre paquetes si se verifican ambas obras, el tipo de pregunta, la procedencia de la grabación y el resultado generado para el tipo solicitado. Si el usuario especifica el tipo de pregunta, no se cambia automáticamente a completar huecos.

## Límites de las conclusiones {#证据与结论限制}

Los recuentos, la localización de fragmentos candidatos y las alineaciones ASR en caché no sustituyen las comprobaciones del texto fuente o la transcripción exactos, la calidad técnica, los criterios de puntuación y, cuando corresponda, la recuperación sin conexión.

Los resultados de las tareas basadas en reglas solo indican el desempeño respecto de los objetivos didácticos en las condiciones de la tabla. La estimación del nivel CEFR, las puntuaciones de exámenes, θ, el error estándar y los efectos del aprendizaje requieren mediciones independientes. Para inferir la competencia también hacen falta un banco de preguntas calibrado, respuestas representativas, una comparación de algoritmos y pruebas de la validez de la interpretación. Consulta la [descripción de niveles](https://www.coe.int/en/web/common-european-framework-reference-languages/level-descriptions), los [descriptores](https://www.coe.int/en/web/common-european-framework-reference-languages/cefr-descriptors) y las [pruebas de vinculación de los exámenes con los niveles](https://www.coe.int/en/web/common-european-framework-reference-languages/relating-examinations-to-the-cefr) del Consejo de Europa. Para conocer el alcance y los requisitos de aceptación del producto, consulta los [límites de la validación previa a la publicación](../../../docs/release-runbook.md#acceptance-boundaries).
