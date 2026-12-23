---
title: "Elegir una teoría y un analizador local"
description: "Distingue los supuestos que dan forma al árbol del analizador que procesa la oración."
---

1. Escribe una frase corta en inglés en la vista sintáctica de [Árbol de estructura](https://lingfern.com/library/trees). Elige el tipo de árbol y compara los ajustes predefinidos de **Teoría**.
2. Para añadir un modelo, abre [Biblioteca](https://lingfern.com/library) → **Contenido sin conexión**. En **Referencias**, despliega **Árbol sintáctico**. Selecciona el modelo y descárgalo. Las dependencias necesarias se seleccionan automáticamente.
3. En el editor, abre **Analizador**. Mantén la selección automática o elige un modelo instalado. Con **Reglas integradas** puedes prescindir de los modelos.
4. En un árbol generado que aún no hayas editado, pulsa **Volver a analizar** y comprueba **Árbol actual**. Cambiar o instalar un modelo conserva el árbol hasta que lo analices de nuevo.

## Por qué se utilizó otro analizador {#check}

En dispositivos compatibles, para constituyentes en inglés se prueban los modelos disponibles en el orden AJ-BERT, Stanza y Charniak. Para dependencias, primero Stanza y luego UDPipe. CCG usa Hol-CCG. Si faltan recursos o falla la verificación, se pueden usar reglas.

> [!TIP]
> AJ-BERT y ambos paquetes Stanza necesitan UDPipe. La selección se guarda localmente por perfil y tipo de árbol. Guarda una copia de los cambios manuales antes de comparar.
