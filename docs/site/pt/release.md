---
title: "Validação de versões e recuperação do Lingfern"
description: "Guia de manutenção para confirmar a autorização, verificar a versão candidata, registrar a implantação e a sincronização do código e delimitar a recuperação."
---

Use este procedimento para publicação autorizada ou recuperação de produção. Verifique o fonte ativo e o estado de implantação. [Configuração local e verificações](../../../docs/development.md)

## Escopo da validação {#acceptance-boundaries}

Reutilize a evidência aceita apenas quando o fonte, a configuração e o comportamento que ela abrange ainda estão alinhados. A aceitação routine de site inclui acessibilidade local e regressões de resposta. Uma matriz separada com dispositivo físico, operador ou revisão é necessária apenas quando o mantenedor define esse escopo.

Valide a identidade real e a sincronização em múltiplos dispositivos com uma conta sintética autorizada e um repositório. Inclua isolamento de conta, alterações of-line concorrentes, retentativa e exclusão. Use shares sintéticas de curta duração para verificar a expiração, descoberta, revocação e rejeição do portador do MCP. Observações com expiração natural prolongada, recuperação em caso de perda de chave e desempenho da rede nacional exigem evidências próprias.

Ensinar e auditorias de fontes estabelecem suporte para as combinações de tarefa e fonte verificadas. Relatar o comportamento de prática medido independentemente da competência ou resultados de aprendizagem. [Matriz de cobertura de ensino](../../../docs/teaching-coverage-matrix.md)

