---
title: "Compilación de AJ-BERT y verificación sin conexión"
description: "Reproduce los archivos comprimidos, compara los resultados numéricos y prueba el análisis de constituyentes en inglés sin conexión en un dispositivo compatible."
---

En dispositivos compatibles, [seleccionar automáticamente](../../../public/tree-parser/README.md#aj-bert) utiliza AJ-BERT cuando tanto el modelo como UDPipe están listos. Para una comparación aislada, selecciona explícitamente el analizador en el editor y verifica el motor activo en el árbol generado.

Los dos núcleos WebAssembly propios, los nueve fragmentos de parámetros, el vocabulario y la descripción de los tensores forman un único modelo. Conserva los [avisos y licencias del modelo](../../../public/resources/tree-aj-bert-v1/README.md). Para las etiquetas gramaticales solo se necesita el [paquete de UDPipe](../../../public/resources/tree-parser-v1/README.md) aparte. [Charniak](../../../public/resources/tree-constituency-v1/README.md) es una alternativa opcional. El camino AJ no utiliza Stanza, vectores externos ni un servidor.

## Reproducir el paquete {#reproduce-the-pack}

Utilice entradas locales verificadas fuera de los árboles públicos y de liberación. Asigne `inputs` a un directorio que contenga estos dos archivos. Ninguna etapa de compilación o prueba descarga un checkpoint.

| Archivo | Fuente | SHA-256 |
| --- | --- | --- |
| `ptb_bert_graph.pth` | [Author checkpoint en 2a1f6bc](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) | `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016` |
| `vocab.txt` | [BERT grande sin mayúsculas](https://huggingface.co/google-bert/bert-large-uncased) | `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3` |

El host de referencia fue macOS arm64 con Python 3.13.14, torch 2.13.0, numpy 2.5.1, tokenizers 0.21.4, Apple clang 21.0.0 (clang-2100.5.3.3), Zig 0.14.1 y Node 24.24.0. Utilice las dependencias JS instaladas del proyecto. El exportador verifica los digests de entrada antes de cargarlos en CPU con el modo solo pesos de PyTorch. Mantiene solo los parámetros de inferencia y el vocabulario de etiquetas.

Ejecutar desde la raíz del repositorio. Usar un directorio privado fresco `stage`. Punta `python`, `clang` y `zig` en las herramientas fijas o pasa las rutas del compilador usando `--cc` y `--zig`.

```sh
set -eu
tools=scripts/tree-neural/aj-bert
pack=public/resources/tree-aj-bert-v1
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1
for run in 1 2; do
  python "$tools/export.py" "$inputs" "$stage/model$run" --work "$stage/build$run"
done
for first in "$stage/model1/"*; do
  file=$(basename "$first")
  cmp "$first" "$stage/model2/$file"
  cmp "$first" "$pack/$file"
done
node "$tools/verify.mjs" "$stage/model1"
```

La compilación genera 320 oraciones de calibración sintéticas con semilla 1220 en lotes de 16. Mantiene las capas 0 hasta 23 y utiliza momentos segundos, orden de activación descendente, 1.5% amortiguamiento, bloques de 128 columnas y tres refinamientos en escala de fila. Los embeddings y las seis matrices principales por capa de BERT utilizan códigos de 3 bits. Las tablas de posición, las proyecciones de tareas y los niveles de gráficos utilizan códigos de 4 bits. Escalas, sesgos y normalización conservan punto flotante. La búsqueda de escala nativa utiliza el orden de reducción rápida-matemática original. La implementación de atención en el navegador desactiva la contracción y el cálculo rápido.

El tamaño esperado del parámetro concatenado es 148,788,404 bytes y el SHA-256 es `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`. Diferencias en el compilador o numéricas requieren una evaluación reciente. No sobrescribas una versión publicada. Juntos, el [worker](../../../public/tree-parser/aj-bert-v1.js), el [decoder](../../../public/tree-parser/aj-bert-model-v1.js) y el manifest fijan la estructura del modelo, los kernels, el vocabulario y las entradas de categoría gramatical. Se necesita un nuevo formato con scripts separadamente versionados, reglas de encabezado y rutas de assets compatibles.

## Comprobaciones numéricas y validación sin conexión {#numerical-checks-and-offline-acceptance}

El primer comando anterior comprueba el cálculo del kernel, el desempaquetado de bits y la atención, luego compara el reutilización del grafo con el cálculo completo y prueba ambos caminos SIMD en texto sintético. Utiliza `--kernels` como segundo argumento después del directorio pack para una verificación rápida del kernel. Para la comparación opcional de flotantes, utilice un array privado de registros en formato JSON con `id` y `text`. Mantenga todos los inputs a nivel de oración y los resultados intermedios en el directorio de almacenamiento temporal privado.

```sh
node --input-type=module - "$stage" <<'JS'
import { readFileSync, writeFileSync } from 'node:fs'
import { treebankTokens } from './public/tree-parser/hol-ccg-tokenizer-v1.js'
const dir = process.argv[2]
const data = JSON.parse(readFileSync(dir + '/speed.json', 'utf8'))
const tokens = data.map(({id, text}) => ({ id, leaves: treebankTokens(text) }))
writeFileSync(dir + '/leaves.json', JSON.stringify(tokens), { flag: 'wx' })
JS
python "$tools/reference.py" "$inputs" "$stage/leaves.json" "$stage/float.jsonl"
node "$tools/verify.mjs" "$pack" "$stage/leaves.json" "$stage/float.jsonl"
npm run build
npm run check:dist
for mode in aj standard light solo; do
  node "$tools/benchmark.mjs" "$mode" "$stage/speed.json"
done
```

La comprobación de float compara los IDs de WordPiece y los finales de palabra. Una diferencia en las acciones de grafo entre float y pesos cuantizados se cuenta de forma separada. El grafo completo cuantizado, el grafo cachéado y la ejecución estricta de SIMD deben coincidir. Para la aceptación del caso 754, pase el array ordenado con `id`, `text` (o `source`) y opcionalmente `gold` en el formato anidado de Penn utilizado por el [project scorer](../../../scripts/tree-constituency-evaluation.mjs). El script inicia un servidor de bucle, instala paquetes reales, cierra la página de instalación y ejecuta el analizador junto con el worker del editor en una página de Chrome en modo offline. Solo imprime resultados agregados y resúmenes. Establece `AJ_BENCH_PYTHON` en un intérprete de Python con psutil para muestrear el RSS del renderizador más grande cada 25 ms.

Se utiliza el mismo orden de oraciones en cada comparación. La muestra de timing utiliza posiciones basadas en uno 1–124, 430 y 452 en la secuencia del caso 754. La primera solicitud incluye la lectura del modelo caché. Calcule la mediana y el percentil P95 más cercano en los restantes 125. Rotar los modos AJ, estándar y ligero entre tres procesos de navegador nuevos por modo. Reporte la mediana y los tiempos más lentos por separado. La instalación, edición en pantalla completa y cancelación están cubiertas por los [pruebas del navegador](../../../tests/browser/tree-aj-bert.spec.ts).

## Empaquetado y reversión {#packaging-and-rollback}

Mantén los cuatro archivos de atribución del directorio de versiones junto con los archivos generados 13. Registra cualquier sustituto en [recursos offline](../../../scripts/offline-resources.mjs), exclúyelo de [generación de ZIP](../../../scripts/resource-packs.mjs) y ejecuta `npm run offline:manifest`, `npm run resources:catalogue`, `npm run offline:check`, `npm run packs:check` y `npm run resources:check`. Revise [créditos del componente](../../../content/about-credits.json), CSP y el [guía de lanzamiento](../../../docs/release-runbook.md) antes de la distribución. El paquete no incluye el checkpoint original, el estado del optimizador, el texto del Penn Treebank ni materiales de evaluación.

Para dejar de usar AJ-BERT localmente, elige otro analizador de constituencia instalado o las reglas integradas. Funciona en modo offline y conserva los árboles editados y las dependencias instaladas. Vuelve a la selección automática para restaurar el orden habitual. En un rollback de liberación, deje de ofrecer la versión afectada, mantenga intactas las versiones cacheadas compatibles y restablezca los scripts y catálogo de la última verificación. Un paquete faltante o incompatible se vuelve a la interpretación local sin reparación de red.
