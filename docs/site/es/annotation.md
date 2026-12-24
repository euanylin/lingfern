---
title: "Segmentación y anotación lingüística del corpus local"
description: "Identifica los modelos y comprueba en contexto los límites de oración, las categorías gramaticales y las dependencias antes de integrar los pasajes."
---

Revise las fronteras de oración, los etiquetados de categoría gramatical (POS) y las dependencias en contexto. Un etiquetado solo no puede establecer un distractor válido ni un nivel de aprendizaje.

La [versión del modelo](https://github.com/explosion/spacy-models/releases/tag/en_core_web_sm-3.8.0) especifica el rango requerido de spaCy en sus [metadatos de compatibilidad](https://raw.githubusercontent.com/explosion/spacy-models/master/meta/en_core_web_sm-3.8.0.json). Mantenga las notificaciones separadas sobre la biblioteca, el modelo y la fuente de entrenamiento junto con este archivo.

Reproduce con un entorno aislado y la versión fija de spaCy más el archivo wheel del modelo oficial. La lista de paquetes instalados se encuentra en private/corpus/spoken/nlp-environment.txt. Ejecuta desde la raíz del proyecto.

```sh
private/nlp-env/bin/python scripts/annotate-corpus.py private/corpus/spoken/processed.json private/corpus/spoken/nlp-annotations.jsonl --self-check
```

Utiliza un nuevo camino de salida. Mantiene el modelo y los archivos secundarios privados. Preserva el texto mostrado normalizado exacto utilizado para calcular los desplazamientos.

## Integración final de los fragmentos {#final-passage-integration}

Reanotar cada pasaje final tras los cambios de texto. Verificar offsets, derechos de autor y uso editorial antes de admitir metadatos. Preservar la identidad de grabación, atribución y holds de calidad. [Pruebas de rango](../../../tests/reading-annotations.test.ts)
