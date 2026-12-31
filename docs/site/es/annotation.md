---
title: "Segmentación y anotación lingüística del corpus local"
description: "Identifica los modelos y comprueba en contexto los límites de oración, las categorías gramaticales y las dependencias antes de integrar los pasajes."
---

Revisa en contexto los límites de las oraciones, las categorías gramaticales y las dependencias. Una sola etiqueta no basta para determinar si una opción incorrecta es un buen distractor ni para asignar un nivel al estudiante.

La [versión del modelo](https://github.com/explosion/spacy-models/releases/tag/en_core_web_sm-3.8.0) indica en sus [metadatos de compatibilidad](https://raw.githubusercontent.com/explosion/spacy-models/master/meta/en_core_web_sm-3.8.0.json) qué versiones de spaCy admite. Conserva junto a este archivo los avisos independientes sobre la biblioteca, el modelo y las fuentes de los datos de entrenamiento.

Usa un entorno aislado con la versión fijada de spaCy y el archivo wheel oficial del modelo. La lista de paquetes instalados se encuentra en private/corpus/spoken/nlp-environment.txt. Ejecuta el comando desde la raíz del proyecto.

```sh
private/nlp-env/bin/python scripts/annotate-corpus.py private/corpus/spoken/processed.json private/corpus/spoken/nlp-annotations.jsonl --self-check
```

Elige una ruta de salida nueva. Mantén privados el modelo y los archivos auxiliares. Conserva sin cambios el texto normalizado que se muestra al usuario y que se usó para calcular las posiciones de los caracteres.

## Integración final de los fragmentos {#final-passage-integration}

Si modificas el texto, vuelve a anotar cada pasaje en su forma definitiva. Antes de incorporar los metadatos, comprueba las posiciones, los derechos de uso de las fuentes y el uso editorial previsto. Conserva los identificadores y la atribución de las grabaciones, así como las restricciones de uso por motivos de calidad. [Pruebas de intervalos](../../../tests/reading-annotations.test.ts)
