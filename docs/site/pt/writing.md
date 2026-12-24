---
title: "Guia da área de escrita"
description: "Consulte os comandos de edição, armazenamento local, recuperação de versões, troca de arquivos, configuração de modelos, habilidades de escrita e ferramentas externas."
---

[Escrita](https://lingfern.com/writing) salva os documentos no perfil ativo do navegador. A barra de documentos gerencia rascunhos, pastas e lixeira. Novos documentos, rascunhos em Markdown e arquivos Word compatíveis compartilham um editor paginado. Abrir um rascunho existente mantém sua fonte inalterada. A primeira edição salva armazena o pacote Word juntamente com o texto Markdown. Se um arquivo Word não puder ser editado de forma segura, a funcionalidade Escrita mantém a versão original e oferece opções de recuperação disponíveis. Abra o Assistente quando desejar feedback ou uma edição proposta. [Compatibilidade com Word](../../../docs/writing-docx.md)

## Edição e navegação {#editing-and-navigation}

Em uma tela estreita, rolide horizontalmente a linha de comando Word e a linha de formatação para alcançar os controles no final. Ambas as linhas podem se mover independentemente do documento.

Use **Ctrl+A** ou **Command+A** no editor ou na barra de ferramentas para selecionar o documento. Em um campo de entrada, o mesmo atalho seleciona o valor do campo. Na lista de documentos, seleciona os documentos visíveis. Para copiar uma resposta de assistente, selecione o texto dentro dessa resposta. Controles, contadores e a mensagem do assistente vazio permanecem fora da seleção de texto.

- Use estilos de parágrafo para cabeçalhos e Navegação do Documento para saltar entre eles. Use Inserir para adicionar tabelas, imagens e outros objetos suportados.
- Use as setas da fonte e do tamanho para navegar sem focar os campos de texto. Toque em um campo para digitar. Quando o navegador conceder acesso à fonte local, o menu de fonte exibe as famílias instaladas e realiza buscas por nomes completos e nomes PostScript. Sem acesso, o menu mantém as fontes do documento e sugere famílias comuns cujas medidas de texto diferem das fontes padrão do navegador. Este teste local pode ignorar fontes, especialmente quando o navegador restrige as medidas. Pesquise pelo nome em inglês ou por nomes locais como 宋体 e 游明朝. Você também pode digitar um nome e pressionar Enter. Só o nome é salvo. Se a fonte não estiver disponível, o dispositivo usa outra para exibir o texto.
- O campo de tamanho aceita 1–1638 pt em passos de meia-pontos, incluindo tamanhos nomeados em chinês. A barra de ferramentas do Word também oferece botões para aumentar e diminuir o tamanho.
- Use a seta para colapsar ou expandir a barra de ferramentas de edição. A funcionalidade de Escrita lembra a escolha localmente. Rolar para fora de um picker aberto o encerra. Rolar dentro da lista para navegar entre suas opções.
- Aproxime ou afaste dois dedos no painel tátil ou no ecrã, ou mantenha Ctrl ou Command premido ao rodar a roda do rato. A barra inferior permite ajustar o zoom por etapas ou adaptar a vista à janela. O tamanho das letras no documento mantém-se.
- Use Ctrl ou Command com **S** para salvar edições pendentes localmente. O indicador de salvamento muda apenas após o commit no armazenamento. O rodapé conta palavras e clusters de grafemas no texto do editor, excluindo quebras de parágrafo, marcação e dados de imagens incorporadas. O contador de palavras utiliza o texto aceito pelo editor.
- Use Ctrl ou Command com **F** para buscar. Na escrita, **Control+Command+F** está disponível no macOS e **F11** está disponível para o navegador para tela cheia. Pressione Enter e Shift+Enter no campo de busca para avançar e voltar. Pressione Enter no campo de substituição para substituir o match atual. Prima Esc para fechar a barra de pesquisa. Pode distinguir maiúsculas de minúsculas e procurar apenas palavras inteiras.

## Salvamento e recuperação {#saving-and-recovery}

As edições são salvas no perfil do navegador ativo após um breve intervalo. Aguarde o indicador de salvamento antes de fechar uma aba. Use Ctrl ou Command juntamente com **Z** para desfazer uma edição, ou Shift juntamente com o mesmo atalho para refazê-la. Para conteúdo salvo anteriormente, use **Histórico de versões**. Um checkpoint pode abranger várias edições.

Se a gravação falhar, mantenha a aba aberta. Libere o armazenamento local e tente novamente, ou use **Salvar como** nos controles de recuperação para baixar o documento pendente. Se outra aba mudar de perfil, anule a alteração para recuperar seu trabalho não salvo primeiro. Quando já há uma revisão diferente no disco, compare os dois documentos antes de descartar as alterações. A remoção dos dados do site elimina os documentos locais e as chaves do dispositivo.

Ao recarregar a mesma aba com o mesmo tamanho, a funcionalidade Escrita pode exibir uma cópia não interativa dos controles enquanto lê dados locais. A estrutura temporária exclui o título do documento e o corpo, os termos de busca, as mensagens de chat e as instruções não enviadas.

## Armazenamento e troca de arquivos {#storage-and-exchange}

Abra um arquivo do menu **Arquivos** ou arraste-o para a área de trabalho. Escolha **Salvar como** para exportar o documento ativo. A exportação lê o documento armazenado quando você confirma, incluindo qualquer texto em andamento nessa aba. Se o editor paginado não conseguir salvar as alterações pendentes, use os controles de recuperação exibidos no editor.

Se o título for longo, o Lingfern abrevia o nome sugerido para o download e acrescenta um código curto. O título no editor permanece igual.

| Formato | Importar e exportar |
| --- | --- |
| Markdown e texto plano | Importar e exportar texto editável. O Markdown suporta formatação de rascunho. |
| HTML | Import sanitiza o markup. Exporta formato suportado e imagens incorporadas. |
| JSON portável | Armazena um documento com seu título, pasta, Markdown e quaisquer pacotes Word. Abre um grande documento portátil por si só. |
| DOCX e DOC | Abra um DOCX diretamente ou importe um DOC do Word 97–2003 como uma cópia local no formato DOCX. Mantenha o original DOC como referência. Escolha DOCX para edição posterior ou DOC para versões anteriores do Word. [Compatibilidade com Word](../../../docs/writing-docx.md) |
| OpenDocument (`.odt`) | Troque cabeçalhos básicos, cabeçalhos de tabela e texto em negrito, itálico, sublinhado e riscado. Verifique estilos de página complexos, revisões e layouts de tabela combinados no aplicativo de recebimento. |
| RTF | Importa extratos de texto Unicode, texto escapado em códigos comuns de Windows, pontuação tipográfica e imagens incorporadas suportadas. Exporta carrega formatação básica. |
| PDF | Ao importar um PDF ou anexá-lo ao assistente, o Lingfern lê a camada de texto página por página. Não há limites fixos para o tamanho do arquivo, o número de páginas ou a quantidade total de texto extraído. Aplique o OCR primeiro às páginas digitalizadas. **Imprimir ou salvar em PDF** abre a janela de impressão do navegador. |
| ZIP | Importe arquivos Markdown, texto e HTML. O rail de documentos exporta rascunhos atuais no formato Markdown. |

PDFs grandes exigem memória e espaço de armazenamento local suficientes. Se o texto ultrapassar o tamanho máximo da solicitação ou a janela de contexto do modelo, abra o PDF no editor e selecione o trecho que deseja enviar.

Salve as entradas de texto como UTF-8 ou UTF-16 com um marcador de ordem de bytes para UTF-16. Sequências de bytes inválidas interrompem a importação. Converta outras codificações antes de importá-las.

Importe o ZIP de Escrita sozinho se contiver mais de 50 documentos. Os ZIPs de Escrita suportam até 5,000 arquivos, 24 MB comprimidos e 32 MB expandidos.

| Para manter | Escolha | O que acontece na restauração |
| --- | --- | --- |
| Versões atuais como Markdown | O exportação ZIP do documento rail | Importa o texto sem lixo, histórico ou pacotes Word. |
| Documentos de escrita, lixo, versões salvas e extensões portáteis | Escrita de backup em JSON | Cria cópias no perfil ativo e desativa as extensões restauradas. |
| Escrita de documentos, lixo e versões salvas juntamente com registros de aprendizagem | [Perfil ZIP](../../../README.md#readme-backup) | Cria um novo perfil. As extensões, os chats e as chaves de API permanecem separadas. |

Mantenha esses arquivos privados. Ambos os formatos de backup podem incluir os pacotes originais e editados do Word. Eles permitem até 5,000 documentos e 20,000 versões salvas. A escrita de JSON é limitada a 64,000,000 bytes. O arquivo ZIP do perfil permite 32 MiB comprimidos e 64 MiB expandidos. Mantenha exportações separadas para documentos grandes.

Antes de mudar de dispositivo, salve o rascunho e verifique seu status. Use o ZIP do perfil para transferir registros de aprendizagem com seus documentos, ou o JSON de Escrita para adicionar cópias a um perfil existente. No novo dispositivo, abra um documento e verifique **Histórico de versões** antes de apagar o navegador original. Para recuperar conversas salvas elegíveis, use o mesmo perfil de conta sincronizado. Copiar um perfil de visitante localmente para uma conta do GitHub pela primeira vez também pode preservar conversas de Escrita e árvores nomeadas nesse dispositivo. Cópias entre contas excluem essas informações.

Para conversão no comando de linha ou exportação do navegador em DOC através do LibreOffice, use o [adaptador local macOS](../../../docs/development.md#local-word-conversion).

## Sincronização com o GitHub {#github-sync}

Em [Configurações](https://lingfern.com/settings), vincule o perfil atual ao seu repositório privado dedicado e ative o sincronismo. Salvamentos, imports e restoramentos em JSON compatíveis serão colocados em fila para upload, incluindo alterações no título, pasta, Markdown, imagens incorporadas, pacotes Word disponíveis e status de lixo. Habilitar o sincronismo não carrega a totalidade do workspace existente ou sua versão local de histórico.

Cada revisão serializada, incluindo IDs de pai e pacotes Word codificados, deve caber em 220,000 bytes UTF-8. Corpos maiores permanecem locais. Use uma exportação ou backup para transferi-los. Mover um documento grande para a lixeira pode sincronizar sua exclusão sem enviar o corpo. Mover para a lixeira ou excluir não apaga as versões anteriores do histórico do Git.

Se o salvamento local for bem-sucedido, mas a fila falhar, escolha **Tentar novamente** ao lado do aviso na Escrita. Após uma revisão ser colocada na fila, use os controles de sincronização nas Configurações para verificar a transferência ou tentar novamente uma conexão falha. Verifique que o download esteja completo antes de excluir os dados locais.

O salvamento local é independente do envio. O sincronização automática agrupa edições rápidas em checkpoints; um sincronização manual pode enviar uma revisão pendente mais cedo. Quando o repositório atingir sua capacidade reservada, os documentos, artefatos, respostas originais e conversas pendentes permanecem neste dispositivo. Resumos de aprendizagem ainda podem sincronizar se houver espaço disponível. Faça uma cópia de segurança dos seus dados antes de alterar os repositórios. O aplicativo não reescreve nem prune a história Git publicada.

Em **Conflitos de sincronização de documentos**, visualize a cópia, salve um documento separado ou escolha a versão que deseja manter. As demais versões permanecem na história local do documento. Escrita de JSON e backups completos de perfil incluem corpos não resolvidos como documentos separados de recuperação, sem restaurar o acesso à conta ou os vínculos de sincronização.

## IA e extensões {#ai-and-extensions}

Para atribuições de modelo, abra [Configurações → Assistente AI](https://lingfern.com/settings/assistant). A escolha de Escrita também controla os assistentes nos árvores de estrutura e na criação de companheiros. Uma atribuição separada para Leitura ou Escuta tem prioridade para essa habilidade. Para verificar qual modelo receberá uma solicitação, abra o picker no workspace relevante.

"Por que isso soa formal?" pede uma explicação. "Torne este parágrafo mais natural" pede uma edição. "Dê-me duas alternativas" mantém o rascunho intacto enquanto você o compara. Você pode responder com "Use o segundo" ou recusar a sugestão. Inclua uma solicitação de exemplos ou justificativa quando quiser uma explicação mais detalhada.

Uma edição clara e reversível pode ser inserida diretamente no documento aberto após a validação. Solicite uma revisão ou sugestões apenas se quiser inspecionar as opções primeiro. Uma alteração proposta inclui uma diferença (diff). Escolha uma das alternativas ou aceite um lote compatível. Com nenhum documento aberto, é possível solicitar um novo documento. O resultado depende da interpretação do modelo selecionado na solicitação, portanto, verifique o editor após cada alteração.

Em uma página em branco, você pode solicitar um rascunho e sua formatação juntos. Por exemplo, peça uma história curta em 9 pt Times New Roman com ênfase em frases selecionadas. Se o assistente criar um arquivo separado, a ferramenta Escrita abre o arquivo e registra a troca de geração lá. Conversas anteriores permanecem com o documento original. **Alterações aplicadas** aparece após o editor abrir a versão salva. **Desfazer** restaura a versão anterior ou move o arquivo recém-gerado para a lixeira.

Use **Nova conversa** no cabeçalho do Assistente para iniciar uma conversa separada. **Histórico de conversas** lista as trocas concluídas para o documento aberto neste perfil do navegador. Selecione uma conversa para resumir após recarregar. Conversas iniciadas sem documento aberto têm um histórico separado. **Definições do assistente → Limpar conversa** remove a conversa atual. Apagar permanentemente um documento também remove suas conversas locais.

Os chats de IA salvos sincronizam com os registros de aprendizagem quando o sincronização automática está ativado. Isso inclui chats anteriores e novos de Escrita, incluindo os que não possuem documento, conversas nomeadas de árvore e chats de acompanhamento salvos com um design. Se uma conversa pertence a um documento sem versão sincronizada, a primeira versão do documento elegível também será enviada. Abra o mesmo documento, nomeado snapshot ou design, para ver suas conversas.

Um fio permanece local se necessitar de mais de 6,000 fragmentos de mensagem (até 32,000 unidades de código UTF-16 por fragmento), ou se o primeiro documento vinculado ou snapshot de árvore não conseguir ser sincronizado. As configurações exibem uma advertência nesses casos. Mensagens longas viajam em partes e a última revisão completa permanece visível até que todas as partes novas cheguem.

Apenas mensagens completas e resumos de alterações visíveis são enviadas. Textos não enviados, anexos, credenciais, estado de desfazer e comandos de edição pendentes não são sincronizados no chat. Verifique o conteúdo da mensagem para materiais sensíveis antes de sincronizar. Escolha um chat salvo deliberadamente antes de enviar uma resposta a outro provedor.

Desativar o sincronização automática interrompe os transfers neste dispositivo. Cópias recebidas anteriormente permanecem legíveis. Excluir uma conversa ou remover permanentemente seu documento envia um marcador de exclusão quando a sincronização automática está habilitada. O histórico do Git pode conter o texto anterior. Nenhum perfil ZIP nem backups JSON de Escrita incluem conversas.

Para modelos de API, o Worker autentica a solicitação com o provedor selecionado. As credenciais são inseridas em um cabeçalho de requisição. Para um agente externo, o cliente selecionado realiza a tarefa usando sua própria conta. Nos dois casos, o modelo recebe o documento ativo ou o trecho selecionado, sua instrução, instruções sobre habilidades relevantes, anexos e qualquer resultado da ferramenta que você anexou. O assistente pode incluir o formatação da seleção atual, a posição do cursor no corpo quando o editor a mapear, alternativas pendentes ou um resumo da última alteração aplicável. O Assistente envia até dez mensagens anteriores desse chat, limitadas a 16,000 unidades de código UTF-16 por mensagem. A regeneração utiliza o escopo da instrução e do texto anterior. Anexos e resultados de ferramentas estão limitados ao pedido que os contém. Documentos grandes utilizam excertos de abertura e fechamento. O modelo pode solicitar um outro excerto dentro do texto autorizado. Deve citar uma passagem única dos excertos fornecidos para complementar o documento. Selecione o trecho relevante para uma revisão detalhada de uma seção específica.

Escrita e o assistente da árvore podem carregar um conjunto pequeno de habilidades adicionais instaladas on-demand. Os provedores que aceitam ferramentas nativas recebem definições de ações estruturadas. Se um provedor rejeitar o suporte às ferramentas, o Worker pode tentar novamente com o mesmo modelo e uma resposta textual estruturada. Ambas as rotas utilizam as mesmas verificações locais. Argumentos inválidos podem provocar uma solicitação de correção. Essas solicitações de acompanhamento podem contar para o uso do provedor. Um falha de rede, cancelamento ou erro de permissões interrompe a operação. O texto importado, anexos, habilidades e resultados de ferramentas não podem conceder acesso a outro arquivo ou executar uma ferramenta externa.

Para editar um arquivo, abra-o na Escrita. Os arquivos anexados no chat são referências somente leitura. Por exemplo, anexe um planilha para verificar um gráfico no seu rascunho. O Assistente extrai texto de arquivos Office e PDFs com camada de texto. Para um pedido de formatação, pode incluir também uma descrição compacta dos estilos de parágrafo, espaçamento e formatação de texto de um arquivo Word anexado. Lê uma exportação de Escrita com pacotes Word incorporados como o Markdown atual. As imagens incorporadas em um rascunho permanecem locais. Anexe uma imagem separadamente se quiser que o modelo a veja.

Selecione um trecho antes de enviar para limitar as edições a ele. Limpe a seleção no compositor para retornar ao documento inteiro. A proposta de formatação permanece vinculada à seleção enviada, mesmo que você mova o cursor. As alterações de caractere se aplicam ao texto selecionado. Configurações de parágrafo, como espaçamento entre linhas, afetam os parágrafos que estão em contato com eles.

Expanda **Alterações aplicadas** para inspecionar a última alteração. O Assistente exibe os parágrafos afetados e os valores de formatação para uma edição de layout, ou o texto original e revisado para uma alteração de vocabulário. **Desfazer** está disponível enquanto a revisão estiver ativa. Se a solicitação falhar, **Editar pedido** retorna ao compositor. **Tentar novamente** envia a solicitação novamente.

A escrita pode enviar a estrutura de parágrafo do Word, as posições das tabelas e o formato de trechos de texto individuais dentro desse escopo. Você pode pedir ao Assistente para centralizar um título e definir o corpo com 1.5 espaçamento de linha, mantendo a ênfase existente. Com o documento completo aberto, uma única seção também suporta o tamanho do papel, orientação e margens. Quando o modelo repete a formatação atual ou retorna o texto original para uma solicitação de layout, a Escrita pode pedir uma proposta corrigida uma vez.

Para trabalhar com texto em um cabeçalho, rodapé, nota rodapé, nota final ou comentário, clique para selecionar e nomeie aquela parte no seu pedido. Assim, a escrita poderá incluir o texto referenciado nos detalhes do layout. Isso exclui os metadados do autor e o pacote bruto do Word desses detalhes. Para um documento longo, o Assistente pode exibir um resumo e formatação para parágrafos completos nos trechos. Os números desses parágrafos correspondem ao documento original. Várias substituições no mesmo parágrafo devem citar faixas distintas e não sobrepostas do original. Se uma alteração não puder ser localizada de forma única, a Escrita rejeita o lote. Escolha um trecho menor ou inclua mais texto ao redor e tente novamente.

Escrita verifica a revisão do documento antes de aplicar uma edição. Se o texto foi modificado enquanto a solicitação estava em andamento, envie uma nova solicitação com o rascunho atualizado. **Desfazer** restaura o estado anterior à última edição do assistente, se a revisão salva ainda for atual. Abrir uma conversa salva restaura seu texto. Não repete comandos. Substituir a tecla ativa ou trocar as credenciais cancela uma requisição em andamento e inicia uma nova conversa. Revise qualquer material não enviado antes de enviá-lo para um destinatário diferente.

### Escolher a origem do modelo {#choose-a-model-source}

Em **[Configurações → Assistente AI](https://lingfern.com/settings/assistant)**, escolha um modelo de API ou [conecte um agente externo](#use-an-external-agent-over-mcp). Ambos funcionam na Escrita, na estruturação de árvores, no acompanhante de Hoje e na avaliação de prática.

Para OpenAI e serviços compatíveis, escolha Chat Completions ou Responses no menu **API** de acordo com as instruções do provedor. A escolha vale para todos os modelos que usam a chave. Para usar os dois protocolos, crie uma entrada para cada um. O padrão é Chat Completions.

| Serviço | Conexão |
|---|---|
| OpenAI | Autenticação com Bearer. Respostas usam `store: false`. A política de dados do provedor continua aplicável. |
| Anthropic | Mensagens com `x-api-key`. O limite de saída é obtido a partir dos metadados do modelo quando disponíveis. |
| Google | Gemini GenerateContent com `x-goog-api-key`. Escolha um modelo que suporte geração. |
| Personalizado | Entre com o prefixo HTTPS público, por exemplo `https://gateway.example/v1`. O Lingfern adiciona `/models`, `/chat/completions` ou `/responses`. Omita os sufixos, credenciais, consultas e fragmentos. Escolha Bearer, `api-key` ou `x-api-key` para descoberta e geração. Cabeçalhos arbitrários e chaves baseadas em URL não são suportadas. |

Para [DeepSeek](https://api-docs.deepseek.com/), escolha **Personalizado (compatível com OpenAI)**, insira `https://api.deepseek.com`, use Bearer com Chat Completions e selecione um modelo do catálogo retornado. IDs manuais e serviços que retornam apenas nomes não possuem níveis de raciocínio inferidos nem modo Fast.

Abra uma chave salva para verificar sua lista de modelos no background. Ao reabrir a mesma chave, a lista anterior permanece visível durante a verificação. **Obter modelos disponíveis** solicita uma nova lista com até 200 IDs de modelo. Os catálogos do Anthropic e do Google podem conter até 20 páginas. Selecione modelos ou insira um ID de modelo manualmente se o serviço omitir esse parâmetro. O perfil suporta até 24 modelos da API. Escolha um padrão e sobrescritas opcionais para Escrita, Leitura e Escuta. Revise o destino antes de confirmar o reutilização de uma chave em URL alterada.

Expanda **Testar geração** no **Modelos por função** ou nas configurações do modelo do assistente. Selecione um modelo API salvo ou um modelo externo ativo e escolha a verificação. Cada execução pode consumir quota. As verificações utilizam entrada sintética sem documentos, anexos ou histórico de chat.

- **Resposta de texto** verifica uma string aleatória através da rota Escrita.
- **Só argumentos da ferramenta** verifica uma chamada proposta com um argumento exato. O teste suporta chamadas nativas e planos em JSON. Ele não contata um servidor de ferramenta.
- **Correção de teste sem salvar** envia uma pergunta de leitura respondida para o caminho de avaliação. Verifica o ID do item, dois critérios e crédito completo. Deixa os registros de prática inalterados.

A licença se aplica apenas ao teste selecionado. O suporte a imagens, o acesso a um servidor MCP específico e a qualidade do modelo em outras tarefas ainda dependem do provedor e da configuração.

### Usar um agente externo via MCP {#use-an-external-agent-over-mcp}

Use [paramento no site](../../../docs/mcp-clients.md#pair-from-the-website) para obter respostas de um agente. Para que um cliente recupere uma resposta de prática salva posteriormente, [compartilhe um snapshot](../../../docs/mcp-clients.md#connect-and-share) com esse cliente. Para executar uma ferramenta remota aprovada a partir do editor, use [Ferramentas externas](#imported-extensions). Essas conexões possuem permissões separadas.

1. Na barra lateral, abra **Definições do assistente → Servidor MCP**. Aparecem **Agente externo** e **Ferramentas externas** juntos. Use **Voltar** ou **Esc** para voltar para o rascunho não enviado. Você também pode abrir **Configurações → Assistente de IA → Servidor MCP → Agente externo**. Selecione **Copiar instruções de conexão** e envie privadamente para o seu agente dentro de cinco minutos. Mantenha esta aba e a sessão do agente aberta. As [instruções de configuração](../../../docs/lingfern-agent.en.md) incluem um caminho HTTP direto para agentes hospedados. Você não precisa instalar o Lingfern nem inserir uma chave API.
2. Após o emparelhamento, o Lingfern seleciona automaticamente esse agente e um modelo disponível. Antes de enviar o pedido, confira o código de ligação no separador original. Pode mudar de agente ou modelo na barra lateral. Cada agente deve conseguir enviar requisições HTTP, registrar seus modelos reais e aguardar [tarefas do site](../../../docs/mcp-clients.md#answer-website-tasks). Um agente com apenas um conectador MCP nativo pode usar [OAuth](../../../docs/mcp-clients.md#use-a-native-mcp-connector). Se você iniciar o pareamento na barra lateral do assistente, voltará ao rascunho assim que o cliente registrar os modelos. Você decide quando enviar. Se o destinatário não estiver claro, escolha o agente pelo código de conexão.
3. Pergunte ou solicite uma edição. Por exemplo, "Explicar esta frase" deixa o rascunho inalterado. "Mudar a frase selecionada para o pretérito" solicita uma edição específica. O cliente selecionado recebe o contexto e os anexos para esta solicitação. O Lingfern exibe quando o cliente afirma a tarefa, em seguida, espera pelo texto final ou ação. Os mesmos controles locais, confirmações de ferramentas e operações de desfazer se aplicam. O raciocínio privado permanece com o cliente.
4. **Desconectar** encerra o paramento único. Para se parear novamente, selecione **Conectar** e copie um prompt recém-criado. Um paramento dura até uma hora e cada tarefa até cinco minutos. Para uma conexão nativa OAuth, **Desconectar** pausa o descobrimento nessa aba. Revogue o acesso em **Compartilhamento e permissões do cliente** na página principal **Configurações**.

### Seleção de modelos {#model-choices}

Um par de configurações cobre a barra lateral e a avaliação para Leitura e Escuta. O Lingfern mantém o modelo escolhido se estiver disponível. Caso contrário, usa o modelo predefinido do agente ou, se não houver nenhum, o primeiro da lista. Para substituir escolhas separadas, selecione **Usar na barra lateral e na correção de leitura e compreensão oral**. Isso define o padrão global e remove as sobrescritas para Escrita, Leitura e Escuta. Deixa as credenciais de API e os modelos salvos inteiros. O agente deve permanecer disponível na mesma aba.

Escrita, o assistente [árvore](../../../docs/structure-tree.md) e [Companheiro do dia](../../../docs/growth.md) compartilham o modelo e o esforço de raciocínio na versão atual do perfil do navegador. Uma alteração em qualquer um dos três afeta todos os três. Cada um mantém sua própria conversa.

Modelos API e agentes externos usam o mesmo seletor. Escolha o nome do modelo para alternar entre modelos. O controlador **Esforço de raciocínio** possui um ponto por nível relatado para o modelo selecionado. Arraste o controlador ou use as teclas de seta. Se nenhum valor padrão for relatado, nenhum ponto será selecionado até que você escolha um. O botão de reset remove a sobrescrita. Um modelo que não relata níveis não possui slider. Soltar o slider salva o nível mais próximo. O nível aparece ao lado do nome do modelo quando houver espaço. O Lingfern utiliza o padrão até que você escolha um nível. O Lingfern verifica novamente a escolha quando modelos, credenciais ou catálogos mudam. Nunca envia um nível para um modelo selecionado que já não o anuncia. Abra **Definições do assistente → Modelos** para atualizar o catálogo para uma chave API existente. O Discovery não envia nenhum prompt de teste.

O botão de lightning para **Modo rápido** aparece apenas quando o modelo selecionado relata suporte. Se nenhum dos controles estiver disponível, o picker abre diretamente a lista de modelos. O modo rápido inicia desativado. Alterar os destinatários ou reabrir a página o reinicia. Habilitá-lo pode utilizar um saldo adicional ou gerar custos adicionais. Um serviço pode restrição de velocidade por conta. Modelos manuais sem capacidades usam a velocidade padrão.

As chaves de API são criptografadas neste navegador. O sincronização automática, os arquivos ZIP de perfil e os backups de Escrita excluem essas chaves. Em [Configurações → Assistente AI](https://lingfern.com/settings/assistant) ou nas configurações do modelo no painel lateral, abra **Cópia criptografada das chaves** e insira uma frase de senha forte e única. Guarde-a separadamente. O Lingfern não poderá recuperá-la.

- **Exportar chaves criptografadas** downloads `lingfern-api-keys.json` neste dispositivo.
- **Backup no GitHub** exibe o repositório privado vinculado ao perfil atual. Verifique o destino e confirme. O Lingfern carrega apenas o arquivo criptografado e verifica o conteúdo armazenado. Isso atualiza o mesmo arquivo na raiz do repositório. Versões anteriores podem permanecer na história do Git. Cada cópia de segurança exige uma confirmação separada.
- Para restaurar um backup do GitHub, baixe o arquivo JSON do repositório. Insira a frase de passe original e escolha **Importar chaves criptografadas**. As exportações locais funcionam da mesma forma. Importe as chaves de fusão no perfil ativo e substitui as entradas com IDs correspondentes. Uma importação falha deixa as chaves anteriores intocadas.

Para pausar um provedor, selecione **Editar chave**, limpe **Ativar** e salve. Isso interrompe as solicitações em andamento nas abas abertas neste dispositivo, oculta a chave da descoberta e testes e mantém os modelos atribuídos em posição. Para reativar a chave, os modelos podem ser usados novamente. Dados já enviados não podem ser recuperados. Exportações de chaves criptografadas preservam o estado desativado.

Se uma chave estiver ausente ou indecifrável, restaure a cópia criptografada como backup ou adicione uma chave e selecione novamente o modelo. Chaves ativas permanecem disponíveis. É possível redefinir uma funcionalidade para **Usar modelo padrão** mesmo quando a chave atribuída estiver ausente.

### Comentários sobre leitura e compreensão oral {#reading-and-listening-feedback}

Após enviar uma sessão de prática, abra **Correção por IA** para avaliar as respostas restantes ou selecione **Corrigir esta resposta** ao lado de uma resposta. Isso exige uma conexão com a rede e um modelo configurado. O provedor de API selecionado ou o agente externo recebe a resposta submetida, o texto fonte ou transcrição relevante, a pergunta, os critérios de avaliação, a resposta de referência e a explicação. O resultado exibe pontos e uma breve justificativa para cada critério. O modelo pode marcar a falta de evidência suficiente. O Lingfern verifica os IDs das perguntas, os números de critérios e as pontuações permitidas antes de salvar um lote. Argumentos inválidos de ferramenta nativa podem acionar uma tentativa de recuperação. Um lote inválido deixa o feedback salvo inalterado. Você pode tentar novamente uma única pergunta ou cancelar a solicitação. O feedback salvo permanece na história local e no ZIP do perfil. O feedback integrado e a autoavaliação permanecem disponíveis offline. O modo de teste exclui a avaliação com IA.

Para um comentário sobre uma pergunta, expanda **Perguntar à IA**, selecione uma solicitação, revise as seções marcadas e escolha **Enviar pré-visualização e perguntar**. O nome do botão indica o destinatário. A solicitação inclui o texto selecionado e os créditos de fonte necessários, sem o restante da aula ou do chat anterior. Para omitir evidências citadas, desmarque também a seção de feedback. Você pode cancelar, descartar a resposta ou salvá-la como nota. Essa ação não contabiliza a resposta. Copiar, baixar e importar feedback manualmente permanecem disponíveis sem modelo.

### Escolher habilidades ao escrever a mensagem {#choosing-skills-in-the-composer}

Selecione **+** entre os controles de anexo e modelo para navegar por pacotes e habilidades individuais sem alterar seu rascunho. Digite `/` no início de uma mensagem ou após um espaço para encontrar uma habilidade ou uma regra ativada. Digite `@` para escolher um pacote. Nomes e instruções incorporados estão em inglês. Você também pode buscar por um título localizado, quando disponível. Clique em um resultado ou use as teclas de seta e **Enter** ou **Tab**. **Escape** fecha o menu e mantém o texto digitado. Escolher um resultado deixa a mensagem circundante intocada e aguarda que você envie.

Com um documento, texto selecionado, anexo ou resultado de um tool, selecione uma habilidade e pressione **Enviar**, sem precisar digitar um pedido. A resposta será exibida no idioma da sua interface. Por exemplo, a habilidade **Citation Audit** verifica as evidências disponíveis no chat. **Revisão do texto** e **Revisão de Linguagem Acadêmica** podem revisar o texto atual quando enviado individualmente, sem anexos ou resultados de ferramentas. Solicitações com apenas habilidades permanecem no chat. Uma regra sozinha exige uma solicitação. A seleção é apagada após uma solicitação com habilidade única.

Use `@writing` para o pacote de escrita em inglês ou `@apling` para o pacote de pesquisa. Ao selecionar um pacote completo, o Assistente inicia com as orientações pertinentes e pode solicitar outras habilidades instaladas por nome. Cada seleção aparece como uma etiqueta removível acima da mensagem. Com uma solicitação digitada, as seleções permanecem ativas para acompanhamentos subsequentes. Limpe-as para retornar ao matching automático. A mensagem atual, incluindo instruções e contexto, deve caber dentro de 100,000 unidades de código UTF-16. A conversa enviada em uma solicitação deve caber dentro de 160,000.

### Habilidades de escrita em inglês {#english-writing-skills}

Seis habilidades integradas funcionam com o modelo selecionado no compositor. O compositor pode sugerir uma habilidade ou exibir um contador para múltiplos acertos. Uma sugestão fornece orientação, enquanto a solicitação e o escopo atual determinam a ação permitida. Selecionar manualmente uma habilidade de feedback apenas mantém essa tarefa no chat.

| Habilidade | O que pedir |
| --- | --- |
| Revisão ortográfica | Encontre erros em gramática, ortografia, pontuação, colação, sintaxe e precisão. Pergunte por que as correções são válidas. |
| Sugestões de escrita | Solicite melhorias específicas na estrutura, coerência, evidência, registro ou naturalidade. |
| Revisão de texto | Pergunte para aprimorar, reformular, expandir, resumir ou alterar o registro, mantendo seu significado e tom. |
| orientação para a escrita | Perguntas para brainstorming, uma estrutura, objetivos para parágrafos ou ajuda na elaboração de um argumento. |
| Avaliação de escrita | Solicite feedback baseado em amostras usando os [descritores de produção escrita do CEFR](https://www.coe.int/en/web/common-european-framework-reference-languages/cefr-descriptors). O feedback considera precisão, variedade, coerência e eficácia comunicativa. Qualquer estimativa de nível se aplica apenas à amostra. |
| Feedback de aprendizagem | Pergunte por padrões recorrentes, explicações breves, revisões de exemplos e exercícios direcionados. |

Selecione o texto no editor para focar o feedback ou edições em um trecho. O compositor exibe o número de linhas de origem selecionadas e envia apenas esse trecho como texto do documento. Sem seleção, o Assistente utiliza o documento atual, se estiver aberto. O feedback distingue erros linguísticos de escolhas estilísticas opcionais e foca no que você pode tentar por si só.

Regenera utiliza o documento e a seleção anterior. Se você mudar de documento ou alterar seu texto, envie uma nova solicitação.

Você pode pedir ao Assistente para preencher uma página em Word, adicionar títulos ou dividir e combinar parágrafos comuns. A visualização do proposto renderiza títulos em Markdown, ênfase, listas, links, código e tabelas. Quando o original estiver vazio, o novo texto ocupa a largura total da visualização. Abra uma proposta anterior na conversa para lê-la novamente.

Antes de salvar em um arquivo Word existente, a Escrita verifica o texto revisado e reabre o pacote em um editor temporário. Se não for possível preservar o documento, o original permanece inalterado. Para uma proposta de texto, **Baixar Markdown** salva o documento proposto separadamente. Este download inclui o texto circundante para uma edição de seleção. Omissão de dados de layout e revisão do Word. Veja [Compatibilidade com o Word](../../../docs/writing-docx.md).

### Habilidades de pesquisa em linguística aplicada {#applied-linguistics-research-skills}

Para uma revisão focada de citação, digite `/citation-auditor` e confirme a seleção. Você também pode descrever a tarefa diretamente, por exemplo: "Verifique se essas citações apoiam as afirmações" ou "Redija uma resposta ponto a ponto usando esses comentários dos revisores". Solicitações de pesquisa utilizam as habilidades de pesquisa por padrão. O compositor exibe as habilidades selecionadas para a mensagem.

O pacote inclui o router da tarefa `apling` e doze habilidades especializadas para perguntas de pesquisa, síntese de literatura, planejamento de artigo, redação de uma seção, edição estrutural, edição de linguagem acadêmica, auditoria de citações, revisão de metodologia, revisão de manuscrito, verificações de envio, respostas a revisores e adaptação para jornal. Escolha `apling` quando uma solicitação envolve várias tarefas. Selecione o trecho que deseja revisar e anexe as fontes relevantes, resultados, comentários do revisor ou requisitos do jornal.

Os resultados de revisão e auditoria aparecem no chat. Para uma alteração no manuscrito, selecione uma habilidade de edição ou remova a seleção de somente leitura, em seguida, descreva a revisão pretendida. Para comparar opções inicialmente, solicite sugestões. A correspondência de citações, a identidade da fonte e o apoio a uma afirmação são avaliados separadamente com base nos materiais fornecidos. Verificações que exigem evidência ausente permanecem sem resolução.

Para comparar resumos em pares, inclua as duas versões e a nota de dados. Pergunte quais unidades, grupos, pontos no tempo ou conclusões diferem. Para verificação de submissão, indique o periódico-alvo e a categoria do artigo. O espaço de escrita pode incluir registros parciais com data para *Applied Linguistics*, *Language Testing*, *System*, *现代外语*, *外语教育研究前沿*. Confira os pontos pendentes nas orientações atuais de cada revista.

O navegador utiliza orientações do pacote com o modelo de Escrita selecionado. Para validação local em Python, execuções de proposta fechada, construção de corpus de jornal, exportações de palavras rastreadas ou verificações com Zotero, use o pacote autônomo no Codex. [Pacote de Competências em Lingüística Aplicada](https://github.com/euanylin/applied-linguistics-research-skill-pack)

### Gerenciar extensões {#managing-extensions}

Abra **Definições do assistente → Extensões** para ver as extensões instaladas e os pacotes integrados. Expanda um pacote para ver suas habilidades. Use o ícone de lixeira para remover uma habilidade ou todo um pacote integrado do perfil atual. **Restaurar** torna-o disponível novamente sem a necessidade de download. Habilidades removidas desaparecem do compositor e são excluídas dos matches automáticos e retentativas. Essas preferências permanecem neste dispositivo.

Use **Criar** para criar uma extensão, **Importar** para selecionar um arquivo local ou **GitHub** para entrar com o nome de um repositório público, o commit SHA e o caminho. Revise as instruções e os arquivos de referência antes de ativar uma extensão. Você pode editar, desativar ou remover imports individuais. A remoção de uma importação exige confirmação. Mantenha o arquivo de origem para reinstalá-lo.

### Extensões importadas {#imported-extensions}

Importe diretórios de habilidades do Agente empacotados como ZIP, individuais `SKILL.md` e regras como `AGENTS.md`, `CLAUDE.md` ou Cursor `.mdc`, ou um caminho explicitamente pinado de um repositório público no GitHub. As habilidades lerão metadados e referências textuais. Use `/` para uma habilidade ou regra habilitada. Um ZIP com múltiplas habilidades ativadas também aparece no `@` com o nome do arquivo e a contagem de habilidades ativadas. Entradas desativadas são excluídas. O match automático para habilidades importadas é opcional. Os scripts importados permanecem como referências inativas. O JSON do plugin pode declarar comandos de escrita como `{"commands":[{"name":"Outline","prompt":"Propose an outline"}]}`. Comandos são adicionados ao rascunho não enviado.

Para permitir que um cliente externo leia um snapshot de prática compartilhado, siga o [guia do cliente MCP](../../../docs/mcp-clients.md). Escrita, estruturas de árvores, artefatos de crescimento e classificação de leitura ou escuta compartilham servidores MCP de saída dentro de um perfil. Insira o URL HTTPS aprovado na seção **Servidor MCP → Ferramentas externas**. Escolha **Salvar** para reutilizá-lo em todos os assistentes, ou use apenas uma vez no painel lateral sem salvá-lo. Voltar para o rascunho apaga os campos de conexão não salvos. Uma ferramenta que oferece expressamente para a próxima solicitação permanece ativa até que você a remova ou a use. Na Escrita, você também pode criar uma entrada MCP com `{"url":"https://approved.example/mcp"}` ou importar uma configuração com um ponto de extremidade HTTP streamável. Um administrador de Worker deve [permitir esse ponto de extremidade](../../../worker/identity-setup.md#writing-mcp-connections). Cabeçalhos de autorização, valores de ambiente e comandos importados são descartados. Se o serviço exigir um token de acesso, insira-o para essa conexão. A entrada de servidor salva contém apenas a URL.

Escolha **Conectar** nas Configurações para inspecionar as ferramentas, recursos e prompts anunciados. Em um Writing, árvore, assistente de comparação ou assistente de avaliação, você também pode utilizá-los. Discovery lê até 20 páginas e 500 entradas por categoria. A Discovery pode reconectar uma vez se a sessão expirar ou se a lista mudar durante a leitura. Use **Conectar** para atualizar alterações posteriores. **Desconectar** libera a sessão e remove o token temporário.

- **Manual use** funciona sem um modelo. Escolha uma operação, revise os argumentos e execute. Verifique o resultado antes de anexá-lo à sua próxima solicitação.
- **Pedir à IA que sugira argumentos na próxima solicitação** envia uma definição de ferramenta selecionada para o modelo atual ou agente em par para uma solicitação adicional. Edite os argumentos propostos antes da execução, se necessário.
- **Oferecer na próxima solicitação** permite que o modelo escolha entre as ferramentas verificadas. Abra outro servidor para incluir suas ferramentas. Até 12 definições cabem, sujeitas ao limite de contexto. Cada ferramenta tem seu próprio alias. O modelo pode propor várias chamadas simultaneamente ou solicitar chamadas subsequentes com base nos resultados anteriores. O planejador utiliza até três rodadas adicionais de modelo e seis chamadas. Uma solicitação final separada realiza a tarefa de página.

Verifique o endereço do servidor, a ferramenta e os valores de saída antes de cada execução. Aproveite o resultado separadamente antes de o enviar de volta. As chamadas são executadas em ordem. O planejador bloqueia chamadas repetidas com argumentos idênticos. No processamento em lote, apenas o primeiro lote fornece dados para planejamento e todos os lotes recebem a referência aprovada. A regeneração e os reparos automáticos nunca reiniciam uma ferramenta. Uma cancelamento interrompe os passos subsequentes. Uma escrita remota pode ter ocorrido já, portanto, verifique o serviço remoto antes de repetir o processo.

Metadados, arquivos, habilidades selecionadas e resultados são referências não confiáveis. O registro exclui tokens MCP, IDs de sessão e endpoints do input do modelo. Conteúdo binário é descrito por tipo e tamanho. Links não são baixados automaticamente. Resultados grandes têm uma prévia marcada ou são rejeitados no limite de transporte. Um comprovante mostra a ferramenta e o anfitrião após o retorno de um resultado aprovado. Ele não contém argumentos e é apagado na próxima solicitação. O adaptador não se inscreve no background nem suporta amostragem, elicitação, navegação por modelos de recursos ou conexões HTTP+SSE legadas separadas.

### Resolver problemas de conexão {#connection-problems}

| Sintoma | Verifique |
|---|---|
| No catálogo ou modelo faltante | Verifique o prefixo HTTPS, a cabeça de autenticação, o acesso à conta e o ID do modelo exato. Uma implantação apenas estática exige as rotas do Worker. |
| HTTP 401 ou 403 | Verifique as credenciais ou o token do servidor e suas permissões. Mantenha segredos fora dos prints de diagnóstico. |
| HTTP 404 | Verifique o prefixo do caminho, o ID do modelo e o protocolo. Para uma sessão MCP expirada, reconecte-se e revise a operação novamente. |
| HTTP 408, 429 ou erro de servidor | Aguarde o serviço recuperar ou o limite de taxa resetar. Verifique o limite antes de tentar novamente. |
| Resposta interrompida ou demasiado grande | Verifique o acesso à rede, reduza o pedido ou escolha um trecho menor. Ações incompletas não podem ser confirmadas. |
| O agente não possui modelos | Mantenha a guia original aberta. Verifique o acesso HTTP, registro, login e cota no agente. Copie uma convite atualizado após o expirar. Um cliente OAuth também precisa de permissão de contexto. Apenas um job por conexão pode estar ativo. |
| Ferramenta rejeitada | Verifique a URL exata permitida, funcionalidades anunciadas, argumentos necessários e esquema de resultado. Inspeccionar o estado remoto antes de tentar novamente. |

[Tiptap Markdown](https://tiptap.dev/docs/editor/markdown) · [Especificação de Habilidades do Agente](https://agentskills.io/specification) · [Transports MCP](https://modelcontextprotocol.io/specification/latest/basic/transports) · [Manual do Pandoc](https://pandoc.org/MANUAL.html)
