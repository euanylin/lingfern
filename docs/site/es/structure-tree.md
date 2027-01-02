---
title: "Manual del editor de árboles"
description: "Genera árboles a partir de oraciones, expresiones entre corchetes o palabras. Compara análisis, modifica nodos y estilos y elige el formato de salida."
---

En la Biblioteca, abre [Árbol de estructura](https://lingfern.com/library/trees). Pulsa el título de la página, «Árbol sintáctico» o «Árbol morfológico», para cambiar de modo. La opción **Idioma analizado** está en **Automático** de forma predeterminada. Al generar cada árbol, el editor identifica el idioma en el dispositivo a partir del sistema de escritura, [ELD](https://github.com/nitotm/efficient-language-detector-js) y los diccionarios locales. En los árboles entre corchetes se basa en las palabras de los nodos hoja. Cambiar el idioma de la interfaz no cambia el idioma de análisis.

Las palabras cortas, los textos multilingües y los idiomas cercanos pueden ser difíciles de identificar. En caso de duda, el editor suele aplicar las reglas del inglés. Si el tipo de árbol admite preajustes teóricos, abre **Teoría** junto al título de la página para elegir un idioma o guardar «Automático» en un preajuste personal.

La sintaxis del inglés se puede analizar en el dispositivo. Las 26 lenguas del menú tienen un analizador morfológico local. Los diccionarios y las reglas varían, así que una palabra desconocida puede quedar sin dividir. Si no hay analizador local para el idioma y el tipo de árbol elegidos, al pulsar **Intro** en el campo de texto original se abre el asistente de IA y se envía la oración o la palabra al modelo configurado. La solicitud incluye el texto introducido, los ajustes y las instrucciones de análisis activas. No incluye el árbol anterior ni el historial de chat. Usa **Mayús+Intro** para cambiar de línea. Los árboles entre corchetes, los esquemas con sangría, la notación de dependencias, los pasos de formación de palabras y los archivos importados se procesan localmente. Si el análisis local falla, aparece un error y el texto no se envía automáticamente.

Cuando el modelo no está configurado, se opera en modo offline o ocurre un error de análisis, el árbol original y la entrada se mantienen. Al configurar el modelo o restablecer la conexión a internet, se debe pulsar **Enter** para enviar la solicitud. Los resultados solo se aplican tras verificar la coherencia con el texto original, el orden de palabras y la estructura. Puedes deshacer la operación. Cualquier modificación del texto original durante el proceso de análisis anulará esta solicitud.

Cambiar el tipo de árbol o la teoría nunca envía el texto automáticamente. En los idiomas que requieren el asistente, el editor intenta primero convertir localmente entre estructuras de constituyentes, X′ y estructura sintagmática desnuda. El texto y el idioma deben seguir iguales y el árbol generado debe estar sin editar. Si faltan categorías gramaticales, un subárbol tiene su propia teoría o la conversión no supera la validación, el original permanece en el lienzo. Para pedir otro análisis, elige un preajuste en **Teoría**, pulsa **Usar en el próximo análisis** y luego **Enter** en el campo del texto original.

Prueba con 我读书 («Leo libros»). Con **DP TP CP**, examina los núcleos y las proyecciones intermedias de CP, TP y DP. Con **GB NP IP CP**, observa IP y la huella del sujeto dentro del predicado. Si el asistente aporta suficientes datos sobre los constituyentes y las categorías gramaticales, el editor completa las proyecciones localmente según la teoría elegida. Si la estructura es incierta, puede pedir una corrección al mismo modelo una sola vez. Si persiste el conflicto, conserva el árbol original. Aun después de la validación puede haber dudas sobre la categoría, el punto de adjunción o el significado.

## Crear y editar un árbol {#建树与编辑}

**Árbol sintáctico** admite árboles de constituyentes, árboles simplificados o anotados con rasgos, estructuras X′, estructuras sintagmáticas desnudas, árboles de dependencias y derivaciones CCG. Escribe una oración o un sintagma en inglés, un árbol entre corchetes o un esquema con sangría. Pulsa `Enter` para dibujar el árbol o `Shift+Enter` para cambiar de línea.

- Con el foco en un nodo, usa `↑` y `↓` para ir al nodo visible anterior o siguiente en el orden del árbol. `←` lleva al padre visible y `→` al primer hijo visible. `Home` y `End` llevan al primer y al último nodo. La selección se mantiene al mover el foco.
- Pulsa la barra espaciadora para seleccionar un nodo y `Enter` para editar su etiqueta. Abre el menú con un clic derecho, una pulsación larga o `Shift+F10`. Pulsa `8` para ver los atajos.
- Si está disponible, activa **Movimiento** y arrastra el constituyente al nuevo nodo padre. Con el teclado, pulsa `5` en el nodo de origen para activar el modo, ve al nuevo padre con las flechas y confirma con `Enter`. Pulsa `Esc` para salir. En un árbol de dependencias cambia el núcleo y se mantiene el orden de las palabras.

Los dependientes directos del mismo núcleo siguen el orden de las palabras en pantalla. Los lectores de pantalla pueden indicar el nivel, la posición entre hermanos, la etiqueta del padre y, si procede, la relación de dependencia y el número de aparición. Para el primer `Kim`, la descripción `saw · nsubj · 1/2` indica que es el sujeto de `saw` y que hay dos nodos con la etiqueta `Kim`.

Abre **Estilo** junto al título para ajustar el aspecto del árbol. El panel solo muestra las opciones disponibles para el árbol actual. Por ejemplo, **Flechas de movimiento** solo aparece si hay relaciones de movimiento o conexiones entre hojas visibles. El editor guarda las preferencias en el dispositivo para cada perfil y las aplica al crear o regenerar árboles sintácticos. Al abrir un árbol guardado se recupera su propio estilo. Consultarlo no cambia tus preferencias. Si modificas una opción en un árbol anterior, solo se actualiza esa preferencia. **Restaurar valores** aplica el estilo predeterminado al árbol actual y a los que generes después. La opción de las flechas de movimiento se guarda por separado.

La opción **Estilo → Flechas de movimiento** está desactivada de forma predeterminada. Al activarla, cada flecha va de la huella o copia inferior a la siguiente posición de llegada visible de la misma cadena. Según el espacio disponible, la línea llega al nodo por un lado o por la parte inferior. Si faltan huellas o copias, comprueba las categorías vacías y las copias inferiores en **Teoría → Visualización**. Al ocultar las flechas se conservan las relaciones de movimiento y los índices.

La jerarquía del árbol y los índices compartidos determinan el orden del movimiento, independientemente de la dirección del texto y de la posición horizontal de los nodos. Si una cadena atraviesa subárboles con diferentes teorías, en cada posición inferior aparece una huella o una copia según los ajustes del subárbol correspondiente. Al cambiar el tipo de árbol, solo se conectan las posiciones de movimiento que se conservan en la nueva estructura. Las derivaciones CCG representan la extracción mediante categorías y reglas de combinación, sin flechas de movimiento de sintagmas.

Con **Superior**, los niveles se organizan desde la raíz hacia abajo. **Alinear hojas** coloca los nodos hoja en la misma fila. Con **Inferior**, los niveles se organizan desde las hojas hacia arriba. Las flechas de movimiento rodean los nodos, las ramas y las demás flechas. Al alinear las hojas o la parte inferior, las flechas pueden pasar por debajo de la última fila. En los cruces inevitables queda un pequeño espacio. En los árboles de dependencias, los arcos apuntan a las palabras dependientes y el nombre de cada relación aparece encima del arco.

En **Estilo**, activa **Triángulos para grupos de palabras** para que el generador agrupe sintagmas sencillos como `the old book` en un solo nodo hoja con un triángulo encima. **Agrupar palabras consecutivas** también funciona por separado y permite agrupar palabras consecutivas junto a un modificador. La agrupación automática conserva los límites de las cláusulas, las huellas y los índices de movimiento. Desactiva ambas opciones para recuperar el análisis palabra por palabra. Si has editado el sintagma agrupado o ajustado la estructura a mano, usa «Deshacer» para volver al análisis original.

En el panel de estilo puedes colorear los nodos por tipo, numerar automáticamente los nodos no terminales con la misma etiqueta, ocultar las líneas terminales y ajustar la alineación, la fuente, el tamaño de letra y el espacio entre niveles. La numeración automática solo afecta a la presentación y omite los índices numéricos ya usados en el árbol. Si una cadena de movimiento usa ₁ y ₂, la numeración de los nodos con la misma etiqueta empieza por ₃. Activa **Vista previa en tiempo real** para actualizar el lienzo al introducir un árbol válido entre corchetes. Los árboles que escribas a mano conservan sus ramas. Encierra entre comillas dobles el texto de los nodos de varias palabras o activa **Agrupar palabras consecutivas** antes de escribirlo. El campo resalta el tramo entre corchetes que contiene el cursor.

### Elegir un analizador de inglés sin conexión {#选择英语离线分析器}

Abre **Analizador** encima del árbol sintáctico o elige el tipo de árbol en **Contenido sin conexión → Referencias → Árbol sintáctico**. La opción **Usar automáticamente el analizador instalado más preciso** está activada de forma predeterminada. Para cada tipo de árbol, el editor sigue el orden de la tabla y usa el primer modelo compatible con el dispositivo e instalado con todas sus dependencias. Si no hay ninguno disponible, usa las reglas integradas. La selección automática no inicia descargas.

Elige un analizador en el menú o desmarca la selección automática para mantener el actual. La elección se guarda en este dispositivo por perfil y tipo de árbol. Instalar un modelo nuevo no cambia la selección manual. Si falta el modelo elegido, el editor usa una alternativa temporal. Vuelve a instalar el modelo para usarlo de nuevo o marca la casilla para recuperar la selección automática.

| Tipo de árbol | Modelos disponibles | Si el modelo elegido no está disponible o el resultado no supera la validación |
| --- | --- | --- |
| Árbol de constituyentes | AJ-BERT, Stanza, Charniak | Si se eligió AJ-BERT o Stanza, el editor prueba Charniak si está instalado. Si hace falta, aplica las reglas integradas |
| Árbol de dependencias | Stanza, UDPipe | Si falla Stanza, el editor prueba UDPipe si está instalado. Si hace falta, aplica las reglas integradas |
| Árbol de derivación CCG | Hol-CCG | Al usar las reglas internas, algunas derivaciones pueden no ser completas |
| X-barra, Estructura sintagmática desnuda, Árbol de sintagmas simplificado, Árbol anotado con rasgos | Stanza, Charniak | Si falla Stanza, el editor prueba Charniak si está instalado y, si es necesario, aplica las reglas integradas |

Elige **Reglas integradas** para analizar sin modelos y conservar los recursos instalados. El menú indica si cada modelo está instalado o cuánto falta por descargar. Los dos modelos de Stanza y AJ-BERT comparten UDPipe. La descarga incluye automáticamente las dependencias que faltan. También puedes seleccionar **Diccionario de inglés** para consultar palabras sin conexión. Revisa los recursos y sus tamaños y pulsa **Descargar e instalar**.

El botón **Analizador** muestra tu preferencia. Al generar un árbol en inglés durante esta sesión, el analizador utilizado aparece encima del campo de texto. En el panel, bajo **Árbol actual**, «Stanza → UDPipe» indica que se ha usado el resultado de UDPipe. Cambiar de analizador conserva el árbol, el texto pendiente de envío y el historial de cambios que puedes deshacer. Pulsa **Volver a analizar** para un árbol generado automáticamente que no hayas editado a mano. El botón se oculta si hay cambios manuales, un árbol escrito entre corchetes o texto pendiente de envío. Puedes seguir enviando el texto con la tecla Intro en el campo de entrada.

#### Usar AJ-BERT en móviles, tabletas y ordenadores {#桌面端使用-aj-bert}

1. En el panel **Analizador** de árboles de constituyentes en inglés, marca la opción de recurso AJ-BERT. Mantén la selección automática para que se utilice por defecto tras la instalación. La descarga inicial de AJ-BERT y UDPipe consume aproximadamente 158.3 MiB, mientras que si ya se cuenta con UDPipe, consumirá alrededor de 142.2 MiB. Puedes añadir Charniak como alternativa por unos 7 MiB más. Reserva unos 331 MiB de espacio libre para instalar los tres paquetes por primera vez. Una vez que el navegador elimine los archivos temporales, los paquetes ocuparán unos 165.3 MiB. El uso de memoria en la página durante la ejecución puede superar 1 GiB.
2. Comprueba que estén seleccionados los recursos necesarios y pulsa **Descargar e instalar**. Tras la instalación, pulsa **Volver a analizar** o Enter en el cuadro de texto original. AJ-BERT solo se usa para árboles de constituyentes en inglés y requiere un navegador compatible con WebAssembly SIMD.
3. Si falla la verificación del archivo, conecta a internet y expande **Volver a descargar**, reparando solo los paquetes indicados. En caso de que se tenga poca memoria, se puede seleccionar **Charniak · Ligero**. Al seleccionar manualmente **Stanza · Estándar** se utilizará siempre el modo estándar. Para restaurar el orden predeterminado, vuelve a marcar **Usar automáticamente el analizador instalado más preciso**.

La selección automática revisa los recursos disponibles al comenzar el análisis. Si AJ-BERT es la primera opción y está en pausa o su resultado no supera la comprobación, el editor omitirá Stanza, probará Charniak si está instalado y, si hace falta, recurrirá a las reglas integradas. De esta manera se evita cargar dos modelos grandes consecutivamente para la misma oración. AJ-BERT, dos paquetes de Stanza y Hol-CCG se descargan directamente de la biblioteca. El diccionario morfológico se incluye con la aplicación y no es necesario instalar estos modelos sintácticos.

Las oraciones largas requieren especialmente revisar el predicado de la oración principal, los límites de las subordinadas y las posiciones vacías. Cuando aparecen múltiples interpretaciones, se deben comparar una a una.

### Oraciones largas y puntuación en inglés {#英语长句和标点}

En `Which report did she say that John filed before the train arrived?`, `Which report` y la huella que sigue a `filed` comparten un índice. La subordinada temporal introducida por `before` modifica a `filed`. Si el sujeto contiene una oración de relativo, el pronombre relativo y su huella llevan un índice aparte. Tras un verbo de recomendación o exigencia, una subordinada con `that` puede ir en subjuntivo. La forma base del verbo recibe la etiqueta `VB`. El árbol X′ señala esta lectura con `T subj`.

Para localizar la huella, vuelve a colocar el interrogativo en su posición original. `Who did she tell not to leave?` pregunta quién recibió la instrucción, así que la huella va después de `tell`. En `Which book did she tell him not to read?`, `him` ya ocupa esa posición y la huella va después de `read`. En ambos casos, `not` modifica el predicado del infinitivo.

El mismo método sirve cuando se omite el pronombre relativo. En `The book we have is old.`, `we have` modifica a `book` y el hueco del objeto queda tras el verbo léxico `have`. En `The book we have bought is old.`, `have` es el auxiliar del perfecto y el hueco queda tras `bought`. En las dos oraciones, el predicado principal es `is old`.

Comprueba también la posición del objeto en las interrogativas indirectas. En `She asked which book to read.`, `which book` es el objeto de `read`. En `What did you use to open the door?`, `open` ya tiene como objeto `the door`. Como `What` pregunta por el instrumento utilizado, su huella va después de `use`.

Identifica los elementos coordinados. En `She knows who he is and where he lives.`, las dos interrogativas indirectas son complementos de `knows`. En `I knew what it was and told him.`, se coordinan dos sintagmas verbales, uno con `knew` y otro con `told`.

Una forma en `-ing` también puede modificar a un sustantivo. Compara `I think that washing machines save time.` y `I think that washing machines saves time.`. En la primera oración, las lavadoras ahorran tiempo. El núcleo del sujeto plural es `machines`. En la segunda, lo que ahorra tiempo es lavar máquinas. Aquí `washing machines` es una [subordinada de sujeto](https://universaldependencies.org/en/dep/csubj.html) y `machines` es el objeto de `washing`. Si la concordancia no aclara el sentido, consulta el contexto.

Si se omite `that`, comprueba qué complementos admite el verbo anterior. En `I think reading matters.`, `reading` es el sujeto de `matters` y la subordinada entera complementa a `think`. En `I remember reading books.`, `reading` complementa directamente a `remember` y `books` es el objeto de `reading`.

#### Puntuación y citas {#标点和引语}

Los árboles de constituyentes siguen la [sección 3 de la guía de puntuación del Penn Treebank](https://languagelog.ldc.upenn.edu/myl/PennTreebank1995.pdf). En `[. ?]`, el punto es la etiqueta de la categoría de puntuación final y el signo de interrogación es el carácter del texto. La puntuación final suele situarse en el nivel más externo. La de una cita queda dentro de ella. El árbol simplificado omite la puntuación. Aun sin signo de interrogación final, el analizador puede reconocer preguntas por los sintagmas interrogativos y la inversión, sin alterar el texto.

Los árboles de dependencias siguen las [reglas de Universal Dependencies para punct](https://universaldependencies.org/u/dep/punct.html). La coma entre dos elementos coordinados suele vincularse al segundo. Siempre que sea posible, las dos comillas, los dos paréntesis o las dos comas que delimitan un inciso se vinculan al mismo núcleo interno. Las relaciones introducidas a mano o importadas conservan sus anotaciones.

En `“Can I go?” asked my sister.`, `sister` es el sujeto de `asked`. El predicado de la cita, `go`, se vincula a `asked` como [ccomp](https://universaldependencies.org/u/dep/ccomp.html). El signo de interrogación se vincula a `go` y el punto final a `asked`. Cuando se intercala una oración de atribución, como en `They will, I think, arrive early.`, su predicado `think` se vincula a `arrive` como [parataxis](https://universaldependencies.org/u/dep/parataxis.html).

En `“Which book,” the teacher asked us, “did you buy?”`, las dos partes de la cita forman una sola pregunta. `Which book` sigue correspondiendo al objeto de `buy` y `asked` es el núcleo del inciso que identifica al hablante. Se conservan los dos pares de comillas, las dos comas y el signo de interrogación en sus posiciones. Si el hablante se detiene y vuelve a empezar, como en `I — I think it works.`, las reglas locales agrupan el primer `I` y la raya en `EDITED`. El árbol de dependencias vincula el primer `I` al segundo como [reparandum](https://universaldependencies.org/u/dep/reparandum.html).

La coletilla interrogativa tiene sujeto y predicado propios. En `She will leave, won’t she?`, la coma se asocia a la coletilla y su auxiliar se vincula a `leave` como [parataxis](https://universaldependencies.org/u/dep/parataxis.html#tag-questions). El signo de interrogación final abarca toda la pregunta.

Una coma también puede introducir una pregunta completa, una petición o un marcador discursivo. En `She is right, do you agree?`, `agree` tiene su propio sujeto `you` y su auxiliar `do`. En `Close the door, please.`, `please` se vincula a `Close` con la relación `discourse`. Dos verbos pueden compartir sujeto, como `made` y `washed` en `She made dinner, washed the dishes.`. La coma se vincula entonces al segundo verbo.

En `@Mina, I agree.`, `I` es el sujeto. El nombre `@Mina` se vincula a `agree` como [vocativo](https://universaldependencies.org/en/dep/vocative.html). La coma se asocia al vocativo. En `@Mina replied.`, el propio nombre de la cuenta es el sujeto. Al republicar un mensaje, la atribución explícita con dos puntos, como `RT @Mina:`, se mantiene en el nivel del discurso según [Tweebank](https://aclanthology.org/N18-1088/).

El análisis de dependencias distingue las unidades ortográficas de las palabras sintácticas según las [reglas de segmentación de UD para el inglés](https://universaldependencies.org/en/index.html#tokenization-and-word-segmentation). El árbol de constituyentes puede mostrar `well-known` como una unidad y el de dependencias separar `well`, el guion y `known`. Las palabras con prefijo, como `e-mail`, se conservan enteras. En `15%`, el número modifica al signo de porcentaje. La anotación de guiones, abreviaturas y signos de puntuación varía entre corpus.

#### Expresiones temporales, sujetos y elipsis {#时间主语和省略}

Fíjate en qué modifica la expresión temporal. En `I am leaving at 8am.`, el primer `am` es un verbo auxiliar y el segundo `am` precisa la hora `8`. En `The 8 pm meeting was short.`, toda la expresión temporal modifica el núcleo del sujeto, `meeting`. En `Next year we will start.`, se reconoce `Next year` como complemento temporal inicial incluso sin coma.

En estructuras con extrapolación del sujeto, como `It is clear that they left.`, el árbol marca `It` como [expl](https://universaldependencies.org/u/dep/expl.html). El predicado de la subordinada, `left`, se vincula a `clear` como [csubj](https://universaldependencies.org/en/dep/csubj.html). El contexto puede ser necesario para determinar de qué depende un sintagma preposicional, dónde termina una oración de relativo o qué se ha omitido. En un árbol CCG, `?` marca un punto en el que el analizador no pudo combinar las categorías.

Si se omite el verbo del infinitivo, como en la respuesta `I want to.`, el árbol de dependencias sigue las [reglas de UD sobre la elipsis](https://universaldependencies.org/v2/ellipsis.html). La partícula `to` representa el complemento y recibe la etiqueta `xcomp`. El árbol no añade el verbo omitido.

Las preguntas copulativas siguen las [directrices de UD para la cópula en inglés](https://universaldependencies.org/en/dep/cop.html). En `What is that?`, `What` es el atributo y la raíz del árbol de dependencias. El sujeto es `that`. En `What is wrong?`, `What` es el sujeto y `wrong` es la raíz. Al sujeto puede seguirle una oración de relativo sin pronombre relativo explícito. Compara `What is the book he is reading?` con `What is the teacher you met doing?`. En la primera pregunta, `he is reading` modifica a `book`. En la segunda, `doing` forma parte del predicado de la oración principal.

### Notación con corchetes etiquetados {#带标签的括号记法}

Al copiar un árbol de dependencia, cada fila muestra el número de la palabra, la forma, el número del núcleo y la relación de dependencia. Para los demás árboles sintácticos, el editor usa [corchetes etiquetados](https://lexicon.hum.uu.nl/zoek.pl?lemma=Labeled+bracketing&lemmacode=577). En cada par de corchetes escribe primero la categoría y luego los constituyentes hijos en el orden de las palabras, como en `[S [NP [DT The] [NN student]] [VP [VBD left]]]`. Usa comillas dobles para incluir varias palabras en un solo nodo hoja, por ejemplo `[NP "the student"]`. Si pegas el texto sin cambios en el árbol de derivación CCG actual, se conserva el tipo CCG. Usa JSON para recuperar el tipo de árbol y los ajustes de análisis en otro dispositivo o en un lienzo nuevo.

Un sintagma y su huella comparten el mismo subíndice. Por ejemplo, en `[CP [DP_i [D Which] [N book]] [C′ [C did] [TP [DP Jo] [VP [V read] [DP t_i]]]]]`, el `t_i` corresponde a todo el `DP_i`. También se puede escribir como `DP_1` y `t_1`. `V^0` representa el núcleo con un cero en superíndice. También puedes usar letras como subíndices de las copias inferiores, como `[DPᵢ Kim]` y `⟨Kim⟩ᵢ`. Al continuar con el movimiento se mantienen los subíndices originales. Si hay varias posiciones inferiores, selecciona **Desvincular movimiento** en la posición que quieras restaurar.

También puedes introducir un único árbol entre paréntesis al estilo de [Penn Treebank](https://languagelog.ldc.upenn.edu/myl/PennTreebank1995.pdf), por ejemplo `((S (NP-SBJ (NNP Kim)) (VP (VBD left)) (. .)))`. Al copiarlo, el editor usa corchetes y conserva las etiquetas funcionales. Reconoce el par formado por `WHNP-1` y `(-NONE- *T*-1)`. Si cambias todo el árbol al análisis con copias, la copia y su posición de llegada comparten el índice numérico correspondiente. El árbol original conserva la notación de Penn.

Las **conexiones entre nodos hoja** son una opción de dibujo. En `[S [NP Kim] [VP [V^0 saw] [NP "the book" ->1]]]`, las tres hojas de izquierda a derecha son `Kim`, `saw` y `the book`. La instrucción `->1` apunta de `the book` a `Kim`. Con `<-1` se invierte el sentido y con `<>1` aparecen flechas en ambos extremos. Después de cada hoja puedes añadir una sola instrucción de conexión, separada de la etiqueta por un espacio. La numeración empieza en 1 y debe señalar otra hoja del árbol. Las conexiones manuales tienen prioridad, pero no demuestran que haya movimiento sintáctico. Para omitir las instrucciones al copiar el árbol, desactiva primero las flechas de movimiento. Al copiar, el editor recalcula los números teniendo en cuenta solo las hojas visibles.

### Interpretar las flechas de movimiento {#怎样读移位箭头}

Estas reglas explican los ajustes didácticos. Las conexiones automáticas se basan en la estructura marcada en el árbol. Por sí solas no permiten verificar el significado, las restricciones de isla ni los pasos omitidos en la derivación.

- **Posición de llegada.** Cada índice debe identificar un único constituyente superior. Este debe [mandar-c](https://gawron.sdsu.edu/syntax/lectures/lec3.htm) a la posición inferior sin contenerla. El editor sube desde el constituyente superior hasta el primer nodo que se ramifica y busca el hueco en otra rama. Una sucesión de nodos con un solo hijo cuenta como una posición. Los subíndices repetidos, la numeración del diagrama o la correferencia con `PRO` o `pro` no bastan para generar una flecha. La [clase 11 de sintaxis del MIT](https://ocw.mit.edu/courses/24-902-language-and-its-structure-ii-syntax-fall-2015/652fd9df69a4c84a71863b89118daaca_MIT24_902F15_Class11.pdf) explica el uso de PRO en construcciones de control.
- **Sintagmas y núcleos.** Al analizar automáticamente una interrogativa, la posición de llegada corresponde al [sintagma completo](https://ocw.mit.edu/courses/24-902-language-and-its-structure-ii-syntax-fall-2015/c8a77ae46237e0acaa426a2e1cb5e61a_MIT24_902F15_Class4.pdf#page=20). Aunque solo contenga `who`, si hay un nodo `WHNP`, el índice se coloca en `WHNP`. El análisis de `What are you doing?` en X′ tiene dos cadenas. La huella del objeto `t₁` apunta al sintagma `NP₁` que contiene `What`. El auxiliar parte de `t₂` bajo `V`, pasa por `t₂` bajo `T` y llega a `are₂` bajo `C`. El ajuste GB usa `I`. Un hueco marcado explícitamente como núcleo no puede ser una posición intermedia de un sintagma nominal.
- **Sujetos interrogativos en pasivas.** En el análisis automático de `Who has been invited?`, el paciente pasa de la posición que sigue a `invited` a la de sujeto (movimiento A) y después a la posición interrogativa inicial (movimiento A′). Los dos pasos comparten índice. En `Who was talked to?`, la posición de origen está detrás de la preposición `to`. `Who has sung?` es un ejemplo de presente perfecto en voz activa. El participio pasado por sí solo no demuestra que haya un hueco de objeto. En los árboles escritos a mano solo se conectan las posiciones marcadas. Consulta los [apuntes de la SDSU sobre movimiento interrogativo y pasivas](https://gawron.sdsu.edu/syntax/course_core/final11/wh_movement.pdf#page=7).
- **Movimiento sucesivo y extracción en estructuras coordinadas.** Las posiciones de una cadena se conectan según la jerarquía del árbol. Si ocultas un paso, la flecha llega a la siguiente posición visible. El editor no presupone un orden entre huecos del mismo nivel. Las copias inferiores deben coincidir con el contenido pronunciado del constituyente superior. En la [extracción simultánea de todos los miembros coordinados](https://users.metu.edu.tr/home102/martina/wwwhome/NELS_2017_handout_15.10.2017_final_NF.pdf#page=3), como en `What did John buy and Mary sell?`, los huecos tras `buy` y `sell` apuntan al mismo sintagma que contiene `What`. Si cada miembro tiene su propio sintagma interrogativo, se crean cadenas separadas.
- **Cadenas separadas.** En el árbol de constituyentes de `The book I read was written by Mary`, el hueco tras `read` corresponde a `The book`, el antecedente que modifica la oración de relativo. El hueco tras `written` corresponde al sujeto completo `The book I read`. Los índices distinguen las dos relaciones. Este análisis simplificado enlaza el antecedente con el hueco de la relativa sin introducir un operador nulo. La [clase 8 de sintaxis del MIT](https://ocw.mit.edu/courses/24-902-language-and-its-structure-ii-syntax-fall-2015/f0dfb029367851998eda3baf1ca42127_MIT24_902F15_Class8.pdf#page=10) explica el movimiento A en las pasivas.

### Comparar interpretaciones {#比较读法}

Al analizar automáticamente una oración en inglés puede aparecer junto al campo de entrada un aviso para que revises la oración principal, los límites de las subordinadas o el alcance de la coordinación. Empieza por la parte indicada, por ejemplo si dos analizadores locales de dependencias discrepan sobre el predicado de la principal o si hay varias subordinadas anidadas. El aviso indica qué revisar, sin dar una medida de precisión. También puede haber errores aunque no aparezca ningún aviso.

Si el análisis local identifica varias estructuras, el botón **Alternativa** junto al título muestra la lectura actual. Ábrelo para comparar los puntos de adjunción, las categorías gramaticales o los procesos de formación de palabras. En los árboles sintácticos generados automáticamente en inglés, **Comparar lecturas** junto al campo de entrada abre la misma lista. Si hay varias lecturas plausibles, se destacan primero las diferencias. Puedes cambiar de lectura para ver y editar cada árbol por separado. Ni la detección ni el cambio requieren IA.

En `I saw the man with a telescope.`, el sintagma `with a telescope` puede modificar a `saw` o a `man`. En la estructura X′, elige `PP←V'` o `PP←N'` para ver el árbol correspondiente. En `I met the sister of the teacher who lives nearby.`, la relativa `who lives nearby` puede modificar a `sister` o a `teacher`. Las alternativas dependen del análisis local y del diccionario. Cada una cambia un solo aspecto del análisis. La lista muestra hasta seis lecturas, incluida la preferida. Si introduces directamente una estructura definida, como un árbol entre corchetes, se conserva su jerarquía.

El sustantivo que sigue a un verbo de percepción admite a veces dos lecturas. Analiza `I saw the bus stop.` con las reglas locales. En **Alternativa**, `NP` significa «Vi la parada de autobús» y `NP + VB` significa «Vi que el autobús se detenía». En el árbol de dependencias, el objeto de la primera lectura es `stop`. En la segunda, el objeto es `bus` y `stop` es un [complemento oracional abierto](https://universaldependencies.org/en/dep/xcomp.html).

## Analizar una palabra {#分析单词}

Al abrir **Árbol morfológico** por primera vez, el campo de entrada y el árbol muestran `ungrammatically`. La secuencia desde la raíz hasta la palabra completa es `grammar` → `grammatical` → `ungrammatical` → `ungrammatically`. En ambos modos, si dejas el árbol en blanco después de vaciarlo, volverás a ver el ejemplo al abrir de nuevo el editor. Si inicias un chat en el árbol vacío, se conservan tanto el árbol como el chat.

Abre **Teoría → Idioma analizado** para elegir el idioma y escribe una palabra. Las secciones siguientes indican qué puedes analizar en cada idioma y ofrecen ejemplos.

- [Inglés](#英语形态覆盖) · [Francés](#法语形态覆盖) · [Italiano, español, portugués](#意大利语西班牙语葡萄牙语形态覆盖)
- [alemán, ruso, polaco, húngaro, finés](#德语俄语波兰语匈牙利语芬兰语形态覆盖) · [indonesio y malayo](#印尼语和马来语形态覆盖) · [turco](#土耳其语形态覆盖)
- [chino, japonés, coreano, tagalo, suajili, hindi, tamil, persa, urdu, árabe, hebreo, vietnamita, tailandés](#其他十三种语言的形态覆盖)

Escribe otra palabra y pulsa Intro para cambiar el ejemplo. En `unlockable`, `un- [lock -able]` significa «que no se puede cerrar con llave» y `[un- lock] -able`, «que se puede abrir con llave». Usa **Alternativa** para cambiar de análisis. Cada uno conserva sus propias modificaciones. Los [apuntes de morfología de la Universidad de Pensilvania](https://babel.ling.upenn.edu/courses/Fall_2005/ling001/morphology.html) explican los dos órdenes de afijación.

| Información disponible | Entrada | Resultado en el editor |
| --- | --- | --- |
| Forma de la palabra | `governmental` | Muestra los pasos `govern` (V) → `government` (N) → `governmental` (Adj). |
| Límites entre morfemas | `govern + ment + al`, `happy + -ness` | Busca una secuencia de formación compatible. Si solo se conocen los límites, coloca las partes una junto a otra para que compruebes la jerarquía. |
| Orden de formación | `govern → government → governmental` | Crea los niveles intermedios en el orden indicado. También puedes usar `->`. Revisa los pasos que has indicado. |
| Jerarquía conocida o plantilla propia | `[blackboards [blackboard black board] -s]` | Conserva el orden de las ramas. |
| Construcción manual | Edita `X` en un árbol vacío | Añade nodos hijos nivel a nivel desde el menú del nodo. Si hace falta, guarda primero el borrador. **Vaciar** abre un árbol en blanco independiente. Antes de salir del editor, pulsa **Deshacer** para recuperar el árbol anterior y su chat. |

Arrastra un nodo para cambiar su nodo padre. Usa los botones de desplazamiento a la izquierda o a la derecha para reordenar los nodos que tienen el mismo padre. Haz doble clic en un nodo para editar su etiqueta. El editor recupera automáticamente el borrador actual. Antes de cambiar de palabra, pulsa **Guardar** y ponle nombre al árbol para abrirlo desde el historial. Para modificar categorías, rasgos o relaciones especiales, pídeselo al asistente o edita el JSON exportado y vuelve a importarlo.

## Morfología del inglés {#英语形态覆盖}

Escribe `unpredictability`. Desde la raíz hasta la palabra completa, la secuencia es `predict` (V) → `predictable` (Adj) → `unpredictable` (Adj) → `unpredictability` (N). Puedes editar cada paso por separado. Si escribes `un + predict + able + ity`, obtendrás el mismo árbol.

El analizador local sigue los enlaces del diccionario en sentido inverso para encontrar las bases. Construye el árbol según la categoría, los cambios de grafía y el orden de los afijos. Adapta la búsqueda en anchura de [Crosstem](https://github.com/droidmaximus/crosstem) y usa MorphyNet, Open English WordNet y los datos de entrenamiento en inglés de SIGMORPHON. [Fuentes, licencias y reconstrucción](../../../public/licenses/english-morphology/README.md)

El editor muestra hasta 6 análisis por palabra. Comprueba la categoría gramatical y la jerarquía según el contexto. Por ejemplo, `teachers'` puede ser un plural seguido de una marca de posesivo. La secuencia `'s` por sí sola admite otras interpretaciones. Si solo consta la entrada del diccionario o la categoría gramatical, el editor mantiene la palabra entera, señala que faltan datos y no supone que sea una raíz libre. Los análisis automáticos dependen de las bases y reglas disponibles.

| Tipo | Análisis y alternativas que genera el editor en el dispositivo | Se necesitan complementos de información o representación manual |
| --- | --- | --- |
| Palabras simples y raíces | Raíces libres como `cat` y [elementos ligados](https://faculty.washington.edu/ogihara/L400/morphology1.pdf#page=11) en `cranberry`. | Una palabra desconocida puede quedar en un solo nodo. Sin datos que lo justifiquen, el editor no deduce la etimología ni el significado de un elemento ligado. |
| Derivación y ortografía | `governmental` y `unhappiness` muestran [varios niveles de derivación](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/5-8-how-to-draw-morphological-trees/) y [restricciones de categoría gramatical](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/5-5-derivational-morphology/). La [grafía superficial](https://pressbooks.pub/essentialsoflinguistics2cl/chapter/5-2-types-of-morphology-affixes-and-beyond/) de `happy` es `happi-`. La entrada de `impossible` registra `in- → im-`. | En palabras nuevas, afijos personalizados o formas ambiguas, indica las categorías gramaticales, la segmentación, las formas superficiales y los enlaces adicionales. |
| Composición y procesos mixtos | En `blackboards`, la composición precede a la marca de plural. En `sunflowerseeds` hay compuestos anidados y en `truckdrivers` se combinan derivación, composición y flexión. | Usa corchetes y enlaces para compuestos no registrados, coordinación, núcleos inusuales o estructuras con varias ramas. |
| Flexión | `walks` puede ser un sustantivo plural o un verbo en tercera persona del singular del presente. También se admiten algunas formas de tiempo, participio, aspecto, comparativo y superlativo. Algunos [pronombres personales](https://dictionary.cambridge.org/us/grammar/british-grammar/subject-and-object-pronouns) como `him` pueden expresar a la vez persona, número, género y caso. | Distingue las lecturas de `her` y `walked` por el contexto. Varios rasgos pueden coexistir. El editor no supone que todos los sustantivos ingleses tengan género gramatical. |
| Conversión y formas cero | `bottle` puede ser un sustantivo o un verbo formado por conversión. Para `two sheep` se admite un análisis de [plural con marca cero](https://cr.middlebury.edu/public/usoltan/intd0112a-s07-html/content/class9_morphology.pdf#page=3). | Comprueba la categoría o el número. Añade a mano una operación unaria o un `∅` explícito. |
| Reduplicación | La [reduplicación contrastiva](https://languagelog.ldc.upenn.edu/myl/llog/SaladSalad.pdf) de `salad-salad` y la [reduplicación en eco](https://lingphil.mit.edu/papers/steriade/steriade1988Sanskrit.pdf#page=6) de `book-shmook` indican qué se copia, su extensión y su posible función. | Las mayúsculas, el acento y el contexto pueden afectar a la interpretación. Marca otros segmentos manualmente con `copies`. |
| Inserción y posible circunfijación | La [inserción expresiva](https://alic.sites.unlv.edu/chapter-12-3-word-formation-by-derivation/) de `fan-damn-tastic` marca el punto de inserción. Los [análisis con un afijo que rodea la base](https://linguisticapragensia.ff.cuni.cz/wp-content/uploads/sites/12/2018/07/Ales_Klegr_53-70.pdf), como en `embolden`, son objeto de debate y se ofrecen como candidatos para revisar. | Solo se cubren algunas formas inglesas. Usa `inside` y `around` para otros segmentos y análisis. El editor no presupone una regla general y productiva de circunfijación en inglés. |
| Morfología irregular y no concatenativa | Los [cambios internos y la supleción](https://cr.middlebury.edu/public/usoltan/intd0112a-s07-html/content/class9_morphology.pdf#page=6), como `sing → sang`, `mouse → mice` y `go → went`, se representan mediante operaciones y enlaces entre formas. Para algunos [verbos irregulares](https://dictionary.cambridge.org/grammar/british-grammar/irregular-verbs) se distinguen el pasado y el participio pasado, como en `wrote / written`. | Añade a mano operaciones y enlaces para otros cambios internos, elementos discontinuos y correspondencias entre raíces y patrones. Estas reglas del inglés no generan formas de otras lenguas. |
| Acortamiento y cruce léxico | En los [acortamientos y cruces léxicos](https://msuweb.montclair.edu/~feldmana/esslli13/HanaFeldmanESSLLI2013-Day1.pdf#page=73) como `lab`, `smog` y `brunch` se registra por separado cada fragmento de las palabras de origen. | Añade las palabras de origen que falten. Las palabras de origen no pasan automáticamente a ser nodos hijos de la palabra actual. |

## Morfología del francés {#法语形态覆盖}

Escribe `inutilement` en **Árbol morfológico** y pulsa **Enter**. Añade `in-` al adjetivo `utile` y después `-ment` a `inutile` para formar un adverbio. Las etiquetas detalladas muestran la correspondencia entre la base y la grafía real. El análisis se realiza en el dispositivo y funciona sin conexión una vez lista la caché de la aplicación.

| Entrada | Resultados verificables |
| --- | --- |
| `impossibilités` | `possible → impossible → impossibilité → impossibilités`. El prefijo de negación se escribe `im-`. Antes de `-ité`, `impossible` adopta la forma `impossibil-`. |
| `malheureusement` | Compara las estructuras internas `mal- + heureux` y `malheur + -eux` y comprueba dónde se añade `-ment`. |
| `heureuses`, `mangées` | Comprueba las marcas de femenino y plural en adjetivos y participios pasados. Una terminación verbal puede expresar varios rasgos. |
| `désengage` | Compara las cinco lecturas del indicativo, el subjuntivo y el imperativo. `1SG` y `3SG` indican la primera y la tercera persona del singular. Los modos se abrevian `Ind`, `Sub` y `Imp`, respectivamente. |
| `chevaux`, `sommes` | Se rastrean respectivamente hasta `cheval` y `être`. Los cambios irregulares pueden expresarse mediante un nodo de operación. |
| `porte-monnaie`, `portefeuille` | El editor conserva el verbo y el sustantivo, el guion cuando lo haya y los enlaces entre las formas. Solo se analizan compuestos para los que hay datos suficientes. |

Cuando un término se escribe igual en inglés y francés, sin contexto tienen prioridad las lecturas conocidas del inglés. En **Teoría → Idioma analizado**, elige primero **Francés** y luego **Inglés**. Introduce `internationalisation` en ambos casos y compara los verbos intermedios `internationaliser` y `internationalise`.

El [léxico francés](../../../public/licenses/french-morphology/README.md) procede de MorphyNet, UniMorph y SIGMORPHON. Pueden faltar formas habituales y algunas derivaciones son raras o discutidas. Si solo se conocen los límites, el árbol queda plano. Sin una división fiable, la palabra permanece entera. Especifica el análisis con `mal- + heureux + -ment`, `possible → impossible → impossibilité` o un árbol entre corchetes.

## Morfología del italiano, el español y el portugués {#意大利语西班牙语葡萄牙语形态覆盖}

Escribe una palabra en **Árbol morfológico** y pulsa **Enter**. Cuando la aplicación termine de guardar la caché en tu primera visita con conexión, podrás usar los tres diccionarios sin conexión. Elige una lengua en **Teoría → Idioma analizado** para limitar los análisis a esa lengua. El idioma de la interfaz se configura por separado.

| Idioma | Entradas de prueba | Puntos clave de revisión |
| --- | --- | --- |
| italiano | `inter- + nazione + -ale` | A partir de `nazione` se forma `nazionale` y después se añade `inter-`. La forma superficial de la base es `nazion`. |
| italiano | `sono`, `dimmelo` | Compara el singular y el plural de una misma forma en `Io sono` y `Loro sono`. En el segundo ejemplo, identifica el imperativo de `dire` y dos pronombres clíticos. |
| español | `increíblemente`, `hablábamos` | Observa la jerarquía de `creíble → increíble → increíblemente` y la terminación que reúne primera persona, plural y pretérito imperfecto. |
| español | `dámelo`, `lápices` | Observa la tilde que se añade al verbo al unirle los pronombres y el cambio ortográfico cuando `lápiz` pasa al plural. |
| portugués | `corações`, `pães`, `mãos` | Comparar los plurales de tres sustantivos que terminan en `-ão`. |
| portugués | `falamos`, `falámos`, `falarmos` | Compara presente y pasado. Usa `para nós falarmos` y `quando nós falarmos` para distinguir el infinitivo personal del futuro de subjuntivo. |

La selección automática da prioridad a las lecturas claras del inglés y el francés. Para `fui`, selecciona español o portugués y compara `ser` con `ir`. Tanto `Yo fui a Madrid` como `Eu fui ao Brasil` indican un desplazamiento y usan formas de `ir`. Una palabra aislada no siempre permite identificar el idioma. La cobertura de formas irregulares, variantes regionales, compuestos y clíticos es limitada. Si es necesario, indica los pasos de formación de la palabra o edita los nodos. [Fuentes y reconstrucción de los diccionarios](../../../public/licenses/romance-morphology/README.md)

## Morfología del alemán, el ruso, el polaco, el húngaro y el finés {#德语俄语波兰语匈牙利语芬兰语形态覆盖}

Selecciona una lengua en **Teoría → Idioma analizado** y escribe una palabra en el campo de texto original. Expande un nodo para comprobar la grafía y los rasgos gramaticales de la base en ese nivel. Si hay varios análisis, elige en **Alternativa** el que se ajuste al contexto.

| Idioma | Ejemplos para probar | Qué observar |
| --- | --- | --- |
| alemán | `Häusern`, `Arbeitszimmer`, `aufgestanden` | Compara el cambio vocálico y la terminación de dativo plural en `Haus → Häuser → Häusern`. El compuesto muestra aparte el elemento de enlace `-s-`. Las dos partes de la marca de participio `ge-…-en` se unen al mismo verbo. |
| ruso | `читательницами`, `книги`, `учусь`, `водопровод` | Sigue la derivación previa a la terminación de instrumental plural. En `книги` alterna entre genitivo singular y nominativo plural. El sufijo reflexivo `-ся` puede aparecer como `-сь`. En `водопровод` la vocal de enlace `-о-` une dos temas. |
| polaco | `książkami`, `czytającymi`, `napisałbym`, `najpiękniejszy` | Compara el instrumental plural de sustantivos y participios. Revisa también el tema de pasado con la marca de condicional y el prefijo de superlativo añadido al comparativo. |
| húngaro | `barátságtalanságban`, `házainkban`, `könyvekkel` | Examina las capas de derivación, las terminaciones de caso tras las marcas posesivas y la asimilación consonántica de `-vel`. |
| finés | `taloissammekin`, `kädessäni` | Identifica de dentro hacia fuera las marcas de plural, caso y posesión y el clítico. Compara la grafía de `käsi` con `käde-`. |

Las formas aisladas `Kinder`, `domami` y `on` también aparecen en diccionarios de inglés o italiano. La detección automática conserva esas lecturas. Selecciona alemán, polaco y finés, respectivamente. Las palabras desconocidas, los compuestos raros y los homógrafos pueden quedar enteros o admitir varias divisiones. Indica los límites con `Haus + -er + -n`, `talo + -i + -ssa + -mme + -kin` o los pasos de formación. [Fuentes y reconstrucción de los diccionarios](../../../public/licenses/paradigm-morphology/README.md)

## Morfología del indonesio y el malayo {#印尼语和马来语形态覆盖}

En **Teoría → Idioma analizado** elige indonesio o malayo. Comparten muchas formas. Una palabra como `membaca` no basta para distinguirlos, por lo que la selección automática usa el contexto disponible. La elección manual tiene prioridad. Si faltan pruebas léxicas, la palabra queda entera.

| Entrada | Ver en el árbol morfológico |
| --- | --- |
| `menulis`, `menyapu` | Las bases son `tulis` y `sapu`. Expande el nodo y compara la grafía de `meN-` con el cambio del sonido inicial de la base. Puedes introducir `meN- + sapu` o `meny- + sapu`. |
| `membacakan`, `dibacakan` | Primero forma `bacakan`, luego compara los prefijos activos y pasivos. También puedes introducir `baca → bacakan → membacakan`. |
| `kebaikan`, `pembacaan` | Las dos partes del circunfijo se unen a la misma base. Prueba con `ke- + baik + -an` o `peN- + baca + -an`. |
| `buku-buku`, `lelaki`, `tetamu` | Compara la reduplicación total y la parcial. Comprueba a qué base apunta la parte copiada. Selecciona el malayo para el último ejemplo. |
| `buku-bukunya`, `mereka` | Alterna entre los análisis para comparar los usos de `-nya` como posesivo y como determinante en la primera palabra y las estructuras de pronombre y de verbo en la segunda. |
| indonesio `bersepeda`, `kesehatan`, malayo `berbasikal`, `kesihatan` | Comprueba la base y la grafía en cada idioma. Que una palabra no figure en un diccionario no significa que no se use en ese idioma. |

Los diccionarios locales se centran en la grafía latina estándar. Pueden faltar formas coloquiales, dialectales o irregulares y expresiones con espacios. [Fuentes, generación y límites](../../../public/licenses/malindo-morphology/README.md)

## Morfología del turco {#土耳其语形态覆盖}

En **Teoría → Idioma analizado** elige turco. La detección automática conserva las coincidencias de otros idiomas. La elección manual ayuda con palabras cortas y homógrafos. Escribe la palabra completa y pulsa **Enter**. Cambia de lectura y abre las notas de morfología para comparar una base con su grafía en el nivel siguiente.

| Pruébalo | Estructuras observables |
| --- | --- |
| `işlevlerimizden` | `işlev + ler + imiz + den`. A la marca de plural le siguen el posesivo de primera persona del plural y la terminación de ablativo. |
| `kitabım`, `kitap + -ım` | La raíz sigue siendo `kitap`. Ante una vocal, el tema aparece como `kitab`. |
| `evleri` | Compara el acusativo plural con las lecturas posesivas. Introduce `Onların evleri güzel.` como contexto para ayudar a ordenar las lecturas. |
| `gidiyorduk`, `geleceğim` | Observa el orden del aspecto progresivo, el pasado y la persona, y cómo cambia la grafía del sufijo de futuro ante una marca de persona. |
| `gelemeyebilirsiniz` | `gel + eme + yebil + ir + siniz`. Distingue las dos capas, «ustedes no pueden venir» y «es posible que ustedes no puedan venir». |
| `İstanbul’da`, `Türkiye'nin` | Conserva las mayúsculas, las minúsculas y el apóstrofo. Para analizar una forma con apóstrofo, el nombre propio debe figurar en el diccionario. |

Puedes completar el análisis a mano indicando los límites entre morfemas, los pasos de formación o un árbol entre corchetes. La entrada normal se trata como una sola palabra. Las partículas interrogativas que se escriben por separado, las oraciones completas, las raíces desconocidas y algunas formas irregulares pueden requerir una intervención manual. Si no hay una coincidencia completa, se conserva la palabra entera.

## Morfología de otros 13 idiomas {#其他十三种语言的形态覆盖}

Selecciona una lengua en **Teoría → Idioma analizado**, escribe una palabra y pulsa **Enter**. Las formas breves pueden aparecer en varias lenguas. Indica la lengua, la categoría gramatical y un contexto que incluya la palabra. Después podrás comparar hasta seis análisis a la vez.

| Idioma | Ejemplos para probar | Qué observar |
| --- | --- | --- |
| tagalo | `lumiliban` | Identifica la base `liban`, la copia de la sílaba inicial y la posición del infijo `um`. |
| suajili | `amefua`, `nitakuona`, `vitabu` | Observa el sujeto y el aspecto del primer verbo y el futuro y el objeto del segundo. En el sustantivo, la clase y el número se indican por separado. |
| chino | `对接点`, `買賣`, `学生们`, `人人` | Compara, en orden, la composición, la coordinación, el plural y la reduplicación. Algunos préstamos quedan enteros. |
| japonés | `会わない`, `食べさせられました` | Compara la forma de diccionario, los cambios del tema, el causativo, la pasiva, la cortesía y el tiempo. Elige japonés si solo hay kanji. |
| coreano | `무너졌다`, `읽으셨다` | Observa la forma de diccionario, las contracciones, los honoríficos, el pasado y las terminaciones de oración. |
| hindi | `किताबों`, `चलती` | Una terminación nominal indica plural y caso oblicuo. El verbo muestra aspecto habitual y concordancia femenina. También se admite la concordancia de adjetivos y algunas formas de futuro. |
| tamil | `மரங்களில்` | El plural precede a la marca de caso. El tema y los signos vocálicos se recuperan de la forma escrita. |
| persa | `کتاب‌ها`, `نمی‌رفتم`, `کتاب‌هایم` | El original conserva el carácter de no unión de ancho cero. Compara el plural, la negación en pasado y la posesión. Se distinguen los temas de presente y pasado. |
| urdu | `کتابوں`, `کتابیں` | Compara el plural oblicuo y el directo y revisa el género. Elige urdu si la grafía es ambigua. |
| árabe | `كتب`, `كَتَبَ`, `كُتِبَ`, `كُتُب` | Compara raíces y patrones del árabe estándar moderno. Las vocales breves escritas pueden descartar lecturas. |
| hebreo | `אבדה`, `אָבְדָה`, `אֲבֵדָה` | Compara las lecturas sin puntos vocálicos con el verbo y el sustantivo vocalizados. |
| vietnamita | `máy bay`, `vui vẻ` | En las entradas del diccionario se conserva un solo espacio entre sílabas. La reduplicación se basa en registros del diccionario y algunos patrones tonales. |
| tailandés | `โรงเรียน`, `เด็กๆ` | Observa el compuesto y el alcance completo del signo de repetición. |

El análisis local admite una unidad léxica cada vez. Comprueba por separado los espacios internos de las palabras vietnamitas, el espacio antes del signo de repetición tailandés y los caracteres de no unión de ancho cero del persa. El editor no divide en palabras una oración pegada. Los patrones, las contracciones y los cambios fonéticos pueden hacer que la forma de un nivel difiera de la del diccionario. Las notas del nodo muestran ambas formas y su correspondencia. Si faltan indicios, conserva la palabra entera o introduce los límites de los morfemas, los pasos de formación o un árbol entre corchetes. [Fuentes y licencias de los diccionarios](../../../public/licenses/multilingual-morphology/README.md)

## Elegir una teoría y comparar estructuras {#选择理论与对比结构}

Elige primero el tipo de árbol sintáctico. Las opciones Constituyentes, X-barra y Estructura sintagmática desnuda tienen sus propias listas de preajustes. En los otros cuatro tipos, el botón **Teoría** situado junto al título pasa a llamarse **Habilidades**.

Elige **X-barra** e introduce `The girl loves sushi.`. Abre **Teoría**, selecciona **DP TP CP** y despliega **Comparar**. En el árbol de comparación, `The` ocupa la posición D y `girl` está dentro del NP que funciona como complemento de D. El sujeto se combina con una proyección cuyo núcleo es T para formar TP. La raíz del árbol es CP.

Las dos vistas previas se adaptan al espacio disponible. En pantallas estrechas, el árbol original aparece encima del propuesto. El icono de copia junto a cada texto entre corchetes permite copiar la estructura completa sin aplicarla. Si el árbol tiene más de 240 nodos, solo se muestra el texto entre corchetes, que puedes copiar.

Selecciona el icono **Restaurar valores** junto a **Preajuste** para recuperar la teoría predeterminada del tipo de árbol. Constituyentes usa PSG, X-barra usa NP TP (CP), Estructura sintagmática desnuda usa BPS y los árboles morfológicos usan Morpheme-based. Se conservan el idioma analizado, las opciones de visualización y los preajustes guardados.

Tras comprobar el resultado, pulsa **Aplicar al árbol**. Puedes deshacer y rehacer el cambio. Si cierras el panel, se descartan los cambios de estructura que no hayas aplicado.

Elige **Personalizar**, ajusta las opciones y escribe un nombre. Pulsa Intro o selecciona **Guardar** para añadir el ajuste a **Mis preajustes**. Puedes usar el mismo nombre en distintos tipos de árbol.

Elige un preajuste en **Mis preajustes** y ajusta la teoría, el idioma analizado o la visualización. Para guardarlo con el mismo nombre, selecciona **Actualizar preajuste** en **Opciones avanzadas**. Para conservar el original, escribe otro nombre y elige **Guardar como** o pulsa Enter. Si el preajuste ha cambiado en otro dispositivo, guarda tus cambios por separado o vuelve a seleccionarlo para cargar los ajustes más recientes.

En el menú, selecciona el lápiz para cambiar el nombre. Pulsa Enter para guardar o Esc para cancelar. Para eliminar el preajuste, selecciona la papelera y luego la papelera roja de la misma fila. Pulsa la cruz para cancelar. Los árboles a los que aplicaste el preajuste se conservan.

Si activas la sincronización con GitHub, los preajustes de sintaxis y morfología se sincronizan junto con los registros de aprendizaje del perfil. Se incluyen los nombres, los idiomas de análisis, las teorías, los ajustes de visualización, los cambios de nombre y las eliminaciones. Cambiar el nombre sin conexión en otro dispositivo no recupera un preajuste eliminado. El historial del repositorio de GitHub puede conservar copias anteriores. La activación de las habilidades y las instrucciones personalizadas se guardan en el dispositivo.

### Análisis sintáctico {#句法分析}

| Tipo de árbol | Preajuste | Análisis adoptado |
| --- | --- | --- |
| Constituyentes | NP S | La gramática de estructura sintagmática (PSG) admite ramificación múltiple y conserva los límites de las cláusulas. |
| Constituyentes | NP S (CP) | Introduce CP según el tipo de cláusula, por ejemplo en las subordinadas y las interrogativas. |
| X-barra | NP TP (CP) | Distingue núcleos, proyecciones intermedias y proyecciones máximas. Usa NP para los sintagmas nominales y TP para las cláusulas. |
| X-barra | DP TP (CP) | D es el núcleo de la expresión nominal y puede carecer de realización fonética. |
| X-barra | DP TP CP | Añade CP al análisis anterior en las cláusulas principales que cumplen las condiciones. |
| X-barra | GB NP IP CP | La teoría de la rección y el ligamiento (GB) emplea IP, CP, sujetos internos al VP y huellas. |
| Estructura sintagmática desnuda | BPS | Los nodos formados por ensamble llevan la etiqueta de su núcleo. Se omiten los niveles X′ y las proyecciones unarias. |
| Estructura sintagmática desnuda | MP DP vP TP CP | En este análisis del Programa Minimalista (MP) se etiquetan las proyecciones por categoría y se añaden vP y copias inferiores cuando corresponde. |

En un preajuste, `(CP)` indica que el editor elige en función del tipo de cláusula. BPS usa las etiquetas de los núcleos. Si cambias las opciones avanzadas de sintaxis, las etiquetas de categoría se generan según tus ajustes.

En **Opciones avanzadas** puedes ajustar por separado DP, D nulo, el tipo de cláusula, el alcance de CP, el sujeto interno a VP, vP y la ramificación. Fija la dirección del núcleo para todo el árbol o por categoría sintagmática. La dirección afecta al análisis de los complementos y a la posición de los núcleos tácitos, y conserva el orden superficial de las palabras. Las estructuras X′ completas y las proyecciones desnudas tienen ramificación binaria. Un sujeto interno a VP necesita IP o TP como destino del movimiento. Si hay ajustes incompatibles, revisa primero los que señala el panel.

El editor añade proyecciones cuando reconoce la estructura correspondiente. Por ejemplo, `not` en `John did not leave.` puede aparecer en NegP y el complemento predicativo de `He is happy.` en PredP. La presencia de VoiceP, AspP, ModP, AgrP, NumP, DegP y PossP también depende del análisis. Revisa el significado, la valencia y el control en contexto. Compara quién controla PRO en `John persuaded Mary to leave.` y en `John promised Mary to leave.`.

En **Movimiento**, elige huellas o copias. La copia inferior aparece entre corchetes angulares y comparte índice con el constituyente superior. En **Visualización** puedes ajustar los índices, las flechas, las copias inferiores, las categorías vacías, las proyecciones unarias e intermedias, X⁰ y la notación de las primas. Los datos ocultos se conservan. Vuelve a seleccionar la opción para mostrarlos. Cada preajuste ilustra un análisis con fines didácticos. Puedes pedir al asistente que compare otras hipótesis. Las reglas locales solo comprueban restricciones computables. No demuestran la validez de una derivación completa, una interpretación semántica o un sistema de rasgos.

### Análisis morfológico {#形态分析}

**Morpheme-based** conserva los niveles de formación de la palabra. **Distributed Morphology** separa las raíces para las que hay indicios de categoría de los elementos que asignan la categoría. En **Opciones avanzadas** puedes elegir entre seis marcos.

| Marco | Contenido que se puede verificar en la estructura |
| --- | --- |
| Morpheme-based | Raíces, bases, afijos y relaciones jerárquicas, incluidos los distintos órdenes de afijación posibles para una misma palabra. |
| Lexeme-based | Relaciones de formación entre lexemas, categorías gramaticales de entrada y salida y formas flexionadas. |
| Item and Arrangement | Las unidades con límites documentados aparecen en orden. Los cambios internos y la reduplicación conservan su propia estructura. |
| Item and Process | Una operación sobre una base y su resultado, como en `mouse → mice`. |
| Word and Paradigm | La forma completa, el lexema y la casilla correspondiente del paradigma. Por ejemplo, `went` vincula `GO` con el pasado. El signo `?` señala un rasgo sin resolver. Las demás casillas necesitan pruebas propias. |
| Distributed Morphology | Raíces, categorizadores, núcleos funcionales y formas de superficie. El árbol de `teachers` puede mostrar √TEACH, v, n y Num. La inserción de vocabulario y la elección de alomorfos requieren datos de la lengua. |

Elige primero **Idioma analizado** e introduce los pasos que conozcas de la formación de la palabra. Prueba con el turco `ev → evler → evlerim`, el indonesio `buku → buku-buku`, el tagalo `sulat → sumulat` o el árabe `k-t-b → kataba`. A partir de las formas que proporcionas, el editor registra la afijación, la copia, la inserción o la intercalación de elementos. Estos pasos sirven de pistas para el análisis. Si introduces una sola palabra sin segmentar y pulsas Enter, el análisis se realiza en el dispositivo para cualquiera de los 26 idiomas del menú. Si el diccionario no se carga, la palabra no se envía a la IA.

## Usar el asistente de IA en el editor de árboles {#在树内使用-ai-助手}

Para abrir el asistente de IA, pulsa la burbuja de diálogo al final de la barra de herramientas, en la esquina superior derecha del lienzo. El icono se oculta mientras el panel lateral está abierto. Ciérralo con **×** o Esc para que vuelva a aparecer el icono. En el ordenador puedes arrastrar el borde del panel para ajustar su anchura. Al entrar o salir de la pantalla completa se conservan la conversación y el texto sin enviar. En pantalla completa, pulsa Esc una vez para cerrar el asistente y otra para salir del modo de pantalla completa.

Pulsa el lápiz de **Nuevo chat** para empezar sin contexto previo y conservar el chat anterior. El reloj abre **Historial de chats**, donde puedes retomar una conversación de este árbol. **Ajustes del asistente → Borrar la conversación** elimina solo el chat actual. Abrir el historial o cambiar de chat mantiene el árbol intacto y no envía ninguna solicitud al modelo.

El editor de árboles, Escritura y el compañero de Hoy comparten el modelo y el esfuerzo de razonamiento de Escritura del perfil actual. Si Escritura no tiene un modelo asignado, se usa el predeterminado global. Elige la fuente del modelo en [Ajustes → Asistente de IA](https://lingfern.com/settings/assistant).

- **API** Guarda la clave. Añade un modelo de la lista o introduce su ID y confirma. Después asígnalo a Escritura.
- **Servidor MCP → Agente externo** Elige **Copiar instrucciones de conexión**. Envía las [instrucciones](../../../docs/lingfern-agent.en.md) en privado antes de que pasen 5 minutos a un agente que pueda enviar solicitudes HTTP desde el servidor y seguir escuchando tareas. Mantén la sesión abierta. Tras la vinculación, Lingfern selecciona automáticamente el agente y un modelo disponible. Comprueba el código de conexión en la pestaña original antes de enviar la solicitud. La vinculación desde el sitio web no requiere instalar nada. Los clientes que solo admiten MCP nativo pueden usar una [conexión autorizada por separado](../../../docs/mcp-clients.md#use-a-native-mcp-connector). Con OAuth, el agente no recibe un código de vinculación. Comprueba el cliente autorizado y el modelo en Lingfern antes de enviar una solicitud.

Ambas fuentes usan el mismo selector de modelo. Si puedes ajustar el esfuerzo de razonamiento, aparece un control deslizante. Si el modelo admite el **Modo rápido**, aparece un botón con un rayo. Este modo está desactivado por defecto y puede aumentar el consumo o el coste. Para consultar información externa, abre **Servidor MCP** en el menú del asistente. Ejecuta las herramientas manualmente o habilítalas para la próxima solicitud. Comprueba los argumentos y resultados cada vez. Los resultados sirven de referencia y no pueden editar nodos directamente ni cambiar el marco de análisis.

- Describe la tarea con tus palabras. Pregunta «¿Por qué es un NP?» para obtener una explicación o «¿Qué cambiaría con un análisis en DP?» para comparar. Para modificar el árbol, pide «Usa un análisis en DP esta vez» o «Revísalo y corrige los errores». Para crear un árbol independiente, envía la oración o la forma de la palabra junto con tus indicaciones. Comprueba el resultado, ya que el modelo puede interpretar mal una petición implícita.
- En `[S [NP Birds] [VP sing]]` puedes marcar la función de sujeto cambiando `NP` por `NP-SBJ`. Para pasar al análisis DP, modifica también la estructura de las proyecciones. Si solo cambias el nombre de `NP` a `DP`, la validación bloquea la edición y conserva el árbol original.
- El asistente puede trabajar en todo el árbol de forma predeterminada. Elige un nodo para limitar los cambios al **Subárbol seleccionado** que aparece en el área de entrada. Una proyección local permite modificar un solo constituyente. Despliega **Aplicado** o **Cambios** en la respuesta para ver los cambios en los nodos. Puedes deshacer el último cambio desde la respuesta correspondiente. El editor también ofrece **Deshacer** y **Rehacer**.
- Una instrucción puntual solo afecta al análisis de ese turno. Puedes pedir «Usa X-bar en toda esta conversación» o «A partir de ahora usa IP para este árbol». La preferencia del chat se aplica en la página actual. El ajuste del árbol se guarda con su borrador.
- La opción **Revisión con IA** solo muestra observaciones y sugerencias. Selecciona un nodo para localizarlo. Acepta cada sugerencia por separado o combina las compatibles. Si aparece una lista de alternativas, puedes decir «la segunda» o «ninguna». Al aplicar otro análisis se conservan el árbol original y las demás alternativas válidas. Elige **Corregir con IA** y envía la solicitud para corregir errores claros. Un paso no válido detiene todo el conjunto de cambios.
- En todos los idiomas, el asistente revisa, corrige y edita el árbol según el tipo de árbol y la teoría que se muestran en el lienzo. Los ajustes de análisis pendientes solo se aplican a un árbol nuevo. Si un subárbol tiene su propia teoría, la conserva dentro de sus límites. La revisión incluye la estructura interna de los sintagmas plegados en forma de triángulo.
- Por ejemplo, el IP en un árbol GB no cambiará de nombre debido al uso de un TP en otro análisis. Al modificar la categoría del núcleo en un árbol X′, es necesario también actualizar las proyecciones intermedias y los sintagmas correspondientes. Si después de la sugerencia de cambios se detecta un conflicto con la configuración actual, la revisión conservará el comentario y desactivará la modificación. Las sugerencias que generan conflictos tras la fusión solo podrán considerarse individualmente.
- Las habilidades de sintaxis y morfología permiten analizar, revisar, editar, explicar y estudiar ambigüedades. En sintaxis también hay pruebas de constituyentes y en morfología, análisis de formación de palabras. En **Teoría → Habilidades** puedes activar o desactivar tareas y añadir instrucciones. Para esta consulta, usa `/` para elegir una habilidad, `@` para elegir un paquete o **＋** para ver ambas opciones. Los nombres y las instrucciones integrados están en inglés. Puedes buscar en el idioma de la interfaz. Las extensiones importadas en Escritura son independientes de las instrucciones del editor de árboles.
- Si tienes un árbol o el texto original, escribe /Ambigüedad (en la interfaz en chino simplificado, `/歧义分析`). Elige **Structural Ambiguity** en sintaxis o **Morphological Ambiguity** en morfología. La selección no envía la solicitud. Después de elegir, pulsa Enter para enviarla. El asistente explica las interpretaciones en el idioma de la interfaz y conserva el árbol. Envía solo la habilidad de edición para corregir errores claros. Si solo tienes el texto, usa la habilidad de análisis para generar el árbol. Puedes añadir instrucciones para precisar la pregunta o elegir el idioma de la respuesta.
- **Ajustes del asistente → Revisar al generar** está desactivado de forma predeterminada y solo se aplica a la página abierta. Si envías manualmente una palabra, una oración o un sintagma como texto simple y se genera el árbol, se ejecuta una sola revisión. Escribir, arrastrar, cambiar de modo o importar no la activa. Tanto la revisión automática como la manual conservan el árbol. Los comentarios aparecen en el chat. Solo las propuestas que pasan la validación tienen un botón para aplicarlas.
- Cuando envías una solicitud en el chat, el proveedor de API o el agente externo elegido recibe el texto original, el árbol actual, la selección, los ajustes de análisis, las instrucciones, las opciones pendientes y los mensajes recientes. La selección limita dónde se puede editar. El análisis puede abarcar todo el árbol. En árboles grandes se da prioridad al nodo seleccionado, sus antecesores y sus vecinos. El asistente puede solicitar una vez más contexto local. Se excluye el borrador anterior a una conversión. No incluyas credenciales en el texto, el árbol ni las instrucciones personalizadas.
- El asistente comprueba las conexiones del árbol, la forma o el orden de las palabras, las referencias, las restricciones obligatorias de la teoría actual y el estado del borrador al enviar la solicitud. Los datos no válidos y los conflictos claros bloquean los cambios. El contexto, las alternativas y las diferencias de notación quedan pendientes de revisión. Las solicitudes canceladas o fallidas, las respuestas desactualizadas y las acciones fuera del ámbito permitido no sobrescriben tu trabajo. Si los argumentos de una herramienta no son válidos, el asistente puede pedir una sola corrección automática. En una revisión de solo lectura puede recurrir a una respuesta de texto del mismo modelo. Si se pierde la conexión o se agota el tiempo, comprueba tu trabajo antes de elegir **Reintentar**.

## Guardar, transferir y exportar {#保存迁移和导出}

- Cada perfil local guarda por separado el borrador, el nodo seleccionado, los chats y el historial de cada árbol. Según el espacio disponible, al recargar podrás deshacer hasta 10 acciones y rehacer otras 10. Si recargas la página o vuelves a abrir el editor, ya no podrás deshacer el vaciado. Los borradores sin nombre y sus chats se quedan en este dispositivo. Las copias de seguridad del perfil excluyen los chats.
- Si otra ventana cambia el borrador, el guardado automático se detiene. Antes de recargar, exporta el árbol como JSON y copia el texto que aún no hayas convertido en árbol. Al confirmar la recarga, se abrirá el último borrador guardado en este dispositivo.
- Elige **Guardar** y da un nombre distinto a cada análisis para volver a abrirlo desde el historial de la biblioteca. El historial muestra las 100 entradas distintas más recientes entre el diccionario, el uso del inglés, la tabla fonética IPA y los árboles. Los nombres `Lesson` y `Lesson.pdf` se guardan como entradas distintas.
- En el **Historial de búsquedas** de la biblioteca, selecciona el nombre para abrir el árbol predeterminado. Si los árboles difieren, despliega **Árboles guardados con este nombre en otros dispositivos** y elige la fecha y la hora para descargar el JSON. De cada dispositivo se muestra, como máximo, la última copia que se pueda verificar y que no se haya eliminado. Puede ser un borrador anterior. Al borrar la entrada también se eliminan las copias sincronizadas hasta ese momento con ese nombre. Descarga antes las que quieras conservar.
- El ZIP del perfil incluye las instantáneas con nombre. Si activas la sincronización, se transfieren junto con el historial de consultas. Cada lote de sincronización admite hasta 250 KiB, incluidos los metadatos. Si un lote con un solo árbol supera ese límite, su instantánea se queda en este dispositivo. Exporta los árboles importantes por separado en JSON.
- Los chats guardados que cumplen los requisitos se sincronizan con los registros de aprendizaje. En el otro dispositivo, abre la misma instantánea y selecciona la conversación en **Historial de chats**. Solo se conservan el texto de la conversación y los resúmenes de los cambios. No se pueden repetir las acciones de edición originales. Si un árbol antiguo carece de campos de análisis, el editor detecta automáticamente el idioma a partir del texto de los nodos terminales y conserva la estructura y los nodos originales.
- **Copiar texto** solo copia el cuerpo del árbol. Los árboles de dependencia usan texto línea por línea, mientras que los demás árboles usan corchetes etiquetados. La numeración automática de los nodos con el mismo nombre solo sirve para la visualización y no se incluye en el texto. Al mostrar flechas de desplazamiento, los índices compartidos necesarios para el movimiento de sintagmas se conservan, incluso si estos subíndices están ocultos en el lienzo. Pega un solo árbol sin líneas explicativas. Usa JSON para conservar la estructura, la teoría y los ajustes de visualización.
- Si el nombre de archivo sugerido es largo, se abrevia y se le añade un código. Puedes cambiarlo antes de guardar sin modificar el árbol.
- En **Exportar**, haz clic en la extensión junto al nombre del archivo y elige **LaTeX**.
- **Insertar el árbol en un artículo** — Pulsa **Copiar preámbulo** y pega el contenido antes de `\begin{document}`. Después pulsa **Copiar código del árbol** y pega el código donde quieras que aparezca el árbol.
- **Compilar el árbol por separado** — Pulsa **Copiar documento completo** y pega el contenido en un archivo `.tex` vacío o pulsa **Descargar** para guardar el mismo código fuente. Compila el archivo con XeLaTeX.
- Una instalación completa de TeX Live permite compilar árboles en los 26 idiomas de análisis. Recomendamos XeLaTeX o LuaLaTeX. Para pdfLaTeX, el navegador incluye en el preámbulo algunos glifos y el texto que permite buscarlos. Al cambiar las etiquetas, descarga de nuevo el archivo o vuelve a copiar ambas partes. Si el navegador bloquea la lectura del lienzo, usa XeLaTeX o LuaLaTeX.

  | Entorno copiado | Preámbulo del documento |
  | --- | --- |
  | `\begin{forest}` | `\usepackage{forest}` `\useforestlibrary*{linguistics}` |
  | `\begin{dependency}` | `\usepackage{tikz-dependency}` |
  | `\begin{tikzpicture}` | `\usepackage{tikz}` |

- LaTeX conserva los ajustes de visualización actuales y las anotaciones morfológicas desplegadas. Los subíndices y superíndices de los nodos se interpretan como marcas de formato. Los caracteres especiales del resto del texto se escapan. Si se muestran flechas de movimiento, arcos de dependencia en varios niveles o varias etiquetas de relación en las ramas, la exportación usa coordenadas TikZ para conservar los niveles y la dirección de las conexiones. También se usa TikZ al personalizar los colores, las fuentes, el tamaño de letra, la alineación, la separación entre niveles, los triángulos o las conexiones con las hojas. Los árboles muy profundos o anchos se ajustan a escala automáticamente.
- Para seguir editando el árbol más adelante, expórtalo en **JSON**. Pega el contenido del archivo en el campo original y pulsa Intro para volver a abrirlo. JSON conserva los identificadores de los nodos, la jerarquía, las categorías gramaticales, las anotaciones, las relaciones, las convenciones de análisis, la teoría y los ajustes de visualización del árbol. Después de una conversión, el archivo también puede incluir el borrador anterior. Revísalo antes de compartirlo. El archivo no incluye conversaciones ni claves. La notación entre corchetes solo representa las etiquetas y la jerarquía. Para mostrar el árbol puedes usar SVG, PNG, WebP, JPEG o PDF. Para árboles grandes se recomienda SVG.
- Cada árbol admite hasta 5000 nodos y 1000 niveles, con un máximo de 200 caracteres por etiqueta. Si el texto o las notas superan la capacidad del asistente o del borrador local, exporta primero el JSON. La importación admite hasta 4 000 000 de unidades de código UTF-16, incluidos los espacios y los saltos de línea. Si el archivo supera el límite, conserva el original y acorta las notas largas en una copia antes de importarla.

## Referencias teóricas {#理论参考}

El [capítulo de X′ de Essentials of Linguistics](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/x-bar-theory-introduction/) explica el núcleo y la proyección. El [capítulo de pruebas de constituyentes](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/identifying-phrases-constituency-tests/) enseña a contrastar los límites. Para DP, consulta el [estudio de Abney sobre el sintagma nominal](https://dspace.mit.edu/bitstream/handle/1721.1/14638/18147826-MIT.pdf#page=3). Los [apuntes de sintaxis del MIT](https://ocw.mit.edu/courses/24-902-language-and-its-structure-ii-syntax-fall-2003/pages/lecture-notes/) cubren movimiento, selección, ascenso y control. Los [apuntes sobre Minimalist Inquiries](https://ocw.mit.edu/courses/24-952-advanced-syntax-spring-2007/9f8a608c5dbdebc17fad85a6031e7429_minimalist_hdt.pdf) presentan un análisis de Merge y Agree.

La distinción entre modelos morfológicos puede compararse con [los modelos de descripción gramatical de Hockett](https://babel.ucsc.edu/~hank/Hockett.pdf#page=1) y [la discusión teórica en Introducing Morphology](https://www.cambridge.org/highereducation/books/introducing-morphology/301B4B3CEB4045756E2112603B719426/theoretical-challenges/D15CDE4D340350614F619B5B31D588A2). Sobre morfología distribuida se puede consultar [la discusión sobre la interfaz entre sintaxis y morfología de Embick y Noyer](https://academic.oup.com/edited-volume/28175/chapter-abstract/213049359) y [las notas de Marantz sobre inserción y bloqueo léxico](https://web.mit.edu/marantz/Public/StonyBrook/MarantzBlckngHO.pdf).
