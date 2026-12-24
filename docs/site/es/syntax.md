---
title: "Construcción y análisis de árboles sintácticos en inglés"
description: "Analiza «The birds sing.» mediante constituyentes y dependencias. Identifica los sintagmas nominal y verbal y examina la relación entre el sujeto y el verbo."
---

1. Abre [Árbol de estructura](https://lingfern.com/library/trees). Si el título indica **Árbol morfológico**, púlsalo para cambiar a **Árbol sintáctico**. Elige un árbol de constituyentes.
2. Escribe `The birds sing.` y pulsa `Enter`. Para añadir un salto de línea usa `Mayús+Enter`.
3. Lee las palabras de la parte inferior y comprueba su orden y el punto final. Sigue las ramas hacia arriba para ver el sintagma nominal `The birds` y el verbo `sing` dentro del sintagma verbal.
4. Abre **Analizador** y revisa **Árbol actual** para saber qué analizador se usó. Para conservar el resultado, pulsa **Guardar** y ponle un nombre.

![Árbol de constituyentes de The birds sing. con The y birds en la misma rama](/docs-media/es/syntax.webp)

## Constituyentes y dependencias {#check}

Las ramas de `The` y `birds` se unen en el nodo `NP`. Todo este sintagma nominal funciona como sujeto. En el mismo nivel, `VP` identifica el sintagma verbal.

Cambia al árbol de dependencias. La etiqueta `nsubj` indica que `birds` es el sujeto de `sing`. La etiqueta `det` identifica `The` como determinante de `birds`.

Para comparar resultados, [comprueba qué analizador se utilizó](doc:parsers). Para incluir el árbol en un trabajo, [edita los nodos y exporta el código LaTeX](doc:edit-trees).

> [!TIP]
> El inglés se puede analizar en el dispositivo. Si falta un analizador local para el idioma o tipo de árbol, pulsar Enter puede enviar el texto al asistente configurado. Lee el aviso antes de continuar.
