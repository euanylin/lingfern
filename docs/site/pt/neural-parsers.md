---
title: "Reconstrução dos pacotes de analisadores neurais"
description: "Compare as dependências do Stanza e do Hol-CCG, identifique os arquivos de entrada e verifique se os pacotes do navegador podem ser reproduzidos."
---

O [editor](../../../docs/structure-tree.md#选择英语离线分析器) seleciona os analisadores ingleses instalados por tipo de árvore. Os dois pacotes Stanza desempenham tarefas diferentes. Ambos exigem o pacote UDPipe, que também é necessário para o AJ-BERT. O Hol-CCG utiliza o seu próprio tokenizador. Os [dicionários morfológicos locais](../../../docs/tree-analyzers.md) são fornecidos separadamente desses modelos sintáticos.

Em dispositivos compatíveis, a seleção automática prefere um parser [AJ-BERT](../../../scripts/tree-neural/aj-bert/README.md) totalmente instalado para árvores de constitução em inglês. O modelo com 24 camadas utiliza kernels em WebAssembly, nove fragmentos compactados e uma instalação separada do UDPipe. Os passos ONNX abaixo abrangem os outros modelos.

## Entradas para reproduzir a compilação exata {#inputs-for-an-exact-rebuild}

- O Hol-CCG utiliza a [revisão de origem 0213ca8](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26) e o [ponto de verificação RoBERTa-base em 5d8a7ea](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4). As regras do banco de árvores do modelo de origem são utilizadas.
- O constituency do Stanza utiliza os arquivos de modelo em inglês [pinned](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models). O diretório de checkpoint é o diretório local `en` contendo o modelo `constituency/ptb3-revised_charlm.pt`, `pretrain/conll17.pt`, e ambos `forward_charlm/1billion.pt` e `backward_charlm/1billion.pt`.
- O Stanza dependency utiliza uma [revisão separada do modelo em inglês](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models). Coloque `pos/ewt_nocharlm.pt`, `depparse/ewt_nocharlm.pt` e `pretrain/conll17.pt` em um diretório separado chamado `en`. [O exportador](../../../scripts/tree-neural/export_dependency.py) verifica o SHA-256 de todos os três arquivos antes de carregá-los.
- Coloque as dependências do Stanza e Hol-CCG em ambientes locais separados. Utilize apenas os checkpoints verificados e fixos ao carregar os arquivos de modelo nativos.
- Revise os [termos de vetor CoNLL 2017](../../../public/resources/tree-dependency-v1/README.md#word-vectors-and-noncommercial-use) independentemente da declaração do Apache-2.0 do repositório do modelo. Ambos os pacotes Stanza utilizam esses embeddings. Verifique o uso pretendido e a distribuição em relação a [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) antes de qualquer lançamento.
- O navegador utiliza a versão pinada do ONNX Runtime Web para CPU com suporte WASM e os tokenizadores da Hugging Face. Os módulos vendidos são `dist/ort.wasm.bundle.min.mjs` e `dist/tokenizers.min.mjs`, com as referências aos source-map removidas. Use o arquivo `dist/ort-wasm-simd-threaded.wasm` original da mesma compilação do ONNX Runtime no npm. Ao criar os pacotes, o Node executa `scripts/portable-wasm.mjs` para verificar o hash do arquivo e substituir os caminhos de compilação nas mensagens de diagnóstico por caminhos relativos de mesmo comprimento. O código executável e os pesos do modelo permanecem intactos.

## Preparação e verificação {#stage-and-verify}

Crie os ambientes Python separados com suas respectivas restrições.

```sh
# Hol-CCG
python -m pip install 'torch==2.13.0' 'transformers==5.14.1' 'onnx==1.23.2' 'numpy==2.5.5'
# Stanza constituency
python -m pip install 'stanza==1.15.1' 'torch==2.15.0' 'onnx==1.23.2' 'numpy==2.5.5'
# Stanza dependency (Python 3.13)
python -m pip install 'stanza==1.15.1' 'torch==2.15.0' 'onnx==1.23.0' 'numpy==2.5.5'
```

Use arquivos WASM, bundle e tokenizer correspondentes dos pacotes do navegador fixados.

```sh
npm pack onnxruntime-web@1.31.1 @huggingface/tokenizers@0.2.0
```

Execute cada exportador em seu próprio ambiente Python. A partir da raiz do repositório, direcione os exemplos para entradas locais verificadas e para diretórios de exportação e staging frescos, localizados fora da aplicação. `$ort_wasm` é o arquivo original ONNX Runtime WASM. Para Hol-CCG, `$checkpoint` deve conter também os arquivos do tokenizer.

```sh
python scripts/tree-neural/export_hol_ccg.py "$checkpoint" "$exported"
python scripts/tree-neural/package_models.py hol-ccg "$exported" "$ort_wasm" "$staged" --checkpoint "$checkpoint"

python scripts/tree-neural/export_stanza.py "$stanza_en" "$stanza_exported"
python scripts/tree-neural/package_models.py stanza "$stanza_exported" "$ort_wasm" "$stanza_staged"

python scripts/tree-neural/export_dependency.py "$dependency_en" "$dependency_exported"
python scripts/tree-neural/package_models.py dependency "$dependency_exported" "$ort_wasm" "$dependency_staged"
```

O Worker de dependência em inglês utiliza a saída original do UDPipe para limites de palavras, lemmas e fallback. Duas sessões ONNX compartilham uma tabela de vetores quantizados por linhas. O Worker expande apenas as linhas correspondentes a esta frase, mapeia os índices XPOS do tagger para o vocabulário do parser e decodifica uma árvore de spanning máxima com única raiz. Veja o [aviso de pacote](../../../public/resources/tree-dependency-v1/README.md) e [verificações do decodificador](../../../tests/tree-dependency-decoder.test.mjs). Mantenha o gráfico, metadados, blocos de vetores e tempo de execução juntos. Para reverter localmente, remova apenas o pacote de dependência Stanza no conteúdo offline. O pacote UDPipe independente continua funcionando.

Ao integrar um pacote verificado, preserve seu atribuição no README e as licenças. Regenere o manifesto offline e o catálogo de execução com `npm run offline:manifest` e `npm run resources:catalogue`, em seguida, execute novamente as verificações de raw-sentence e editor offline. Stanza e Hol-CCG utilizam downloads individuais de bibliotecas verificadas. Veja os [pacotes de recursos](../../../community-content.md#reference-resources) e os [testes de regressão das nove visualizações](../../../tests/tree-nine-form-audit.test.ts).
