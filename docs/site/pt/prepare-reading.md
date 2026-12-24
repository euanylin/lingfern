---
title: "Textos de leitura e trechos do Wikiquote com a CLI do Colab"
description: "Processe as passagens e as citações separadamente, delimite a amostra de dados públicos e confira o registro das fontes antes de integrar os resultados."
---

Siga as [restrições do corpus](../../../content/corpus/README.md#review-scope) quanto à privacidade, hardware, amostragem e aceitação. O [conteúdo da comunidade](../../../community-content.md) detém o empacotamento local. Mantenha os manifestos de aquisição de Wikiquote, hashes de origem e decisões de exclusão sob `private/wikiquote/`.

## Definir o escopo do processamento de dados públicos {#prepare-a-scoped-public-workload}

1. Escolha registros do [fonte de registros](../../../content/corpus/README.md#recovery-and-provenance) após verificar direitos e reservas. Mantenha PG4710 reservado. Carregue apenas entradas públicas explicitamente permitidas.
2. Verifique as entradas e saídas do motor. O Wikiquote utiliza o bundle e os scripts run abaixo, listas de permissões para edições e trabalhos, e verificadores de correspondência exata. Use `reading-expansion-colab.py`, `reading-expansion-additional-colab.py` e `reading-expansion-scope-colab.py` para leituras não-Wikiquote, onde as listas de permissões forem compatíveis.
3. Crie o bundle público do Wikiquote e execute seu analisador local de caminho/manifesto de verificação:

```sh
python3 scripts/wikiquote-colab-bundle.py
python3 scripts/wikiquote-colab-run.py --self-test
```

Compare os hashes do bundle e do manifesto com os pin's do driver. Mantenha a verificação local autônoma do cloud.

## Executar no ambiente dedicado à tarefa {#execute-on-a-task-owned-runtime}

Use o CLI configurado no Colab e o arquivo de estado privado `private/colab-cli/sessions.json`. Verifique a ajuda do CLI instalado e confirme a propriedade e o estado antes de definir `LINGFERN_COLAB_SESSION` para o identificador de sessão da tarefa. Mantenha as credenciais privadas e deixe o Drive desmontado.

```sh
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" upload -s "$LINGFERN_COLAB_SESSION" private/wikiquote/colab/public-corpus-bundle.zip /content/public-corpus-bundle.zip
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" exec -s "$LINGFERN_COLAB_SESSION" -f scripts/wikiquote-colab-run.py --timeout 1800
```

Execute a integridade completa do código, verificação de exclusão e preparação, bem como a análise de conteúdo religioso e material no ambiente em nuvem real. Preserve as fronteiras originais, as raízes de citação e trabalho, a evidência exata de licença/edição e todos os resultados admitidos, mantidos ou excluídos de cada candidato. Revise os resultados semânticos/fontes separadamente; os candidatos estruturais não são aceitos como citações.

Para um falha no transfer, mantenha as partes verificadas e o comprovante do tentativa falhada. Utilize os auxiliares de transfer limitados para entradas e saídas públicas grandes. Mantenha os checks de integridade e caminho, conserve a saída gerada pela nuvem e permita que o processamento ativo termine antes de alterar o hardware.

## Recuperar e integrar os resultados e liberar o ambiente {#retrieve-integrate-and-release}

Recupere o arquivo, o manifesto por arquivo, hashes de código, logs de exclusão e proveniência, e evidências de execução, dispositivo e tempo via CLI. Verifique cada parte, o arquivo reconstruído, cada membro e qualquer checksum de entrada oficial. Confirme a conservação de entrada/saída e mantenha os originais falhados e suspensos.

Use saídas verificadas e com suporte a permissões no pipeline existente de tópico e recurso. Verifique a execução na nuvem, em seguida, execute os checks apropriados de origem, pacote, gerador, pontuação, instalado/offline e recuperação. Preserve o limite de cap no nível de sessão no gerador comum.

Após os outputs necessários serem recuperados/verificados e o runtime proprietário estiver inativo, libere apenas esse runtime:

```sh
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" stop -s "$LINGFERN_COLAB_SESSION"
```

Registre a execução real, a recuperação e a liberação no momento de uso em um diário privado datado. Aplicar direitos separados e aceitação de produto antes de qualquer publicação autorizada.
