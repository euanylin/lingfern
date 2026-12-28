<a id="readme-top"></a>

# Lingfern

**[Site ↗](https://lingfern.com)** · **[Documentação ↗](https://lingfern.com/docs)**<br>
[Desenvolvimento](#readme-development) · [Licenças](#readme-license)

<a id="readme-languages"></a>

<details>
<summary>Idiomas</summary>

<table>
<tbody>
<tr><td><a href="../README.md">English</a></td><td><a href="README.zh-CN.md">简体中文</a></td></tr>
<tr><td><a href="README.zh-Hant.md">繁體中文</a></td><td><a href="README.ja.md">日本語</a></td></tr>
<tr><td><a href="README.ko.md">한국어</a></td><td><a href="README.fr.md">Français</a></td></tr>
<tr><td><a href="README.es.md">Español</a></td><td><a href="README.de.md">Deutsch</a></td></tr>
<tr><td><a href="README.pt.md">Português</a></td><td><a href="README.it.md">Italiano</a></td></tr>
<tr><td><a href="README.ru.md">Русский</a></td><td><a href="README.ar.md">العربية</a></td></tr>
<tr><td><a href="README.hi.md">हिन्दी</a></td><td><a href="README.id.md">Bahasa Indonesia</a></td></tr>
</tbody>
</table>

</details>

Lingfern é um aplicativo para praticar inglês, analisar palavras e frases e escrever no navegador. Ele gera exercícios de leitura e escuta no dispositivo a partir de textos e gravações para estudantes a partir de 16 anos com metas de A1 a C2. Baixe os materiais de que precisa para estudar offline sem uma conta.

- **[Hoje](https://lingfern.com/today)** · Escolha níveis separados para leitura e escuta. Pratique cada habilidade ou combine as duas, reveja suas respostas ou retome um exercício.
- **[Biblioteca](https://lingfern.com/library)** · Consulte definições e usos em inglês. Compare os sons de dois dos 13 idiomas da tabela de sons IPA.
- **[Árvore de estrutura](https://lingfern.com/library/trees)** · Explore a sintaxe do inglês em sete visualizações e a formação de palavras em 26 idiomas. Edite a árvore e exporte em JSON, SVG, PDF ou LaTeX.
- **[Escrita](https://lingfern.com/writing)** · Edite arquivos DOCX e Markdown no mesmo editor paginado. Restaure versões anteriores ou importe o texto de um PDF.

O navegador salva seus rascunhos e registros de estudo. A [sincronização opcional com o GitHub](#readme-sync) usa um repositório privado exclusivo sob seu controle. Para receber comentários da IA, configure um provedor de API ou conecte um [agente externo](#readme-agents) via MCP.

<details>
<summary>Árvore sintática e rascunho</summary>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../public/docs-media/pt/syntax-dark.webp">
  <img src="../public/docs-media/pt/syntax.webp" width="760" alt="Árvore de constituintes de The birds sing. com The e birds no mesmo ramo">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../public/docs-media/pt/word-dark.webp">
  <img src="../public/docs-media/pt/word.webp" width="760" alt="A barra de formatação acima da página com o título A walk by the river">
</picture>

</details>

<details>
<summary>Código-fonte e verificações locais</summary>

A interface [`src/app`](../src/app) usa React e TypeScript. [`src/core`](../src/core) gera os exercícios, [`src/data`](../src/data) salva os perfis no IndexedDB e [`src/sw.ts`](../src/sw.ts) permite o acesso offline. [`worker`](../worker) cuida do login, da sincronização e das solicitações de IA.

Verifique links e comandos com `npm run check:repo`. Após a [compilação local](#readme-development), execute `npm run test:worker -- --isolated` para verificar as rotas e os recursos em um Worker isolado.

</details>

<a id="readme-contents"></a>

<details>
<summary>Índice</summary>

1. [Primeiros passos](#readme-start)
2. [Prática e teste](#readme-practice)
3. [Leitura e controlos de áudio](#readme-workspace)
4. [Histórico e progresso](#readme-history)
5. [Biblioteca](#readme-library)
   - [Árvore de estrutura](#readme-syntax-tree)
6. [Transferências offline e importação de ZIP](#readme-offline)
7. [Perfis e cópias de segurança](#readme-backup)
8. [Sincronização automática com GitHub](#readme-sync)
9. [Escrita, IA e MCP](#readme-ai)
   - [Chaves de API e modelos](#readme-keys)
   - [Agentes externos e avaliação](#readme-agents)
   - [Ferramentas MCP e compartilhamento](#readme-tools)
10. [Idioma e aparência](#readme-preferences)
11. [Dados e privacidade](#readme-privacy)
12. [Execução local e contribuições](#readme-development)
13. [Licenças e créditos](#readme-license)

</details>

<a id="readme-start"></a>

## Primeiros passos

1. Abra o [Lingfern](https://lingfern.com), consulte a introdução e escolha pontos de partida e interesses.
2. Em [Hoje](https://lingfern.com/today), escolha **Leitura**, **Compreensão oral** ou **Combinado** e, na pré-visualização, **Prática** ou **Teste**. O modo combinado guarda duas sessões associadas.
3. A [Biblioteca](https://lingfern.com/library) reúne consultas e transferências; as [Configurações](https://lingfern.com/settings), preferências, perfis e ligações opcionais.

A opção padrão da [documentação](https://lingfern.com/docs) é **Usar o idioma do navegador**. Ao mudar de idioma pelo menu, você continua na mesma seção do artigo. A cópia offline inclui artigos e imagens no idioma escolhido. Baixe os materiais de prática separadamente na Biblioteca.

<a id="readme-practice"></a>

## Prática e teste

Em Hoje, escolha separadamente os temas, os materiais e os tipos de pergunta para leitura e compreensão oral, ou mantenha **Automático**. Para ajustar o nível inicial de cada competência, abra Configurações → [Alterar pontos iniciais e interesses](https://lingfern.com/start). As escolhas são guardadas por perfil. Conforme o material, há escolha múltipla, lacunas, seleção de evidências, correspondências, tabelas, sequências e respostas abertas.

Você pode selecionar vários temas e tipos de pergunta. Se escolher apenas um material, adicione outro de uma obra diferente ou deixe o Lingfern escolher os materiais.

- **Prática** · Exemplos, três pistas (objetivo, indício, língua), dicionário e autoavaliação quando disponíveis.
- **Teste** · O mesmo exercício sem ajuda nem IA; feedback após concluir. Permite repetir e avançar/recuar no áudio.

As questões objetivas recebem uma pontuação e uma explicação. Nas respostas abertas, consulte os comentários disponíveis ou faça uma autoavaliação. Depois de entregar a prática, você também pode solicitar a **Correção por IA** online. **Pular questão / Continuar respondendo** mantém o rascunho sem contar a omissão como acerto.

<a id="readme-workspace"></a>

## Leitura e controlos de áudio

- Selecione texto para consultar o dicionário ou destacar e guarde notas do material.
- O cartão de respostas localiza perguntas sem ativar a escrita. No telemóvel, o painel de respostas expande-se e muda de tamanho; no computador, o texto desloca-se com a página e o painel de respostas separadamente.
- Todos os grupos e perguntas da gravação atual aparecem por ordem. Pausa, repetição, pesquisa no áudio e mudança de pergunta mantêm reprodução e rascunhos.
- Os rascunhos são guardados ao responder. Submeta após a última pergunta, retome sessões incompletas ou confirme **Recomeçar** para as substituir. Se a gravação de dados falhar, use nova tentativa, recuperação ou exportação do rascunho antes de sair.

<a id="readme-history"></a>

## Histórico e progresso

Abra o [Histórico](https://lingfern.com/progress) em Hoje para rever sessões e respostas ou retomar uma sessão. Após confirmar, pode apagar uma sessão ou um registro sincronizado independente. Ao apagar uma sessão combinada, as duas partes vinculadas são removidas. Confirme a hora de conclusão se houver uma opção de correção.

Em **Configurações → [Companheiro do dia](https://lingfern.com/settings/growth)**, personalize um dos 40 modelos ou importe a sua criação. O crescimento acompanha os exercícios e as pesquisas guardados. As cópias de segurança do perfil e a sincronização com o GitHub, se estiver ativa, incluem as criações e as imagens. Tocar no companheiro ativa uma animação sem aumentar o progresso. [Guia e exemplos em chinês](growth.md)

Cada citação diária tem uma ligação para a fonte. Pode expandir os textos longos e atualizar a página para ver outra citação.

<a id="readme-library"></a>

## Biblioteca

Na [Biblioteca](https://lingfern.com/library), a secção **Referência** dá acesso a estas ferramentas.

- **[Dicionário](https://lingfern.com/library/dictionary)** · Consultar palavras e definições em inglês, também a partir de texto selecionado.
- **[Dicionário de uso do inglês](https://lingfern.com/library/grammar)** · Pesquisa por palavra-chave, navegação alfabética e explicações expansíveis.
- **[Tabela de sons IPA](https://lingfern.com/library/ipa)** · Escolha um dos 13 idiomas na vista simples. Na vista detalhada pode destacar os sons de um idioma ou comparar dois. Desmarque todos para ouvir os sons na tabela de referência sem abrir o painel de detalhes.
- **[Árvore de estrutura](https://lingfern.com/library/trees)** · Analise no dispositivo a sintaxe do inglês em sete tipos de árvore e a formação de palavras em 26 idiomas.

O dicionário de uso apresenta explicações no idioma da interface e recorre ao inglês quando falta uma tradução. Os exemplos, padrões e contrastes estão em inglês.

Escolha Cambridge, Oxford Learner’s Dictionaries, Wiktionary ou Merriam-Webster para consultas externas. As ligações abrem o site do fornecedor; as de uso recorrem a Cambridge Grammar.

Abra os [Favoritos](https://lingfern.com/library/saved) a partir do dicionário. Use ★/☆ junto a uma definição para a guardar ou remover. Use o [Histórico](https://lingfern.com/library/history) no topo da biblioteca para reabrir consultas do dicionário, do dicionário de uso e do AFI, bem como árvores de estrutura guardadas com nome.

<a id="readme-syntax-tree"></a>

### Árvore de estrutura

**Árvore sintática** · Introduza uma frase, árvore entre parênteses, estrutura indentada ou notação de dependências. Pressione **Enter** para desenhar ou **Shift+Enter** para inserir uma linha. Também pode colar uma derivação CCGbank AUTO para manter as categorias e os ramos originais. As árvores entre parênteses e os esquemas com recuo são analisados no dispositivo.

A deteção do idioma é local. Se não houver analisador local para o idioma e o tipo de árvore, prima **Enter** para enviar o texto ao assistente configurado. Escrever ou mudar de vista não envia nada. A opção **Rever após gerar** vem desativada. Ative-a para enviar a árvore gerada à IA para revisão.

Ative **Movimento** e arraste o constituinte para o novo nó pai. Cada passo deixa um vestígio com o mesmo índice. Numa árvore de dependências, muda o núcleo e mantém-se a ordem das palavras. Prima Escape para sair. Um clique com o botão direito ou um toque prolongado abre o menu do nó. Quando ambos os nós estão visíveis, ative **Estilo → Setas de movimento** para seguir o movimento do vestígio ou da cópia até à posição seguinte. Se necessário, a seta passa por baixo da última linha.

**Árvore morfológica** · Introduza uma palavra numa das 26 línguas disponíveis, como `casas` ou `学生们`, uma segmentação ou etapas como `happy → happiness`. Prima **Enter**, escolha uma leitura e edite o rótulo do nó. O balão de conversa abre o assistente com competências específicas de cada modo. A análise local funciona sem API.

Para palavras curtas ou com a mesma grafia em vários idiomas, escolha **Teoria → Idioma de análise**. A palavra pode permanecer inteira se o dicionário e as regras não fornecerem evidências suficientes.

Abra **Teoria** para escolher uma predefinição, ajustar cada hipótese e comparar as duas árvores. Os nós ocultos continuam a fazer parte da análise. A sincronização com o GitHub inclui as predefinições teóricas guardadas.

Rascunhos sem nome ficam no dispositivo. **Guardar** adiciona uma versão com nome ao histórico. Exporte em JSON para continuar a editar ou em SVG, PNG, WebP, JPEG ou PDF para apresentar. [Guia das árvores de estrutura em chinês](structure-tree.md)

Em **Exportar**, clique na extensão ao lado do nome do arquivo e escolha **LaTeX**.

- **Inserir a árvore em um artigo** — Selecione **Copiar preâmbulo** e cole o conteúdo antes de `\begin{document}`. Depois selecione **Copiar código da árvore** e cole o código onde a árvore deve aparecer no texto.
- **Compilar a árvore separadamente** — Selecione **Copiar documento completo** e cole o conteúdo em um arquivo `.tex` vazio ou selecione **Baixar** para salvar o mesmo código-fonte. Compile o arquivo com XeLaTeX.

Se o nome de arquivo sugerido for longo, o Lingfern o encurta e acrescenta um código de identificação. Você pode mudar o nome antes de salvar sem alterar a árvore.

<a id="readme-offline"></a>

## Transferências offline e importação de ZIP

Em **Conteúdo offline**, pesquise ou explore **Leitura**, **Escuta** e **Referências**. Selecione os pacotes e escolha **Baixar**. Para libertar espaço, selecione os pacotes instalados e escolha **Remover**. Os pacotes instalados ficam disponíveis offline neste dispositivo.

Nos exercícios de escuta gerados automaticamente, as gravações necessárias são baixadas primeiro. Quando aparecer **Salvo em parte**, você já pode fazer o exercício. Aguarde o status **Instalado** para usar todo o pacote offline. Se o download parar, selecione o pacote e escolha **Baixar** ou **Remover**.

Os modelos para inglês estão em **Conteúdo offline → Referências → Árvore sintática**. Para os constituintes, a seleção automática procura entre os modelos instalados e compatíveis por ordem de preferência, começando pelo **AJ-BERT · Alta precisão** (em telemóveis, tablets e computadores compatíveis), seguido de Stanza e Charniak. Para as dependências, prefere Stanza a UDPipe. O AJ-BERT e os dois pacotes Stanza requerem UDPipe. Para CCG, usa Hol-CCG. Se o modelo falhar, as regras integradas continuam disponíveis offline. Verifique o resultado.

A escolha manual em **Analisador** fica guardada por tipo de árvore e perfil neste dispositivo até voltar ao modo automático. **Regras integradas** dispensa os modelos. Instalar ou mudar de modelo mantém a árvore atual. Use **Analisar novamente** se ainda não editou a árvore gerada. **Árvore atual** mostra o analisador utilizado.

Para instalar um ZIP compatível, use **Importação de recursos → Importar ZIP**. Guarde o ficheiro para reinstalação ou para outro dispositivo. AJ-BERT, os dois pacotes Stanza e Hol-CCG só estão disponíveis por download direto. Se a importação de vários arquivos ZIP for interrompida, importe de novo apenas os que faltam.

Se o navegador permitir, instale o Lingfern ou adicione-o ao ecrã inicial para o usar como aplicação web.

<a id="readme-backup"></a>

## Perfis e cópias de segurança

Mude de perfil em **Configurações → Backup**. Exporte um ZIP com `lingfern-YYYY-MM-DD` ou um nome próprio; o nome também é guardado internamente para o perfil restaurado. Mudar o nome externo do ZIP não altera esse nome interno.

Confira o nome e o número de registos antes de importar. Após a confirmação, o perfil importado é ativado como perfil separado. A eliminação de um perfil local exige confirmação. Os outros perfis e as cópias do repositório remoto são preservados. Se eliminar o último perfil, será criado um novo perfil local.

O ZIP do perfil **não é encriptado**. Inclui sessões, respostas e rascunhos, favoritos, histórico de consultas, feedback, preferências e documentos de escrita, incluindo a reciclagem e as versões guardadas. Guarde-o em segurança. Reinstale os pacotes e o áudio em separado. As chaves de API têm uma exportação encriptada própria.

O backup JSON da área de escrita restaura cópias de documentos e extensões transferíveis. As duas cópias de segurança excluem conversas e rascunhos de árvores sem nome. Guarde a senha separadamente do arquivo de chaves criptografado.

Antes de mudar de dispositivo, guarde as árvores com um nome ou exporte-as em JSON. Exporte também os documentos grandes em DOCX. As conversas guardadas podem ser sincronizadas. Use uma cópia de segurança para transferir todo o histórico de versões.

<a id="readme-sync"></a>

## Sincronização automática com GitHub

1. Ligue o GitHub nas Configurações e escolha um perfil da conta ou copie o perfil local para ela.
2. Crie um repositório de dados dedicado **privado** com um ficheiro README. Conceda acesso à GitHub App e selecione e verifique o repositório na configuração.
3. A sincronização transfere resumos de aprendizagem, favoritos, histórico, preferências e eliminações suportadas. Quando está ativa, também envia as [versões dos documentos](writing.md#github-sync) que respeitam o limite de tamanho, incluindo imagens incorporadas e ficheiros Word. As alterações offline são enviadas quando a ligação é restabelecida.

Os títulos dos materiais, as perguntas, as respostas enviadas e as conversas guardadas com IA são sincronizados com o histórico de aprendizagem, incluindo registos anteriores ainda no dispositivo. Incluem-se as conversas de escrita, das árvores com nome e dos projetos dos companheiros. O documento associado pode ser enviado com a conversa. Sincronize os exercícios em curso e os rascunhos no primeiro dispositivo e continue em Hoje ou no histórico no outro dispositivo. O Git pode manter cópias apagadas.

Se uma revisão ultrapassar 220.000 bytes em UTF-8, o texto ficará no dispositivo. Exporte documentos grandes separadamente. Se uma alteração salva não entrar na fila de sincronização, tente novamente em Escrita.

O cartão mostra a sincronização em curso, concluída, pendente offline ou falhada e a última operação bem-sucedida. Use **Sincronizar agora / Tentar novamente**, pause o modo automático ou desligue o repositório na configuração. Os dados em conflito podem ser exportados quando a recuperação for oferecida. Os testes vinculados ao dispositivo e o áudio instalado ficam no dispositivo original. Use uma cópia de segurança para os registos completos.

**Desligar identidade GitHub** termina as sessões em todos os dispositivos, desativa as ligações de sincronização, remove partilhas ativas e revoga as ligações MCP. Registos locais e ficheiros do repositório permanecem. Siga as instruções se a revogação no GitHub não for confirmada. Também pode revogar uma partilha ou ligação MCP sem desligar a identidade.

<a id="readme-ai"></a>

## Escrita, IA e MCP

Edite e exporte documentos locais em [Escrita](https://lingfern.com/writing). No assistente, use `+` para explorar as opções, `/` para escolher uma habilidade e `@` para selecionar um pacote.

Abra ficheiros DOCX e Markdown no mesmo editor paginado. Recupere rascunhos anteriores no histórico de versões.

Ao importar um PDF ou anexá-lo ao assistente, o Lingfern lê a camada de texto página por página. Não há limites fixos para o tamanho do arquivo, o número de páginas ou a quantidade total de texto extraído. Aplique o OCR primeiro às páginas digitalizadas. PDFs grandes exigem memória e espaço de armazenamento local suficientes. Se o texto ultrapassar o tamanho máximo da solicitação ou a janela de contexto do modelo, abra o PDF no editor e selecione o trecho que deseja enviar.

Descreva a alteração por palavras suas. As alterações claras podem ser aplicadas diretamente e anuladas. Para comparar opções, peça alternativas e escolha uma na conversa.

Revise as alterações antes de aceitá-las e guarde o arquivo original para [layouts complexos do Word](writing-docx.md).

<a id="readme-keys"></a>

### Chaves de API e modelos

Em **[Configurações → Assistente de IA](https://lingfern.com/settings/assistant)**, adicione uma chave de API ou escolha **Servidor MCP → Agente externo**.

O cartão **Assistente de IA** mostra o modelo do painel, a conexão do agente e se as correções usam outros modelos. Abra o cartão para gerenciar modelos, chaves e ferramentas externas. O cartão e a mensagem de conexão usam o mesmo endereço MCP. Para um agente na nuvem, copie a mensagem no site público.

Para OpenAI e serviços compatíveis, escolha Chat Completions ou Responses em **API**. A lista só confirma o acesso ao catálogo. **Testar geração** envia uma solicitação curta sem documentos e pode consumir cota.

Para desativar uma chave sem perder as atribuições de modelos, abra **Editar chave**, desmarque **Ativar** e guarde. Volte a marcar a opção para usar a chave de novo.

Digite a frase secreta, escolha **Backup no GitHub** e confirme o repositório privado vinculado ao perfil. A sincronização automática exclui as chaves. Para restaurá-las, baixe `lingfern-api-keys.json` da raiz do repositório e importe o arquivo com a frase secreta original.

<a id="readme-agents"></a>

### Agentes externos e avaliação

No site, selecione **Copiar instruções de conexão** e envie as instruções copiadas em privado ao agente em cinco minutos. Não é preciso instalar software localmente nem usar uma chave de API. O agente deve poder fazer pedidos HTTP e continuar a receber tarefas. Após o emparelhamento, o Lingfern seleciona automaticamente esse agente e um modelo disponível. Antes de enviar o pedido, confira o código de ligação no separador original. Se o código expirar, volte a copiar as instruções. A leitura de exercícios partilhados exige autorização OAuth separada.

Se você iniciar o pareamento na barra lateral do assistente, voltará ao rascunho assim que o cliente registrar os modelos. Você decide quando enviar. Se o destinatário não estiver claro, escolha o agente pelo código de conexão.

O [modelo de instruções](lingfern-agent.en.md) não contém um convite. Se as instruções copiadas não incluírem um tíquete, use um cliente com suporte nativo a MCP e OAuth.

Uma conexão basta para a barra lateral e a correção de leitura e compreensão oral. O Lingfern mantém o modelo escolhido se estiver disponível. Caso contrário, usa o modelo predefinido do agente ou, se não houver nenhum, o primeiro da lista. Para substituir as escolhas individuais, selecione **Usar na barra lateral e na correção de leitura e compreensão oral**. Após entregar as respostas, você também pode enviar só o conteúdo selecionado e salvar comentários como nota sem alterar a pontuação.

Os assistentes da árvore e do companheiro do dia usam o modelo de escrita. Leitura e escuta podem usar modelos diferentes. Ambas as opções usam o mesmo seletor de modelos. O controlo de **Esforço de raciocínio** e o botão com o raio do **Modo rápido** só aparecem se o modelo suportar a respetiva função. O modo rápido pode ter custos adicionais. [Guia de escrita e IA em inglês](writing.md)

<a id="readme-tools"></a>

### Ferramentas MCP e compartilhamento

- Para usar uma [ferramenta MCP](writing.md#imported-extensions), adicione o endereço HTTPS autorizado em **Servidor MCP → Ferramentas externas**. Verifique os parâmetros antes de a executar e decida se quer anexar o resultado ao pedido seguinte. Com **Oferecer na próxima solicitação**, o modelo pode propor várias chamadas. Confirme cada chamada e cada resultado separadamente.
- Para respostas guardadas compatíveis, escolha objetivo, material/excerto, pergunta, resposta e feedback. Pré-visualize, copie, exporte Markdown/JSON ou use a partilha do sistema quando suportada. Cole/importe o feedback recebido, reveja e guarde separadamente; respostas e pontuações originais não mudam.
- Ligue um cliente **Streamable HTTP + OAuth** a `https://lingfern.com/mcp` e partilhe explicitamente um instantâneo com essa ligação. Expira após **24 horas**, ou antes se a ligação expirar. Gira/revogue partilhas e clientes nas Configurações. Clientes autorizados pesquisam/leem os seus instantâneos e, com permissão separada, pesquisam resumos de materiais públicos. [Configuração e ferramentas (inglês)](mcp-clients.md).

<a id="readme-preferences"></a>

## Idioma e aparência

Catorze idiomas; tema claro/escuro/sistema; navegação de texto, ícones ou mista separada para computador/telemóvel; dicionário externo predefinido; pontos de partida e interesses ajustáveis; teclado, toque e preferência por movimento reduzido.

Mude as cores em **Configurações** → **Paleta**. Existem **33 paletas**: **Padrão** e 32 alternativas, incluindo **Samambaia**, todas com cores claras e escuras. O modo sistema/claro/escuro é guardado separadamente. A seleção aplica-se ao site, à introdução e às páginas instaladas sem ligação, incluindo o logótipo e a samambaia de Boston predefinida em Hoje.

Os materiais ingleses mantêm-se em inglês. As instruções A1–A2 revistas têm apoio traduzido; B1–C2 e About mantêm-se em inglês.

**Procurar atualizações → Atualizar agora** recarrega preservando o progresso guardado.

Em [Sobre](https://lingfern.com/settings/about), veja como usar a aplicação offline e que dados são enviados ao sincronizar ou usar a IA. A página inclui ainda ligações do projeto, créditos e licenças. As fontes de cada material constam dos respetivos detalhes.

<a id="readme-privacy"></a>

## Dados e privacidade

Os registos ficam no armazenamento do site deste navegador. Exporte uma cópia antes de limpar os dados ou mudar de dispositivo. O GitHub é opcional e a sincronização não substitui uma cópia completa.

Sem publicidade nem telemetria ativa por defeito. Quando usa a IA, o fornecedor da API ou o agente externo escolhido recebe o contexto do pedido. O assistente de escrita pode incluir até dez mensagens anteriores da mesma conversa. Revogar não elimina cópias já recebidas por outro serviço. Os resultados descrevem desempenho em tarefas, não um nível QECR certificado nem uma nota de exame.

<a id="readme-development"></a>

## Execução local e contribuições

Use a versão Node.js de [`.nvmrc`](../.nvmrc) e execute na raiz do repositório:

```sh
npm ci
npm run build
npm run preview
```

Abra a [pré-visualização local](http://127.0.0.1:8787/today). A aprendizagem local dispensa credenciais GitHub/Cloudflare.

- [Desenvolvimento e verificações (inglês)](development.md)
- [Formato ZIP comunitário](../community-content.md)
- [Clientes MCP (inglês)](mcp-clients.md)
- [Issues](https://github.com/euanylin/lingfern/issues)

Inclua passos para reproduzir problemas sem anexar dados privados ou credenciais.

<a id="readme-license"></a>

## Licenças e créditos

Código original: [Apache-2.0](../LICENSE). Documentação e conteúdo original não informático: [CC BY 4.0](../LICENSES/CC-BY-4.0.txt). Preserve os créditos aplicáveis e a ligação do projeto. Materiais de terceiros mantêm os seus termos; o logótipo tem uma [política de marca](../BRAND.md) própria.

- [Licenças](../LICENSING.md)
- [Créditos de conteúdo e dependências de execução](../public/THIRD_PARTY_NOTICES.md)
- [Avisos de dependências de desenvolvimento](../Dependency_Notices.md)

[Voltar ao topo](#readme-top)
