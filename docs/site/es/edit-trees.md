---
title: "Edición, guardado y exportación de árboles"
description: "Mueve los nodos y conserva una copia editable en JSON. Exporta el diagrama en SVG, PNG o PDF, o inserta el código LaTeX en un trabajo académico."
---

1. Abre un árbol en [Árbol de estructura](https://lingfern.com/library/trees) y conserva una copia del análisis inicial. Haz clic derecho o mantén pulsado un nodo para cambiar la etiqueta, añadir nodos o eliminarlos.
2. Activa **Movimiento**, arrastra un constituyente a su nuevo nodo padre y pulsa `Esc` para salir. Comprueba la posición y el orden de las palabras. Usa **Deshacer** si te equivocaste.
3. Pulsa **Guardar** y elige un nombre reconocible. Busca el árbol en el historial de la parte superior de [Biblioteca](https://lingfern.com/library).
4. Pulsa **Exportar**. Elige JSON para seguir editando, SVG, PNG o PDF para diapositivas y LaTeX para un artículo. Si el nombre de archivo sugerido es largo, se abrevia y se le añade un código. Puedes cambiarlo antes de guardar sin modificar el árbol.

En **Exportar**, haz clic en la extensión junto al nombre del archivo y elige **LaTeX**.

- **Insertar el árbol en un artículo** — Pulsa **Copiar preámbulo** y pega el contenido antes de `\begin{document}`. Después pulsa **Copiar código del árbol** y pega el código donde quieras que aparezca el árbol.
- **Compilar el árbol por separado** — Pulsa **Copiar documento completo** y pega el contenido en un archivo `.tex` vacío o pulsa **Descargar** para guardar el mismo código fuente. Compila el archivo con XeLaTeX.

## Comprobación de movimientos y dependencias {#check}

En el árbol de constituyentes activa **Flechas de movimiento** dentro de **Estilo** para revisar la huella y el destino. En un árbol de dependencias, mover un elemento cambia el núcleo y mantiene el orden de las palabras.

Consulta [las reglas de edición de cada tipo de árbol](doc:structure-tree) antes de cambiar la estructura.

> [!TIP]
> Los borradores sin nombre se quedan en el dispositivo. Ponles nombre o exporta y revisa el JSON antes de cambiar de equipo. Una imagen no conserva todos los datos de edición.
