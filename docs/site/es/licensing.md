---
title: "Licencias del código, la documentación y los materiales de Lingfern"
description: "Distingue las condiciones de las creaciones originales y los recursos de terceros, incluidos los requisitos para reutilizar modelos, textos, imágenes y grabaciones."
---

El código, la documentación, los materiales de aprendizaje y las obras gráficas de Lingfern se rigen por distintas licencias. Las condiciones que siguen solo se aplican a los derechos que controlan los respectivos colaboradores de Lingfern. La presencia de un archivo en este repositorio no demuestra su titularidad ni anula un aviso más específico.

## Alcance de cada licencia {#what-each-licence-covers}

| Material | Condiciones de uso |
|---|---|
| Software desarrollado por Lingfern, incluyendo lógica de programa, herramientas de construcción y preparación, pruebas, estilos y configuración funcional | [Licencia Apache 2.0](../../../LICENSE). Conserva los avisos de derechos de autor, licencia y atribución aplicables. El código de terceros incorporado mantiene sus propias condiciones. |
| Documentación escrita por Lingfern y textos originales que no forman parte del código, incluidos los textos originales de la interfaz, las instrucciones y las explicaciones | [CC BY 4.0](../../../LICENSES/CC-BY-4.0.txt). Cita a los colaboradores y al proyecto, enlaza la licencia e indica los cambios. El software que contiene una cadena de texto tiene una licencia independiente como código. |
| Código de terceros, diccionarios, pasajes, citas, grabaciones, transcripciones, fuentes tipográficas, modelos y salidas regulados por términos separados | Los términos aplicables por fuente o por componente. Las licencias de Lingfern no los reemplazan ni eliminan las restricciones existentes. El material de dominio público no adquiere ninguna nueva restricción aquí. |
| El nombre de Lingfern, su símbolo y los iconos de marca derivados | Se aplica la [política de marca](../../../BRAND.md) específica. Estas obras no están cubiertas por una autorización general de Apache ni de CC BY. |

Las traducciones de obras de terceros y textos citados no son automáticamente contenido propiedad de Lingfern. Las restricciones existentes sobre la fuente, los colaboradores, la edición y el territorio siguen en vigor. El registro de preparación incluido no implica por sí solo que la fuente esté aprobada para distribución o uso en una clase.

## Atribución {#attribution}

Proyecto: **Lingfern**  
Colaboradores: **Lingfern contributors**\
Enlace del proyecto: **https://lingfern.com**  
Repositorio fuente: **https://github.com/euanylin/lingfern**