Escolha [verificações locais](../../../docs/development.md#checks) para o comportamento afetado. Aborde falhas de transação e importação, conflitos, exclusão e replay, isolamento de conta, expiração e revocação, e recuperação de atualizações fora-linha, quando aplicável. Registre os resultados sintéticos e dos provedores reais separadamente.

## Autorização e ordem das etapas {#authorization-and-order}

A solicitação de publicação de site autoriza esta sequência. Execute os checkes locais apropriados, verifique a implantação direta no Cloudflare, em seguida, sincronize a fonte idêntica para o GitHub sem CI do GitHub. Utilize a exceção de verificação principal limitada apenas quando necessário. A preparação e verificação locais utilizam a prévia local.

Para trabalho de documentação fora do build e dos ativos servidos do site, use os [testes do repositório](../../../tests/repository.test.mjs). Uma publicação de fonte independente exige seu próprio escopo autorizado. A exceção main-check abaixo é limitada à sequência de lançamento verificada do site.

As configurações geram [instruções de conexão](../../../src/app/api/agentPrompt.ts) com base nos métodos disponíveis. A compilação extrai o conector HTTP dos clientes hospedados do [guia do agente](../../../docs/lingfern-agent.en.md). [Sobre, os créditos e as descrições traduzidas da página](../../../docs/development.md#guides-and-about) também estão disponíveis no site, assim como as notificações abaixo de `public/`.

Mantenha Checks e Deploy desativados no GitHub. Preserve seus [guardas de verificação](../../../tests/ci-verification.test.mjs) e utilize segredos com princípio de menor privilégio. A ativação, dispatch ou reexecução de um workflow exige autorização explícita de mantenedor. Utilize `[skip ci]` como guarda adicional no commit.

Mudanças em recurso/conta/domínio, novas migrações incompatíveis, rotação de segredos, restauração de dados de produção, ações destrutivas ou bypasses de proteção ampliada precisam de escopo explícito. Publicação routine preserva a conta existente, o Worker, o domínio, os bindings e os segredos estáveis. Nunca solicite valores de segredo em chat.

## 1. Preparar o código-fonte exato {#1-prepare-the-exact-source}

1. Inspeccionar o checkout, o cabeçalho remoto atual, a proteção de ramo e o estado do Cloudflare. Preserve o trabalho não commitado e a história do Git. Não utilize reset, clean ou force-push. Siga o [procedimento de backup do projeto](../../../docs/project-backups.md) antes das edições e antes da entrega, a menos que o mantenedor exclua explicitamente os backups.
2. Conclua os [checkes locais](../../../docs/development.md#checks) aplicáveis na fonte estável.
3. Revise a fronteira atual de exportação em `scripts/release-files.mjs`. `npm run release:files -- --check` verifica a fonte permitida sem criar uma cópia. Se a publicação necessitar de exportação, passe um novo destino absoluto. Utilize a lista resolvida pelo script a partir da fonte revisada.
4. Registre hashes de fontes, versões do Node/lockfile, configurações e hashes de migração, catálogo de recursos, flags de build e o tamanho/SHA de todos os arquivos lançados. Exclua originais privados, evidências, credenciais, perfis reais, dados do navegador, backups, dependências e saídas de diagnóstico. Mantenha as notificações de terceiros e os registros de origem precisos; fontes inalteradas não necessitam de auditoria de direitos geral.
5. Para o lançamento de um site, compile uma única vez a partir da versão revisada. Execute `npm run check:dist`, `npm run deploy:check` e `npm run test:worker -- --isolated` no resultado obtido. Reuse esses resultados a partir de [verificações locais](../../../docs/development.md#checks) quando os inputs e saídas forem iguais. O teste em modo seco verifica o agrupamento. A aceitação em staging e produção segue abaixo.

## 2. Preservar a configuração de produção {#2-preserve-production-configuration}

Revise a [configuração do Worker](../../../wrangler.jsonc) em relação ao [guarda de lançamento](../../../scripts/release-config.mjs) e aos [testes de isolamento local](../../../tests/repository.test.mjs). A [configuração da identidade](../../../worker/identity-setup.md) abrange callbacks, permissões e tratamento de chaves.

Não execute novamente migrações existentes nem exporte dados privados de produção para uma versão comum. Verifique as necessidades de migração e recuperação quando esses caminhos realmente mudarem; o rollback do código não reversa alterações no D1 ou em chaves.

## 3. Implantar e verificar {#3-deploy-and-verify}

Use o login local Cloudflare com as [funções de lançamento protegidas](../../../scripts/deploy-verified.mjs). A entrada do CLI e `npm run deploy` exigem um contexto protegido do GitHub Actions. Para um lançamento local, use as funções compartilhadas com operações autenticadas do Wrangler. [Testes de staging, promoção e rollback](../../../tests/deployment.test.mjs)

1. Registre a atual implantação, configuração e hashes de entrada e Service Worker.
2. Verifique o candidato em etapa e o site promovido contra a mesma build fechada. Revise as alterações concorrentes antes de aceitar o resultado.
3. Verifique os controles de produção afetados e as configurações instaladas-atualizações/sem conexão/conservação de dados em perfis sintéticos isolados. Preserve os recursos imutáveis necessários para os snapshots instalados suportados. Não inspeccione nem sobrescreva registros reais de aprendizes.

Cloudflare escolhe o Worker e seu conjunto de ativos por solicitação. Uma verificação ordinária bem-sucedida cobre as localidades que trataram os probes. Solicitações relacionadas podem usar brevemente versões diferentes durante mudanças de tráfego. [Desalinhamento de versão do Cloudflare e ativos estáticos](https://developers.cloudflare.com/workers/versions-and-deployments/version-skew/)

Em caso de falha, o pipeline compartilhado poderá restaurar apenas a implantação estagio/promovida marcada de forma única e deve verificar a entrada/SW original. Nunca sobrescreva a operação de outro operador. Após timeout ou resultado desconhecido, verifique a operação existente antes de tentar novamente o upload, mudança de tráfego ou push. Pare as mutações em caso de suspensão, credenciais inválidas ou recusa de permissão; siga as orientações de retentção ou reinicialização do provedor sem alterar contas ou tokens.

## 4. Sincronizar o GitHub sem executar a CI {#4-synchronize-github-without-ci}

Após a aceitação em produção, sincronize a fonte revisada idêntica em um commit avançado marcado `[skip ci]`. Utilize uma transferência em lote e uma comparação completa da árvore remota. Verifique alterações inesperadas no estado do fluxo de trabalho antes de continuar.

Se os blocos de contexto exigidos `checks` forem mantidos, a aprovação geral abrange apenas esta exceção limitada:

1. Capture a resposta exata atual do cabeçalho principal e da proteção completa da ramificação.
2. Registre a alteração e relaxe apenas o contexto `checks` para o avanço rápido verificado. Mantenha a exigência de administrador e todas as configurações de proteção, incluindo as proibições contra force-push, exclusão e contorno por parte do administrador.
3. Avança rápido sem força; para em caso de cabeça alterada/contraditória ou regras de proteção.
4. Restaure imediatamente o requisito original em `finally` em todos os resultados e compare a resposta completa de proteção antes/depois. Uma falha na restauração é trabalho não concluído que exige resolução imediata.

Não crie um PR redundante ou status de sucesso sintético. Confirme zero execuções de Actions para o SHA de origem com uma leitura limitada. Limpe apenas ramificações concluídas com autorização explícita e proprietárias, verificando os checks de SHA esperado. Um falha na sincronização com o GitHub após uma aceitação saudável pelo Cloudflare é uma tarefa de fonte-sincronização, não um motivo para redeploys ou rollback do site.

Registre a fonte exata do código, a versão do Cloudflare utilizada, o processo de implantação, a aceitação dos recursos e das rotas, as commit no GitHub, o número de execuções do fluxo de trabalho, a restauração da proteção e qualquer tipo de recuperação possível. Use a [regra de entrega de prévia local](../../../AGENTS.md) para a resposta final.

## Limites da recuperação {#recovery-boundaries}

| Falha | Escopo de recuperação | Prova exigida |
|---|---|---|
| Frontend/Worker ruim | Pipeline com proteção recupera seu próprio tentativa falha; um rollback manual separado exige escopo explícito | Corrigir a versão anterior, entrada/SW/resources e manter as revocações |
| Esquema incompatível | Parar gravações afetadas; revisado o correto para frente ou aprovado separadamente a restauração isolada | Sessões e revocações autorizadas preservadas; o rollback do código não anula o D1 |
| Recursos imutáveis ausentes | Restaurar bytes aprovados imutáveis bytes/catalago | Hashes exatos e snapshots instalados com suporte são reabertos de forma segura |
| Chave perdida/rotacionada | Plano separado de token/chave de compartilhamento | Sem reativação de concessões expiradas/revogadas; os instantâneos de projeto não contêm chaves |
| Falha no navegador/perfil | Exportar dados mantidos; validar e importar para um novo perfil | Perfil original inalterado; respostas/registros e restrições de dispositivo rígido preservados |
| O tempo de inatividade/limite de uso | Manter IDs de lote pendentes e estado de tentativa limitado | Instalado aprendizado, salvamento local e exportação continuam |

Use o [guia de backup do projeto](../../../docs/project-backups.md) para a restauração das fontes locais, exclusões e retenções de dados.
