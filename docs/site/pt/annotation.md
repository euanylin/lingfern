---
title: "Segmentação e anotação linguística do corpus local"
description: "Identifique os modelos e revise no contexto os limites de frases, as classes gramaticais e as dependências antes de integrar os trechos selecionados."
---

Confira no contexto os limites das frases, as classes gramaticais e as dependências. Uma etiqueta isolada não basta para avaliar se uma resposta incorreta serve como distrator nem para definir o nível do estudante.

A [página do modelo](https://github.com/explosion/spacy-models/releases/tag/en_core_web_sm-3.8.0) indica nos [metadados de compatibilidade](https://raw.githubusercontent.com/explosion/spacy-models/master/meta/en_core_web_sm-3.8.0.json) quais versões do spaCy são aceitas. Guarde junto a este arquivo os avisos separados da biblioteca, do modelo e das fontes dos dados de treinamento.

Use um ambiente isolado com a versão especificada do spaCy e o arquivo wheel oficial do modelo. A lista dos pacotes instalados está em private/corpus/spoken/nlp-environment.txt. Execute o comando na raiz do projeto.

```sh
private/nlp-env/bin/python scripts/annotate-corpus.py private/corpus/spoken/processed.json private/corpus/spoken/nlp-annotations.jsonl --self-check
```

Escolha um novo caminho de saída. Mantenha o modelo e os arquivos auxiliares privados. Preserve sem alterações o texto normalizado exibido que serviu para calcular as posições dos caracteres.

## Integração final dos trechos {#final-passage-integration}

Ao alterar o texto, anote de novo cada trecho em sua forma final. Confira as posições, os direitos de uso das fontes e a finalidade editorial antes de incorporar os metadados. Preserve os identificadores e os créditos das gravações, bem como as restrições de uso por motivos de qualidade. [Testes de intervalos](../../../tests/reading-annotations.test.ts)
