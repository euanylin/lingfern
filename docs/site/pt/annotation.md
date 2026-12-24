---
title: "Segmentação e anotação linguística do corpus local"
description: "Identifique os modelos e revise no contexto os limites de frases, as classes gramaticais e as dependências antes de integrar os trechos selecionados."
---

Revise os limites de oração, a classe gramatical (POS) e as dependências no contexto. Um rótulo isolado não pode estabelecer um distrator válido ou um nível de aprendizagem.

O [modelo de lançamento](https://github.com/explosion/spacy-models/releases/tag/en_core_web_sm-3.8.0) especifica a versão exigida do spaCy em seus [metadados de compatibilidade](https://raw.githubusercontent.com/explosion/spacy-models/master/meta/en_core_web_sm-3.8.0.json). Mantenha as notificações separadas sobre a biblioteca, o modelo e a fonte de treinamento ao lado deste arquivo.

Reproduza em um ambiente isolado e com a versão pinada do spaCy mais o wheel do modelo oficial. A lista de pacotes instalados está em private/corpus/spoken/nlp-environment.txt. Execute a partir da raiz do projeto.

```sh
private/nlp-env/bin/python scripts/annotate-corpus.py private/corpus/spoken/processed.json private/corpus/spoken/nlp-annotations.jsonl --self-check
```

Use um novo caminho de saída. Mantenha o modelo e os arquivos de apoio privados. Preserve o texto exibido normalizado exatamente como foi usado para calcular os deslocamentos.

## Integração final dos trechos {#final-passage-integration}

Reanote cada trecho final após as alterações no texto. Verifique os deslocamentos, os direitos de origem e o uso editorial antes de aceitar os metadados. Preserve a identidade de gravação, a atribuição e os holds de qualidade. [Testes de intervalo](../../../tests/reading-annotations.test.ts)