Incluye el enlace al proyecto en la atribución. Consulta la [guía de datos y privacidad](../../../README.md#readme-privacy) para conocer los límites del servicio.

Para el software con licencia Apache, conserva los avisos exigidos por la licencia y el archivo [NOTICE](../../../NOTICE) adjunto. NOTICE incluye el nombre de Lingfern y el enlace al proyecto a modo de atribución informativa. No exige insignias, publicidad ni aprobación previa. Tampoco añade restricciones al uso comercial ni otras condiciones de licencia.

Esta es una posible atribución para la documentación y los textos originales ajenos al código que están sujetos a CC BY.

> Basado en Lingfern por los contribuyentes de Lingfern — <https://lingfern.com> — CC BY 4.0: <https://creativecommons.org/licenses/by/4.0/>. Cambios: describa sus cambios.

Adapta la atribución al medio según la licencia aplicable. La redacción del ejemplo es opcional y no implica respaldo alguno. No debe sustituir el reconocimiento que corresponda a otros autores.

El aviso de derechos de autor "2026 Lingfern contributors" identifica contribuciones controladas por el proyecto. No afirma la propiedad de obras de terceros ni identifica a una entidad jurídica separada.

## Material de terceros {#third-party-material}

Conserva los créditos originales, los archivos de licencia y los avisos de cada fuente junto con el material que redistribuyas. Consulta primero los [avisos sobre el contenido y las dependencias de ejecución](../../../public/THIRD_PARTY_NOTICES.md) y los [avisos sobre las dependencias de desarrollo](../../../Dependency_Notices.md). Después revisa los que acompañan al texto, al diccionario o a la grabación en cuestión.

El [catálogo de créditos](../../../content/about-credits.json) registra las dependencias directas, los componentes incluidos, sus funciones, los repositorios de origen y los identificadores de licencia. Proporciona los datos de la página «Acerca de» y de los avisos generados sobre los componentes. Las [notas de los paquetes de análisis sintáctico](../../../public/THIRD_PARTY_NOTICES.md#vendored-and-adapted-components) enlazan a las fuentes y los avisos conservados de los motores, modelos y entornos de ejecución.

El [índice de paquetes indirectos](../../../content/about-packages.json) enumera los paquetes incluidos en las compilaciones de la aplicación y del Worker. Un nombre puede tener varias entradas si las copias incluidas llevan avisos distintos. Los [avisos de dependencias instaladas](../../../public/THIRD_PARTY_NOTICES.md) también conservan los registros de los paquetes instalados que se excluyeron del código ejecutable.

| Componente | Registros de origen y adaptación |
| --- | --- |
| Maquetación de documentos de Word y controles del editor | [HarfBuzz](../../../public/licenses/@docx-editor.dev__core@2.43.0/licenses/HarfBuzz-COPYING.txt), [harfbuzzjs](../../../public/licenses/@docx-editor.dev__core@2.43.0/THIRD_PARTY_NOTICES.md), [Material Symbols](../../../public/licenses/@docx-editor.dev__react@2.43.0/licenses/MaterialSymbols-NOTICE.md) y [shadcn/ui](../../../public/licenses/@docx-editor.dev__react@2.43.0/licenses/shadcn-ui-MIT.md). |
| Renderizado de DOT | [HPCC WebAssembly](../../../public/licenses/@hpcc-js__wasm-graphviz@1.32.1/THIRD-PARTY-NOTICES.txt) incluye componentes de Graphviz, Expat, zlib y Emscripten. |
| Analizadores opcionales de inglés | [Análisis de constituyentes con Stanza](../../../public/resources/tree-stanza-v1/README.md), [análisis de dependencias con Stanza](../../../public/resources/tree-dependency-v1/README.md) y [Hol-CCG](../../../public/resources/tree-hol-ccg-v1/README.md). Los vectores de palabras de ambos paquetes de Stanza tienen condiciones de uso propias. |
| Diccionarios de formación de palabras integrados | [Inglés](../../../public/licenses/english-morphology/README.md), [francés](../../../public/licenses/french-morphology/README.md), [italiano, español y portugués](../../../public/licenses/romance-morphology/README.md), [alemán, ruso, polaco, húngaro y finés](../../../public/licenses/paradigm-morphology/README.md), [malayo e indonesio](../../../public/licenses/malindo-morphology/README.md), [turco](../../../public/licenses/turkish-morphology/README.md) y [otros 13 idiomas](../../../public/licenses/multilingual-morphology/README.md). |
| Validación de esquemas JSON en el navegador | [@cfworker/json-schema](../../../public/licenses/@cfworker__json-schema@4.1.1/LICENSE.md), incluido con el SDK de MCP. |

El [paquete opcional de AJ-BERT](../../../public/resources/tree-aj-bert-v1/README.md) incluye el [aviso BSD-2-Clause](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt), las [condiciones de Apache-2.0 para BERT](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt) y una [descripción de la conversión](../../../public/resources/tree-aj-bert-v1/NOTICE.txt). Utiliza los [archivos y el modelo de UDPipe](../../../public/resources/tree-parser-v1/README.md), instalados por separado, y puede recurrir a [Charniak](../../../public/resources/tree-constituency-v1/README.md) si es necesario. Conserva las condiciones de cada componente. Antes de una distribución comercial, revisa por separado lo que se va a distribuir y la procedencia de los datos de entrenamiento. Estos avisos no otorgan acceso a los datos de Penn Treebank.

El editor de árboles de estructura utiliza el modelo extra-small de [Efficient Language Detector](https://github.com/nitotm/efficient-language-detector-js) para detectar el idioma en el dispositivo. Su [licencia Apache-2.0](../../../public/licenses/eld@2.1.1/LICENSE) se incluye con la aplicación. Los archivos PDF exportados pueden incorporar Fern Tree Bold, un subconjunto renombrado de [DejaVu Sans Bold 2.37](https://dejavu-fonts.github.io/). Consulta los [derechos de autor y la licencia de la fuente](../../../public/licenses/fern-tree/LICENSE).

La exportación de árboles a LaTeX utiliza subconjuntos renombrados de Noto Sans, Noto Sans CJK SC y Plangothic. [Derechos de autor de las fuentes y SIL Open Font License](../../../public/licenses/fern-tree-latex/OFL.txt).

El encabezado del archivo fuente del [algoritmo tidy-tree original en Java](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8) declara que el código es de dominio público. La [versión en JavaScript utilizada por Lingfern](https://github.com/stetrevor/non-layered-tidy-tree-layout) indica la licencia MIT. Se conserva el [aviso MIT original](../../../public/licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE).

<a id="pending-provenance-checks"></a>

### Origen de las reglas para identificar el núcleo del sintagma {#phrase-head-rule-provenance}

Lingfern identifica el núcleo de cada sintagma mediante heurísticas propias basadas en las categorías gramaticales y en la posición de los constituyentes. Las directrices de anotación con corchetes de Penn Treebank II describen las etiquetas utilizadas. [Implementación de la identificación del núcleo](../../../src/shared/tree-forms.ts) · [Guías de Penn Treebank II](https://languagelog.ldc.upenn.edu/myl/PennTreebank1995.pdf)

Estas condiciones no autorizan la publicación de datos privados de aprendizaje, credenciales ni pruebas privadas. El código fuente público no otorga acceso a los registros de aprendizaje ni a los servicios conectados de un usuario.

## Textos de las licencias {#licence-texts}

Los textos estándar se conservan sin cambios en [LICENSE](../../../LICENSE) y [LICENSES/CC-BY-4.0.txt](../../../LICENSES/CC-BY-4.0.txt). Prevalecen sus condiciones junto con los avisos específicos aplicables. Ninguna condición adicional del proyecto puede dejarlos sin efecto.
