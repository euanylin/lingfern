---
title: "Elección del tipo de árbol, la teoría y el analizador"
description: "Elige un marco teórico y un modelo local, repite el análisis y verifica en el árbol actual qué analizador produjo el resultado."
---

1. Escribe una frase corta en inglés en la vista sintáctica de [Árbol de estructura](https://lingfern.com/library/trees). Elige Constituyentes, X-barra o Estructura sintagmática desnuda y pulsa Intro. Compara los ajustes predefinidos de **Teoría**.
2. Para añadir un modelo, abre [Biblioteca](https://lingfern.com/library) → **Contenido sin conexión**. En **Referencias**, despliega **Árbol sintáctico**. Selecciona el modelo y descárgalo. Las dependencias necesarias se seleccionan automáticamente.
3. En el editor, abre **Analizador**. Mantén la selección automática o elige un modelo instalado. Con **Reglas integradas** puedes prescindir de los modelos.
4. En un árbol generado que aún no hayas editado, pulsa **Volver a analizar** y comprueba **Árbol actual**. Cambiar o instalar un modelo conserva el árbol hasta que lo analices de nuevo.

## Selección automática y alternativas {#check}

Para árboles de constituyentes en inglés, antes del análisis se elige el primer modelo disponible y compatible en el orden AJ-BERT, Stanza y Charniak. Si AJ-BERT falla después de iniciarse, el editor omite Stanza en ese intento y prueba Charniak si está instalado. Para dependencias se da prioridad a Stanza sobre UDPipe. CCG usa Hol-CCG. Si faltan recursos o falla la verificación, el editor puede recurrir a las reglas integradas.

La [comparativa de analizadores de inglés](doc:tree-engines) detalla los archivos y las dependencias que necesita cada modelo.

> [!TIP]
> AJ-BERT y ambos paquetes Stanza necesitan UDPipe. La selección se guarda localmente por perfil y tipo de árbol. Guarda una copia de los cambios manuales antes de comparar.
