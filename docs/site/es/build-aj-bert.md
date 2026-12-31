---
title: "Compilación de AJ-BERT y verificación sin conexión"
description: "Reproduce los archivos comprimidos, compara los resultados numéricos y prueba el análisis de constituyentes en inglés sin conexión en un dispositivo compatible."
---

En dispositivos compatibles, la [selección automática](../../../public/tree-parser/README.md#aj-bert) utiliza AJ-BERT cuando tanto el modelo como UDPipe están listos. Para una comparación aislada, selecciona explícitamente el analizador en el editor y verifica el motor activo en el árbol generado.

Los dos núcleos WebAssembly propios, los nueve fragmentos de parámetros, el vocabulario y la descripción de los tensores forman un solo modelo versionado. Conserva junto a él los [avisos y archivos de licencia del modelo](../../../public/resources/tree-aj-bert-v1/README.md). Para las etiquetas gramaticales solo se necesita el [paquete de UDPipe](../../../public/resources/tree-parser-v1/README.md) aparte. [Charniak](../../../public/resources/tree-constituency-v1/README.md) es una alternativa opcional. El camino AJ no utiliza Stanza, vectores externos ni un servidor.

## Reproducir el paquete {#reproduce-the-pack}

Usa archivos locales verificados fuera de los directorios públicos y de publicación. Asigna a `inputs` la ruta de un directorio que contenga estos dos archivos. Ningún paso de compilación o prueba descarga un checkpoint.

| Archivo | Fuente | SHA-256 |
| --- | --- | --- |
| `ptb_bert_graph.pth` | [Checkpoint de los autores en la revisión 2a1f6bc](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) | `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016` |
| `vocab.txt` | [BERT large uncased](https://huggingface.co/google-bert/bert-large-uncased) | `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3` |

Usa la [configuración de herramientas](../../../scripts/tree-neural/aj-bert/toolchain.json) y las dependencias de JavaScript instaladas en el proyecto. El exportador verifica las sumas de comprobación, carga los pesos en la CPU con el modo de solo pesos de PyTorch y conserva únicamente los parámetros de inferencia y las etiquetas.

Ejecuta los comandos en la raíz del repositorio con un directorio privado nuevo para `stage`. Comprueba que `python`, `clang` y `zig` apunten a las herramientas indicadas. También puedes especificar las rutas de los compiladores con `--cc` y `--zig`.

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

La compilación genera 320 oraciones sintéticas de calibración con la semilla 1220 en lotes de 16. Conserva las capas de la 0 a la 23 y usa momentos de segundo orden, orden descendente de activación, amortiguación del 1,5 % y bloques de 128 columnas. Refina tres veces la escala de cada fila. Los vectores de palabras y las seis matrices principales de cada capa de BERT usan códigos de 3 bits. Las tablas de posición, las proyecciones de la tarea y las capas del grafo usan códigos de 4 bits. Las escalas, los sesgos y los parámetros de normalización se mantienen en coma flotante. La búsqueda nativa de escalas conserva el orden de reducción original de fast-math. La implementación del mecanismo de atención en el navegador desactiva la contracción de operaciones en coma flotante y fast-math.

Los archivos de parámetros concatenados deben ocupar 148.788.404 bytes y tener el hash SHA-256 `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`. Si cambia el compilador o difieren los resultados numéricos, repite la evaluación. No sobrescribas una versión publicada. El [Web Worker](../../../public/tree-parser/aj-bert-v1.js), el [decodificador](../../../public/tree-parser/aj-bert-model-v1.js) y el manifiesto fijan la estructura del modelo, los kernels, el vocabulario y las entradas de categorías gramaticales. Si cambia el formato, los scripts, las reglas de las cabeceras y las rutas de los recursos deben ser compatibles y tener versiones independientes.

## Comprobaciones numéricas y validación sin conexión {#numerical-checks-and-offline-acceptance}

El último comando del bloque anterior ejecuta `verify.mjs`. El script comprueba el cálculo del kernel, el desempaquetado de bits y la atención, luego compara la reutilización del grafo con el cálculo completo y prueba ambos caminos SIMD en texto sintético. Utiliza `--kernels` como segundo argumento después del directorio del paquete para una verificación rápida del kernel. Para la comparación opcional en coma flotante, guarda en `$stage/speed.json` un array JSON privado de registros con `id` y `text`. Conserva los datos de entrada de cada oración y los resultados intermedios en el directorio de almacenamiento temporal privado.

```sh
node --input-type=module - "$stage" <<'JS'
import { readFileSync, writeFileSync } from 'node:fs'
import { treebankTokens } from './public/tree-parser/hol-ccg-tokenizer-v1.js'
const dir = process.argv[2]
const data = JSON.parse(readFileSync(dir + '/speed.json', 'utf8'))
const tokens = data.map(({id, text, source}) => ({ id, leaves: treebankTokens(text ?? source) }))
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

`verify.mjs` comprueba los identificadores de WordPiece y las posiciones finales de las palabras. `matchingFloatActions` cuenta los ejemplos en los que el modelo con pesos en coma flotante y el modelo con pesos cuantizados generan la misma secuencia completa de acciones para construir el árbol. Con los pesos cuantizados, el recálculo completo del grafo, la reutilización del grafo en caché y la ejecución con SIMD estricto deben producir árboles idénticos.

Para evaluar los 754 ejemplos, pasa a `benchmark.mjs` un array ordenado de registros con `id` y `text` (o `source`). Solo se calcula la puntuación F1 si todos los registros incluyen también `gold` en el formato anidado de Penn que usa el [evaluador del proyecto](../../../scripts/tree-constituency-evaluation.mjs). El script inicia un servidor en la dirección de bucle local, instala paquetes reales, cierra la página de instalación y ejecuta el analizador junto con el worker compilado del editor en una página de Chrome en modo offline. Solo imprime resultados agregados y valores hash. Establece `AJ_BENCH_PYTHON` en un intérprete de Python con psutil para muestrear el RSS del renderizador más grande cada 25 ms.

Para medir los tiempos, toma una muestra aparte del conjunto completo de 754 ejemplos.

```sh
node --input-type=module - "$stage" <<'JS'
import { readFileSync, writeFileSync } from 'node:fs'
const dir = process.argv[2]
const data = JSON.parse(readFileSync(dir + '/speed.json', 'utf8'))
if (!Array.isArray(data) || data.length !== 754) throw Error('Expected 754 cases')
const sample = [...data.slice(0, 124), data[429], data[451]]
writeFileSync(dir + '/timing.json', JSON.stringify(sample), { flag: 'wx' })
JS
for mode in aj standard light  standard light aj  light aj standard; do
  node "$tools/benchmark.mjs" "$mode" "$stage/timing.json"
done
```

Usa siempre el mismo orden de las oraciones. Numera los 754 casos a partir de 1 y selecciona las posiciones 1–124, 430 y 452 para medir el tiempo. La primera solicitud incluye la lectura del modelo en caché. Calcula la mediana y el percentil 95 con el método del rango más próximo para las 125 mediciones restantes. Alterna el orden de los modos AJ, estándar y ligero en tres rondas y abre un proceso de navegador nuevo para cada modo en cada ronda. Informa por separado de la mediana y la peor ejecución. Las [pruebas de navegador](../../../tests/browser/tree-aj-bert.spec.ts) cubren la instalación, la edición a página completa y la cancelación.

## Empaquetado y reversión {#packaging-and-rollback}

Mantén los cuatro archivos de atribución del directorio de versiones junto con los 13 archivos generados. Registra cualquier sustituto en [recursos offline](../../../scripts/offline-resources.mjs), exclúyelo de [generación de ZIP](../../../scripts/resource-packs.mjs) y ejecuta `npm run offline:manifest`, `npm run resources:catalogue`, `npm run offline:check`, `npm run packs:check` y `npm run resources:check`. Revisa los [créditos de los componentes](../../../content/about-credits.json), la CSP y la [guía de publicación](../../../docs/release-runbook.md) antes de la distribución. El paquete no incluye el checkpoint original, el estado del optimizador, el texto del Penn Treebank ni materiales de evaluación.

Para dejar de usar AJ-BERT localmente, elige otro analizador de constituyentes instalado o las reglas integradas. Funciona en modo offline y conserva los árboles editados y las dependencias instaladas. Vuelve a la selección automática para restaurar el orden habitual. Si reviertes una publicación, deja de ofrecer la versión afectada, conserva intactas las versiones compatibles en caché y restaura juntos los últimos scripts y el catálogo verificados. Si falta el paquete o es incompatible, el editor usa otro método de análisis local sin intentar repararlo por la red.
