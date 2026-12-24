---
title: "Compilação do AJ-BERT e teste de inferência offline"
description: "Reproduza os arquivos compactados, compare resultados numéricos e teste a análise de constituintes em inglês sem conexão em um dispositivo compatível."
---

Nos dispositivos compatíveis, [seleção automática](../../../public/tree-parser/README.md#aj-bert) utiliza AJ-BERT quando tanto o modelo quanto o UDPipe estão prontos. Para uma comparação isolada, selecione o analisador explicitamente no editor e confirme o motor ativo na árvore gerada.

Os dois núcleos WebAssembly próprios, os nove fragmentos de parâmetros, o vocabulário e a descrição de tensores formam um único modelo. Mantenha os [avisos e licenças do modelo](../../../public/resources/tree-aj-bert-v1/README.md) junto dele. Para marcar classes gramaticais, só é necessário o [pacote UDPipe](../../../public/resources/tree-parser-v1/README.md) separado. [Charniak](../../../public/resources/tree-constituency-v1/README.md) é uma alternativa opcional. O caminho AJ não utiliza Stanza, vetores externos ou um servidor.

## Reproduzir o pacote {#reproduce-the-pack}

Use entradas locais verificadas fora das árvores públicas e de lançamento. Defina `inputs` para um diretório contendo esses dois arquivos. Nenhum passo de build ou teste baixa um checkpoint.

| Arquivo | Fonte | SHA-256 |
| --- | --- | --- |
| `ptb_bert_graph.pth` | [Checkpoint do autor em 2a1f6bc](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) | `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016` |
| `vocab.txt` | [BERT grande sem maiúsculas](https://huggingface.co/google-bert/bert-large-uncased) | `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3` |

O host de referência era macOS arm64 com Python 3.13.14, torch 2.13.0, numpy 2.5.1, tokenizers 0.21.4, Apple clang 21.0.0 (clang-2100.5.3.3), Zig 0.14.1 e Node 24.24.0. Use as dependências JS instaladas no projeto. O exportador verifica os digests de entrada antes de carregar no CPU no modo apenas com pesos do PyTorch. Ele mantém apenas os parâmetros de inferência e o vocabulário de rótulos.

Execute a partir da raiz do repositório. Use um diretório privado `stage` recém-criado. Ponto `python`, `clang` e `zig` nos ferramentas fixas ou passe os caminhos do compilador usando `--cc` e `--zig`.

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

A construção gera 320 frases sintéticas de calibração com semente 1220 em lote de 16. Mantém as camadas 0 até 23 e utiliza momentos de segunda ordem, ordem de ativação descendente, 1.5% amortecimento, blocos de 128 colunas e três refinamentos por escala de linha. Os embeddings e as seis matrizes principais por camada do BERT usam códigos de 3 bits. As tabelas de posição, projeções de tarefas e camadas de gráficos utilizam códigos de 4 bits. Escalas, viés e normalização mantêm ponto flutuante. A busca de escala nativa utiliza a ordem de redução rápida com matemática. A implementação de atenção no navegador desativa a contração e a matemática rápida.

O tamanho esperado do parâmetro concatenado é 148,788,404 bytes e o SHA-256 é `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`. Diferenças no compilador ou numéricas exigem uma avaliação recém-realizada. Não sobrescreva uma versão liberada. Juntos, o [worker](../../../public/tree-parser/aj-bert-v1.js), o [decoder](../../../public/tree-parser/aj-bert-model-v1.js) e o manifest definem a estrutura do modelo, os kernels, o vocabulário e as entradas de POS. Um novo formato exige scripts separadamente versionados, regras de cabeçalho e caminhos para ativos compatíveis.

## Verificações numéricas e validação offline {#numerical-checks-and-offline-acceptance}

O comando acima verifica cálculos no kernel, desempacotamento de bits e atenção, compara o reuso de gráficos com o cálculo completo e testa os dois caminhos SIMD em texto sintético. Use `--kernels` como segundo argumento após o diretório pack para uma verificação rápida do kernel. Para a comparação opcional de floats, utilize uma array privada de registros no formato `id` e `text`. Mantenha todos os inputs de frase e os resultados intermediários no diretório de staging privado.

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

A verificação de float compara os IDs WordPiece e os finais das palavras. Uma diferença nas ações de gráfico entre float e pesos quantizados é contada separadamente. O gráfico completo quantizado, o gráfico cacheado e a execução estrita SIMD devem estar de acordo. Para aceitação do caso 754, passe o array ordenado com `id`, `text` (ou `source`) e opcionalmente `gold` no formato aninhado Penn usado pelo [project scorer](../../../scripts/tree-constituency-evaluation.mjs). O script inicia um servidor de loopback, instala pacotes reais, fecha a página de instalação e executa o parser juntamente com o worker do editor em uma página do Chrome offline. Exibe apenas resultados agregados e resumos. Defina `AJ_BENCH_PYTHON` para um interpretador de Python com psutil para amostrar o maior valor de RSS de um único renderer a cada 25 ms.

Use a mesma ordem de frases para cada comparação. A amostra de tempo utiliza posições baseadas em um 1–124, 430 e 452 na sequência 754. A primeira requisição inclui a leitura do modelo cacheado. Calcule a mediana e o P95 mais próximo no restante 125. Rotacione os modos AJ, padrão e leve em três processos de navegador novos por modo. Relate a mediana e os casos piores separadamente. Instalação, edição em página inteira e cancelamento são abrangidas pelos [testes no navegador](../../../tests/browser/tree-aj-bert.spec.ts).

## Empacotamento e reversão {#packaging-and-rollback}

Mantenha os quatro arquivos de atribuição do diretório de versão ao lado dos arquivos 13 gerados. Registre qualquer substituição no [recursos offline](../../../scripts/offline-resources.mjs), exclua-a do [geração de ZIP](../../../scripts/resource-packs.mjs) e execute `npm run offline:manifest`, `npm run resources:catalogue`, `npm run offline:check`, `npm run packs:check` e `npm run resources:check`. Verifique [créditos do componente](../../../content/about-credits.json), CSP e o [guia de lançamento](../../../docs/release-runbook.md) antes da distribuição. O pacote não inclui o checkpoint original, estado do otimizador, o texto Penn Treebank ou materiais de avaliação.

Para parar de usar o AJ-BERT localmente, escolha outro analisador de constitução instalado ou as regras integradas. Isso funciona offline e mantém as árvores editadas e as dependências instaladas. Retorne à seleção automática para restaurar a ordem usual. Em um rollback de lançamento, pare de oferecer a versão afetada, mantenha as versões cacheadas compatíveis intocadas e restaure os scripts e catálogo da última verificação. Um pacote ausente ou incompatível recorrerá à análise local sem reparo de rede.
