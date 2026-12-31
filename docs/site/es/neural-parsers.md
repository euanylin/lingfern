---
title: "Reconstrucción de paquetes de analizadores neuronales"
description: "Compara las dependencias de Stanza y Hol-CCG, identifica los archivos necesarios y verifica la reproducibilidad de los paquetes para el navegador."
---

El [editor de árboles](../../../docs/structure-tree.md#选择英语离线分析器) elige entre los analizadores de inglés instalados según el tipo de árbol. Los dos paquetes de Stanza realizan tareas distintas. Ambos requieren UDPipe, al igual que AJ-BERT. Hol-CCG utiliza su propio tokenizador. Los [diccionarios morfológicos locales](../../../docs/tree-analyzers.md) se distribuyen por separado.

En dispositivos compatibles, la selección automática prefiere un parser [AJ-BERT](../../../scripts/tree-neural/aj-bert/README.md) completamente instalado para árboles de constituyentes en inglés. Su modelo de 24 capas utiliza kernels en WebAssembly, nueve fragmentos empaquetados y una instalación separada de UDPipe. Los pasos ONNX a continuación abarcan los demás modelos.

## Archivos necesarios para reproducir la compilación exacta {#inputs-for-an-exact-rebuild}

- Hol-CCG usa el [código fuente fijado](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26), el [punto de control de RoBERTa-base](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4) y las reglas del banco de árboles del modelo original.
- Para el análisis de constituyentes, Stanza utiliza los [archivos del modelo de inglés especificado](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models). El directorio local `en` del modelo debe contener `constituency/ptb3-revised_charlm.pt`, `pretrain/conll17.pt`, `forward_charlm/1billion.pt` y `backward_charlm/1billion.pt`.
- Para el análisis de dependencias, Stanza utiliza [otra revisión del modelo de inglés](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models). Coloca `pos/ewt_nocharlm.pt`, `depparse/ewt_nocharlm.pt` y `pretrain/conll17.pt` en un directorio `en` aparte. [El exportador](../../../scripts/tree-neural/export_dependency.py) comprueba las sumas SHA-256 de los tres archivos antes de cargarlos.
- Coloca las dependencias de Python de Stanza y Hol-CCG en entornos locales independientes. Utiliza solo los puntos de control especificados y verificados al cargar los archivos de modelo nativos.
- Ambos paquetes de Stanza usan los vectores de CoNLL 2017. Revisa [sus condiciones de uso](../../../public/resources/tree-dependency-v1/README.md#word-vectors-and-noncommercial-use) por separado de la declaración Apache-2.0 del repositorio del modelo. Antes de publicar, comprueba que el uso y la distribución previstos se ajusten a [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).
- El navegador utiliza la versión especificada de ONNX Runtime Web para CPU con WASM y tokenizadores de Hugging Face. Los módulos integrados son `dist/ort.wasm.bundle.min.mjs` y `dist/tokenizers.min.mjs`, con sus referencias a source-map eliminadas. Usa el archivo original `dist/ort-wasm-simd-threaded.wasm` de la misma compilación de ONNX Runtime en npm. Al crear los paquetes, Node ejecuta `scripts/portable-wasm.mjs` para verificar el hash de entrada y sustituir las rutas de compilación de los mensajes de diagnóstico por rutas relativas de igual longitud. El código ejecutable y los pesos del modelo se conservan intactos.

## Preparación y verificación {#stage-and-verify}

Cree los entornos Python separados con sus respectivas restricciones.

```sh
# Hol-CCG
python -m pip install -r scripts/tree-neural/requirements/hol-ccg.txt
# Stanza constituency
python -m pip install -r scripts/tree-neural/requirements/stanza-constituency.txt
# Stanza dependency
python -m pip install -r scripts/tree-neural/requirements/stanza-dependency.txt
```

Utilice archivos WASM, bundle y tokenizer coincidentes con los paquetes de navegador fijados.

```sh
packages=$(mktemp -d)
xargs npm pack --pack-destination "$packages" < scripts/tree-neural/requirements/browser.txt
printf '%s\n' "$packages"
```

Ejecuta cada exportador en su propio entorno de Python. Desde la raíz del repositorio, indica en los ejemplos los archivos locales verificados y directorios nuevos de exportación y preparación fuera de la aplicación. `$ort_wasm` es el archivo WASM original de ONNX Runtime. Para Hol-CCG, `$checkpoint` también debe incluir los archivos del tokenizador.

Activa el entorno virtual de Hol-CCG. Asigna a `PYTHONPATH` la ruta absoluta del directorio que contiene el paquete `holccg` en la copia local de la revisión indicada. El mismo intérprete de Python comprueba la importación y la ubicación del paquete antes de exportar.

```sh
(
  set -e
  export PYTHONPATH="/absolute/path/to/holccg-parent"
  python - <<'PY'
import os
from pathlib import Path
import holccg
from holccg import InferenceOptions, Parser

if not Path(holccg.__file__).resolve().is_relative_to(Path(os.environ["PYTHONPATH"]).resolve()):
    raise SystemExit("Unexpected holccg source")
PY
  python scripts/tree-neural/export_hol_ccg.py "$checkpoint" "$exported"
  python scripts/tree-neural/package_models.py hol-ccg "$exported" "$ort_wasm" "$staged" --checkpoint "$checkpoint"
)
```

```sh
python scripts/tree-neural/export_stanza.py "$stanza_en" "$stanza_exported"
python scripts/tree-neural/package_models.py stanza "$stanza_exported" "$ort_wasm" "$stanza_staged"

python scripts/tree-neural/export_dependency.py "$dependency_en" "$dependency_exported"
python scripts/tree-neural/package_models.py dependency "$dependency_exported" "$ort_wasm" "$dependency_staged"
```

El Worker de análisis de dependencias del inglés usa el resultado original de UDPipe para delimitar palabras, identificar lemas y ofrecer un análisis alternativo en caso de fallo. Las dos sesiones ONNX comparten una tabla de vectores cuantizados por fila. El Worker expande solo las filas necesarias para la oración, convierte los índices XPOS del etiquetador al vocabulario del analizador y decodifica un árbol de expansión de peso máximo con una única raíz. Consulta el [aviso del paquete](../../../public/resources/tree-dependency-v1/README.md) y las [pruebas del decodificador](../../../tests/tree-dependency-decoder.test.mjs). Conserva juntos el grafo, los metadatos, los bloques de vectores y el entorno de ejecución. Para revertir el cambio localmente, elimina solo el paquete de dependencias de Stanza en Contenido sin conexión. El paquete independiente de UDPipe sigue funcionando.

Al integrar un paquete verificado, conserva el README con los créditos y las licencias. Regenera el manifiesto sin conexión y el catálogo de recursos de ejecución con `npm run offline:manifest` y `npm run resources:catalogue`. Repite las pruebas con oraciones sin procesar y en el editor sin conexión. Las descargas de Stanza y Hol-CCG en la Biblioteca se verifican por separado. Consulta los [paquetes de recursos](../../../community-content.md#reference-resources) y las [pruebas de regresión de las nueve vistas](../../../tests/tree-nine-form-audit.test.ts).
