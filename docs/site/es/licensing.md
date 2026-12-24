---
title: "Licencias del código, la documentación y los materiales de Lingfern"
description: "Distingue las condiciones de las creaciones originales y los recursos de terceros, incluidos los requisitos para reutilizar modelos, textos, imágenes y grabaciones."
---

El código, la documentación, los materiales de aprendizaje y el arte de Lingfern no comparten una misma licencia. Los siguientes términos se aplican únicamente a los derechos controlados por los contribuyentes pertinentes de Lingfern. La presencia de un archivo en este repositorio no establece propiedad ni anula una notificación más específica.

## Alcance de cada licencia {#what-each-licence-covers}

| Material | Términos |
|---|---|
| Software desarrollado por Lingfern, incluyendo lógica de programa, herramientas de construcción y preparación, pruebas, estilos y configuración funcional | [Licencia Apache 2.0](../../../LICENSE). Mantén las notificaciones de copyright, licencia y atribución aplicables. El código de terceros incorporado mantiene sus propias condiciones. |
| Documentación autorizada por Lingfern y texto original no codificado, incluyendo interfaces, textos instructivos y explicatorios originales | [CC BY 4.0](../../../LICENSES/CC-BY-4.0.txt). Debe reconocer a los contribuyentes y al proyecto, incluir el enlace a la licencia y indicar los cambios. El software que contiene una cadena está licenciado de forma separada como código. |
| Código de terceros, diccionarios, pasajes, citas, grabaciones, transcripciones, fuentes tipográficas, modelos y salidas regulados por términos separados | Los términos aplicables por fuente o por componente. Las licencias de Lingfern no los reemplazan ni eliminan las restricciones existentes. El material de dominio público no adquiere ninguna nueva restricción aquí. |
| Nombre, símbolo y íconos derivados de la marca Lingfern | La política separada [de marca](../../../BRAND.md). Estas obras no reciben una licencia general Apache ni CC BY. |

Las traducciones de obras de terceros y textos citados no son automáticamente contenido propiedad de Lingfern. Las restricciones existentes sobre la fuente, el contribuyente, la edición y territorial siguen en vigor. El registro de preparación incluido no implica por sí solo que la fuente esté aprobada para distribución o uso en una clase.

## Atribución {#attribution}

Proyecto: **Lingfern**  
Autores: **Autores de Lingfern**  
Enlace del proyecto: **https://lingfern.com**  
Repositorio fuente: **https://github.com/euanylin/lingfern**

