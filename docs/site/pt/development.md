---
title: "Desenvolvimento local e verificação do Lingfern"
description: "Inicie uma prévia local, verifique o site compilado e investigue falhas de carregamento ou conversão de documentos no ambiente de desenvolvimento."
---

## Prévia local {#local-preview}

Siga os comandos de [configuração](../../../README.md#readme-development) para um build [Hoje](http://127.0.0.1:8787/today). Utilize o Node.js do [`.nvmrc`](../../../.nvmrc) e execute os comandos na raiz do repositório. Utilize perfis sintéticos.

Para edição em tempo real, execute `npm run dev` em um segundo terminal. O Vite redireciona as requisições API, MCP e OAuth para o Worker em `127.0.0.1:8787`. Cada porta possui armazenamento separado no navegador. Para editar ao lado do Playwright, use `npm run dev -- --port 5197 --strictPort` para que o servidor de fixture possa utilizar 5173.

No prévio local padrão, uma requisição a `/api/session` retorna HTTP 503 com `AUTH_NOT_CONFIGURED`. [Verificação do Worker](../../../scripts/check-worker.mjs) confirma essa resposta. Perfis locais, Hoje e Sobre continuam funcionando. Use `npm run test:mcp` para o cliente isolado e os fluxos de paramento.

## Verificações {#checks}

```sh
npm run check -- --plan
npm run check
npm run check -- --full --browser
```

[Seleção](../../../scripts/local-check.mjs) utiliza caminhos não confirmados. Use `--full` para incluir trabalho confirmado, `--browser` para cobertura de interação e `--serial` para limitar o Vitest e o Playwright a um único worker. O executador de testes integrado do Node mantém suas próprias configurações de concorrência. A verificação local completa executa lint, testes portáteis, validação de exportação de fonte, compilação, verificações de ativos, um teste de implantação e um Worker isolado. Ela não publica a compilação.

| Verificações separadas | Quando usar |
| --- | --- |
| `npm run check:repo` · `npm run check:workflow` | Documentação antes da instalação de dependências ou alterações no fluxo de trabalho próprio |
| `npm run test:source-evidence` | Preparação da fonte com cópias retidas fora do checkout público |
| `npm run test:worker -- --isolated` | Inicie um Worker local temporário usando o site construído, verifique as rotas públicas e privadas e confirme os arquivos ZIP de recursos sem utilizar a porta de visualização. |
| `npm run test:worker` · `npm run test:first-screen` | Verifique a visualização em andamento no 8787 em comparação com `dist` e meça Today em contextos Chrome frescos para todos os 14 idiomas. |
| `npm run test:sync` · `npm run test:mcp` | Exerça o Worker local, bancos de dados temporários D1 e provedores simulados. Adicione `-- --check-share-expiry` ao teste do MCP para verificar a expiração. |
| `npm run worker:types -- --check` | Após configuração do Worker ou alterações no Wrangler |
| `npm run test:e2e -- tests/browser/writing` | Escrevendo contra a build atual. Deixe 5173 livre para fixtures de teste |
| `npm run test:offline` · `npm run test:update` | Fixtures offline e recuperação de atualizações. Para comparar uma versão anterior use `node tests/sw-update.mjs --previous-dist=/path/to/previous/dist` |

A suite local de navegador completo exige o Chrome e o motor WebKit do Playwright. Instale o último com `npx playwright install webkit`. Compile antes de executar `npm run test:e2e`. A suite pode reutilizar uma prévia em execução em 8787 e um servidor **test-fixtures** em 5173. Um servidor Vite regular em 5173 fornece dados diferentes. Mantenha a build estável durante os testes. Execute `npm run test:offline` separadamente com a porta 8788 livre.

Use `node tests/sw-update.mjs --assistant-recovery --previous-dist=/path/to/previous/dist` com um build anterior distinto que inclua configurações de modelo compartilhado e MCP. Isso ativa uma atualização real do service worker em um perfil de navegador descartável, verifica a chave criptografada, as opções de modelo global e de leitura e o ponto de extremidade MCP em modo offline, depois testa a chave recuperada contra uma resposta sintética.

### Pacotes de produção {#production-bundles}

Execute `npm run build` seguido de `npm run check:dist`. O [verificação de ativos](../../../scripts/check-dist.mjs) verifica o service worker e os arquivos públicos. O limite padrão em JavaScript é de 500,000 bytes por arquivo em `dist/assets`, incluindo módulos workers. A disposição do diagrama, o analisador e os blocos Graphviz têm limites separados de 600,000, 680,000 e 850,000 bytes, respectivamente. [Grupos de blocos](../../../scripts/build-chunks.ts) mantêm os dados de características e o código do editor atrás de importações lazy. [Divisão do motor](../../../scripts/bundle-modules.ts) trata das dependências ESM pré-embaladas. Após alterar essas dependências, realize o exercício de edição de palavras, importação de PDF e recuperação offline contra a prévia construída.

### Guias e página “About” {#guides-and-about}

O [guia em inglês](../../../README.md) e os guias traduzidos em 13, disponíveis em `docs/README.*.md`, compartilham os mesmos destinos e informações de localização. O guia em chinês simplificado utiliza `zh-CN` no nome do arquivo e `zh-Hans` nas [strings da interface](../../../src/locales/zh-Hans/messages.json). Associe os nomes de controle a cada localização. Execute `npm run check:repo` para verificar os links, comandos e rótulos.

[Sobre](../../../src/app/About.tsx) exibe a mesma [cópia em inglês](../../../src/app/aboutCopy.ts) em todos os idiomas. O link de volta e os [metadados](../../../src/shared/seo.ts) seguem a linguagem da interface. Verifique o [catálogo de créditos](../../../content/about-credits.json) e as notificações de origem juntos. Uma alteração no About, nos créditos, em uma notificação emitida ou em um locale’s `seo.json` afeta o site compilado. Após a compilação, execute `npx vitest run tests/aboutCredits.test.ts tests/seo.test.ts` e `npm run test:e2e -- tests/browser/about`. Inclua os [checkes offline](../../../tests/offline/about.spec.ts) para links de licença locais.

O [índice do pacote indireto](../../../content/about-packages.json) é gerado pelos mapeamentos de fonte do build do navegador e pelas entradas dos módulos que contribuem com código para o service worker e o servidor. Execute `node scripts/about-packages.mjs` após um build para comparar o índice. Quando as dependências mudarem, execute `node scripts/about-packages.mjs --write`, revise a diferença e realize novamente o build. O [script de auditoria](../../../scripts/about-packages.mjs) mantém notificações separadas para cópias embutidas do mesmo pacote. Revise os componentes WebAssembly, fontes, dados e ícones separadamente usando as notificações de componente.

### Manutenção do site de documentação {#documentation-site}

A lista pública fica em `docs/site/catalogue.json`. Adicione os tutoriais em Markdown ao diretório `docs/site/<locale>` de cada idioma. Inclua `title` e `description` nos metadados iniciais. Mantenha os mesmos identificadores de artigo e de seção, como `{#check}`, em todos os idiomas. Use dados fictícios nas capturas de tela em `public/docs-media`. Exclua registros privados, notas históricas e fontes de uso restrito.

Atualize cada referência original e suas traduções em conjunto. Verifique os links, o código e os exemplos antes de alterar o hash SHA-256 `digest` do arquivo de origem e a data `updated`. Execute `npm run build` e `npm run test:worker -- --isolated`. Em `/docs`, teste o idioma do navegador e a escolha manual. Confira se o artigo abre sem JavaScript e se os links das seções funcionam após recarregar a página.

### Solicitações do assistente {#assistant-requests}

Escrever, estruturar árvores, criar companheiros e avaliar prática compartilham o [selecionador de modelo](../../../src/app/api/AssistantModels.tsx). Para modelos da API, as quatro rotas de assistente permitem limites opcionais para o provedor. Anthropic Messages exige `max_tokens`. O Worker utiliza o valor do catálogo de modelos, consulta o modelo quando necessário e recorre a 8192 apenas se nenhum dos dois fornecer um valor. O cliente interrompe uma solicitação após cinco minutos sem dados. Streams ativas não têm limite de tempo geral. Respostas, eventos e argumentos de ferramenta individuais ainda possuem proteções de memória. Um parada de comprimento do provedor exige um retry manual.

Execute `node tests/assistant-worker.mjs` a partir da raiz do projeto. O [teste local do Worker](../../../tests/assistant-worker.mjs) intercepta todas as requisições de upstream. Cobre as quatro rotas de IA, incluindo Respostas, mais um servidor de ferramenta SDK, lista exata de permissões, JSON e respostas streamadas, divisão de Unicode, erros do provedor, fallback de ferramenta e requisições concorrentes. Não exige chaves nem execução de prévia. Use as suites de navegador para comportamento de documento, árvore, parceiro e avaliação.

[Website pairing](../../../worker/agentPairs.ts) e [clientes OAuth](../../../docs/mcp-clients.md#use-a-native-mcp-connector) compartilham a [implementação da fila de tarefas](../../../worker/agents.ts) com tabelas separadas e autorização. Um código de uso único estabelece apenas um destinatário da tarefa. Acesso via navegador exige um cookie HttpOnly do mesmo domínio e um grupo por aba, por perfil. O Worker hasha a convite, o bearer do cliente e a prova do navegador antes do armazenamento. Os corpos de tarefas pendentes e as respostas usam AES-GCM com o destinatário, o trabalho e a direção como dados adicionais. Cada fila aceita um único trabalho não vencido. Uma declaração altera seu estado de forma atômica. A [D1 batch](https://developers.cloudflare.com/d1/worker-api/d1-database/#batch) commita o estado da fila e as partes criptografadas juntas. O reconhecimento limpa seus blocos criptografados. [Pré-requisitos para implantação](../../../worker/identity-setup.md#writing-mcp-connections)

Execute `npm run test:mcp` com um site construído para testar OAuth, paramento de site, validação de opções, entrega de resposta e cancelamento. O [teste no navegador isolado](../../../tests/agent-pairs.mjs) intercepta todas as requisições para a origem pública e executa o [código de configuração confiável](../../../docs/lingfern-agent.en.md) com um agente simulado. O [adaptador de CLI de teste](../../../tests/browser/agent-pairing.spec.ts) utiliza Python 3 com executáveis sintéticos em um PATH privado. Nenhum desses demonstra acesso a um modelo externo. O [servidor da aplicação Codex](https://developers.openai.com/codex/app-server) fornece metadados. A geração utiliza [Codex exec](https://developers.openai.com/codex/cli/reference) ou [Claude Code print mode](https://code.claude.com/docs/en/cli-reference) apenas quando o agente correspondente executa o auxiliar opcional. Mantenha os dados de tarefa e imagem fora dos argumentos do processo.

[Requerer propriedade](../../../src/app/api/request.ts) e [validação](../../../src/app/api/turn.ts) seguem os padrões de cancelamento e reparo no [chat](https://github.com/vercel/ai/blob/main/packages/ai/src/ui/chat.ts) e no [parser de ferramentas](https://github.com/vercel/ai/blob/main/packages/ai/src/generate-text/parse-tool-call.ts) do Vercel. Uma solicitação cancelada ou substituída não pode concluir um turno posterior. Um falha na validação pode acionar uma correção. Uma interrupção de transporte encerra o turno.

O [decoder compartilhado](../../../src/shared/providerStream.ts) verifica a conclusão antes de retornar uma ação. Para alterações no protocolo upstream, compare o [tratamento da escolha do OpenAI](https://github.com/openai/openai-node/blob/main/src/lib/ChatCompletionStream.ts), os [bloques de conteúdo do Anthropic](https://github.com/anthropics/anthropic-sdk-typescript/blob/main/src/lib/MessageStream.ts) e o [tratamento de linhas no eventsource-parser](https://github.com/rexxars/eventsource-parser/blob/main/src/parse.ts). O editor continua verificando o destino e a revisão antes de salvar.

A descoberta de catálogos segue a [paginacao do Claude](https://platform.claude.com/docs/en/api/models/list) e os [tokens da página do Gemini](https://github.com/googleapis/googleapis/blob/master/google/ai/generativelanguage/v1beta/model_service.proto) na URL do provedor original. Gateways personalizados podem fornecer uma lista, `data` ou `models`. A descoberta nunca segue um URL fornecido pelo servidor.

O [proxy de saída](../../../worker/externalMcp.ts) implementa um subconjunto limitado do [Streamable HTTP](https://modelcontextprotocol.io/specification/latest/basic/transports/streamable-http). Ele verifica a descoberta moderna separadamente da [inicialização e gerenciamento de sessão legado](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports). O navegador não utiliza um token de servidor persistente. O [SDK oficial](https://github.com/modelcontextprotocol/typescript-sdk) trata o tráfego de entrada MCP e fornece o servidor de teste. O [validador de navegador](https://github.com/cfworker/cfworker/tree/main/packages/json-schema) verifica entradas e saídas estruturadas em um Web Worker com tempo limite. Dialectos desconhecidos e referências não resolvidas bloqueiam a execução ou o compartilhamento de resultados. O teste `tests/mcp-transport.test.ts` cobre o adaptador e `tests/browser/assistant-runtime.spec.ts` verifica a interface compilada com um servidor local do SDK e um modelo simulado.

O [planner](../../../src/app/api/toolLoop.ts) possui um registro por turno. As Chat Completions, Mensagens, Respostas e os resultados de ferramentas nativas compatíveis com o Gemini são registrados por ID de chamada. Planos de texto e IDs de fornecedores omitidos utilizam uma passagem separada com evidências aprovadas. Para protocolos de raciocínio que necessitam de estado privado, o adaptador realiza uma passagem nova com evidências revisadas. O adaptador de Respostas não solicita armazenamento e lê o snapshot de saída completo. Os [testes do planejador](../../../tests/provider-runtime.test.ts) abrangem argumentos divididos, destinatários inválidos, chamadas duplicadas, cancelamento e leituras interrompidas. Uma ação de página permanece separada do planejamento e passa por seus próprios testes de validação e revisão.

### Companheiro na página Hoje {#todays-companion}

Use `node scripts/growth-resources.mjs --check` para comparar o [formato e exemplos](../../../docs/growth.md) com o esquema de tempo de execução e os desenhos integrados. Para atualizá-los, execute `node scripts/growth-resources.mjs --overview`. Isso também renderiza os designs 40 em quatro pontos de crescimento para `output/playwright/growth/overview.html` e três folhas PNG, com dois exemplos ZIP importáveis e um prompt de produção de exemplo. Utiliza Chrome isolado e dados sintéticos.

Para verificações direcionadas, execute `npx vitest run tests/growth*.test.ts` e `npm run test:e2e -- tests/browser/growth`. A suite offline realiza a recuperação de artefatos e imagens. Utilize um stub de modelo local para testes de criação, cancelamento e retentativa. Verifique o arquivo de perfil e os round trips de sincronização separadamente do formato de trabalho portátil.

### Testes reproduzíveis de atualização {#repeatable-update-matrix}

Registre as entradas reais das duas builds, cada uma proveniente de um checkout separado com seu próprio arquivo de lock. Use o [matrix runner](../../../tests/sw-update-matrix.mjs) do candidato se o checkout mais antigo não o possuir.

```bash
node tests/sw-update-matrix.mjs --record /absolute/dist COMMIT_SHA NODE_VERSION LOCKFILE_SHA256 'npm run build'
LINGFERN_SW_TEST_DIST=/absolute/candidate/dist node tests/sw-update-matrix.mjs /absolute/previous/dist /absolute/previous-retained/dist
```

Forneça um sucessor de aba retida apenas quando a construção anterior compartilha todos os quatro blocos lazy (Dictionary, TreeDiagram, IpaChart e GrammarLookup) com o candidato. Trabalhadores em espera com a mesma construção não podem demonstrar recuperação interversão.

## Converter documentos do Word localmente {#local-word-conversion}

O adaptador opcional para macOS executa conversores com acesso à rede desativado por `sandbox-exec`. Coloque `pandoc` em `PATH`, mais `soffice` para entrada DOC ou saída DOC/PDF e `pdftotext` para entrada PDF. PDFs escaneados precisam de uma camada de texto. Utilize formatos distintos e um destino novo. Entrada e saída devem caber dentro de 24 MiB. [Suporte ao formato no navegador](../../../docs/writing.md#storage-and-exchange)

```sh
node scripts/writing-convert.mjs source.doc converted.html
node scripts/writing-convert.mjs draft.docx exported.doc
node scripts/writing-convert.mjs draft.md exported.docx
node scripts/writing-convert.mjs source.pdf extracted.md
```

Para exportação do DOC no navegador através do LibreOffice, coloque `soffice` em `PATH` e pare o pré-visualização regular. Inicie esses comandos em terminais separados. Utilize um perfil sintético ao validar o adaptador.

```sh
npx wrangler dev --env local --local --ip 127.0.0.1 --port 8789
node scripts/writing-doc-preview.mjs
```

## Manutenção {#maintenance}

Para dependências novas, atualize [Sobre créditos](../../../content/about-credits.json), execute `npm run notices` e verifique `npx vitest run tests/aboutCredits.test.ts`. Confirme os links de origem e cópias licenciadas offline no site compilado. Documente quaisquer ativos adaptados bem como os pacotes instalados.

[Detecção de linguagem com árvore](../../../src/shared/tree-language.ts) utiliza o modelo ELD de tamanho extra-pequeno localmente. Verifique `npx vitest run tests/tree-language.test.ts tests/tree-analyzers.test.ts` ao mudar a detecção ou a [seleção do analisador](../../../docs/tree-analyzers.md).

Regenerate o léxico da árvore com `npm run tree:lexicon`. Verifique a extração alterada com `scripts/build-dictionary.py --clause-frames <source-zip> --check`. Anexos ambíguos e categorias não resolvidas precisam de revisão contextual. [Recriação do modelo](../../../scripts/tree-neural/README.md) · [Pacotes de recursos](../../../community-content.md#reference-resources)

[Recuperação de fonte](../../../docs/project-backups.md) · [Backup de perfil](../../../README.md#readme-backup) · [Configuração de identidade](../../../worker/identity-setup.md) · [Lançamento e recuperação](../../../docs/release-runbook.md)
