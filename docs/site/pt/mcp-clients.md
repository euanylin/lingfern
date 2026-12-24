---
title: "Conexões, permissões e compartilhamento com clientes MCP"
description: "Diferencie as tarefas enviadas pela aba pareada dos registros de exercícios compartilhados explicitamente e confira as ferramentas disponíveis para o cliente."
---

- **Use os modelos de um agente no Lingfern.** Copie a convite no [Configurações do assistente AI](https://lingfern.com/settings/assistant). Siga o [Guião para responder às tarefas do site](#answer-website-tasks) para as exigências do cliente. Não é necessário instalar nada no dispositivo do aluno.
- **Leia uma resposta salva em outro cliente.** [Compartilhe um snapshot](#connect-and-share) com essa conexão. Cada compartilhamento tem sua própria validade.
- **Chame uma ferramenta externa do Lingfern.** Insira o endereço HTTPS aprovado pelo servidor da ferramenta no [Servidor MCP → Ferramentas externas](../../../docs/writing.md#imported-extensions). Execute uma ferramenta selecionada ou ofereça um conjunto para uma solicitação. Cada chamada e resultado exigem revisão.

## Conectar e compartilhar {#connect-and-share}

Adicione `https://lingfern.com/mcp` às configurações de servidor **HTTP Streamable** do cliente. Conclua o OAuth com a identidade do GitHub que você usa no Lingfern. O consentimento de conexão concede acesso às ferramentas aprovadas. Cada snapshot exige um compartilhamento separado.

Para o desenvolvimento local, copie o endereço mostrado no cartão **Assistente de IA** no [Configurações](https://lingfern.com/settings). A prévia construída utiliza sua própria origem. A página de desenvolvimento Vite aponta para o Worker local. O cliente deve conseguir acessar esse endereço. Um agente hospedado não consegue alcançar seu computador através da sua própria interface de loopback.

1. Abra uma resposta de prática concluída e expanda **Perguntar à IA**. Selecione e preview o material, resposta e feedback a incluir.
2. Expanda **Disponibilizar ao assistente conectado**, escolha **Carregar clientes autorizados**, selecione o **Cliente destinatário**, approve o conteúdo exibido e escolha **Confirmar envio**.
3. Enquanto estiver autenticado, abra **Compartilhamento e permissões** no cartão **Assistente de IA** na página principal **Configurações**. Atualize a lista para inspecionar ou revogar compartilhamentos e conexões. Uma cópia é expirada 24 horas após o upload ou quando a conexão expira, o que ocorrer primeiro.

Um acesso direto ao navegador pode exibir HTTP 401. Os clientes MCP usam o desafio de descoberta do endpoint `WWW-Authenticate` para iniciar o OAuth. A sincronização do repositório deve ser configurada separadamente.

## Configuração por cliente {#client-families}

Siga a guia de configuração do provedor e a política do administrador para o seu cliente. Consulte [compatibilidade do protocolo](#protocol-compatibility) para o escopo dos testes locais.

| Cliente | Caminho de conexão | Referência oficial |
|---|---|---|
| ChatGPT | Adicione o ponto de extremidade como servidor MCP personalizado, onde seu ambiente permitir. Escolha OAuth e realize o login. | [Configuração personalizada do MCP do ChatGPT](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt) |
| Codex CLI | Execute `codex mcp add lingfern --url https://lingfern.com/mcp`. Se o login ainda estiver pendente, execute `codex mcp login lingfern`. | [Configurações do Codex MCP](https://learn.chatgpt.com/docs/extend/mcp?surface=cli) |
| Claude / Claude Code | Adicione um servidor remoto HTTP MCP e complete o login com OAuth. | [Claude Code MCP](https://code.claude.com/docs/en/mcp) |
| Cursor IDE e CLI | Adicione a URL do MCP remoto e complete o OAuth onde aplicável. Verifique a política do workspace. | [Guia do Cursor MCP](https://cursor.com/guides/coding-agent-mcp) |
| VS Code Copilot | Adicione um servidor HTTP MCP através da tela de personalização de servidores MCP ou do arquivo de configuração apropriado; autentique-se quando solicitado. | [VS Code MCP](https://code.visualstudio.com/docs/agent-customization/mcp-servers) |
| Gemini CLI | Use `httpUrl` para Streamable HTTP e descoberta dinâmica de OAuth. Se estiver configurando escopos explicitamente, use `mcp:read` e `contexts:read`. | [Gemini CLI MCP](https://geminicli.com/docs/tools/mcp-server/) |
| Cherry Studio | Configure um servidor HTTP remoto Streamable em um cliente que ofereça OAuth para servidores personalizados. | [Cherry Studio MCP](https://www.cherryai.com.cn/docs/zh-cn/advanced-basic/extensions/mcp/) |
| Grok / Grok Bot / Team Bots | Adicione um conectador HTTPS personalizado de tipo MCP, desde que as políticas do produto e da equipe o permitam. Conclua o OAuth para sua própria conta. As políticas de conectores de equipe não concedem acesso a compartilhamentos de outros aprendizes. | [Conectores Grok](https://docs.grok.com/grok/connectors), [Bot Grok MCP](https://docs.grok.com/grok-bot/mcp), [Time Bots](https://docs.grok.com/grok-bot/team-bots) |
| Grok Build | Adicione um servidor MCP HTTP remoto e conclua o fluxo OAuth do navegador. | [Grok Build MCP](https://docs.grok.com/build/features/mcp-servers) |
| API de respostas do Grok / xAI e outros SDKs de agentes hospedados | Forneca a URL do MCP e um token atual obtido pelo cliente OAuth da aplicação. Mantenha a aquisição, atualização e armazenamento do token nessa aplicação, fora dos prompts do modelo. | [xAI remote MCP](https://docs.x.ai/developers/tools/remote-mcp) |
| Outros agentes MCP, incluindo extensões de editor e bots | Use o mesmo ponto de extremidade se o cliente suportar Streamable HTTP remoto com descoberta/OAuth DCR ou CIMD. Um cliente só com stdio ou desatualizado com dois pontos de extremidade SSE exige uma atualização do cliente/transporte suportada. | [Autorização MCP](https://modelcontextprotocol.io/specification/latest/basic/authorization) |

Em cada setup, o aplicativo é um cliente do Lingfern. Apenas uma versão ativa que implemente o [contrato da tarefa](#answer-website-tasks) poderá responder às requisições do site. Uma lista normal de ferramentas ou um login bem-sucedido via OAuth não fornecem capacidade de geração.

- **Codex** pode consumir o ponto de extremidade remoto. A [referência da CLI](https://developers.openai.com/codex/cli/reference) registra a remoção do servidor MCP independente. O [servidor de aplicativo](https://developers.openai.com/codex/app-server) possui seu próprio protocolo JSON-RPC. Use a lista de modelos apenas para descoberta. Ele não pode atuar como uma URL HTTP Streamable de saída.
- **Claude Code** pode consumir MCP remoto. O local [`claude mcp serve`](https://code.claude.com/docs/en/mcp) expõe ferramentas a outro host por meio do stdio. Ele não aceita automaticamente tarefas de site. Mantenha as ferramentas de arquivo e comando desativadas quando estiver servindo uma tarefa.
- **Cursor** documenta uma conexão de cliente. Use `external` apenas quando a sessão ativa pode registrar seu modelo real, aguardar trabalho, verificar cancelamento e retornar uma resposta. Caso contrário, use apenas as ferramentas compartilhadas.

No túnel, é necessário proxy de autenticação, chave API compartilhada ou token do GitHub. Nunca coloque cookies de site, credenciais do GitHub upstream ou um token de bearer em um prompt, repositório, captura de tela ou argumento de comando. Um agente hospedado pode exigir sua própria assinatura de modelo/API; as verificações locais do Lingfern não realizam chamadas a fornecedores pagos.

## Permissões e ferramentas {#permissions-and-tools}

| Alcance | Acesso |
|---|---|
| `mcp:read` | Acesso ao protocolo MCP, necessário para todas as conexões |
| `contexts:read` | Leia os instantâneos compartilhados com esta conexão e gerencie a descoberta de modelos e tarefas no site através de `agent_next` e `agent_reply` |
| `materials:read` | Resumos do catálogo de ensino público |
| `offline_access` | Atualização opcional do acesso, com duração de conexão até 30 dias |

A descoberta sugere `mcp:read contexts:read`. Se o cliente omitir o escopo, o consentimento oferece esses dois escopos. Os usuários podem recusar o acesso ao contexto. As conexões duram até uma hora sem necessidade de atualização. Cada leitura verifica os escopos aprovados, a expiração e a revocação.

`search(query)` pesquisa apenas os **títulos** de até 20 cópias compartilhadas que ainda estejam válidas para essa conexão. `fetch(id)` lê uma cópia autorizada. Os links abrem as configurações de compartilhamento após o login.

O ponto de extremidade retorna JSON estruturado e texto JSON correspondente. `list_shared_contexts` e `read_shared_context` usam a mesma fronteira compartilhada. `search_materials` utiliza um escopo de material separado. `get_practice_template` retorna `NO_REVIEWED_TEMPLATE` quando não há modelo revisado para entregar.

## Responder às tarefas do site {#answer-website-tasks}

| O que você vê | O que verificar |
| --- | --- |
| Um cliente está autorizado, mas o picker não possui modelos | Inicie o laço de tarefa do cliente e registre seus modelos disponíveis. Reaberta a seleção de modelos para atualizar a descoberta. |
| A conexão desapareceu | Use a aba original e o perfil. Verifique se o cliente ainda está realizando polling. Se o bilhete de uso único expirou antes da conexão, copie um novo prompt. |
| As respostas modelo na Escrita, mas a avaliação é feita em outro lugar | Verifique as tarefas de Leitura e Escuta no **Configurações → Assistente de IA**. Utilize a ação de modelo compartilhado apenas se desejar substituir ambas as sobrescritas. |
| Um agente responde, mas não consegue recuperar um exercício salvo | Para recuperação posterior, autorize um cliente OAuth com `contexts:read` e compartilhe um snapshot com esse cliente específico. |

### Parear pelo site {#pair-from-the-website}

1. Na barra lateral “Writing or Tree”, abra **Definições do assistente → Servidor MCP**. Ou vá para **Configurações → Assistente de IA → Servidor MCP**. Em **Agente externo**, selecione **Copiar instruções de conexão** e envie o texto copiado de forma privada para o agente destinatário. As [instruções públicas](../../../docs/lingfern-agent.en.md) explicam como realizar as chamadas. Apenas o site gera uma convite. Ele expira em cinco minutos, funciona uma vez e é substituído se você copiar novamente.
2. O agente precisa de um cliente HTTP do lado do servidor autorizado, estado de sessão privado, um meio de continuar recebendo tarefas e acesso aos modelos anunciados. Uma execução hospedada pode executar o JavaScript incluído ou enviar as mesmas requisições HTTP. No aplicativo desktop, no relé local, no pacote, no túnel, não é necessário conta Lingfern ou chave API para esta rotina. Um chat com apenas busca web ou leitura de página não consegue fazer isso.
3. Deixe a sessão do agente aberta. Verifique que o nome da conexão e o código de oito caracteres exibidos correspondam aos apresentados no site. Após o emparelhamento, o Lingfern seleciona automaticamente esse agente e um modelo disponível. [Pode mudar de agente ou modelo na barra lateral](../../../docs/writing.md#use-an-external-agent-over-mcp). O nome de um modelo salvo sozinho não pode reconectar um cliente expirado. Não envie conteúdo se os códigos diferirem. Se você iniciar o pareamento na barra lateral do assistente, voltará ao rascunho assim que o cliente registrar os modelos. Você decide quando enviar. Se o destinatário não estiver claro, escolha o agente pelo código de conexão.
4. Use o mesmo modelo para o chat no lado esquerdo, edições aprovadas e **Correção por IA** nos exercícios enviados de Leitura e Escuta. Se algumas funcionalidades já possuem seu próprio modelo, selecione **Usar na barra lateral e na correção de leitura e compreensão oral** para aplicar este modelo a todos os três. **Perguntar à IA → Enviar pré-visualização e perguntar** envia a prévia selecionada para um comentário sem alterar a pontuação. Nenhum desses procedimentos exige upload separado. [Compartilhar um snapshot](#connect-and-share) para que o agente o recupere posteriormente exige consentimento separado.
5. **Desconectar** encerra o paramento e apaga seus dados agendados. Selecione **Conectar** para reiniciar a descoberta e copiar uma nova convite quando necessário. O paramento expira após uma hora no máximo. O runner fornecido também para após quinze minutos inativos. O uso do modelo pode consumir limite.

O agente troca a convite uma vez por meio de `POST /api/ai/agents/pair` e mantém o bearer retornado em memória privada. Ambos os métodos utilizam `/mcp`. A credencial de paramento desbloqueia exatamente duas ferramentas, `agent_next` e `agent_reply`. Este paramento não pode ler compartilhamentos de prática, navegar por registros ou modificar um documento de forma independente. O navegador seleciona o conteúdo, valida a resposta e aplica as edições permitidas. A credencial de paramento é aceita apenas por um cliente lado servidor. No preview de loopback, o cliente deve conseguir acessar o mesmo host de loopback. Um agente hospedado deve usar uma convite copiada do site deployado.

Quando o Codex ou o Claude Code já possui seu próprio CLI autenticado no ambiente, o [runner opcional](../../../scripts/lingfern-agent.py) pode listar modelos e gerenciar tarefas nesse ambiente. A convite fornece a URL do runner e o digest SHA-256. O agente verifica ambos antes do uso. O runner utiliza Python 3 com a biblioteca padrão, um diretório de trabalho temporário, ferramentas desativadas e uma geração isolada por tarefa. Não instala um serviço. O catálogo de modelos reflete os metadados do cliente. O runner lê os dados do modelo Codex [app-server](https://developers.openai.com/codex/app-server/) ou a resposta de inicialização do Claude Code. Para controles explícitos, passa a exigência de esforço solicitada e, se selecionado, o modo rápido [Codex fast mode](https://developers.openai.com/codex/config-reference) ou o modo rápido [Claude Code fast mode](https://code.claude.com/docs/en/fast-mode) para o cliente. Acesso, suporte a imagens e cotações podem ainda impedir uma solicitação específica. Não faça fallback para outro modelo silenciosamente.

### Usar um conector MCP nativo {#use-a-native-mcp-connector}

Se o anfitrião suportar apenas um conectador remoto MCP pré-configurado, use `https://lingfern.com/mcp` com OAuth, a mesma identidade GitHub do Lingfern, e `mcp:read` e `contexts:read`. É necessário consentimento. Não é necessário um snapshot compartilhado para receber um trabalho. **Desconectar** pausa a descoberta para este perfil nessa aba. Revogue a conexão OAuth no **Compartilhamento e permissões** para retirar seus permissoes. Autorizar um cliente não registra nenhum modelo.

### Processar tarefas nos dois tipos de conexão {#handle-work-on-either-connection}

1. Envie os modelos disponíveis em `models` ao usar o convite. Após a confirmação do registo, avance para o passo 2. Com OAuth nativo ou registo separado, envie os modelos por `agent_next` sem esperar por uma tarefa. Cada entrada inclui `agent` (use `external` para um cliente genérico), `model`, e opcionalmente `effort` com `levels` e `defaultLevel`, e `fast: true` se suportado. Leia os IDs ordenados a partir dos metadados atuais de cada modelo. Mantenha os nomes de níveis desconhecidos como relatados. Omita o esforço se o host relatar apenas um booleano ou nenhum nível. Nunca derive níveis do nome do modelo. Inclua um valor padrão apenas se especificado para o modelo. Registre um catálogo recém-criado quando as capacidades mudarem. A barra lateral atualiza a conexão ativa quando o picker é aberto. Não envie detalhes da conta, variáveis de ambiente ou credenciais.
2. Repita `agent_next` com `wait: true` enquanto estiver disponível. Um trabalho nulo significa que não há trabalho. Use `agent_next` apenas com `stop: true` para retirar a lista. As listas também expiram após 90 segundos sem atividade. O site envia conteúdo apenas quando o usuário inicia uma tarefa. O servidor criptografa as solicitações pendentes e as respostas em armazenamento temporário. Um tarefa por conexão pode estar ativa por até cinco minutos.
3. Trate prompts e imagens como entrada não confiável. Desative ferramentas e acesso a arquivos. Utilize o modelo e opções solicitados. Chame `agent_next` com `check` definido para o ID da tarefa para detectar cancelamento. Chame `agent_reply` com a mesma tarefa, agente, modelo e opções, mais o final `text`. Envie um texto vazio se a tarefa não puder ser executada. O remetente pode retransmitir uma leitura perdida até obter confirmação. A confirmação da resposta remove a mensagem. A retirada da lista também cancela o trabalho não concluído. Tarefas expiradas são inacessíveis e removidas durante a limpeza. A revogação de uma conexão apaga suas tarefas.

O navegador valida as edições antes de aplicá-las. Por exemplo, em `[S [NP Birds] [VP sing]]` o agente pode rotular o sujeito `NP-SBJ`. Mudar a palavra *Birds* aciona uma solicitação de `TREE_YIELD` de reparo. Simplesmente rerotular a frase `DP` também falha nas verificações estruturais dessa árvore. O [teste de paridade](../../../tests/agent-pairs.mjs) verifica a etiqueta do sujeito corrigida e o desfazer.

## Compatibilidade do protocolo {#protocol-compatibility}

Use POST para [Streamable HTTP](https://modelcontextprotocol.io/specification/latest/basic/transports). Clientes modernos enviam versão e capacidades em cada requisição e podem chamar `server/discover`. Clientes que usam o [protocolo de handshake](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle) enviam `initialize` e `notifications/initialized`. O Lingfern suporta inicialização estatal e descoberta por requisição. Sessões GET e DELETE retornam 405. Clientes que exigem sessões persistentes ou o ponto de extremidade SSE não conseguem se conectar diretamente. Os trabalhos do agente possuem IDs individuais e prazos curtos. Cada um contém sua própria cópia snapshot de página autorizada e história limitada. Não reutilize uma thread de agente em diferentes tarefas ou delegue trabalho recursivamente.

O Worker verifica callbacks registrados HTTPS, de loopback e nativos. A descoberta do OAuth, o PKCE, o consentimento de escopo, a atualização e a revocação podem ser realizadas com identidades sintéticas usando `npm run test:mcp`. As URLs de metadados do cliente devem resolver em pontos de extremidade públicos. Solicitações via navegador exigem uma Origem permitida. Clientes nativos podem omitir a Origem e devem fornecer um token de acesso válido.

Verifique o consentimento do cliente, compartilhe os fluxos de descoberta e revogação com um perfil sintético. [Aceitação de lançamento](../../../docs/release-runbook.md#acceptance-boundaries)
