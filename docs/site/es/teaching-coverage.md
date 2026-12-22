---
title: "Objetivos de lectura y comprensión auditiva"
description: "Revisa los objetivos, las pruebas que respaldan cada respuesta y los criterios de puntuación de lectura y escucha. Aprende qué no se puede deducir de las cifras de cobertura."
---

Ejecuta `node scripts/teaching-coverage.mjs` para ver por nivel los 36 grupos de objetivos de lectura y escucha. En las [pruebas de cada celda](../../../docs/teaching-coverage-matrix.json), busca el número de unidad seguido de `-R` o `-L` para consultar la fuente, los criterios de puntuación y las pruebas de aplicación a otra obra. Los materiales y las cantidades dependen de las entradas registradas.

Materiales en inglés se mantienen en el original. A1–A2 indica seguir el idioma de la interfaz cuando haya traducción, B1–C2 indica el uso de inglés. Los botones de navegación y operación siguen el idioma de la interfaz, y los ejercicios guardados también se muestran según esta regla.

La explicación básica debe permitir que los aprendices comprendan sin depender del idioma materno. Las tareas avanzadas deben diferenciar entre limitaciones, pertenencia, postura y divergencias no resueltas. Cuando existen múltiples interpretaciones razonables, se debe especificar claramente el criterio de evaluación o permitir una respuesta abierta.

## De las unidades didácticas a los ejercicios {#从单元到练习}

