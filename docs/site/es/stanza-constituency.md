---
title: "Análisis de constituyentes del inglés con Stanza"
description: "Revisa el modelo de análisis de constituyentes y los archivos necesarios para ejecutarlo en tu dispositivo."
---

El motor de navegador opcional utiliza el punto de control revisado de PTB3 en inglés de Stanford NLP, con dos modelos de 1 billón de caracteres, y los vectores de palabras del punto de control limitados a sus 250,000 entradas configuradas. El [repositorio del modelo de Stanford](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models) declara Apache-2.0. [Licencia de Stanza](../../../public/licenses/stanza/LICENSE).

El puerto Lingfern convierte las operaciones neuronales a ONNX y cuantiza los pesos seleccionados a almacenamiento de 8 bits firmados. El navegador mantiene las restricciones de transiciones greedy en orden, como en Stanza. El paquete UDPipe instalado de forma independiente proporciona palabras y etiquetas de categoría de posiciones de Penn Treebank. El parser no emite enlaces de movimiento ni trazas. El editor valida la preservación de palabras y mantiene el árbol de reglas existente cuando incluye movimiento.

El modelo se ejecuta localmente con la compilación para CPU de WebAssembly de [ONNX Runtime Web 1.31.1](https://registry.npmjs.org/onnxruntime-web/1.31.1). [Licencia MIT](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) y [notificaciones de terceros](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt).
