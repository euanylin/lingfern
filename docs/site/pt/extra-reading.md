---
title: "Fontes e critérios das leituras complementares"
description: "Localize textos por instituição e consulte o escopo de uso, a classificação temática e os critérios para inclusão nos pacotes de leitura."
---

[Índice de leitura](../../../content/corpus/additional.json) · [Mapa de temas](../../../content/corpus/additional-topics.json) · [Ciclo da água](../../../content/corpus/usgs-water-cycle.json) · [Revisão de jornal](../../../content/corpus/reading-expansion-source-review.json)

## Órgãos de origem {#agency-sources}

Execute `node scripts/additional-corpus.mjs --test` para verificações locais sem coleta. Com o arquivo arquivado disponível, `node scripts/additional-corpus.mjs` reconstrói os registros da NASA, NOAA e USGS a partir da raiz do projeto. Inputs ausentes da NASA e NOAA são obtidos a partir de sites oficiais aprovados. Para uso exclusivo da USGS, use `node scripts/additional-corpus.mjs --usgs`.

Manter as citações e trechos incompletos dependentes de diagramas fora do banco. Não apresentar extratos ou tarefas geradas como publicações oficiais de agências.

Verifique as cópias arquivadas em `raw/` contra [provenance](../../../content/corpus/additional/provenance.json) e os termos em `policies/`. Os URLs ativos podem mudar. Exclua navegação, mídia de terceiros e marcações dos extratos.

A NASA permite o uso factual/editorial com reconhecimento e sem implicações de endosso; mantenha a política oficial da NASA e suas restrições separadas para mídias terceirizadas, identificadores e atribuição de saídas de IA. A NOAA permite a cópia e distribuição de sua informação pública, a menos que seja indicado o contrário, exigindo crédito e proibindo qualquer atribuição ou endosso governamental enganoso. Nenhum dos fontes é relicenseado como conteúdo Lingfern, CC0 ou uma afirmação global de domínio público do governo. Nas imagens, gravações, esquemas, vídeos ou marcas de terceiros não são distribuídas aqui.

Use a revisão do conteúdo original para verificar os parágrafos incluídos, exclusões, créditos e hashes. Utilize o esquema de corpus e as verificações do gerador para examinar instâncias de prática. Interprete a aceitação do conteúdo original separadamente dos níveis dos aprendizes, do playback instalado e da verificação de implantação.
