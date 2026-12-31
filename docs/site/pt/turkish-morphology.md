---
title: "Radicais e sufixos do turco"
description: "Saiba quais radicais, classes e alternâncias sonoras vêm do TRmorph e do Turkish Morphology Lexicon e como reconstruir o índice local."
---

O Lingfern cria o índice local do turco com dois recursos lexicais.

- O [TRmorph](https://github.com/coltekin/TRmorph/tree/fbceb1133fbdc51bd63693d448b7cb75672e2256) de Çağrı Çöltekin fornece classes de radicais e verbos, alternâncias sonoras excepcionais, expressões de tempo, pronomes e nomes. [Aviso original da licença MIT](../../../public/licenses/turkish-morphology/TRmorph-LICENSE.txt)
- O [Turkish Morphology Lexicon](https://github.com/turkish-nlp-suite/turkish-morph-lexicon/tree/680cbe5b56ba98c875408d8af4214c056b567297) de turkish-nlp-suite fornece raízes de substantivos, verbos, adjetivos e pronomes, advérbios de uma palavra, compostos possessivos e nomes próprios. [Aviso original da licença MIT](../../../public/licenses/turkish-morphology/TMorph-LICENSE.txt)

O compilador seleciona entradas de uma palavra nas categorias aceitas, uniformiza maiúsculas e minúsculas conforme a ortografia turca, preserva os circunflexos e sinaliza as alternâncias de radical anotadas. Reúne pares idênticos de lema e categoria e mantém sua origem. O índice de nomes próprios reconhece o radical antes do apóstrofo e pode confirmar um substantivo completo registrado à parte. O Lingfern gera e ordena as sequências de sufixos no dispositivo. Uma entrada lexical sustenta uma análise sem garantir todas as formas intermediárias ou interpretações geradas.

## Recompilar offline {#rebuilding-offline}

Guarde os originais fora do aplicativo com os nomes indicados em `scripts/morphology-tr-sources.json`. Na raiz do repositório, execute `node scripts/morphology-tr.mjs /path/to/files` no ambiente Node.js do projeto para recriar o pacote. Acrescente `--check` para verificar os hashes das fontes, os dois avisos e o pacote distribuído. A compilação normal usa o pacote incluído. Os corpora de avaliação e os analisadores externos ficam separados do aplicativo.
