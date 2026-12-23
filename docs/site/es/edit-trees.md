---
title: "Editar, guardar y exportar un árbol"
description: "Mueve un nodo y guarda tanto una copia editable como una imagen para presentar."
---

1. Abre un árbol en [Árbol de estructura](https://lingfern.com/library/trees) y conserva una copia del análisis inicial. Haz clic derecho o mantén pulsado un nodo para cambiar la etiqueta, añadir nodos o eliminarlos.
2. Activa **Movimiento**, arrastra un constituyente a su nuevo nodo padre y pulsa `Esc` para salir. Comprueba la posición y el orden de las palabras. Usa **Deshacer** si te equivocaste.
3. Pulsa **Guardar** y elige un nombre reconocible. Busca el árbol en el historial de la parte superior de [Biblioteca](https://lingfern.com/library).
4. Pulsa **Exportar**. Elige JSON para seguir editando, SVG, PNG o PDF para diapositivas y LaTeX para un artículo. Si el nombre de archivo sugerido es largo, se abrevia y se le añade un código. Puedes cambiarlo antes de guardar sin modificar el árbol.

Compila el archivo `.tex` con XeLaTeX. Para incluir el árbol en un artículo, copia por separado el preámbulo y el código del árbol.

## Comprobar un desplazamiento {#check}

En el árbol de constituyentes activa **Flechas de movimiento** dentro de **Estilo** para revisar la huella y el destino. En un árbol de dependencias, mover un elemento cambia el núcleo y mantiene el orden de las palabras.

> [!TIP]
> Los borradores sin nombre se quedan en el dispositivo. Ponles nombre o exporta y revisa el JSON antes de cambiar de equipo. Una imagen no conserva todos los datos de edición.
