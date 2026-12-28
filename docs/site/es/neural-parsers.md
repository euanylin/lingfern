---
title: "Reconstrucción de paquetes de analizadores neuronales"
description: "Compara las dependencias de Stanza y Hol-CCG, identifica los archivos necesarios y verifica la reproducibilidad de los paquetes para el navegador."
---

El [editor](../../../docs/structure-tree.md#选择英语离线分析器) selecciona los analizadores ingleses instalados según el tipo de árbol. Los dos paquetes Stanza tienen funciones diferentes. Ambos requieren el paquete UDPipe, así como AJ-BERT. Hol-CCG utiliza su propio tokenizador. Los [dicionarios morfológicos locales](../../../docs/tree-analyzers.md) se distribuyen por separado de estos modelos sintácticos.

En dispositivos compatibles, la selección automática prefiere un parser [AJ-BERT](../../../scripts/tree-neural/aj-bert/README.md) completamente instalado para árboles de constituición en inglés. Su modelo de 24 capas utiliza kernels en WebAssembly, nueve fragmentos empaquetados y una instalación separada de UDPipe. Los pasos ONNX a continuación abarcan los demás modelos.

## Archivos necesarios para reproducir la compilación exacta {#inputs-for-an-exact-rebuild}

- Hol-CCG utiliza la [revisión de origen 0213ca8](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26) y el [punto de control RoBERTa-base en 5d8a7ea](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4). Se utilizan las reglas del banco de árboles del modelo de origen.
- Stanza constituency utiliza los archivos de modelos en inglés [pinned](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models). El directorio de punto de control es el directorio local del modelo `en` que contiene `constituency/ptb3-revised_charlm.pt`, `pretrain/conll17.pt`, y tanto `forward_charlm/1billion.pt` como `backward_charlm/1billion.pt`.
- Stanza usa un modelo en inglés [revisión separada](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models). Coloque `pos/ewt_nocharlm.pt`, `depparse/ewt_nocharlm.pt` y `pretrain/conll17.pt` bajo un directorio separado `en`. [El exportador](../../../scripts/tree-neural/export_dependency.py) verifica el SHA-256 de todos los tres archivos antes de cargarlos.
- Coloca las dependencias de Stanza y Hol-CCG en entornos locales independientes. Utiliza solo los checkpoints pinados verificados al cargar los archivos de modelo nativos.
- Revise los [términos de vector de CoNLL 2017](../../../public/resources/tree-dependency-v1/README.md#word-vectors-and-noncommercial-use) independientemente de la declaración de Apache-2.0 del repositorio del modelo. Ambos paquetes de Stanza utilizan estos embeddings. Verifique su uso y distribución contra [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) antes de cualquier lanzamiento.
- El navegador utiliza la versión pinchada de ONNX Runtime Web para CPU con WASM y tokenizadores de Hugging Face. Los módulos vendidos son `dist/ort.wasm.bundle.min.mjs` y `dist/tokenizers.min.mjs`, con sus referencias a source-map eliminadas. Usa el archivo original `dist/ort-wasm-simd-threaded.wasm` de la misma compilación de ONNX Runtime en npm. Al crear los paquetes, Node ejecuta `scripts/portable-wasm.mjs` para verificar el hash de entrada y sustituir las rutas de compilación de los mensajes de diagnóstico por rutas relativas de igual longitud. El código ejecutable y los pesos del modelo se conservan intactos.

## Preparación y verificación {#stage-and-verify}

Cree los entornos Python separados con sus respectivas restricciones.

```sh
# Hol-CCG
python -m pip install 'torch==2.13.0' 'transformers==5.14.1' 'onnx==1.23.2' 'numpy==2.5.5'
# Stanza constituency
python -m pip install 'stanza==1.15.1' 'torch==2.15.0' 'onnx==1.23.2' 'numpy==2.5.5'
# Stanza dependency (Python 3.13)
python -m pip install 'stanza==1.15.1' 'torch==2.15.0' 'onnx==1.23.0' 'numpy==2.5.5'
```

Utilice archivos WASM, bundle y tokenizer coincidentes con los paquetes de navegador fijados.

```sh
npm pack onnxruntime-web@1.31.1 @huggingface/tokenizers@0.2.0
```

Ejecuta cada exportador en su propio entorno de Python. Desde la raíz del repositorio, dirige los ejemplos a entradas locales verificadas y a directorios de exportación y de almacenamiento temporales situados fuera de la aplicación. `$ort_wasm` es el archivo original de ONNX Runtime WASM. Para Hol-CCG, `$checkpoint` debe incluir también los archivos del tokenizador.

```sh
python scripts/tree-neural/export_hol_ccg.py "$checkpoint" "$exported"
python scripts/tree-neural/package_models.py hol-ccg "$exported" "$ort_wasm" "$staged" --checkpoint "$checkpoint"

python scripts/tree-neural/export_stanza.py "$stanza_en" "$stanza_exported"
python scripts/tree-neural/package_models.py stanza "$stanza_exported" "$ort_wasm" "$stanza_staged"

python scripts/tree-neural/export_dependency.py "$dependency_en" "$dependency_exported"
python scripts/tree-neural/package_models.py dependency "$dependency_exported" "$ort_wasm" "$dependency_staged"
```

El trabajador de dependencia en inglés utiliza la salida original de UDPipe para los límites de palabra, los lemas y el fallback. Dos sesiones ONNX comparten una tabla de vectores cuantizados por filas. El Worker expande solo las filas correspondientes a esta oración, mapea los índices XPOS del tagger al vocabulario del parser y decodifica un árbol de spanning máximo con una raíz única. Véase la [notificación de paquete](../../../public/resources/tree-dependency-v1/README.md) y las [verificaciones del decodificador](../../../tests/tree-dependency-decoder.test.mjs). Mantenga el grafo, los metadatos, los chunks de vectores y el tiempo de ejecución juntos. Para revertir localmente, elimina solo el paquete de dependencia Stanza en el contenido offline. El paquete UDPipe independiente continúa funcionando.

Al integrar un paquete verificado, preserva su atribución en README y licencias. Regenera el catálogo offline y el catálogo de ejecución con `npm run offline:manifest` y `npm run resources:catalogue`, luego vuelve a ejecutar las comprobaciones de raw-sentence y editor offline. Stanza y Hol-CCG utilizan descargas individuales de bibliotecas verificadas. Véase [paquetes de recursos](../../../community-content.md#reference-resources) y las [regresiones de nueve vistas](../../../tests/tree-nine-form-audit.test.ts).
