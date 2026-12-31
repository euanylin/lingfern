---
title: "Fonemas, sonidos y variedades regionales en la tabla IPA"
description: "Consulta los inventarios de 13 idiomas, la distinción entre fonemas y realizaciones fonéticas y las variedades que sirven de referencia al comparar pronunciaciones."
---

En **Biblioteca → Referencia**, abre [Tabla fonética IPA](https://lingfern.com/library/ipa). Hay inventarios de sonidos de 13 lenguas y 14 idiomas de interfaz. Las interfaces en chino simplificado y tradicional comparten el inventario del mandarín.

## Comparar idiomas {#comparing-languages}

Los dos menús ordenan los idiomas por su nombre en inglés, igual que en los ajustes. El mandarín aparece una sola vez en el lugar del chino para ambas escrituras. El orden de selección determina el idioma principal, el de comparación y el orden de las columnas de detalles.

La vista «Simple» agrupa las entradas de una variedad según su función. «Detallada» las sitúa en una tabla fonética. Elige una segunda lengua para comparar los análisis. Si quitas la principal, la segunda ocupa su lugar. Si quitas ambas, aparece la tabla de referencia del IPA, con [t͡s] y [k͡p] como ejemplos del arco de unión. En esta tabla, al seleccionar un símbolo se oye el sonido sin que se abra el panel de detalles. «Simple» recuerda la lengua principal aunque no haya ninguna seleccionada en «Detallada». Al cambiar la principal, sales del modo de referencia y se conserva la segunda lengua salvo si coincide con la nueva principal.

Un círculo de trazo continuo indica la lengua principal y uno de trazo discontinuo, la de comparación. Dos círculos indican que aparece el **mismo símbolo** en ambas listas. La articulación y la función fonológica pueden variar. **Solo fonemas** marca únicamente los fonemas vocálicos y consonánticos del análisis de cada lengua, incluidos los de préstamos. **Todos los símbolos** marca todas las entradas de las lenguas elegidas y **Ninguno** oculta los círculos. La tabla, los ejemplos y las grabaciones se pueden usar con las tres opciones.

El ancho del selector se adapta a la selección. El menú permanece en su sitio al marcar o desmarcar idiomas. Si intentas añadir un tercero, aparece un aviso breve y se mantienen las dos selecciones. Cada perfil guarda sus [preferencias de la tabla](../../../src/app/useIpaPreferences.ts) en IndexedDB en este dispositivo. La selección inicial es inglés con los símbolos marcados. Cambiar el idioma de la interfaz conserva la selección. En la vista «Detallada», los encabezados, los ejes, los nombres de las categorías y las notas de la tabla están siempre en inglés. El selector, las funciones de cada idioma, la clasificación de los sonidos en los detalles y los avisos de disponibilidad usan el idioma de la interfaz.

## Cómo leer los inventarios de sonidos {#reading-the-inventories}

El [adaptador de inventarios](../../../src/app/ipaInventories.ts) combina el [catálogo inglés](../../../public/ipa/entries.json) validado con los demás perfiles. Ambas vistas usan la misma leyenda, **Fonema / /** y **Fono [ ]**. En «Simple», los alófonos se agrupan con los fonos. En «Detallada», las categorías articulatorias como *tap* (vibrante simple) y *nasal* describen el sonido concreto. La variedad lingüística determina si un contraste es fonémico. Véase [Essentials of Linguistics, §4.1](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/4-1-phonemes-and-allophones/).

| Notación | Lo que muestra | Ejemplo |
| --- | --- | --- |
| / / | Una forma fonológica. En la sección de fonemas, cada entrada representa una unidad distintiva, aunque se escriba con varios signos. | Mandarín · 鸡 /t͡ɕ/ / 七 /t͡ɕʰ/ |
| [ ] | La transcripción fonética de un sonido, una secuencia de sonidos o un contorno tonal. | Mandarín · 诗 [ɻ̩] / 小 [iau] |
| / / → [ ] | Una realización posible en el ejemplo. A la izquierda de la flecha también puede aparecer una secuencia o una unidad abstracta. | Inglés · *butter* /t/ → [ɾ], Alemán · *besser* /əʁ/ → [ɐ] |
| T3 → [˧˩˧] | Una categoría tonal y su contorno al pronunciar la sílaba de forma aislada. El tono puede distinguir palabras con las mismas vocales y consonantes. | Mandarín · 马 *mǎ* |

Selecciona /t/ en inglés para escuchar sus dos alófonos en *butter* y *button*. Después, compara la /ɾ/ de *pero* con la /r/ de *perro* en español. Al comparar inglés y español, verás dos anillos alrededor de ɾ. Si eliges **Solo fonemas**, queda únicamente el del español. [La Open University explica los sonidos de la r en español](https://www.open.edu/openlearn/mod/oucontent/view.php?id=106240&section=_unit5.6.1)

Los enlaces del panel de detalles permiten comparar grabaciones que difieren en un solo segmento, como *tea* / *key*, 鸡 / 七, [불 / 뿔 / 풀](https://www.korean-linguistics.com/wp-content/uploads/2020/08/0631_AATK_perception-of-three-way-contrast_NaYoung.pdf), *avó* / *avô*, лук / люк, [डाल / ढाल](https://api.pageplace.de/preview/DT0400.9781317306580_A25638504/preview-9781317306580_A25638504.pdf). La tabla de sonoridad del inglés empareja los sonidos por rasgos. Sus ejemplos no necesitan formar pares mínimos. El historial de búsquedas almacena solo el símbolo original, por lo que muestra dicho símbolo sin inferir un idioma ni añadir corchetes de transcripción.

La tabla cuenta **entradas didácticas**, entre ellas algunos sonidos condicionados por el contexto, sonidos de préstamos y combinaciones de sonidos. El total no indica cuántos fonemas distingue cada variedad. Los ejemplos ilustran la pronunciación en una variedad concreta. Las listas solo recogen una selección de realizaciones contextuales, consonantes geminadas, secuencias con semivocales y sonidos de préstamos poco frecuentes. La comparación abarca los segmentos y los tonos del mandarín en sílabas aisladas. Quedan fuera el sandhi, los fenómenos del habla continua, el acento tonal y la entonación.

| Idioma y modelo | Simple / Detallada | Análisis y fuentes |
| --- | ---: | --- |
| Inglés estadounidense general | 43 / 43 | El modelo es rótico y distingue LOT de THOUGHT. Según la [convención de Yale](https://documents.law.yale.edu/sites/default/files/pronunciation_notes_charis_sil_0.pdf), se escribe /əɹ/ tanto para [la vocal tónica [ɝ] como para la átona [ɚ]](https://nascl.rc.nau.edu/gramle-transcription/). Ambas vistas añaden a las 41 entradas las realizaciones [ɾ] y [ʔ] de /t/ en distintos contextos. [Vibrante simple en inglés estadounidense](https://sites.class.unt.edu/~leubank/chapter.two.pdf) · [Oclusiva glotal en *button*](https://apling.engl.iastate.edu/wp-content/uploads/sites/221/2019/07/10th-Annual-PSLLT-Proceedings-FINAL.pdf#page=429) |
| Mandarín · Pekín | 53 / 53 | El [análisis de cinco vocales](https://researchers.westernsydney.edu.au/files/94853159/uws_71052.pdf#page=119) incluye /i y u a ə/. La vocal media se realiza [ɤ] en 鹅. El sonido [ɚ] de 儿 aparece como ejemplo fonético sin forma subyacente asignada. También se incluyen aproximantes silábicas, semivocales y finales complejas. Los cuatro contornos tonales de las sílabas aisladas siguen a [Lee & Zee](https://doi.org/10.1017/S0025100303001208). El tercer tono baja y luego sube [˧˩˧]. El tono neutro depende del contexto. [Análisis de la vocal media](https://www.sciencedirect.com/science/article/pii/S0024384117302450) · [Vocales y tonos del mandarín](https://www.phonetik.uni-muenchen.de/studium/skripten/languagedemos/Demos/mandarin.html) |
| Japonés · Tokio | 37 / 37 | Cinco timbres vocálicos con contraste de duración. /N/ representa una nasal moraica y /Q/ la primera mora de una consonante geminada. [ɴ] es una realización posible de /N/, que [varía incluso al final del enunciado](https://www.cambridge.org/core/journals/journal-of-the-international-phonetic-association/article/production-of-the-utterancefinal-moraic-nasal-in-japanese-a-realtime-mri-study/560B70DE7334F30F54E18D0486785E66). El análisis de las africadas sigue a [Okada](https://doi.org/10.1017/S002510030000445X). [Ito, Kubozono & Mester](https://people.ucsc.edu/~ito/papers/2017_ito_kubozono_mester_geminate.pdf) |
| Coreano · Seúl | 48 / 48 | Siete monoptongos. ㅐ y ㅔ confluyen en /e/ en la transcripción amplia. Las diez secuencias con semivocal figuran por separado. Las oclusivas y africadas distinguen tres series (laxa, aspirada y tensa). En la coda [se neutralizan varios contrastes](https://linguistics.berkeley.edu/PhonLab/documents/2015/Kang_dissertation_2015.pdf#page=47). La forma de origen indicada para [t̚] en 옷 solo se aplica a esa palabra. [Lee, Kim & Chung, §2](https://www.isca-archive.org/interspeech_2022/lee22k_interspeech.pdf) · [Consonantes de Seúl](https://openscholar.uga.edu/record/26936/files/Lee_uga_0077E_16065.pdf) |
| Francés · París | 35 / 35 | Se distinguen tres vocales nasales. El modelo no trata /œ̃/ ni /ɑ/ como fonemas independientes. La /ŋ/ final aparece en préstamos. [Fougeron & Smith](https://doi.org/10.1017/S0025100300004874) |
| Español · centro de España | 46 / 46 | Hay distinción entre /θ/ y /s/ y yeísmo urbano. Se usa /ʝ/ para la serie palatal fusionada. Entre vocales, [β̞ ð̞ ɣ̞] ilustran realizaciones aproximantes de las oclusivas. La vibrante simple contrasta con la múltiple. [Martínez-Celdrán, Fernández-Planas & Carrera-Sabaté](https://doi.org/10.1017/S0025100303001373) |
| Alemán estándar del norte | 46 / 46 | Se mantiene la distinción de /ɛː/ larga y se marca la duración. En este análisis, [ç] y [χ] son realizaciones de /x/ según el contexto. [ɐ] ilustra la vocalización en la terminación -er. Las africadas se presentan como combinaciones. [Kohler](https://doi.org/10.1017/S0025100300004084) |
| Portugués · São Paulo | 49 / 49 | Siete vocales orales tónicas. Las vocales nasales se analizan como vocal seguida de /N/ en la coda, con [ɐ̃] para la vocal central. La r fuerte tiene realizaciones velares en este modelo. Ante vocales anteriores altas aparecen [tʃ dʒ]. [Barbosa & Albano](https://doi.org/10.1017/S0025100304001756) |
| Italiano estándar central | 37 / 37 | Siete vocales tónicas y entradas separadas para /j w/. La duración de las consonantes es distintiva. Entre vocales, [ɾ] ilustra una realización de /r/. [Rogers & d’Arcangeli](https://doi.org/10.1017/S0025100304001628) |
| Ruso estándar | 46 / 46 | La descripción de San Petersburgo distingue seis vocales. Usamos /ʂ ʐ t͡ɕ ɕː/ para las sibilantes y distinguimos pares de consonantes palatalizadas y no palatalizadas. Algunas reducciones vocálicas figuran como realizaciones fonéticas. [Yanushevskaya & Bunčić](https://doi.org/10.1017/S0025100314000395) |
| Árabe estándar moderno | 38 / 38 | Se articula ج como africada, ظ como interdental y خ y غ como uvulares. Las cuatro consonantes enfáticas conservan ˤ. Las vocales largas contrastan con las breves. Cada geminada y cada uno de los dos diptongos figuran como una unidad. [Aljasser & Vitevitch, tablas 1–2](https://sll.ku.edu/sites/sll/files/images/PDFs/AljasserVitevitch.pdf) · [Thelwall & Sa’adeddin](https://doi.org/10.1017/S0025100300004266) |
| Hindi estándar · norte de la India | 58 / 58 | Series dentales y retroflejas, oclusivas aspiradas y de voz murmurada, vibrantes simples, duración y nasalización. /æ/ aparece de forma marginal en préstamos del inglés. [Ohala](https://sail.usc.edu/~lgoldste/General_Phonetics/Final_Project/Hindi.pdf) · [Pandey, tabla 6](https://cse.iitk.ac.in/users/cs671/2015/resources/pandey-14_akshara-to-sound-rules-for-hindi.pdf) · [Ortografía de los ejemplos en hindi](https://docs.aws.amazon.com/polly/latest/dg/ph-table-hindi.html) |
| Indonesio estándar | 36 / 36 | Seis vocales, tres diptongos al final de la raíz y algunas variantes en sílaba cerrada. Se distingue la /t̪/ dental de la /d/ alveolar. [ʔ] ilustra una realización de /k/ en la coda. Se señalan las fricativas de los préstamos. [Soderberg & Olson](https://doi.org/10.1017/S0025100308003320) |

## Alcance de la tabla y las grabaciones {#chart-and-recording-boundaries}

Fern Phonetic utiliza dos subconjuntos WOFF2 locales de [Andika](https://software.sil.org/downloads/r/andika/Andika-7.000.zip) bajo la [SIL Open Font License](../../../public/licenses/fern-phonetic/OFL.txt). El [script de preparación de la fuente](../../../scripts/subset-ipa-font.py) mantiene las letras base y los signos combinantes en la misma fuente para que el navegador coloque bien los signos.

Cada símbolo ocupa una sola posición en la comparación. En /tʃ dʒ/ se omite el arco de unión opcional. Los sonidos sin casilla propia en la tabla básica se agrupan por categorías entre las vocales, las consonantes pulmonares o los tonos. Los diptongos y las vocales róticas usan las mismas filas en todas las lenguas. Cada fila reúne los sonidos de esa categoría presentes en cualquiera de los inventarios seleccionados. Se conservan las marcas de /pʰ/, /ɕː/, /t̪ʰ/ y /ɑ̃/. Los ejemplos de diacríticos como ẽ ilustran la notación aunque la secuencia figure en un inventario. Las casillas de consonantes vacías quedan sin especificar. Las sombreadas indican articulaciones consideradas imposibles.

El símbolo que encabeza el panel de detalles solo sirve de título. Para oír la grabación, selecciona el símbolo en la tabla. Para escuchar una lengua concreta, selecciona la transcripción en su fila. Vuelve a seleccionar el sonido que se está reproduciendo para detenerlo. Por ejemplo, el mandarín y el inglés comparten el símbolo ɚ. Se oye primero la lengua principal. Selecciona [ɚ] en la fila del mandarín y [ɚ] después de /əɹ/ → en la del inglés. Escucha los ejemplos para comparar 儿 con la vocal átona de *father*.

El [catálogo de sonidos](../../../public/ipa/full-sounds.json) asocia 126 símbolos con 125 archivos. Las vocales inglesas ɝ y ɚ comparten una grabación. Las muestras de cinco diptongos y dos vocales róticas están identificadas como propias del inglés y solo se reproducen al seleccionar ese idioma. Las otras 119 entradas ilustran sonidos del AFI. Algunas consonantes van acompañadas de una vocal de apoyo. En las grabaciones de [ʜ] y [ʢ] se oyen vibrantes epiglóticas. El inventario inglés incluye 39 grabaciones distintas de palabras. Las [grabaciones adicionales](../../../public/ipa/LANGUAGE_SOURCES.json) deben coincidir en idioma, tipo y ejemplo o sonido exacto. Cada idioma ocupa una fila. Las grabaciones distintas tienen botones separados cuyas etiquetas accesibles distinguen las muestras generales de las propias de cada idioma. Si falta un audio, se indica y no se sustituye por otro. El cuadro usa rutas locales. Los créditos sin conexión incluyen títulos, autores, enlaces a las licencias, identificadores de revisión, SHA-1 del original, SHA-256 del archivo local y detalles de edición. Las pruebas de integridad y reproducción no permiten confirmar la pronunciación ni el acento de cada grabación.

## Audio y uso sin conexión {#audio-and-offline-use}

La aplicación guarda en caché los dos catálogos de las tablas. Una vez que el service worker controla la página, puedes consultar las tablas sin conexión y sin instalar los audios. Para escuchar todas las grabaciones sin conexión, instala el paquete IPA. Si falla la carga de un catálogo, se vuelve a intentar al recuperar la conexión. El reintento manual omite las entradas caducadas de la caché HTTP. Cambiar de idioma detiene la reproducción y libera la fuente de audio anterior. El panel de detalles permanece en la parte inferior al desplazarte.

Los ejemplos se reproducen a la velocidad original. Puedes oír una palabra completa o un fragmento de una frase, como una base léxica, una sílaba o una secuencia de sonidos. Para aislar el verbo árabe عَلَّمَ de فعلّمه se eliminaron la conjunción y el pronombre de objeto. El audio de خُبْز procede de la palabra الخبز en el [conjunto de pruebas de FLEURS en árabe](https://huggingface.co/datasets/google/fleurs/blob/70bb2e84b976b7e960aa89f1c648e09c59f894dd/data/ar_eg/test.tsv). El par coreano 세 · 새 se escucha en ese orden en dos grabaciones con créditos independientes.

Algunas demostraciones incluyen una vocal de apoyo, parte de una vocal contigua o el cierre de una consonante larga. El catálogo contiene 114 demostraciones alargadas. En unas se empleó la [superposición y suma de Praat](https://www.fon.hum.uva.nl/praat/manual/Sound__Lengthen__overlap-add____.html) con una [curva de duración](https://www.fon.hum.uva.nl/praat/manual/DurationTier.html) que cambia gradualmente en los extremos. En otras se interpoló entre ciclos contiguos de los tramos sonoros siguiendo la curva de tono original. Los créditos de cada grabación indican el método y el factor máximo de alargamiento en el tramo elegido. Para apreciar la duración natural, escucha las palabras de ejemplo.

En mandarín, [uə] e [iu] aíslan la semivocal y la vocal que preceden a la consonante nasal final en 婚 y 胸, respectivamente. Cada fragmento procede de la grabación de su ejemplo. Se alargaron por interpolación sincronizada con los ciclos de la voz. Un filtro de paso alto a 175 Hz y otro de paso bajo a 4,8 kHz reducen el ruido grave y el siseo. Estos ajustes son específicos de los dos fragmentos sonoros. Aplicarlos a la aspiración y la fricación ocultaría rasgos importantes.

Seis demostraciones usan copias más lentas de las grabaciones originales. Son 蛙 [ua] en mandarín, いい /iː/ en japonés, 왜 [we], 예 [je] y 와 [wa] en coreano y hoy [oi̯] en español. Solo 위 en coreano usa `demonstrates` para compartir la grabación completa con [wi].

El tratamiento puede incluir filtros de paso alto y bajo, reducción espectral adaptativa del ruido, atenuación de pausas y fundidos breves en los extremos. Las notas indican el tramo de origen, los fundidos, la ganancia y los márgenes de reproducción. La [prueba en el navegador](../../../tests/browser/ipa-languages.spec.ts) mide la duración audible contando tramas de 10 ms cuyo nivel está a 19 dB o menos del máximo de la grabación. Así se excluye el silencio añadido. También comprueba las pausas entre repeticiones de consonantes y mide las frecuencias graves y agudas residuales al descodificar [uə] e [iu]. Estas mediciones complementan las pruebas de escucha.

Los cuatro tonos del mandarín son fragmentos de [la grabación de *ma* de Wolfdog](https://commons.wikimedia.org/wiki/File:FourMandarinTones.ogg). En ambas vistas, el contorno de cada tono y su ejemplo reproducen el mismo fragmento. El tercer tono es de la misma voz que los otros tres, aunque el paquete también contiene otra grabación de 马. Los cortes se sitúan en pausas silenciosas. Los fragmentos conservan la licencia [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) del original.

Las variedades indicadas sirven de modelos de pronunciación para la enseñanza. Los datos sobre la ubicación y el dialecto de cada hablante varían según el archivo. Comprobar la fuente y las propiedades acústicas no basta para certificar el acento local o la pronunciación en contexto de cada palabra. Se excluyen las grabaciones ambiguas, las de datos contradictorios y las que carecen de licencia.

### Sonidos con grabación {#recording-coverage}

Las **572 entradas didácticas** ofrecen audio para **542 combinaciones distintas de idioma y ejemplo**. Abarcan 223 símbolos del AFI. El recuento se hace por idioma. Si varias entradas usan el mismo ejemplo, se cuenta una sola vez en ese idioma. Todos los 113 símbolos interactivos en la gráfica de referencia también tienen demostraciones. Los ejemplos de notación siguen siendo herramientas visuales para la comprensión.

El catálogo por idiomas contiene 500 grabaciones de ejemplos y 172 demostraciones, incluidas las de los cuatro tonos. Con las 125 grabaciones básicas y los 39 ejemplos de la tabla de inglés, suman 836 MP3. El paquete sin conexión conserva además los 39 originales en inglés para las actividades de comprensión oral guardadas, con un total de 875 MP3. Los campos `playback` de los [créditos de las grabaciones en inglés](../../../public/ipa/SOURCES.json) enlazan a las copias procesadas para la tabla.

| Idioma | Ejemplos grabados / ejemplos distintos | Demostraciones / entradas |
| --- | ---: | ---: |
| Inglés | 41 / 41 | 43 / 43 |
| Mandarín | 53 / 53 | 53 / 53 |
| Japonés | 37 / 37 | 37 / 37 |
| Coreano | 44 / 44 | 48 / 48 |
| Francés | 34 / 34 | 35 / 35 |
| Español | 41 / 41 | 46 / 46 |
| Alemán | 44 / 44 | 46 / 46 |
| Portugués | 46 / 46 | 49 / 49 |
| Italiano | 35 / 35 | 37 / 37 |
| Ruso | 43 / 43 | 46 / 46 |
| Árabe | 36 / 36 | 38 / 38 |
| Hindi | 53 / 53 | 58 / 58 |
| Indonesio | 35 / 35 | 36 / 36 |

La tabla muestra cómo se relaciona cada sonido con una palabra en los créditos de las grabaciones.

| Idioma | Sonido | Ejemplo grabado |
| --- | --- | --- |
| Italiano | /ɲ/ | [gnomi](https://en.wiktionary.org/wiki/gnomi), plural de *gnomo* |
| Hindi | /ʈ/ | [टोप](https://en.wiktionary.org/wiki/टोप) |
| Hindi | /ɖʱ/ | [ढाल](https://en.wiktionary.org/wiki/ढाल), junto con डाल del mismo hablante |
| Hindi | [kː] | [मक्का](https://en.wiktionary.org/wiki/मक्का) |
| Indonesio | /oj/ | [aboi](https://en.wiktionary.org/wiki/aboi) |

## Datos y atribución {#data-and-attribution}

Para consultar el origen de una grabación, abre [Acerca de](https://lingfern.com/settings/about). Despliega **IPA chart demonstrations** para la tabla de referencia, **English IPA word list** para los ejemplos en inglés o **Additional IPA recordings** para las demás lenguas. Cada ficha enlaza a la fuente e indica quién aportó la grabación, sus condiciones de uso y los ajustes realizados.

- [Clasificación](../../../src/app/fullIpa.ts) · [Inventario y grabaciones](../../../tests/reference.test.ts) · [Comparaciones lingüísticas](../../../tests/browser/ipa-languages.spec.ts) · [Reproducción y diseño](../../../tests/browser/ipa-tables.spec.ts)
- La clasificación adapta la tabla de la Asociación Fonética Internacional de 2026 con licencia [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Las grabaciones y el código de la aplicación tienen sus propias condiciones de uso. Consulta la tabla oficial y las condiciones de reutilización en la web de la [Asociación Fonética Internacional](https://www.internationalphoneticassociation.org/content/ipa-chart).
- Las fichas de [sonidos](../../../public/ipa/PHONEME_SOURCES.json) y [ejemplos](../../../public/ipa/SOURCES.json) recogen la autoría, la revisión de la fuente, el hash y la licencia de cada archivo. Las grabaciones proceden de Wikimedia Commons e incluyen material atribuido a Dvortygirl. La tabla interactiva del AFI es una referencia externa y sus audios tienen condiciones de uso propias.
- Las [fichas de grabaciones por idioma](../../../public/ipa/LANGUAGE_SOURCES.json) indican la fuente, el hablante o proyecto, la licencia, los hashes del original y de la copia local y el tratamiento del audio. Cuando procede, también identifican el archivo dentro del paquete, los límites del fragmento y los créditos de una segunda fuente. El hash de origen corresponde al audio original dentro del archivo comprimido. La aplicación solo sirve audios locales.
- Las listas de palabras y las demostraciones incluyen [Wikimedia Commons y Lingua Libre](https://commons.wikimedia.org/wiki/Help:Lingua_Libre/Download_datasets), [Shtooka y otras colecciones SWAC](https://fsi-languages.yojik.eu/audiocollections/audiocollections.html) y [Tofugu y WaniKani](https://github.com/tofugu/japanese-vocabulary-pronunciation-audio).
- Otras grabaciones proceden de [MLCommons Multilingual Spoken Words Corpus](https://mlcommons.org/datasets/multilingual-spoken-words/), [Google FLEURS](https://huggingface.co/datasets/google/fleurs), [Multilingual LibriSpeech](https://www.openslr.org/94/) y [Digital Green](https://huggingface.co/datasets/DigiGreen/Agri_STT_Benchmarking_Dataset). Mashael Muhanna leyó [لِنَعُدَّ الحَيَوَانَاتِ](https://storybookscanada.ca/stories/ar/0327/) y [صغير الحمار](https://storybookscanada.ca/stories/ar/0201/) para Storybooks Canada.
- [ipachart.com](https://www.ipachart.com/) es una referencia de diseño. [Cambridge](https://dictionary.cambridge.org/us/help/phonetics) y [Oxford](https://www.oxfordlearnersdictionaries.com/about/english/pronunciation_english) sirvieron de referencia para las decisiones sobre la pronunciación y la transcripción del inglés.
