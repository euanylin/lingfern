---
title: "Autenticação, sincronização com o GitHub e MCP"
description: "Verifique o acesso pelo GitHub, a sincronização com um repositório privado e as conexões MCP em ambiente isolado. Confira os ajustes de produção."
---

Para `https://lingfern.com`, reutiliza a GitHub App e as associações do Worker em produção. [`wrangler.jsonc`](../../../wrangler.jsonc) lista as associações e os identificadores públicos da aplicação. O guia de [publicação e recuperação](../../../docs/release-runbook.md) indica as autorizações e as [verificações com serviços reais](../../../docs/release-runbook.md#acceptance-boundaries). Regista os resultados de cada implementação em separado.

## Desenvolvimento local {#local-development}

A aprendizagem local não exige credenciais remotas.

Para uma visualização que utiliza o estado de identidade local, aplique as migrações atuais no banco de dados emulado:

```sh
npx wrangler d1 migrations apply lingfern-identity-local --env local --local
```

Inicia a [pré-visualização local ou os servidores de desenvolvimento](../../../docs/development.md#local-preview). Usa um perfil temporário do navegador para testar a API. Ao verificar os dados guardados, mantém o protocolo, o anfitrião e a porta da interface.

Para iniciar sessão localmente com o GitHub, usa uma GitHub App de desenvolvimento autorizada em separado. Define `http://127.0.0.1:8787/api/auth/callback` como URL de callback e `/api/auth/setup` como caminho de regresso após a instalação. Num teste autorizado com o serviço real, usa um repositório privado dedicado. Permite apenas a leitura de Metadata e a leitura e escrita de Contents. Ativa a expiração dos tokens. Não concedas permissões de correio eletrónico, administração, fluxos de trabalho, criação ou eliminação de repositórios.

Guarda os valores de desenvolvimento autorizados em `.dev.vars.local`, que o Git ignora. Não incluas credenciais do servidor no Git, em conversas, variáveis `VITE_*`, capturas de ecrã ou cópias de segurança.

| Variável/ligação | Objetivo |
|---|---|
| `GITHUB_CLIENT_ID` | ID público de cliente da GitHub App |
| `GITHUB_CLIENT_SECRET` | Troca de códigos de autorização e gestão de tokens no servidor |
| `GITHUB_WEBHOOK_SECRET` | Verificação da assinatura do webhook com o corpo original do pedido |
| `TOKEN_ENCRYPTION_KEY` | Chave estável para os tokens do GitHub. Codifica 32 bytes aleatórios em Base64 padrão |
| `SHARE_ENCRYPTION_KEY` | Outra chave estável para partilhas temporárias, pedidos e respostas de agentes. Codifica outros 32 bytes aleatórios em Base64 padrão |
| `GITHUB_APP_SLUG` | Nome curto público e verificado da aplicação, opcional. Na ausência deste, usam-se as definições de instalação |
| `SYNC_ENABLED` | A sincronização requer `true` e todas as associações e segredos necessários para a autenticação |

## Manutenção em produção {#production-maintenance}

Obtém autorização explícita antes de alterar recursos, domínios, credenciais ou migrações. Verifica a configuração afetada e mantém os identificadores de produção. Guarda os segredos no Worker e exclui-os das exportações de código e dos recursos da interface. Os comandos de configuração de segredos podem carregar ou implementar o Worker. Segue o procedimento de produção aprovado.

Mantém as duas chaves distintas e estáveis. Se perderes a chave dos tokens, os tokens do GitHub guardados deixam de ser legíveis. Mudar a chave de partilha torna ilegíveis os instantâneos existentes e os dados das tarefas pendentes dos agentes. Revoga as autorizações afetadas ou deixa-as expirar de acordo com o plano de recuperação revisto. O servidor gere a cifragem e pode decifrar os dados. Não há cifragem de ponta a ponta. Reverter o código não recupera as chaves nem os dados do D1.

| Ponto de extremidade | Objetivo |
|---|---|
| `/api/auth/callback` | Callback de autorização do GitHub |
| `GET /api/auth/setup` | Verificar a conta e as permissões da GitHub App instalada e voltar às definições |
| `POST /api/sync/inspect` | Confirmar que o repositório selecionado é privado e verificar as permissões de acesso, o conteúdo e o marcador de perfil, se existir |
| `POST /api/sync/bind` | Após a confirmação, voltar a verificar o repositório, criar `profile.json` se o ficheiro não existir e guardar o vínculo |
| `/api/auth/webhook` | Webhook assinado pelo GitHub |
| `/mcp` | MCP por Streamable HTTP para instantâneos partilhados, ferramentas do catálogo e tarefas de agentes |
| `GET /api/ai/agents?discover=1` | Verificar a disponibilidade do emparelhamento e os clientes ativos neste navegador e grupo de separadores. Com a sessão iniciada também se veem os clientes OAuth autorizados |
| `POST /api/ai/agents/pair` | Emitir um código de utilização única, resgatá-lo no cliente previsto ou desligar o cliente emparelhado |
| `POST /api/ai/agents/pair/{connectionId}` | Enviar, consultar, confirmar ou cancelar uma tarefa emparelhada com o cookie do navegador e o grupo de separadores |
| `POST /api/ai/agents/{connectionId}` | Gerir uma tarefa do cliente OAuth com a sessão do site e o token CSRF |
| `/oauth/authorize`, `/oauth/resume`, `/oauth/token`, `/oauth/register` | Autorização do fornecedor, retoma da autorização após o início de sessão, emissão de tokens e registo do cliente |
| `/.well-known/oauth-authorization-server`, `/.well-known/oauth-protected-resource`, `/.well-known/oauth-protected-resource/mcp` | Descoberta de OAuth |

Usa um endereço HTTPS autorizado e acessível ao GitHub. Mantém a verificação SSL ativa. Seleciona o evento `repository`. O GitHub também envia `github_app_authorization`, `installation` e `installation_repositories`. O GitHub não consegue enviar webhooks diretamente para localhost. Não adiciones um túnel de acesso.

## Conexões MCP no editor {#writing-mcp-connections}

A mesma ligação pode servir para escrever, criar árvores e companheiros e avaliar exercícios de leitura ou compreensão oral. O emparelhamento com o site, o acesso por OAuth a exercícios partilhados e as chamadas a ferramentas externas têm permissões distintas. Consulta o [guia de clientes](../../../docs/mcp-clients.md).

Antes de ativar os [modelos de agentes externos](../../../docs/mcp-clients.md#answer-website-tasks), aplica as migrações autorizadas do [agente OAuth](../../../worker/migrations/0009_mcp_agents.sql) e do [emparelhamento com o site](../../../worker/migrations/0010_agent_pairs.sql) à base de dados `AUTH_DB` configurada. Define a chave estável `SHARE_ENCRYPTION_KEY` indicada acima. Encaminha `/api/*` e `/mcp` pelo Worker sem usar a cache. Preserva os cookies e cabeçalhos da mesma origem. O site e o agente ligam-se à origem publicada. O estudante dispensa um intermediário local. O alojamento exclusivamente estático não executa estes endpoints.

O site emite convites de utilização única através de `/api/ai/agents/pair`. Os clientes ligam-se a `/mcp`. O token de emparelhamento só permite `agent_next` e `agent_reply`. O Worker verifica o prefixo reservado, o hash guardado e o prazo de validade sem recorrer às permissões da conta. O OAuth usa o recurso protegido e os âmbitos `mcp:read` e `contexts:read`. Nenhum dos métodos exige uma entrada na lista de ferramentas externas autorizadas. A pré-visualização local pode criar tabelas de emparelhamento isoladas e uma chave temporária. Inicia uma nova sessão depois de a reiniciares. Nunca atives `LOCAL_AUTH` numa implementação pública.

Define `WRITING_MCP_ENDPOINTS` com os URL HTTPS de confiança para escrita, árvores, criações de crescimento e avaliação de exercícios, separados por vírgulas. Cada URL completo, incluindo o caminho, tem de coincidir com o indicado em **Servidor MCP → Ferramentas externas** ou na extensão de escrita. Omite parâmetros de consulta, fragmentos, credenciais e portas explícitas. Uma lista vazia desativa a ligação a ferramentas externas. Se necessário, cada utilizador introduz o token Bearer nas definições da sua ligação. [Configuração do utilizador](../../../docs/writing.md#imported-extensions)

Para testar localmente, substitui o URL de exemplo em `npm run preview -- --var WRITING_MCP_ENDPOINTS:https://tools.example/mcp` pelo URL público do serviço de confiança. Nunca passes credenciais na linha de comandos. O proxy exige uma correspondência exata do URL e rejeita redirecionamentos. Limita os pedidos a destinos públicos e mantém a CSP de mesma origem. O proxy não consegue aceder ao endereço de loopback do estudante nem iniciar programas locais. Um serviço stdio precisa de uma ponte Streamable HTTP com autenticação e gestão independente. Nunca exponhas uma shell genérica, o sistema de ficheiros ou um proxy aberto.

Os pedidos a modelos e a ferramentas usam rotas distintas da mesma origem. O Worker autentica os pedidos ao modelo com a chave do fornecedor escolhido. Envia o token de curta duração de cada ferramenta apenas ao respetivo servidor autorizado. Exclui o corpo dos pedidos e os cabeçalhos de autorização dos registos, da cache e da análise de utilização. As tarefas emparelhadas usam o cookie do navegador e o grupo de separadores. As tarefas OAuth exigem sessão iniciada no site, proteção CSRF e autorização própria do cliente. As credenciais permanecem separadas. Os dados ficam cifrados até ao cancelamento, à confirmação de receção ou à limpeza após a expiração.

## Verificação após mudanças nesses caminhos {#verification-when-these-paths-change}

Executa `npm run test:sync` e `npm run test:mcp` com identidades de teste isoladas. Regista em separado os resultados dos testes autorizados com serviços reais. Consulta os [limites da verificação](../../../docs/release-runbook.md#acceptance-boundaries).

O teste opcional `npm run test:mcp -- --check-share-expiry` reduz para cinco minutos a validade de uma partilha de teste. Reserva tempo adicional para a preparação e as restantes [verificações do MCP e do ciclo de vida das partilhas](../../../tests/mcp-worker.mjs).
