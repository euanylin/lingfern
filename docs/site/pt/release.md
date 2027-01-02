---
title: "Validação de versões e recuperação do Lingfern"
description: "Guia de manutenção para confirmar a autorização, verificar a versão candidata, registrar a implantação e a sincronização do código e delimitar a recuperação."
---

Use este procedimento para uma publicação autorizada ou para recuperar o site em produção. Verifique o código-fonte em uso e o estado da implantação. [Configuração local e verificações](../../../docs/development.md)

## Escopo da validação {#acceptance-boundaries}

Reutilize a evidência aceita apenas quando o código-fonte, a configuração e o comportamento que ela abrange ainda estão alinhados. A validação habitual do site inclui testes locais de regressão da acessibilidade e do layout responsivo. Uma matriz separada com dispositivo físico, operador ou revisão é necessária apenas quando o mantenedor define esse escopo.

Valide o login real e a sincronização entre dispositivos com uma conta e um repositório de teste autorizados. Verifique o isolamento de contas, as alterações simultâneas sem conexão, as novas tentativas e a exclusão. Use compartilhamentos de teste de curta duração para verificar a descoberta, a expiração e a revogação via MCP, além da rejeição de tokens Bearer inválidos. A observação prolongada até a expiração natural, a recuperação após a perda de chaves e o desempenho da rede em todo o país exigem evidências próprias.

As avaliações pedagógicas e as auditorias das fontes confirmam a cobertura apenas para as combinações de tarefas e fontes examinadas. Informe separadamente o desempenho observado na prática, o nível de proficiência e os resultados de aprendizagem. [Matriz de cobertura pedagógica](../../../docs/teaching-coverage-matrix.md)