Utilice el enlace del proyecto en las referencias. Consulte la [guía de datos y privacidad](../../../README.md#readme-privacy) para conocer los límites del servicio.

Para software licenciado con Apache, preserve las notificaciones requeridas por la licencia y el archivo proporcionado [NOTICE](../../../NOTICE). La NOTIFICACIÓN incluye el nombre de Lingfern y el enlace del proyecto como atribución informativa. No requiere un sello, publicidad ni aprobación previa, ni impone restricciones para uso comercial ni otras condiciones de licencia.

Para la documentación y contenido no codificado cubiertos por CC BY, un crédito práctico es:

> Basado en Lingfern por los contribuyentes de Lingfern — <https://lingfern.com> — CC BY 4.0: <https://creativecommons.org/licenses/by/4.0/>. Cambios: describa sus cambios.

Utilice la atribución adecuada según el medio bajo la licencia real. Este ejemplo no es texto obligatorio ni una endorsación. No debe reemplazar el crédito debido al autor de un tercero.

La notificación de derechos de autor "2026 contribuidores de Lingfern" identifica contribuciones controladas por el proyecto. No afirma la propiedad de obras de terceros ni identifica a una entidad jurídica separada.

## Material de terceros {#third-party-material}

Mantén los créditos originales, los archivos de licencia y las notificaciones específicas del origen con cualquier material que redistribuyas. Comienza con las [notificaciones de dependencias de contenido y ejecución](../../../public/THIRD_PARTY_NOTICES.md) y las [notificaciones de dependencias de desarrollo](../../../Dependency_Notices.md), luego verifica las notificaciones adjuntas al texto particular, diccionario o grabación.

El [catálogo de créditos](../../../content/about-credits.json) registra las dependencias directas, los componentes incluidos en el paquete, sus funciones, los repositorios de origen y los identificadores de licencias. Este informe sirve como base para la página de información sobre el producto y para los avisos generados sobre los componentes. El [paquete de anotaciones del analizador](../../../public/THIRD_PARTY_NOTICES.md#vendored-and-adapted-components) vincula las fuentes de los componentes con los avisos relacionados con ellos.

El [índice de paquetes indirecto](../../../content/about-packages.json) lista los paquetes encontrados en las construcciones de aplicación y trabajadores. Un paquete puede tener varias entradas bajo su nombre cuando copias empaquetadas diferentes incluyen avisos separados. Las [notificaciones de dependencias instaladas](../../../public/THIRD_PARTY_NOTICES.md) también mantienen los registros de paquetes instalados omitidos del código en ejecución.

| Componente | Registros de origen y adaptación |
| --- | --- |
| Controles de diseño y editor de Word | [HarfBuzz](../../../public/licenses/@docx-editor.dev__core@2.43.0/licenses/HarfBuzz-COPYING.txt), [harfbuzzjs](../../../public/licenses/@docx-editor.dev__core@2.43.0/THIRD_PARTY_NOTICES.md), [Símbolos de Material](../../../public/licenses/@docx-editor.dev__react@2.43.0/licenses/MaterialSymbols-NOTICE.md) y [shadcn/ui](../../../public/licenses/@docx-editor.dev__react@2.43.0/licenses/shadcn-ui-MIT.md). |
| Renderizado de DOT | [HPCC WebAssembly](../../../public/licenses/@hpcc-js__wasm-graphviz@1.32.1/THIRD-PARTY-NOTICES.txt) incluye componentes de Graphviz, Expat, zlib y Emscripten. |
| Analizadores ingleses opcionales | [Constitución de Stanza](../../../public/resources/tree-stanza-v1/README.md), [dependencia de Stanza](../../../public/resources/tree-dependency-v1/README.md) y [Hol-CCG](../../../public/resources/tree-hol-ccg-v1/README.md). Ambos paquetes de Stanza hacen referencia a términos separados para sus vectores de palabras. |
| Diccionarios incorporados de formación de palabras | [Inglés](../../../public/licenses/english-morphology/README.md), [Francés](../../../public/licenses/french-morphology/README.md), [Italiano, español y portugués](../../../public/licenses/romance-morphology/README.md), [Alemán, ruso, polaco, húngaro y finlandés](../../../public/licenses/paradigm-morphology/README.md), [Malaio e indonesio](../../../public/licenses/malindo-morphology/README.md), [Turco](../../../public/licenses/turkish-morphology/README.md) y [los otros 13 idiomas](../../../public/licenses/multilingual-morphology/README.md). |
| Validación de esquemas JSON en el navegador | [@cfworker/json-schema](../../../public/licenses/@cfworker__json-schema@4.1.1/LICENSE.md), incluido con el SDK de MCP. |

El paquete opcional [AJ-BERT pack](../../../public/resources/tree-aj-bert-v1/README.md) incluye la [notificación BSD-2-Clause](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt), los [términos Apache-2.0 para BERT](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt) y una [descripción de la conversión](../../../public/resources/tree-aj-bert-v1/NOTICE.txt). Utiliza los archivos y el modelo de [UDPipe](../../../public/resources/tree-parser-v1/README.md) instalados de forma independiente y puede caerse en [Charniak](../../../public/resources/tree-constituency-v1/README.md). Se mantiene el uso de los términos de cada componente. Antes de una distribución comercial, revise la distribución y la proveniencia de los datos de entrenamiento de forma separada. Estas notificaciones no otorgan acceso a los datos del Penn Treebank.

El editor de árboles de estructura utiliza el modelo de tamaño extra pequeño del [Detector de lenguaje eficiente](https://github.com/nitotm/efficient-language-detector-js) para la detección de lenguaje en dispositivos. Su [licencia Apache-2.0](../../../public/licenses/eld@2.1.1/LICENSE) se incluye con la aplicación. Los exportados en PDF pueden incluir Fern Tree Bold, un subconjunto renombrado de [DejaVu Sans Bold 2.37](https://dejavu-fonts.github.io/). Vea el [derecho de autor y licencia de la fuente](../../../public/licenses/fern-tree/LICENSE).

La exportación de árboles a LaTeX utiliza subconjuntos renombrados de Noto Sans, Noto Sans CJK SC y Plangothic. [Derechos de autor y licencia de fuentes abiertas SIL](../../../public/licenses/fern-tree-latex/OFL.txt).

El [algoritmo original en Java tidy-tree](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8) declara su código en dominio público en el encabezado de fuentes. La [versión en JavaScript utilizada por Lingfern](https://github.com/stetrevor/non-layered-tidy-tree-layout) declara MIT, y se mantiene el [aviso original de MIT](../../../public/licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE).

<a id="pending-provenance-checks"></a>

### Origen de las reglas para identificar el núcleo del sintagma {#phrase-head-rule-provenance}

Lingfern utiliza heurísticas basadas en cabezales de frases de tipo propio, basadas en categorías gramaticales y en la posición de constituyentes. Las guías de anclaje del Penn Treebank II describen el vocabulario de etiquetas. [Implementación de cabezal de frase](../../../src/shared/tree-forms.ts) · [Guías del Penn Treebank II](https://languagelog.ldc.upenn.edu/myl/PennTreebank1995.pdf)

Los datos de aprendizaje, las credenciales y la evidencia privada no están licenciados para su publicación según estos términos. La fuente pública no incluye ninguna autorización para acceder a los registros de aprendizaje o servicios conectados de un usuario.

## Textos de las licencias {#licence-texts}

Los textos estándar se conservan sin cambios en [LICENSE](../../../LICENSE) y [LICENSES/CC-BY-4.0.txt](../../../LICENSES/CC-BY-4.0.txt). Sus condiciones, junto con las notificaciones específicas aplicables, son autorizadas. Ninguna condición adicional del proyecto las supera.
