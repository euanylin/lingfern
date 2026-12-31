---
title: "Compilação do AJ-BERT e teste de inferência offline"
description: "Reproduza os arquivos compactados, compare resultados numéricos e teste a análise de constituintes em inglês sem conexão em um dispositivo compatível."
---

Nos dispositivos compatíveis, a [seleção automática](../../../public/tree-parser/README.md#aj-bert) utiliza AJ-BERT quando tanto o modelo quanto o UDPipe estão prontos. Para uma comparação isolada, selecione o analisador explicitamente no editor e confirme o motor ativo na árvore gerada.

Os dois núcleos WebAssembly próprios, os nove fragmentos de parâmetros, o vocabulário e a descrição de tensores formam um único modelo versionado. Mantenha os [avisos e licenças do modelo](../../../public/resources/tree-aj-bert-v1/README.md) junto dele. Para marcar classes gramaticais, só é necessário o [pacote UDPipe](../../../public/resources/tree-parser-v1/README.md) separado. [Charniak](../../../public/resources/tree-constituency-v1/README.md) é uma alternativa opcional. O caminho AJ não utiliza Stanza, vetores externos ou um servidor.

## Reproduzir o pacote {#reproduce-the-pack}

Use entradas locais verificadas fora dos diretórios públicos e dos destinados à publicação. Defina `inputs` para um diretório contendo esses dois arquivos. Nenhum passo de build ou teste baixa um checkpoint.

| Arquivo | Fonte | SHA-256 |
| --- | --- | --- |
| `ptb_bert_graph.pth` | [Checkpoint do autor em 2a1f6bc](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) | `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016` |
| `vocab.txt` | [BERT large uncased](https://huggingface.co/google-bert/bert-large-uncased) | `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3` |

Use a [configuração de ferramentas](../../../scripts/tree-neural/aj-bert/toolchain.json) e as dependências JavaScript instaladas no projeto. O exportador verifica os hashes dos arquivos de entrada e carrega os pesos na CPU com o modo de somente pesos do PyTorch. Mantém apenas os parâmetros de inferência e os rótulos.

Execute os comandos na raiz do repositório e use um novo diretório privado para `stage`. Confira se `python`, `clang` e `zig` apontam para as ferramentas indicadas. Também é possível passar os caminhos dos compiladores com `--cc` e `--zig`.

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

A compilação gera 320 frases sintéticas de calibração com a semente 1220 em lotes de 16. Mantém as camadas de 0 a 23 e usa momentos de segunda ordem, ordem decrescente de ativação, amortecimento de 1,5 % e blocos de 128 colunas. Refina três vezes o fator de escala de cada linha. Os vetores de palavras e as seis matrizes principais de cada camada do BERT usam códigos de 3 bits. As tabelas de posição, as projeções específicas da tarefa e as camadas do grafo usam códigos de 4 bits. Os fatores de escala, os vieses e os parâmetros de normalização permanecem em ponto flutuante. A busca nativa dos fatores de escala mantém a ordem de redução original de fast-math. A implementação do mecanismo de atenção no navegador desativa a contração das operações de ponto flutuante e fast-math.

Os arquivos de parâmetros concatenados devem ocupar 148.788.404 bytes e ter o hash SHA-256 `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`. Se o compilador mudar ou houver diferenças numéricas, repita a avaliação. Não sobrescreva uma versão publicada. O [Web Worker](../../../public/tree-parser/aj-bert-v1.js), o [decodificador](../../../public/tree-parser/aj-bert-model-v1.js) e o manifesto definem a estrutura do modelo, os kernels, o vocabulário e as entradas de classes gramaticais. Um novo formato exige scripts, regras de cabeçalho e caminhos de recursos compatíveis e com versões independentes.

## Verificações numéricas e validação offline {#numerical-checks-and-offline-acceptance}

O último comando do bloco anterior executa `verify.mjs`. O script verifica a aritmética dos núcleos, o desempacotamento de bits e o mecanismo de atenção. Em seguida, compara a reutilização do grafo com o recálculo completo e testa os dois caminhos SIMD com texto sintético. Para uma verificação rápida dos núcleos, passe `--kernels` como segundo argumento, depois do diretório do pacote. Para a comparação opcional em ponto flutuante, salve em `$stage/speed.json` um array JSON privado de registros com `id` e `text`. Mantenha os dados de cada frase e os resultados intermediários no diretório privado de preparação.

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

O script `verify.mjs` verifica os IDs do WordPiece e as posições finais das palavras. `matchingFloatActions` indica o número de exemplos em que o modelo com pesos em ponto flutuante e o modelo com pesos quantizados produzem a mesma sequência completa de ações para construir a árvore. Com pesos quantizados, o recálculo completo do grafo, a reutilização do grafo em cache e a execução em modo SIMD estrito devem produzir árvores idênticas.

Para verificar os 754 exemplos, passe a `benchmark.mjs` um array ordenado de registros com `id` e `text` (ou `source`). A pontuação F1 só é calculada se todos os registros também incluírem `gold` no formato Penn aninhado usado pelo [avaliador do projeto](../../../scripts/tree-constituency-evaluation.mjs). O script inicia um servidor de loopback, instala pacotes reais, fecha a página de instalação e executa o parser juntamente com o worker compilado do editor em uma página do Chrome offline. Exibe apenas resultados agregados e hashes. Defina `AJ_BENCH_PYTHON` para um interpretador de Python com psutil para amostrar o maior valor de RSS de um único renderer a cada 25 ms.

Para medir os tempos, extraia uma amostra separada do conjunto completo de 754 exemplos.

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

Use a mesma ordem de frases em todas as comparações. Numere os 754 casos a partir de 1 e selecione as posições 1–124, 430 e 452 para medir os tempos. A primeira solicitação inclui a leitura do modelo em cache. Calcule a mediana e o percentil 95 pelo método do posto mais próximo nas 125 medições restantes. Alterne a ordem dos modos AJ, padrão e leve ao longo de três rodadas, iniciando um novo processo do navegador para cada modo em cada rodada. Informe a mediana e a pior execução separadamente. Os [testes no navegador](../../../tests/browser/tree-aj-bert.spec.ts) cobrem a instalação, a edição em página inteira e o cancelamento.

## Empacotamento e reversão {#packaging-and-rollback}

Mantenha os quatro arquivos de atribuição do diretório de versão ao lado dos 13 arquivos gerados. Registre cada versão substituta nos [recursos offline](../../../scripts/offline-resources.mjs), exclua-a da [geração de ZIP](../../../scripts/resource-packs.mjs) e execute `npm run offline:manifest`, `npm run resources:catalogue`, `npm run offline:check`, `npm run packs:check` e `npm run resources:check`. Verifique [créditos do componente](../../../content/about-credits.json), CSP e o [guia de lançamento](../../../docs/release-runbook.md) antes da distribuição. O pacote não inclui o checkpoint original, estado do otimizador, o texto Penn Treebank ou materiais de avaliação.

Para parar de usar o AJ-BERT localmente, escolha outro analisador de constituintes instalado ou as regras integradas. Isso funciona offline e mantém as árvores editadas e as dependências instaladas. Retorne à seleção automática para restaurar a ordem usual. Em um rollback de lançamento, pare de oferecer a versão afetada, mantenha as versões cacheadas compatíveis intocadas e restaure em conjunto os últimos scripts e o catálogo verificados. Se o pacote estiver ausente ou for incompatível, o editor usará outra forma de análise local sem tentar repará-lo pela rede.
