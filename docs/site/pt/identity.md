---
title: "Autenticação, sincronização com o GitHub e MCP"
description: "Verifique o acesso pelo GitHub, a sincronização com um repositório privado e as conexões MCP em ambiente isolado. Confira os ajustes de produção."
---

Reutilize os bindings existentes do GitHub App e do Worker para `https://lingfern.com`. [`wrangler.jsonc`](../../../wrangler.jsonc) lista os bindings e os identificadores públicos do App. [Lançamento e recuperação](../../../docs/release-runbook.md) define a autorização e [verificações do provedor real](../../../docs/release-runbook.md#acceptance-boundaries). Registre o resultado separadamente para cada implantação.

## Desenvolvimento local {#local-development}

A aprendizagem local não exige credenciais remotas.

Para uma visualização que utiliza o estado de identidade local, aplique as migrações atuais no banco de dados emulado:

```sh
npx wrangler d1 migrations apply lingfern-identity-local --env local --local
```

Inicie os [servidores de visualização local ou de desenvolvimento](../../../docs/development.md#local-preview). Utilize um perfil de navegador descartável para testes de API e mantenha a mesma origem do frontend ao verificar os dados salvos.

O login local real exige um aplicativo GitHub separadamente autorizado. O callback é `http://127.0.0.1:8787/api/auth/callback`, com retorno de instalação `/api/auth/setup`. Para uma verificação de fornecedor real autorizado, selecione um repositório privado dedicado com permissões de leitura de metadados, leitura/escrita de conteúdo e expiração de token. Mantenha o acesso a e-mail, administração, fluxo de trabalho, criação e exclusão de repositórios fora do App.

Coloque os valores das variáveis de desenvolvimento autorizadas em ignorados `.dev.vars.local`. Mantenha os valores do servidor fora do Git, chats, `VITE_*`, capturas de tela e backups.

| Variável/ligação | Objetivo |
|---|---|
| `GITHUB_CLIENT_ID` | Identificador do cliente do aplicativo público |
| `GITHUB_CLIENT_SECRET` | Operações de código/lado servidor/token |
| `GITHUB_WEBHOOK_SECRET` | Verificação de webhook com corpo bruto assinado |
| `TOKEN_ENCRYPTION_KEY` | Bytes aleatórios estáveis 32 em Base64 padrão para tokens do GitHub |
| `SHARE_ENCRYPTION_KEY` | Uma chave Base64 estável 32-byte para compartilhamentos temporários, solicitações e respostas do agente |
| `GITHUB_APP_SLUG` | Slug público verificado opcional; caso contrário, use as configurações de instalação |
| `SYNC_ENABLED` | Deve ser `true` juntamente com os bindings/segredos de identidade necessários para a disponibilidade do sincronização |

## Manutenção em produção {#production-maintenance}

Mudanças em recurso, domínio, credenciais e migração exigem aprovação concreta. Verifique a configuração afetada e mantenha os IDs de produção. Armazene segredos no Worker fora das exportações de fonte e dos ativos do frontend. Comandos de entrada secreta podem enviar ou implantar uma versão do Worker, portanto, siga o procedimento de produção aprovado.

As chaves de token e de compartilhamento devem permanecer distintas e estáveis. Perder a chave de token torna os tokens de upstream inlêveis; a rotação da chave de compartilhamento torna os snapshots existentes e os payloads pendentes para agentes inlêveis. Revogue/expire os concedimentos afetados sob um plano de rotação/recuperação revisado. A criptografia gerenciada pelo servidor não é criptografia de ponta a ponta; o rollback do código não restaura as chaves ou os dados D1.

| Ponto de extremidade | Objetivo |
|---|---|
| `/api/auth/callback` | Callback de autorização do GitHub |
| `/api/auth/setup` | Conta verificada/instalação/configuração do repositório |
| `/api/auth/webhook` | Webhook assinado do GitHub |
| `/mcp` | Streamable HTTP MCP para snapshots compartilhados, ferramentas de catálogo e tarefas de agente |
| `GET /api/ai/agents?discover=1` | Disponibilidade de parceria e clientes ativos para este navegador e aba. Uma sessão autenticada também pode descobrir clientes OAuth autorizados. |
| `POST /api/ai/agents/pair` | Emite um bilhete de uso único, reembolse-o ao cliente pretendido ou desconecte o cliente associado |
| `POST /api/ai/agents/pair/{connectionId}` | Envie, verifique, confirme ou cancle um trabalho emparelhado com o cookie do navegador e o grupo de abas |
| `POST /api/ai/agents/{connectionId}` | Gerencie um trabalho de cliente OAuth com a sessão do site e o token CSRF |
| `/oauth/authorize`, `/oauth/resume`, `/oauth/token`, `/oauth/register` | Autorização do provedor, resumo, token e registro do cliente |
| `/.well-known/oauth-authorization-server`, `/.well-known/oauth-protected-resource`, `/.well-known/oauth-protected-resource/mcp` | Descoberta de OAuth |

Webhooks exigem HTTPS e verificação SSL acessíveis. Selecione o evento `repository`; o GitHub fornece também `github_app_authorization`, `installation` e `installation_repositories`. Endereços localhost simples não recebem entregas; não adicione uma tunnel de acesso.

## Conexões MCP no editor {#writing-mcp-connections}

A mesma conexão pode ser usada para escrita, construção de árvores de estrutura, criação de acompanhantes e avaliação de leitura ou escuta. O pairing no site, o acesso OAuth a exercícios compartilhados e o acesso a ferramentas externas possuem permissões separadas. Consulte o [guia do cliente](../../../docs/mcp-clients.md) para os caminhos de configuração correspondentes.

Para [modelos de agente externos](../../../docs/mcp-clients.md#answer-website-tasks), aplique as migrações do [agente OAuth](../../../worker/migrations/0009_mcp_agents.sql) e [paramento de site](../../../worker/migrations/0010_agent_pairs.sql) na configuração do `AUTH_DB` antes de ativar o site. Defina o estável `SHARE_ENCRYPTION_KEY` acima. Mantenha `/api/*` e `/mcp` direcionados pelo Worker, preserve cookies e cabeçalhos do mesmo domínio, e ignore caches. O site e o agente conectam-se à origem deployada. Os aprendizes não precisam de um relé local. Um host estático não pode executar os endpoints.

O site emite convites de uso único por meio de `/api/ai/agents/pair`. Existe um único URL do MCP, `/mcp`. Um bearer de paramento pode utilizar apenas `agent_next` e `agent_reply`. O Worker verifica seu prefixo reservado e o digest e o aluguel armazenados, sem recorrer às permissões da conta. Os clientes OAuth utilizam os recursos protegidos e as escopas existentes, incluindo `mcp:read` e `contexts:read`. Nenhum dos rotas necessita de uma entrada na lista de permissões de saída. A visualização local exclusiva pode criar suas próprias tabelas de paramento isoladas e uma chave de criptografia volátil. Reinicie a sessão após reiniciar aquela prévia. Nunca ative `LOCAL_AUTH` em uma implantação pública.

Defina `WRITING_MCP_ENDPOINTS` como uma lista separada por vírgula de URLs de pontos de extremidade HTTPS confiáveis para conexões de saída do Writing, árvores de estrutura, artefatos de crescimento e avaliação de prática. Utilize a URL completa, incluindo o caminho, exatamente como inserido em **Servidor MCP → Ferramentas externas** ou a extensão Writing. Omita parâmetros de consulta, fragmentos, credenciais e ports explícitos. Uma lista permitida vazia desativa o adaptador de saída. Os usuários inserem qualquer token de acesso nos próprios controles de conexão. [Configuração do usuário](../../../docs/writing.md#imported-extensions)

Para testes locais, use `npm run preview -- --var WRITING_MCP_ENDPOINTS:https://tools.example/mcp` com a URL do serviço público confiável substituída. Nunca passe credenciais no comando de linha. O proxy verifica a URL exata e recusa redirecionamentos. Mantenha a rota de fetch exclusivamente pública e a política de origem segura (CSP). Não consegue alcançar o loopback do aprendiz ou iniciar um executável local. Um serviço stdio exige um bridge HTTP separado, autenticado e administrado. Nunca exponha uma shell genérica, sistema de arquivos ou proxy de encaminhamento aberto.

Solicitações de modelo e ferramenta usam rotas separadas com mesmo domínio. Apenas solicitações de ferramenta aprovadas podem transportar o token de autorização de curta duração do servidor. O Worker deve ver a chave do provedor selecionada para construir a autenticação upstream. Evite registrar corpos de requisição, cabeçalhos de autorização em logs, caches e análises. O caminho do agente utiliza a sessão do site autenticado, proteção CSRF e um grant OAuth separado. Armazena payloads de tarefas criptografados até a cancelação, confirmação ou limpeza por expiração. Os dois caminhos não trocam credenciais.

## Verificação após mudanças nesses caminhos {#verification-when-these-paths-change}

Use `npm run test:sync` e `npm run test:mcp` com identidades sintéticas isoladas. Registre qualquer evidência autorizada de fornecedor real separadamente. [Limites de aceitação](../../../docs/release-runbook.md#acceptance-boundaries)

Permita cinco minutos para o teste opcional de expiração acelerada com `npm run test:mcp -- --check-share-expiry`. [Verificações de ciclo de vida do MCP e compartilhamento](../../../tests/mcp-worker.mjs)
