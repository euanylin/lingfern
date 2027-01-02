---
title: "Desenvolvimento local e verificação do Lingfern"
description: "Inicie uma prévia local, verifique o site compilado e investigue falhas de carregamento ou conversão de documentos no ambiente de desenvolvimento."
---

## Prévia local {#local-preview}

Siga os [comandos de configuração](../../../README.md#readme-development) para compilar o site e abrir a página [Hoje](http://127.0.0.1:8787/today) em uma prévia local. Use a versão do Node.js indicada em [`.nvmrc`](../../../.nvmrc) e execute os comandos na raiz do repositório. Use perfis com dados fictícios.

Para ver as alterações em tempo real, execute `npm run dev` em outro terminal. O Vite encaminha as solicitações de API, MCP e OAuth ao Worker em `127.0.0.1:8787`. Cada porta tem seus próprios perfis locais. Se o login pelo GitHub estiver configurado, você voltará à porta 8787 após entrar.

Para enviar solicitações de IA ou parear um agente, abra o aplicativo em `127.0.0.1` na porta 8787 ou 5173. Ao executar o Playwright, reserve a porta 5173 para o servidor de testes e use `npm run dev -- --port 5197 --strictPort` apenas para visualizar a interface.

Na prévia local padrão, uma requisição a `/api/session` retorna HTTP 503 com `AUTH_NOT_CONFIGURED`. [Verificação do Worker](../../../scripts/check-worker.mjs) confirma essa resposta. Perfis locais, Hoje e Sobre continuam funcionando. Use `npm run test:mcp` para o cliente isolado e os fluxos de pareamento.

## Verificações {#checks}

```sh
npm run check -- --plan
npm run check
npm run check -- --full --browser
```

A [seleção dos testes](../../../scripts/local-check.mjs) considera os caminhos com mudanças ainda não incluídas em um commit. Use `--full` para incluir mudanças já registradas no Git, `--browser` para testar as interações e `--serial` para limitar o Vitest e o Playwright a um worker cada. O executor de testes integrado do Node mantém as próprias configurações de concorrência. A verificação local completa inclui lint, testes portáteis, validação da exportação do código-fonte, compilação, verificação dos recursos, simulação da implantação e testes com um Worker isolado. Ela não publica a compilação.

Os testes de preparação de materiais usam a biblioteca padrão do Python. Se `python3` não estiver disponível, as verificações que exigem Python serão ignoradas. Execute os scripts de verificação com `python3 -E`, sem `-O` nem `-OO`, para manter as asserções ativas mesmo quando `PYTHONOPTIMIZE` estiver definida.

| Verificações separadas | Quando usar |
| --- | --- |
| `npm run check:repo` | Verifique os links, os comandos e os rótulos na documentação. Você pode fazer isso antes de executar `npm ci`. |
| `npm run check:workflow` | Instale as dependências com `npm ci` e depois teste as alterações nos processos de backup, verificação e publicação. |
| `npm run test:source-evidence` | Verificação do preparo dos materiais com os originais mantidos fora da cópia de trabalho pública |
| `npm run test:worker -- --isolated` | Inicie um Worker local temporário usando o site construído, verifique as rotas públicas e privadas e confirme os arquivos ZIP de recursos sem utilizar a porta de visualização. |
| `npm run test:worker` · `npm run test:first-screen` | Compare a prévia da porta 8787 com `dist` e meça o carregamento de «Hoje» em um novo contexto do Chrome para cada um dos 14 idiomas. |
| `npm run test:sync` · `npm run test:mcp` | Teste a sincronização e o MCP com um Worker local, bancos de dados D1 temporários e provedores simulados. Adicione `-- --check-share-expiry` ao teste do MCP para verificar a expiração do compartilhamento. |
| `npm run worker:types -- --check` | Após configuração do Worker ou alterações no Wrangler |
| `npm run test:e2e -- tests/browser/writing` | Teste os recursos de escrita com a prévia do site compilado na porta 8787 e o servidor de dados de teste na porta 5173. |
| `npm run test:offline` · `npm run test:update` | Fixtures offline e recuperação de atualizações. Para comparar uma versão anterior use `node tests/sw-update.mjs --previous-dist=/path/to/previous/dist` |

A suíte completa de testes locais no navegador exige o Chrome e o motor WebKit do Playwright. Instale o WebKit com `npx playwright install webkit`. Compile antes de executar `npm run test:e2e`. A suite pode reutilizar uma prévia em execução em 8787 e um servidor **test-fixtures** em 5173. Um servidor Vite regular em 5173 fornece dados diferentes. Mantenha a build estável durante os testes. Execute `npm run test:offline` separadamente com a porta 8788 livre. Cada cópia local do projeto guarda os dados dos testes de navegador e offline no seu próprio diretório `output/test-fixtures`.

Use `node tests/sw-update.mjs --assistant-recovery --previous-dist=/path/to/previous/dist` com um build anterior distinto que inclua configurações de modelo compartilhado e MCP. Isso ativa uma atualização real do service worker em um perfil de navegador descartável, verifica a chave criptografada, as opções de modelo global e de leitura e o ponto de extremidade MCP em modo offline, depois testa a chave recuperada contra uma resposta sintética.

### Pacotes de produção {#production-bundles}

Execute `npm run build` seguido de `npm run check:dist`. A [verificação de recursos](../../../scripts/check-dist.mjs) verifica o service worker e os arquivos públicos. Cada arquivo JavaScript em `dist/assets` pode ter até 500.000 bytes, incluindo os workers de módulo e os arquivos de diagramas. O [agrupamento de módulos](../../../scripts/build-chunks.ts) permite carregar os dados de cada função e o código do editor sob demanda. A [divisão dos mecanismos](../../../scripts/bundle-modules.ts) trata das dependências ESM pré-empacotadas. Após alterar essas dependências, teste a edição de documentos do Word, a importação de PDFs e a recuperação offline na prévia do site compilado.

Se a atualização dos pacotes para download for interrompida, mantenha `content/resource-packs.json.retiring.tmp` e execute `npm run packs:build` novamente com os mesmos arquivos de entrada. Se um ZIP fora do catálogo impedir a atualização, verifique sua origem antes de movê-lo.

### Guias e página “About” {#guides-and-about}

O [guia em inglês](../../../README.md) e as 13 traduções em `docs/README.*.md` usam as mesmas âncoras e os mesmos destinos públicos. O guia em chinês simplificado usa `zh-CN` no nome do arquivo e `zh-Hans` nos [textos da interface](../../../src/locales/zh-Hans/messages.json). Use os nomes dos controles de cada idioma. Execute `npm run check:repo` para verificar os links, comandos e rótulos.

[Sobre](../../../src/app/About.tsx) exibe o mesmo [texto em inglês](../../../src/app/aboutCopy.ts) em todos os idiomas. O link de volta e os [metadados](../../../src/shared/seo.ts) seguem a linguagem da interface. Verifique o [catálogo de créditos](../../../content/about-credits.json) junto com os avisos das fontes. Alterar a página Sobre, os créditos, um aviso de licença publicado ou o arquivo `seo.json` de qualquer idioma afeta o site compilado. Após a compilação, execute `npx vitest run tests/aboutCredits.test.ts tests/seo.test.ts` e `npm run test:e2e -- tests/browser/about`. Inclua as [verificações offline](../../../tests/offline/about.spec.ts) para links de licença locais.

O [índice de dependências indiretas](../../../content/about-packages.json) é gerado pelos mapas de código-fonte da compilação para o navegador e pelas entradas dos módulos que contribuem com código para o service worker e o servidor. Execute `node scripts/about-packages.mjs` após um build para comparar o índice. Quando as dependências mudarem, execute `node scripts/about-packages.mjs --write`, revise a diferença e realize novamente o build. O [script de auditoria](../../../scripts/about-packages.mjs) mantém avisos de licença separados para cópias incorporadas do mesmo pacote. Revise os componentes WebAssembly, fontes, dados e ícones separadamente consultando os avisos de cada componente.

### Manutenção do site de documentação {#documentation-site}

A lista pública fica em `docs/site/catalogue.json`. Adicione os tutoriais em Markdown ao diretório `docs/site/<locale>` de cada idioma. Inclua `title` e `description` nos metadados iniciais. Mantenha os mesmos identificadores de artigo e de seção, como `{#check}`, em todos os idiomas. Use dados fictícios nas capturas de tela em `public/docs-media`. Exclua registros privados, notas históricas e fontes de uso restrito.

Atualize cada referência original e suas traduções em conjunto. Verifique os links, o código e os exemplos antes de alterar o hash SHA-256 `digest` do arquivo de origem e a data `updated`. Execute `npm run build` e `npm run test:worker -- --isolated`. Em `/docs`, teste o idioma do navegador e a escolha manual. Confira se o artigo abre sem JavaScript e se os links das seções funcionam após recarregar a página.

Para pacotes de modelos, mantenha o aviso incluído como `source` e omita `original`. Cada idioma, inclusive o inglês, tem uma edição de leitura separada. Editar o aviso mudaria a soma de verificação do pacote.

### Solicitações do assistente {#assistant-requests}

Escrever, estruturar árvores, criar companheiros e avaliar prática compartilham o [selecionador de modelo](../../../src/app/api/AssistantModels.tsx). Para modelos da API, as quatro rotas de assistente deixam a definição dos limites opcionais de saída a cargo do provedor. Anthropic Messages exige `max_tokens`. O Worker utiliza o valor do catálogo de modelos, consulta o modelo quando necessário e recorre a 8192 apenas se nenhum dos dois fornecer um valor. O cliente interrompe uma solicitação após cinco minutos sem dados. Streams ativas não têm limite de tempo geral. Os limites de memória continuam valendo para cada resposta em buffer, evento e conjunto de argumentos de ferramentas. Se o provedor interromper a geração por atingir o limite de comprimento, repita a solicitação manualmente.

Execute `node tests/assistant-worker.mjs` a partir da raiz do projeto. O [teste local do Worker](../../../tests/assistant-worker.mjs) intercepta todas as requisições de upstream. Cobre as quatro rotas de IA, incluindo Responses, mais um servidor de ferramenta SDK, correspondência exata com a lista de endereços permitidos, JSON e respostas streamadas, caracteres Unicode divididos entre blocos, erros do provedor, fallback de ferramenta e requisições concorrentes. Não exige chaves nem execução de prévia. Use as suítes de testes no navegador para verificar o funcionamento dos documentos, das árvores, dos companheiros e da avaliação.

O [pareamento pelo site](../../../worker/agentPairs.ts) e os [clientes OAuth](../../../docs/mcp-clients.md#use-a-native-mcp-connector) usam a mesma [implementação da fila de tarefas](../../../worker/agents.ts), com tabelas e autorizações separadas. O código de uso único estabelece apenas um destinatário de tarefas. O acesso pelo navegador exige o cookie HttpOnly da mesma origem e o grupo específico da aba e do perfil. O Worker armazena os hashes do convite, do token bearer do cliente e da prova do navegador. O conteúdo de tarefas e respostas pendentes é cifrado com AES-GCM, usando o destinatário, a tarefa e a direção como dados adicionais. Cada fila aceita uma tarefa ainda válida por vez. A atribuição muda o estado da tarefa de forma atômica. Uma [operação em lote do D1](https://developers.cloudflare.com/d1/worker-api/d1-database/#batch) grava em conjunto o estado da fila e as partes cifradas. A confirmação de recebimento elimina essas partes. [Pré-requisitos de implantação](../../../worker/identity-setup.md#writing-mcp-connections)

Após a compilação do site, execute `npm run test:mcp` para testar OAuth, pareamento pelo site, validação de opções, entrega de respostas e cancelamento. O [teste em navegador isolado](../../../tests/agent-pairs.mjs) intercepta todas as solicitações à origem pública e executa o [código de configuração](../../../docs/lingfern-agent.en.md) confiável com um agente simulado. O [teste do adaptador de linha de comando](../../../tests/browser/agent-pairing.spec.ts) usa `python3` e executáveis simulados em um PATH privado. Nenhum dos testes comprova acesso a um modelo externo. O [servidor do aplicativo Codex](https://developers.openai.com/codex/app-server) fornece metadados. A geração usa [Codex exec](https://developers.openai.com/codex/cli/reference) ou o [modo de impressão do Claude Code](https://code.claude.com/docs/en/cli-reference) somente quando o agente correspondente executa o utilitário opcional. Não passe dados de tarefas ou imagens como argumentos de processos.

O [controle das solicitações](../../../src/app/api/request.ts) e a [validação](../../../src/app/api/turn.ts) seguem os padrões de cancelamento e correção do [chat da Vercel](https://github.com/vercel/ai/blob/main/packages/ai/src/ui/chat.ts) e do [analisador de chamadas de ferramentas](https://github.com/vercel/ai/blob/main/packages/ai/src/generate-text/parse-tool-call.ts). Uma solicitação cancelada ou substituída não pode concluir um turno posterior. Uma falha de validação pode gerar uma única correção. Uma interrupção na conexão encerra o turno.

O [decoder compartilhado](../../../src/shared/providerStream.ts) verifica a conclusão antes de retornar uma ação. Para alterações no protocolo upstream, compare o [tratamento das opções de resposta da OpenAI](https://github.com/openai/openai-node/blob/main/src/lib/ChatCompletionStream.ts), os [blocos de conteúdo da Anthropic](https://github.com/anthropics/anthropic-sdk-typescript/blob/main/src/lib/MessageStream.ts) e o [tratamento de linhas no eventsource-parser](https://github.com/rexxars/eventsource-parser/blob/main/src/parse.ts). O editor continua verificando o destino e a revisão antes de salvar.

A descoberta de catálogos segue a [paginação do Claude](https://platform.claude.com/docs/en/api/models/list) e os [tokens da página do Gemini](https://github.com/googleapis/googleapis/blob/master/google/ai/generativelanguage/v1beta/model_service.proto) na URL do provedor original. Gateways personalizados podem fornecer uma lista, `data` ou `models`. A descoberta nunca segue um URL fornecido pelo servidor.

O [proxy de saída](../../../worker/externalMcp.ts) implementa um subconjunto limitado do [Streamable HTTP](https://modelcontextprotocol.io/specification/latest/basic/transports/streamable-http). Ele verifica a descoberta moderna separadamente da [inicialização e gerenciamento de sessão legado](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports). O navegador não utiliza um token de servidor persistente. O [SDK oficial](https://github.com/modelcontextprotocol/typescript-sdk) trata o tráfego de entrada MCP e fornece o servidor de teste. O [validador de navegador](https://github.com/cfworker/cfworker/tree/main/packages/json-schema) verifica entradas e saídas estruturadas em um Web Worker com tempo limite. Dialetos desconhecidos ou referências não resolvidas bloqueiam a execução ou o compartilhamento de resultados. O teste `tests/mcp-transport.test.ts` cobre o adaptador e `tests/browser/assistant-runtime.spec.ts` verifica a interface compilada com um servidor local do SDK e um modelo simulado.

O [planejador](../../../src/app/api/toolLoop.ts) mantém um registro por turno. Chat Completions, Messages, Responses e Gemini reenviam os resultados elegíveis das ferramentas nativas com o ID da chamada. Planos em texto ou chamadas sem ID do provedor usam um pedido separado com as evidências aprovadas. Se o protocolo de raciocínio exigir um estado privado, o adaptador inicia outro pedido com as evidências revisadas. O adaptador de Responses solicita que os dados não sejam armazenados e lê a saída final completa. Os [testes do planejador](../../../tests/provider-runtime.test.ts) cobrem argumentos fragmentados, destinatários inválidos, chamadas duplicadas, cancelamentos e leituras interrompidas. As ações na página ficam separadas do planejamento e passam por validação e verificação de revisão próprias.

### Companheiro na página Hoje {#todays-companion}

Use `node scripts/growth-resources.mjs --check` para comparar o [formato e exemplos](../../../docs/growth.md) com o esquema de tempo de execução e os desenhos integrados. Para atualizá-los, execute `node scripts/growth-resources.mjs --overview`. O script também exibe 40 desenhos em quatro estágios de crescimento em `output/playwright/growth/overview.html` e em três pranchas PNG, com dois exemplos ZIP importáveis e um prompt de produção de exemplo. Utiliza Chrome isolado e dados sintéticos.

Para verificações direcionadas, execute `npx vitest run tests/growth*.test.ts` e `npm run test:e2e -- tests/browser/growth`. A suíte de testes offline verifica a recuperação das criações e das imagens. Utilize um stub de modelo local para testes de criação, cancelamento e retentativa. Verifique o arquivo de perfil e os round trips de sincronização separadamente do formato de trabalho portátil.

### Testes reproduzíveis de atualização {#repeatable-update-matrix}

Registre as entradas reais das duas compilações. Use uma cópia de trabalho separada para cada uma, com seu próprio arquivo de bloqueio. Se a cópia anterior não tiver o [executor da matriz de testes](../../../tests/sw-update-matrix.mjs), use o da candidata.

```bash
node tests/sw-update-matrix.mjs --record /absolute/dist COMMIT_SHA NODE_VERSION LOCKFILE_SHA256 'npm run build'
LINGFERN_SW_TEST_DIST=/absolute/candidate/dist node tests/sw-update-matrix.mjs /absolute/previous/dist /absolute/previous-retained/dist
```

Se os quatro módulos carregados sob demanda (Dictionary, TreeDiagram, IpaChart e GrammarLookup) tiverem os mesmos hashes no build anterior e no candidato, registre outro build anterior com pelo menos um hash diferente. Passe o caminho dele como segundo argumento para testar a aba que ficou aberta. Caso contrário, basta o primeiro caminho. Um service worker em espera do mesmo build não comprova a recuperação entre builds.

## Converter documentos do Word localmente {#local-word-conversion}

O adaptador opcional para macOS executa conversores com acesso à rede desativado por `sandbox-exec`. Coloque `pandoc` em `PATH`, mais `soffice` para entrada DOC ou saída DOC/PDF e `pdftotext` para entrada PDF. PDFs escaneados precisam de uma camada de texto. Utilize formatos distintos e um destino novo. Os arquivos de entrada e de saída podem ter até 24 MiB cada. [Suporte ao formato no navegador](../../../docs/writing.md#storage-and-exchange)

```sh
node scripts/writing-convert.mjs source.doc converted.html
node scripts/writing-convert.mjs draft.docx exported.doc
node scripts/writing-convert.mjs draft.md exported.docx
node scripts/writing-convert.mjs source.pdf extracted.md
```

Para exportação do DOC no navegador através do LibreOffice, coloque `soffice` em `PATH` e interrompa a prévia normal. Inicie esses comandos em terminais separados. Utilize um perfil sintético ao validar o adaptador.

```sh
npx wrangler dev --env local --local --ip 127.0.0.1 --port 8789
node scripts/writing-doc-preview.mjs
```

Abra `http://127.0.0.1:8787` para testar a exportação para DOC. Se o arquivo DOCX gerado ultrapassar 4.000.000 de bytes, o Lingfern usará o conversor integrado.

## Manutenção {#maintenance}

Para dependências novas, atualize [os créditos da página Sobre](../../../content/about-credits.json), execute `npm run notices` e verifique `npx vitest run tests/aboutCredits.test.ts`. Confirme os links de origem e as cópias offline das licenças no site compilado. Documente quaisquer ativos adaptados bem como os pacotes instalados.

A [detecção de idioma no editor de árvores](../../../src/shared/tree-language.ts) utiliza o modelo ELD extra-small localmente. Verifique `npx vitest run tests/tree-language.test.ts tests/tree-analyzers.test.ts` ao mudar a detecção ou a [seleção do analisador](../../../docs/tree-analyzers.md).

`npm run dictionary:index` gera as sugestões do dicionário, a tabela de formas flexionadas e os índices de classes gramaticais. `npm run dictionary:check` verifica esses dados sem gravar arquivos.

Gere novamente o léxico das árvores com `npm run tree:lexicon`. Se a extração mudar, verifique o resultado com `python3 scripts/build-dictionary.py --clause-frames release.zip --check`. Analise as ligações sintáticas ambíguas e as categorias indefinidas no contexto. [Reconstrução do modelo](../../../scripts/tree-neural/README.md) · [Pacotes de recursos](../../../community-content.md#reference-resources)

[Recuperação do código-fonte](../../../docs/project-backups.md) · [Backup de perfil](../../../README.md#readme-backup) · [Configuração de identidade](../../../worker/identity-setup.md) · [Lançamento e recuperação](../../../docs/release-runbook.md)
