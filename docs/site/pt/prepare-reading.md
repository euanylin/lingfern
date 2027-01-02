---
title: "Textos de leitura e trechos do Wikiquote com a CLI do Colab"
description: "Processe as passagens e as citações separadamente, delimite a amostra de dados públicos e confira o registro das fontes antes de integrar os resultados."
---

Siga as [restrições do corpus](../../../content/corpus/README.md#review-scope) quanto à privacidade, ao hardware, à amostragem e à aceitação. Para criar os pacotes locais, consulte o [guia de conteúdo da comunidade](../../../community-content.md). Mantenha os manifestos de aquisição do Wikiquote, os hashes das fontes e as decisões de exclusão em `private/wikiquote/`.

## Definir o escopo do processamento de dados públicos {#prepare-a-scoped-public-workload}

1. Verifique os direitos e bloqueios antes de selecionar obras nos [registros das fontes](../../../content/corpus/README.md#recovery-and-provenance). Mantenha o bloqueio de PG4710. Envie apenas dados públicos que constem expressamente na lista de entradas autorizadas.
2. Confira as entradas e saídas do script de controle. Para o Wikiquote, use os scripts de criação de pacote e execução abaixo, as listas de edições e obras autorizadas e a comparação exata de textos.
3. O primeiro comando verifica o ZIP do Wikiquote. Se ele estiver ausente, acrescente `--inputs private/wikiquote/colab/inputs` ao comando. Nesse diretório separado, restaure a partir de cópias verificadas o arquivo `content/corpus/gutenberg.json` fixado para os 35 livros, `content/corpus/raw/` e os dados de `private/wikiquote/` (`inventory.py`, `disambiguation-pageids.json`, `expansion/`). Mantenha o corpus de trabalho intacto. Localmente, `--self-test` usa arquivos ZIP sintéticos para verificar caminhos, manifesto, integridade dos arquivos e proteção contra a substituição de resultados. O teste do analisador de citações é executado na nuvem.

```sh
python3 -E scripts/wikiquote-colab-bundle.py
python3 -E scripts/wikiquote-colab-run.py --self-test
```

Compare os hashes do pacote e do manifesto com os valores fixados no script de controle. Separe a verificação local das evidências de execução na nuvem.

Para leituras de outras fontes, os três scripts exigem os arquivos originais, as licenças e os registros de origem arquivados. Copie `reading-expansion-colab.py` sem alterações para `/content/reading-expansion-colab-scope-reviewed.py` antes de executar `reading-expansion-additional-colab.py` ou `reading-expansion-scope-colab.py`. A verificação de escopo aceita apenas o conjunto exato de 2.424 parágrafos e os metadados do registro correspondente. Verifique separadamente as fontes e os direitos de uso de novos materiais.

## Executar no ambiente dedicado à tarefa {#execute-on-a-task-owned-runtime}

Use a CLI do Colab configurada e o arquivo de estado privado `private/colab-cli/sessions.json`. Consulte a ajuda da CLI instalada, confirme que a sessão pertence à tarefa e confira seu estado antes de atribuir o identificador da sessão a `LINGFERN_COLAB_SESSION`. Mantenha as credenciais em sigilo e não monte o Drive.

```sh
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" upload -s "$LINGFERN_COLAB_SESSION" private/wikiquote/colab/public-corpus-bundle.zip /content/public-corpus-bundle.zip
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" exec -s "$LINGFERN_COLAB_SESSION" -f scripts/wikiquote-colab-run.py --timeout 1800
```

No ambiente real da nuvem, complete as verificações de integridade das fontes, as exclusões, a preparação e, quando aplicável, a triagem de conteúdo religioso. Preserve os limites originais, os identificadores de origem de citações e obras, os comprovantes exatos da licença e da edição e o resultado de cada candidato (admitido, pendente ou excluído). Verifique o sentido e a procedência separadamente. A verificação estrutural por si só não aprova uma citação.

Se a transferência falhar, mantenha as partes verificadas e o comprovante da tentativa malsucedida. Para grandes volumes de dados públicos de entrada e saída, use os utilitários de transferência em blocos de tamanho limitado. Mantenha as verificações de integridade e de caminhos, preserve a saída gerada na nuvem e espere o processamento terminar antes de trocar de hardware.

## Recuperar e integrar os resultados e liberar o ambiente {#retrieve-integrate-and-release}

Recupere pela CLI o arquivo compactado, o manifesto detalhado por arquivo, os hashes do código, os registros de exclusão e procedência e os dados de execução, dispositivo e duração. Verifique cada parte, o arquivo reconstruído, cada arquivo nele contido e todas as somas de verificação oficiais disponíveis para as entradas. Confirme que cada entrada tenha um resultado documentado. Preserve os originais cujo processamento falhou ou cujo uso está suspenso.

Integre ao fluxo de temas e recursos apenas os resultados revisados com direitos de uso comprovados. Confirme a execução na nuvem e faça as verificações pertinentes das fontes, pacotes, gerador, pontuação, funcionamento após a instalação e offline e recuperação. Preserve o limite de citações do Wikiquote por sessão na geração normal.

Após recuperar e verificar os resultados necessários, libere somente o ambiente dedicado à tarefa e apenas se ele estiver inativo.

```sh
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" stop -s "$LINGFERN_COLAB_SESSION"
```

Registre a execução real, a recuperação dos resultados e a liberação do ambiente no diário privado com data. Antes de qualquer publicação autorizada, valide separadamente os direitos e a aceitação do conteúdo no produto.