En [Hoy](https://lingfern.com/today) configure la lectura y el oído. Ambos tema y tipo de pregunta pueden seleccionarse múltiples veces. Al seleccionar manualmente, si solo se elige un fragmento, siga las indicaciones para elegir otro procedente de una obra diferente, o vuelva a seleccionar los materiales en modo automático. Dos pasajes extraídos de la misma obra no pueden servir como prueba de origen distinto.

Al revisar los ejercicios, compara primero los objetivos del módulo y las condiciones de calificación, luego distingue entre [Ejercicios y prueba](../../../docs/README.zh-CN.md#readme-practice). Los ejercicios ofrecen pistas; tras su entrega, se puede solicitar corrección por parte de IA. Durante la prueba no se proporcionan pistas ni ayuda de IA. El número de tareas cubiertas por módulo refleja las combinaciones de tareas y materiales verificados, y no puede utilizarse para inferir el nivel o el progreso del aprendiz.

## Materiales y alcance de las pruebas {#材料与证据边界}

El curso es gratuito y está dirigido a estudiantes a partir de los 16 años. Las donaciones no afectan al acceso. Cada estudiante elige la dificultad según sus objetivos. El progreso no disminuye con el tiempo. No hay rachas obligatorias, clasificaciones ni niveles que desbloquear. Conservar las respuestas, reintentar sin conexión y salir de la actividad tiene prioridad sobre los efectos visuales.

El pool de fuentes es limitado y hay superposición entre objetivos. Diferentes fragmentos, habilidades y ventanas pueden proceder del mismo origen. Al verificar la aplicación en nuevos contextos, se debe seguir el identificador del origen y los registros de contacto entre objetivos. En caso de falta de materiales, se detiene la generación y se mantiene el congelamiento de fuentes y las limitaciones de derechos. El software describe respectivamente el alcance de las comprobaciones en reproducción, decodificación completa y coherencia en ASR.

## Criterios para incluir materiales extensos {#长材料准入边界}

La tabla siguiente sirve de referencia para la selección de materiales. La longitud no permite determinar el nivel de dificultad ni participa en la puntuación. Los textos cortos pueden usarse para practicar objetivos avanzados, mientras que la capacidad intertextual requiere evidencia adecuada.

| Objetivo | Número de palabras por lectura | Segundos de audición |
| --- | --- | --- |
| A1 | 10–80 | 5–35 |
| A2 | 50–180 | 20–75 |
| B1 | 150–400 | 45–150 |
| B2 | 300–750 | 90–240 |
| C1 | 500–1,200 | 120–360 |
| C2 | 700–1,800 o varios artículos | 180–480 o múltiples fragmentos |

[Lista de acceso para el entrenamiento de audición](../../../content/corpus/long-listening-admission.json) registra las condiciones de aplicación por fragmento. Diferentes cortes de la misma obra solo cuentan como una fuente. Los fragmentos publicados deben conservar el crédito, las notas de modificación, los términos de autorización compartida igualitaria aplicables y las restricciones geográficas.

[Prueba de acceso a la comprensión auditiva](../../../tests/spokenLongAdmission.test.ts) incluye coincidencias con el texto original, grabaciones y fragmentos. El acceso al texto largo no reemplaza la evidencia específica de cada tipo de pregunta.

## Verificación local {#本地核验}

Instale los dependientes según las [instrucciones de desarrollo](../../../docs/development.md) y ejecute el script en el directorio raíz del proyecto. Verifique el material y los paquetes de recursos del repositorio, registrando la fuente y el valor de hash del generador de entrada. El script creará `private/corpus`, conservando los informes existentes. Al ejecutar nuevamente, utilice un nombre de archivo diferente, y el nombre puede incluir solo letras minúsculas, dígitos y guiones.

| Alcance de verificación | Comandos |
| --- | --- |
| Muestreo por nivel y habilidad, verificación de longitud del material, duración, tipo de pregunta y puntuación | `node scripts/check-starting-points.mjs` |
| Verificación adicional: ¿Puede usar otro dispositivo original para practicar el mismo objetivo tras instalar todos los paquetes de recursos? | `node scripts/check-starting-points.mjs --installed --output=private/corpus/starting-point-installed.json` |
| Estadística del alcance según condiciones de registro de aprendizaje | `node scripts/check-starting-points.mjs --coverage --coverage-output=private/corpus/teaching-sample.json` |

El informe de muestreo se guarda por defecto como `private/corpus/starting-point-verification.json`, y puede guardarse como `--output=private/corpus/starting-point-<name>.json`. La estadística de cobertura se ejecuta de forma independiente y requiere que se especifique el nuevo archivo con `--coverage-output`.

Sin tema, intereses o objetivos de repaso especificados, B1–C2 busca originalmente dos obras no previamente conocidas para el entrenamiento auditivo, utilizando paquetes de grabaciones locales. La lectura se organiza por temas que coincidan con el hash de la fuente, y los materiales no etiquetados se agrupan por serie de origen. El entrenamiento auditivo busca temas en el directorio según el hash del paquete instalado; los paquetes fuera del directorio participan en la selección. Aunque la cantidad de materiales disponibles sea insuficiente, se puede utilizar fragmentos de obras conocidas que no hayan sido previamente tratados.

Al extraer el primer material, los temas de viaje, vida diaria, lenguaje, alimentación, entorno y ejercicio obtienen una oportunidad adicional de selección cada vez que se mezclan con otras categorías. Cuando el número de categorías en otras áreas alcanza el doble de la cantidad de categorías disponibles en estos seis temas, se les suma otra oportunidad. El segundo material se elige de otras obras originales que apoyen el mismo objetivo de práctica, sin ponderación por temas. Se descargan automáticamente solo cuando el material local es insuficiente; cuando no hay preferencias de interés, todas las temáticas compatibles tienen la misma probabilidad. Etiquetas de origen se utilizan únicamente para muestreo y no pueden usarse para determinar el tema real de cada texto seleccionado.

Cuando falta una obra original adecuada para los ejercicios de escucha automática o lectura tematizada, algunos tipos de preguntas pueden retroceder a relleno en pares. En lectura breve, se mantienen preferentemente las preguntas en tabla y de correspondencia dentro de los límites de materiales y puntos de respuesta de cada ejercicio. Solo después de la instalación de materiales complementarios y tras verificar la existencia de ambas obras originales, el tipo de pregunta y la asociación con grabaciones, se podrán incluir los ejercicios recuperados en aplicaciones multibanco. No cambiar automáticamente a relleno cuando se especifica el tipo de pregunta.

## Límites de las conclusiones {#证据与结论限制}

El conteo, la localización de candidatos y el caché de alineación ASR no pueden sustituir la precisión del texto original o de la transcripción, la calidad técnica, las evaluaciones pedagógicas ni el control de recuperación offline.

La evidencia de tareas reglamentarias solo respalda el desempeño de objetivos pedagógicos bajo condiciones de columna en tablas. Las estimaciones de capacidad CEFR, puntuaciones de exámenes, θ, errores estándar y efectividad del aprendizaje requieren evidencia independiente de medición. La inferencia de capacidad también necesita calibración del banco de preguntas, datos de respuesta representativos, comparación y justificación de la validez del algoritmo. Consulte la [descripción de niveles](https://www.coe.int/en/web/common-european-framework-reference-languages/level-descriptions) del Consejo de Europa, las [descripciones detalladas](https://www.coe.int/en/web/common-european-framework-reference-languages/cefr-descriptors) y las [pruebas relacionadas con los exámenes](https://www.coe.int/en/web/common-european-framework-reference-languages/relating-examinations-to-the-cefr). Para conocer los requisitos y condiciones de aceptación del producto, vea [límites de aceptación de lanzamiento](../../../docs/release-runbook.md#acceptance-boundaries).
