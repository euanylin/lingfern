---
title: "Seleção e verificação dos corpora de leitura e escuta"
description: "Rastreie textos e gravações até as fontes e examine os critérios de inclusão e as evidências usadas para gerar exercícios no dispositivo."
---

[Decisões de preparação](../../../content/corpus/runtime-audit.json) · [Objetivos de ensino](../../../docs/teaching-coverage-matrix.md) · [Pacotes instaláveis](../../../public/resources/catalogue.json)

Conte separadamente os artigos, trechos, gravações, objetivos e arquivos ZIP. No catálogo, `sources.packs` lista os pacotes temáticos de leitura e compreensão oral, `offline.groups` descreve os arquivos de cada recurso offline e `downloads.packs` indica os recursos disponíveis em ZIP. Consulte [Instalar um arquivo ZIP](../../../community-content.md#installing-a-zip) para ver os caminhos de instalação e saber como retomar um lote.

## Escopo da revisão {#review-scope}

As decisões sobre direitos tomadas na coleta continuam válidas para materiais que não mudaram. Verifique fontes, edições e condições de uso novas ou alteradas, além de evidências contraditórias. Mantenha o material em espera enquanto houver dúvidas sobre os direitos ou o contexto. Registre quem fez a revisão, o escopo, os hashes e as exclusões. A IA pode auxiliar na revisão. Ouvir as gravações é opcional. A correspondência entre o texto e a transcrição automática (ASR) não basta para confirmar que a gravação corresponde à fonte ou serve para o ensino. No caso de voz sintética para iniciantes, confira separadamente os direitos sobre o áudio gerado, identifique-o como sintético e registre sua procedência.

Para a coleta em lote, use um ambiente de execução do Colab CLI sob seu controle. Use apenas dados e códigos públicos expressamente autorizados. Não monte o Drive nem forneça credenciais ou dados privados. Escolha o equipamento com base na taxa de processamento medida e no custo. Baixe e confira os resultados antes de liberar o ambiente. Em cada lote, o número de novos trechos aptos de outras fontes deve superar o de trechos aptos da Wikiquote. As citações diárias vêm somente da Wikiquote em inglês. Mantenha a exclusão de trechos bíblicos e de conteúdos de forte teor religioso.

## Recuperação e rastreabilidade das fontes {#recovery-and-provenance}

Ao transferir o espaço de trabalho, faça uma cópia de segurança separada de `private/corpus/spoken/`. Guarde juntos o índice para retomada, as gravações, o HTML original e os créditos. [Relatório de coleta](../../../content/corpus/spoken-report.json)

Execute uma única instância do [programa de processamento](../../../scripts/spoken-process.mjs) por vez. Em caso de interrupção, retome a tarefa a partir do último ponto de controle. [Teste de recuperação](../../../tests/spoken-process-batch.test.mjs)

## Referências das fontes {#source-references}

- <https://commons.wikimedia.org/wiki/Category:Spoken_English_Wikipedia>
- <https://www.mediawiki.org/wiki/API:Categorymembers>
- <https://www.mediawiki.org/wiki/API:Imageinfo>
- <https://api.wikimedia.org/core/v1/wikipedia/en/revision/82457296/html> (resposta completa e verificada)
- <https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use>

Mantenha a licença de cada gravação. Confira os direitos e a atribuição do texto separadamente dos direitos sobre o áudio. O conteúdo sob CC BY-SA continua sujeito à cláusula de compartilhamento pela mesma licença. A licença geral do projeto não substitui essas condições.

## Diagnóstico e atualização opcionais {#optional-diagnostics-and-refresh}

Para verificar uma amostra, execute `HF_HUB_OFFLINE=1 "$HOME/.local/share/uv/tools/mlx-whisper/bin/python" scripts/spoken-audit.py 1000` com a ferramenta de transcrição do mlx-audio-notes já instalada e o modelo em cache. Compare o número de pares disponíveis com o número de pares efetivamente verificados no [relatório de auditoria](../../../content/corpus/spoken-audit-report.json). Python e os pesos do modelo só são necessários no ambiente de preparação.

Confira as coletas em andamento e atualize apenas os metadados solicitados. Preserve os arquivos originais, as revisões e as exclusões. As gravações já existentes sob CC BY e CC BY-SA mantêm as condições de atribuição e, quando aplicável, de compartilhamento pela mesma licença. A atualização do catálogo não deve reincluir gravações rejeitadas.

Para a preparação na nuvem, consulte os procedimentos de [leitura e Wikiquote](../../../scripts/wikiquote-colab-cli.md) e de [compreensão oral](../../../scripts/listening-colab.md). Para os pacotes locais, consulte [Pacotes temáticos](../../../community-content.md). As verificações anteriores à publicação estão no [guia de publicação](../../../docs/release-runbook.md).
