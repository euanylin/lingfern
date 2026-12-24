---
title: "Seleção e verificação dos corpora de leitura e escuta"
description: "Rastreie textos e gravações até as fontes e examine os critérios de inclusão e as evidências usadas para gerar exercícios no dispositivo."
---

[Decisões de preparação](../../../content/corpus/runtime-audit.json) · [Objetivos de ensino](../../../docs/teaching-coverage-matrix.md) · [Pacotes instaláveis](../../../public/resources/catalogue.json)

Conte artigos, excertos, gravações, metas e arquivos ZIP separadamente. No catálogo, `sources.packs` lista pacotes de temas para leitura e escuta. `offline.groups` descreve os arquivos em cada recurso offline, e `downloads.packs` lista quais desses recursos possuem um ZIP. Para os caminhos de instalação e como continuar um lote, veja [Instalando um ZIP](../../../community-content.md#installing-a-zip).

## Escopo da revisão {#review-scope}

Decisões sobre direitos no momento da coleta referem-se a materiais inalterados. Fontes, edições, termos novos ou modificados e evidências conflitantes precisam de revisão. Direitos não resolvidos ou contexto permanecem em espera. Registre o revisor, o escopo, hashes e exclusões. A revisão assistida por IA é aceita. A audição é opcional. O acordo de reconhecimento de fala (ASR) sozinho não estabelece alinhamento de fonte nem adequação pedagógica. Para fala iniciante, gravações sintéticas exigem direitos de saída separados, rótulos e proveniência.

A aquisição em lote utiliza um runtime de CLI do Colab proprietário com dados e código públicos explicitamente permitidos. Não há montagem de Drive, credenciais ou entradas privadas. A escolha do hardware depende da taxa de throughput medida e do custo. Recupere e verifique os resultados antes de liberar esse runtime. Novos trechos elegíveis não-Wikiquote devem superar em número os trechos elegíveis de Wikiquote no lote de aquisição. O English Wikiquote é a única fonte diária de cotações. Mantenha as exclusões para a Bíblia e materiais fortemente religiosos.

## Recuperação e rastreabilidade das fontes {#recovery-and-provenance}

Faça uma cópia de segurança de `private/corpus/spoken/` separadamente ao mover o workspace. Mantenha o índice recuperável, gravações, HTML bruto e créditos juntos. [Relatório de aquisição](../../../content/corpus/spoken-report.json)

Execute um [processador](../../../scripts/spoken-process.mjs) de cada vez. Recupere o trabalho interrompido a partir de seus checkpoints. [Testes de recuperação](../../../tests/spoken-process-batch.test.mjs)

## Referências das fontes {#source-references}

- <https://commons.wikimedia.org/wiki/Category:Spoken_English_Wikipedia>
- <https://www.mediawiki.org/wiki/API:Categorymembers>
- <https://www.mediawiki.org/wiki/API:Imageinfo>
- <https://api.wikimedia.org/core/v1/wikipedia/en/revision/82457296/html> (resposta completa e verificada)
- <https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use>

Manter as licenças individuais de gravação inalteradas. Os direitos sobre o texto e a atribuição são separados dos direitos sobre o áudio; o conteúdo sob licença CC BY-SA mantém suas condições de share-alike. Uma licença de projeto geral não deve substituir esses termos.

## Diagnóstico e atualização opcionais {#optional-diagnostics-and-refresh}

Para um diagnóstico escopo, execute `HF_HUB_OFFLINE=1 "$HOME/.local/share/uv/tools/mlx-whisper/bin/python" scripts/spoken-audit.py 1000` com o transcritor mlx-audio-notes instalado e o modelo cacheado. Compare os pares disponíveis com o total auditado real no relatório de auditoria [audit report](../../../content/corpus/spoken-audit-report.json). Python e os pesos do modelo pertencem ao ambiente de preparação.

Atualize apenas os metadados para um escopo solicitado após verificar os coletores ativos. Preserve os bytes originais, as revisões e as exclusões. Gravações anteriores com CC BY/CC BY-SA mantêm suas próprias condições de atribuição e compartilhamento. Os metadados do diretório atualizados não podem incluir gravações rejeitadas.

Use o fluxo [leitura e Wikiquote](../../../scripts/wikiquote-colab-cli.md) e o fluxo [escuta](../../../scripts/listening-colab.md) para preparação na nuvem. Veja o [empacotamento de tópicos](../../../community-content.md) para pacotes locais e o [guia de lançamento](../../../docs/release-runbook.md) para verificações de publicação.