Escolha as [verificações locais](../../../docs/development.md#checks) adequadas às funções afetadas. Quando aplicável, teste as falhas de transações e de importação, os conflitos, a exclusão e a reaplicação de eventos, o isolamento de contas, a expiração e a revogação de permissões e a recuperação após uma atualização offline. Registre separadamente os resultados das simulações e dos testes com o provedor real.

## Autorização e ordem das etapas {#authorization-and-order}

O pedido de publicação do site autoriza as verificações locais aplicáveis, a implantação direta na Cloudflare com validação e a sincronização do mesmo código com o GitHub sem executar o GitHub CI, nessa ordem. Use a exceção limitada para as verificações de main apenas se necessário. Faça a preparação e os testes locais na prévia local.

Se as únicas alterações forem na documentação que fica fora da compilação e dos recursos servidos pelo site, use os [testes do repositório](../../../tests/repository.test.mjs). A publicação exclusiva do código-fonte exige autorização separada. A exceção para a verificação da branch main limita-se à sequência validada de publicação do site.

As configurações geram [instruções de conexão](../../../src/app/api/agentPrompt.ts) com base nos métodos disponíveis. A compilação extrai o conector HTTP dos clientes hospedados do [guia do agente](../../../docs/lingfern-agent.en.md). [Sobre, os créditos e as descrições traduzidas da página](../../../docs/development.md#guides-and-about) também estão disponíveis no site, assim como os avisos em `public/`.

Mantenha os fluxos Checks e Deploy desativados no GitHub. Preserve os [controles de verificação](../../../tests/ci-verification.test.mjs) e limite os privilégios das credenciais ao mínimo necessário. Ativar, iniciar ou executar novamente um fluxo exige autorização expressa do responsável pelo projeto. Inclua `[skip ci]` na mensagem do commit como proteção adicional.

Mudanças em recurso/conta/domínio, novas migrações incompatíveis, rotação de segredos, restauração de dados de produção, ações destrutivas ou exceções mais amplas às proteções exigem autorização expressa e separada. A publicação de rotina preserva a conta existente, o Worker, o domínio, os bindings e os segredos estáveis. Nunca solicite valores de segredo em chat.

## 1. Preparar o código-fonte exato {#1-prepare-the-exact-source}

1. Verifique a cópia de trabalho, o último commit da branch remota, a proteção da branch e o estado da Cloudflare. Preserve as mudanças ainda não registradas em commits e o histórico do Git. Não use reset, clean ou force-push. Siga o [procedimento de backup do projeto](../../../docs/project-backups.md) antes de editar e antes da entrega, salvo dispensa expressa do responsável.
2. Conclua as [verificações locais](../../../docs/development.md#checks) aplicáveis sem alterar o código durante os testes.
3. Confira os arquivos permitidos para exportação em `scripts/release-files.mjs`. O comando `npm run release:files -- --check` verifica o código autorizado sem criar uma cópia. Se a publicação exigir uma exportação, informe um novo caminho absoluto. Use o inventário que o script gera a partir do código revisado.
4. Registre os hashes do código, da configuração e das migrações, as versões do Node e do arquivo de bloqueio de dependências, o catálogo de recursos, as opções de build, o tamanho e o SHA de cada arquivo publicado. Exclua originais e evidências privados, credenciais, perfis reais, dados do navegador, backups, dependências e resultados de diagnóstico. Mantenha os avisos de terceiros e as restrições de publicação específicas de cada fonte. Fontes inalteradas dispensam uma nova auditoria geral de direitos.
5. Para publicar o site, compile o código revisado uma única vez. Execute `npm run check:dist`, `npm run deploy:check` e `npm run test:worker -- --isolated` sobre o resultado. Se os arquivos de entrada e de saída não mudaram, reutilize os resultados das [verificações locais](../../../docs/development.md#checks). A simulação da implantação verifica o empacotamento. Veja abaixo as verificações de homologação e produção.

## 2. Preservar a configuração de produção {#2-preserve-production-configuration}

Revise a [configuração do Worker](../../../wrangler.jsonc) em relação aos [controles de publicação](../../../scripts/release-config.mjs) e aos [testes de isolamento local](../../../tests/repository.test.mjs). A [configuração da identidade](../../../worker/identity-setup.md) abrange callbacks, permissões e tratamento de chaves.

Em uma publicação normal, não repita migrações já aplicadas nem exporte dados privados de produção. Quando os componentes afetados mudarem, confira os requisitos de migração e recuperação. Reverter o código não desfaz alterações no D1 nem nas chaves.

## 3. Implantar e verificar {#3-deploy-and-verify}

Para publicar do computador local, use a sessão atual da Cloudflare e chame as [funções de publicação protegidas](../../../scripts/deploy-verified.mjs) com operações autenticadas do Wrangler. O ponto de entrada da CLI e `npm run deploy` exigem um ambiente protegido do GitHub Actions. [Testes de homologação, entrada em produção e reversão](../../../tests/deployment.test.mjs)

1. Registre a implantação e a configuração atuais. Passe o ID da versão ativa do Worker para `capturePublicEntry`. Em `/today`, `X-Lingfern-Version` deve corresponder a esse ID. As respostas de `/today` e `/sw.js` devem ter conteúdo. Guarde os tamanhos em bytes e os hashes para conferir na recuperação.
2. Compare o site em homologação e o site em produção com a mesma compilação verificada e preservada sem alterações. Antes de aceitar o resultado, confira novamente se houve alterações simultâneas.
3. Verifique os controles afetados em produção com perfis isolados e dados sintéticos. Conforme o caso, teste a atualização do aplicativo instalado, o uso offline e a preservação dos dados. Mantenha os recursos imutáveis exigidos pelos instantâneos instalados compatíveis. Não consulte nem sobrescreva registros de alunos reais.

Cloudflare escolhe o Worker e seu conjunto de ativos por solicitação. Uma verificação ordinária bem-sucedida cobre os locais que processaram as solicitações de teste. Solicitações relacionadas podem usar brevemente versões diferentes durante mudanças de tráfego. [Desalinhamento de versão do Cloudflare e ativos estáticos](https://developers.cloudflare.com/workers/versions-and-deployments/version-skew/)

Em caso de falha, o processo compartilhado só pode reverter a própria implantação de homologação ou produção identificada por uma marca exclusiva. Verifique o ID original do Worker em `/today` e compare os tamanhos em bytes e os hashes das duas respostas com os valores salvos. Nunca sobrescreva a implantação de outro operador. Se o prazo expirar ou o resultado for incerto, confira a operação em andamento antes de repetir um envio, uma mudança de tráfego ou um push. Suspenda as alterações em caso de bloqueio, credenciais inválidas ou acesso negado. Siga as instruções do provedor sobre novas tentativas ou redefinições sem trocar de conta ou de token.

## 4. Sincronizar o GitHub sem executar a CI {#4-synchronize-github-without-ci}

Após a validação em produção, sincronize o mesmo código revisado em um único novo commit com `[skip ci]`. Faça uma transferência em lote e uma comparação completa da árvore remota. Verifique mudanças inesperadas de estado dos fluxos antes de prosseguir.

Se a verificação obrigatória `checks` bloquear a atualização de main, a autorização vigente cobre apenas a exceção a seguir.

1. Salve o SHA completo do último commit de main e a resposta integral das regras de proteção da branch.
2. Registre a alteração e flexibilize temporariamente apenas a exigência `checks` para o fast-forward específico já verificado. Mantenha as demais proteções, a aplicação das regras aos administradores e as proibições de force-push, exclusão da branch e desvio das regras por administradores.
3. Faça somente fast-forward sem forçar o push. Pare se o último commit ou as regras de proteção mudarem ou apresentarem conflito.
4. Qualquer que seja o resultado, restaure imediatamente a exigência original em `finally` e compare as respostas completas de proteção antes e depois da operação. Se a restauração falhar, o trabalho continua pendente e exige solução imediata.

Não crie PRs redundantes nem status de sucesso fictícios. Confirme em uma única consulta delimitada que não houve execuções do Actions para o SHA do código. Remova apenas as branches concluídas desta tarefa com autorização expressa e após verificar o SHA esperado. Se a sincronização com o GitHub falhar após a aceitação na Cloudflare, corrija a sincronização sem reimplantar nem reverter o site.

Registre as evidências que identificam o código e o build, a versão e a implantação na Cloudflare, os resultados da validação dos recursos e das rotas, o commit no GitHub, o número de execuções dos fluxos de trabalho, a restauração da proteção da branch e as ações de recuperação realizadas. Use a [regra de entrega da prévia local](../../../AGENTS.md) na resposta final.

## Limites da recuperação {#recovery-boundaries}

| Falha | Escopo de recuperação | Prova exigida |
|---|---|---|
| Falha no frontend ou no Worker | O processo protegido reverte apenas a própria implantação malsucedida. Uma reversão manual exige escopo expressamente autorizado | Implantação anterior correta, arquivo de entrada, Service Worker e recursos verificados. Revogações preservadas |
| Esquema incompatível | Interrompa as gravações afetadas. Aplique uma correção revisada ou faça uma restauração isolada com autorização separada | Sessões e revogações oficiais preservadas. Reverter o código não desfaz alterações no D1 |
| Recurso imutável ausente | Restaure os bytes originais e o catálogo aprovados | Hashes idênticos e reabertura segura dos instantâneos instalados compatíveis |
| Perda ou rotação de chave | Use planos distintos para a chave de tokens e a de compartilhamento | Nenhuma permissão expirada ou revogada é reativada. Os instantâneos do projeto não contêm chaves |
| Falha no navegador ou perfil | Exporte os dados preservados, verifique e importe em um novo perfil | Perfil original intacto. Respostas, instantâneos e restrições rigorosas de dispositivo preservados |
| Serviço remoto indisponível ou cota esgotada | Preserve os IDs dos lotes pendentes e o estado das tentativas limitadas | O uso de materiais instalados, o salvamento local e a exportação continuam disponíveis |

Use o [guia de backup do projeto](../../../docs/project-backups.md) para restaurar o código-fonte local e verificar os arquivos excluídos do backup e as regras de retenção.
