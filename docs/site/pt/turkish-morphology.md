---
title: "Radicais e sufixos do turco"
description: "Saiba quais radicais, classes e alternâncias sonoras vêm do TRmorph e do Turkish Morphology Lexicon e como reconstruir o índice local."
---

O Lingfern constrói o índice turco local a partir de dois recursos léxicos.

- [TRmorph em fbceb11](https://github.com/coltekin/TRmorph/tree/fbceb1133fbdc51bd63693d448b7cb75672e2256) por Çağrı Çöltekin fornece classes de raízes, alternanças sonoras excepcionais, classes de verbos, expressões de tempo, pronomes e nomes. [Notificação MIT original](../../../public/licenses/turkish-morphology/TRmorph-LICENSE.txt)
- [Lexicônio morfológico turco em 680cbe5](https://github.com/turkish-nlp-suite/turkish-morph-lexicon/tree/680cbe5b56ba98c875408d8af4214c056b567297) pelo turkish-nlp-suite fornece raízes de substantivos, verbos, adjetivos e pronomes, entradas de advérbios de uma única palavra, compostos possessivos e nomes próprios. [Notificação MIT original](../../../public/licenses/turkish-morphology/TMorph-LICENSE.txt)

O compilador seleciona entradas de uma única palavra a partir de classes léxicas suportadas, normaliza a maiúscula e minúscula usando a grafia turca, preserva os circunflexos e converte as alternâncias de raiz anotadas em flags. Ele combina pares de léxico e categoria idênticos e preserva a origem de cada entrada. O índice de nomes autoriza um stem de nome próprio antes de uma apostrofe. Pode também confirmar um substantivo inteiro listado de forma independente. O Lingfern gera e classifica cadeias de sufixos localmente. Uma entrada de dicionário suporta uma análise léxica e não certifica todos os intermediários ou interpretações gerados.

## Recompilar offline {#rebuilding-offline}

Obtenha os arquivos listados em `scripts/morphology-tr-sources.json` usando seus nomes exatos. Mantenha os originais fora do aplicativo. A partir da raiz do repositório com Node 24,, execute `node scripts/morphology-tr.mjs /path/to/files` para reconstruir ou anexar `--check` para verificar os hashes de origem, tanto as notificações quanto o pacote embarcado. Construções normais utilizam o pacote incorporado. Corpora de avaliação e analisadores externos estão separados do aplicativo.
