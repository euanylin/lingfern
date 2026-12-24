---
title: "Dados do Open English WordNet no dicionário de inglês"
description: "Acompanhe a organização das definições e dos exemplos da edição de 2025 para pesquisa offline e consulte os requisitos de atribuição da fonte."
---

Fonte: <https://en-word.net/downloads> — `2025-edition`, `english-wordnet-2025-json.zip`.
SHA original do arquivo 256: `7d749f6e2c39e6970e4997839dcf6e42fd281f3c2fae0171d2192bae8cfa4b51`.

Esta é uma adaptação para o Lingfern: as entradas JSON são agrupadas por palavra-chave normalizada e primeiro caractere; os IDs de sentido, definições e os primeiros exemplos em texto simples são mantidos; os exemplos entre aspas são omitidos. As relações léxicas são omitidas. Veja `manifest.json` para os contadores. O texto do dicionário está licenciado CC BY 4.0; leia `LICENSE.md` e o herdeiro `WNDB_License.txt` antes do uso. Atribuição: [Open English WordNet](https://en-word.net/), [Princeton WordNet](https://wordnet.princeton.edu/) e [Lingfern](https://lingfern.com/). Definições simples específicas do curso em `content/dictionary-course.json` são rascunhos de desenvolvimento da Lingfern, autorizados separadamente e não fazem parte do OEWN.

Estes arquivos são servidos a partir da origem Lingfern. `headwords.json` é um índice de sugestões de busca deduplicadas gerado a partir de palavras-chave do OEWN, formas consultáveis e termos dos cursos da Lingfern; ele não contém definições. O pacote de dicionário offline verificado inclui este índice, os buckets de palavras e o arquivo de formas, de modo que a busca e as sugestões funcionam sem um serviço de dicionário em tempo de execução.
