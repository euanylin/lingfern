---
title: "Fontes e critérios das leituras complementares"
description: "Localize textos por instituição e consulte o escopo de uso, a classificação temática e os critérios para inclusão nos pacotes de leitura."
---

[Índice de leitura](../../../content/corpus/additional.json) · [Mapa de temas](../../../content/corpus/additional-topics.json) · [Ciclo da água](../../../content/corpus/usgs-water-cycle.json) · [Revisão das fontes dos artigos de revistas](../../../content/corpus/reading-expansion-source-review.json)

## Órgãos de origem {#agency-sources}

Execute `node scripts/additional-corpus.mjs --test` para fazer verificações locais sem coletar dados. Se tiver o arquivo preservado, execute `node scripts/additional-corpus.mjs` na raiz do projeto para reconstruir os registros da NASA, da NOAA e do USGS. Os dados que faltarem da NASA e da NOAA serão obtidos de sites oficiais autorizados. Para reconstruir apenas os registros do USGS, use `node scripts/additional-corpus.mjs --usgs`.

Manter as citações e trechos incompletos dependentes de diagramas fora do banco. Não apresentar trechos ou tarefas geradas como publicações oficiais de agências.

Confira as cópias arquivadas em `raw/` com os [registros de origem](../../../content/corpus/additional/provenance.json) e as condições em `policies/`. Os endereços online podem mudar. Exclua dos trechos os elementos de navegação, as mídias de terceiros e as marcas.

A NASA permite a reutilização para fins informativos ou editoriais com indicação da fonte e sem sugerir o apoio da agência. Respeite a política oficial da NASA e as restrições específicas sobre mídias de terceiros, identificadores e atribuição de conteúdo gerado por IA. Salvo indicação em contrário, a NOAA permite copiar e distribuir suas informações públicas desde que se dê crédito à fonte e não se atribua indevidamente ao governo a autoria ou o endosso. Nenhuma das duas fontes recebe uma nova licença como conteúdo do Lingfern ou sob CC0. A origem governamental não significa que todo o material esteja em domínio público no mundo inteiro. Não se distribuem aqui imagens, gravações, diagramas, vídeos nem marcas de terceiros.

Use a revisão arquivada das fontes para verificar os parágrafos incluídos, as exclusões, os créditos e os hashes. Examine cada exercício com o esquema do corpus e as verificações do gerador. Avalie separadamente a admissão de uma fonte, os níveis dos alunos, a reprodução com os recursos instalados e a verificação da implantação.
