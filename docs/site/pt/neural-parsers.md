---
title: "Reconstrução dos pacotes de analisadores neurais"
description: "Compare as dependências do Stanza e do Hol-CCG, identifique os arquivos de entrada e verifique se os pacotes do navegador podem ser reproduzidos."
---

O [editor de árvores](../../../docs/structure-tree.md#选择英语离线分析器) escolhe entre os analisadores de inglês instalados de acordo com o tipo de árvore. Os dois pacotes Stanza têm funções distintas. Ambos exigem UDPipe, assim como o AJ-BERT. O Hol-CCG usa um tokenizador próprio. Os [dicionários morfológicos locais](../../../docs/tree-analyzers.md) são distribuídos separadamente dos modelos sintáticos.

Em dispositivos compatíveis, a seleção automática prefere um parser [AJ-BERT](../../../scripts/tree-neural/aj-bert/README.md) totalmente instalado para árvores de constituintes em inglês. O modelo com 24 camadas utiliza kernels em WebAssembly, nove fragmentos empacotados e uma instalação separada do UDPipe. Os passos ONNX abaixo abrangem os outros modelos.

## Entradas para reproduzir a compilação exata {#inputs-for-an-exact-rebuild}

- O Hol-CCG usa o [código-fonte de referência](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26), o [checkpoint do RoBERTa-base](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4) e as regras do banco de árvores do modelo original.
- Para a análise de constituintes, o Stanza usa os [arquivos do modelo de inglês especificado](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models). O diretório local `en` do modelo deve conter `constituency/ptb3-revised_charlm.pt`, `pretrain/conll17.pt`, `forward_charlm/1billion.pt` e `backward_charlm/1billion.pt`.
- Para a análise de dependências, o Stanza usa uma [revisão distinta do modelo de inglês](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models). Coloque `pos/ewt_nocharlm.pt`, `depparse/ewt_nocharlm.pt` e `pretrain/conll17.pt` em outro diretório `en`. [O exportador](../../../scripts/tree-neural/export_dependency.py) verifica os hashes SHA-256 dos três arquivos antes de carregá-los.
- Coloque as dependências Python do Stanza e do Hol-CCG em ambientes locais separados. Utilize apenas os checkpoints verificados e fixos ao carregar os arquivos de modelo nativos.
- Os dois pacotes Stanza usam vetores de palavras do CoNLL 2017. Confira [as condições de uso dos vetores](../../../public/resources/tree-dependency-v1/README.md#word-vectors-and-noncommercial-use) separadamente da declaração Apache-2.0 no repositório do modelo. Antes de publicar, verifique se o uso e a distribuição previstos respeitam a licença [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).
- O navegador utiliza a versão especificada do ONNX Runtime Web para CPU com suporte WASM e os tokenizadores da Hugging Face. Os módulos integrados são `dist/ort.wasm.bundle.min.mjs` e `dist/tokenizers.min.mjs`, com as referências aos source-map removidas. Use o arquivo `dist/ort-wasm-simd-threaded.wasm` original da mesma compilação do ONNX Runtime no npm. Ao criar os pacotes, o Node executa `scripts/portable-wasm.mjs` para verificar o hash do arquivo e substituir os caminhos de compilação nas mensagens de diagnóstico por caminhos relativos de mesmo comprimento. O código executável e os pesos do modelo permanecem intactos.

## Preparação e verificação {#stage-and-verify}

Crie os ambientes Python separados com suas respectivas restrições.

```sh
# Hol-CCG
python -m pip install -r scripts/tree-neural/requirements/hol-ccg.txt
# Stanza constituency
python -m pip install -r scripts/tree-neural/requirements/stanza-constituency.txt
# Stanza dependency
python -m pip install -r scripts/tree-neural/requirements/stanza-dependency.txt
```

Use arquivos WASM, bundle e tokenizer correspondentes dos pacotes do navegador fixados.

```sh
packages=$(mktemp -d)
xargs npm pack --pack-destination "$packages" < scripts/tree-neural/requirements/browser.txt
printf '%s\n' "$packages"
```

Execute cada exportador em seu próprio ambiente Python. Na raiz do repositório, indique nos exemplos os arquivos locais verificados e novos diretórios de exportação e preparação fora do aplicativo. `$ort_wasm` é o arquivo WASM original do ONNX Runtime. Para o Hol-CCG, `$checkpoint` também deve conter os arquivos do tokenizador.

Ative o ambiente virtual do Hol-CCG. Defina `PYTHONPATH` com o caminho absoluto do diretório que contém o pacote `holccg` na cópia local da revisão indicada. O mesmo interpretador Python verifica a importação e a localização do pacote antes de exportar.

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

O Worker de análise de dependências do inglês usa o resultado original do UDPipe para delimitar palavras, identificar lemas e fornecer uma análise alternativa em caso de falha. As duas sessões ONNX compartilham uma tabela de vetores quantizados por linha. O Worker expande apenas as linhas necessárias para a frase, converte os índices XPOS do etiquetador para o vocabulário do analisador e decodifica uma árvore geradora de peso máximo com uma única raiz. Consulte o [aviso do pacote](../../../public/resources/tree-dependency-v1/README.md) e os [testes do decodificador](../../../tests/tree-dependency-decoder.test.mjs). Mantenha juntos o grafo, os metadados, os blocos de vetores e o ambiente de execução. Para reverter a alteração localmente, remova apenas o pacote Stanza de dependências em Conteúdo offline. O pacote independente do UDPipe continua funcionando.

Ao integrar um pacote verificado, preserve o README com os créditos e as licenças. Gere novamente o manifesto offline e o catálogo de recursos de execução com `npm run offline:manifest` e `npm run resources:catalogue`. Repita os testes com frases sem pré-processamento e no editor offline. Os downloads do Stanza e do Hol-CCG na Biblioteca são verificados individualmente. Consulte os [pacotes de recursos](../../../community-content.md#reference-resources) e os [testes de regressão das nove visualizações](../../../tests/tree-nine-form-audit.test.ts).
