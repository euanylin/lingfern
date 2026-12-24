---
title: "Manual do editor de árvores"
description: "Crie árvores a partir de frases, expressões entre colchetes ou palavras. Compare análises sintáticas e morfológicas, edite os nós e escolha o formato de saída."
---

Abra a Biblioteca [Árvore de estrutura](https://lingfern.com/library/trees). Clique no título da página «Árvore sintática» ou «Árvore morfológica» para alternar o modo. **Idioma de análise** é padrão **Automático**. A cada geração, o editor identifica a língua combinando o sistema de texto, [ELD](https://github.com/nitotm/efficient-language-detector-js) e o dicionário local. As árvores em parênteses são avaliadas com base nos termos nos nós folha. Alterar a linguagem da interface não afeta a língua de análise.

Palavras curtas, línguas mistas e línguas semelhantes podem ser difíceis de distinguir. Quando a evidência é insuficiente, as regras em inglês são geralmente mantidas. Em árvores que seguem uma hipótese teórica, **Teoria** ao lado do título do nó pode ser especificado manualmente, ou a opção «automático» pode ser salva nas predefinições pessoais.

A sintaxe do inglês pode ser analisada no dispositivo. A análise morfológica local está disponível nas 26 línguas do menu. Os dicionários e as regras variam e uma palavra desconhecida pode ficar inteira. Se não houver analisador local para a língua e o tipo de árvore selecionados, premir **Enter** no campo do texto original abre o assistente de IA e envia a frase ou palavra ao modelo configurado. O pedido inclui o texto introduzido, as definições e as instruções de análise ativas. Exclui a árvore anterior e o histórico da conversa. Use **Shift+Enter** para mudar de linha. As árvores entre parênteses, os esquemas com avanço, a notação de dependências, as etapas de formação de palavras e os ficheiros importados são processados localmente. Se a análise local falhar, surge um erro e o texto não é enviado automaticamente.

Quando o modelo não estiver configurado, em modo offline ou caso haja falha na análise, a árvore original e a entrada são mantidos. Após a configuração do modelo ou após a recuperação da conexão com a internet, basta pressionar **Enter** para confirmar. Os resultados serão aplicados apenas após validação com o texto original, ordem das palavras e estrutura. É possível desfazer a operação. Alterações no texto original durante a análise anularão a solicitação atual.

A alteração de árvores e a configuração teórica não enviam automaticamente o texto original. Para linguagens que exigem análise do assistente, se o texto original e a língua não mudarem e nenhuma modificação for feita após a geração, o editor tentará, localmente, converter a árvore em uma árvore de composição, estrutura X′ e estrutura de frase nua. Se ausentarem informações de classe sintática, contiverem teorias locais ou se a conversão não passar por validação, a tela mantém a árvore original. Pode escolher pré-definidos em **Teoria**, clicar em **Usar na próxima análise**, e depois retornar ao campo original e pressionar **Enter**.

Por exemplo, ao analisar a frase «eu leio livros», ao selecionar **DP TP CP**, verifica-se o núcleo do CP, TP e DP; ao selecionar **GB NP IP CP**, verifica-se o núcleo do IP e a tração do sujeito dentro do predicado. Quando o assistente fornece informações suficientes sobre os componentes e classes morfológicas, o editor complementa localmente as projeções conforme a teoria escolhida. Em casos em que a estrutura não seja claramente determinada, solicita-se ao modelo original uma correção máxima de uma vez. Ao haver conflito, mantém a árvore original. Análises aprovadas podem ainda apresentar dúvidas sobre classe gramatical, posição de afixos ou significado.

## Criar e editar uma árvore {#建树与编辑}

**Árvore sintática** suporta árvores de constituição, árvores de constituição simplificadas, árvores de anotação de características, estruturas X′, estruturas de frases nulas, árvores de dependência e derivadas CCG. Insira frases, expressões ou árvores em parênteses ou hierarquias com recuo, pressione Enter para gerar, pressione Shift+Enter para pular linha. Clique com o botão direito ou mantenha pressionado um nó para abrir o menu. Após ativar **Movimento**, arraste uma constituição para um novo nó pai e pressione Esc para finalizar a operação. As árvores de dependência ajustarão a palavra central e preservarão a ordem das palavras.

Clique no **Estilo** ao lado do título para ajustar o aspecto. A panel exibe apenas as opções disponíveis para a árvore atual. Por exemplo, aparecerá o **Setas de movimento** se houver relações de shift visíveis ou conexões entre nós folha. As escolhas serão armazenadas no arquivo e reutilizadas ao criar ou gerar novamente a árvore sintática. Ao abrir uma árvore salva, o estilo será restaurado, mas a visualização não alterará as memórias salvas. Ajuste um elemento na árvore antiga, atualizando apenas a memória desse elemento. Ao clicar **Restaurar padrões**, a árvore atual e todas as árvores futuras usarão o estilo padrão; a opção de setas de deslocamento será memorizada separadamente.

**Estilo → Setas de movimento** desativadas por padrão. Ao serem ativadas, as setas vão de traço ou cópia inferior para um ponto visível em uma posição superior ou inferior na mesma cadeia. As conexões são inseridas lateralmente ou no fundo dos nós, conforme o espaço disponível. Quando os traços ou cópias inferiores não forem visíveis, é possível verificar os elementos vazios e cópias inferiores no **Teoria → Visualização**. A desativação das setas não afeta a relação de deslocamento nem os subíndices.

A ordem de movimentação é determinada pelo nível da árvore e pelos indicadores de co-ocorrência, e é independente da direção dos caracteres e da posição esquerda-direita dos nós no canvas. Quando uma mesma cadeia atravessa subárvores de teorias diferentes, cada posição de nível inferior utiliza traços ou cópias conforme as configurações da subárvore em que se encontra. Após a mudança de estrutura, conecta-se apenas as posições de movimentação que são mantidas na nova estrutura. As árvores de derivação CCG representam extrações por meio de categorias e regras de combinação, sem desenhar setas de movimentação de frases.

**Topo** é organizado camada a camada a partir do nó raiz. **Alinhar folhas** alinha os nós folha na mesma linha. **Base** organiza as camadas a partir dos nós folha para cima. As linhas de deslocamento evitam os nós, ramificações e outros raios, podendo deslocar-se para abaixo da última linha nos nós folha ou na base. Pontos de interseção que não podem ser evitados deixam um pequeno espaço vazio. As árvores de dependência usam arcos para representar as relações de dependência, com setas apontando para a palavra dependente, e o nome da relação indicado acima do arco.

Abra **Estilo** para **Triângulos para grupos de palavras**, o gerador automatizado combinará frases simples como `the old book` em um nó folha, desenhando um triângulo acima. **Agrupar palavras consecutivas** também pode ser usado isoladamente e pode mesclar palavras contíguas adjacentes a adjuntos. A combinação automática preserva as fronteiras de cláusulas, traços e números de deslocamento. Desligar essas opções restaura a análise palavra a palavra. Edite diretamente as frases combinadas ou ajuste manualmente a estrutura; caso deseje retornar à análise original, use o comando desfazer.

Na panel de estilos, é possível colorir os nós por tipo, numerar automaticamente nós com nomes iguais que não sejam terminais, ocultar as conexões terminais e ajustar o alinhamento, fonte, tamanho e espaçamento entre camadas. O numeramento automático é apenas para fins de formatação e pulará os índices numéricos já presentes na árvore. Por exemplo, se a cadeia de deslocamento já está usando ₁ e ₂, os nós com o mesmo nome serão numerados a partir de ₃. Após abrir **Prévia em tempo real**, insira uma árvore de parênteses válida para atualizar o canvas. Árvores de parênteses digitadas podem preservar as ramificações existentes; use aspas duplas para envolver nós composto de múltiplas palavras, ou abra **Agrupar palavras consecutivas** antes de inserir. O campo de entrada destacará o intervalo de parênteses onde o cursor está localizado.

### Escolher um analisador de inglês offline {#选择英语离线分析器}

Clique no **Analisador** na parte superior da árvore sintática, ou selecione a árvore no **Conteúdo offline → Referências → Árvore sintática**. Marque o **Usar automaticamente o analisador instalado mais preciso** por padrão. Para cada tipo de árvore, escolha, da esquerda para a direita, o primeiro modelo suportado, instalado e com dependências completas. Em caso de ausência de modelos disponíveis, utilize as regras internas. A seleção automática não inicia o download.

Escolha manualmente um algoritmo no menu ou desmarque para manter o algoritmo atual. As preferências são salvas separadamente por arquitetura local e por árvore. A instalação de novos modelos não sobrescreverá as escolhas manualmente feitas. Em caso de ausência do modelo selecionado, haverá uma recuperação temporária; após a reinstalação, o uso poderá ser retomado. A marcação novamente restaurará a seleção automática.

| Árvore | Modelos opcionais | Modelo indisponível ou resultado não passou por validação quando |
| --- | --- | --- |
| Árvore de constituição | AJ-BERT, Stanza, Charniak | Tente Charniak instalado antes, e, em seguida, use as regras internas, se AJ-BERT ou Stanza não estiverem disponíveis |
| Árvore de dependência | Stanza, UDPIPE | Stanza pode retroceder para UDPipe, e no final utilizar regras internas |
| Árvore de derivação CCG | Hol-CCG | Com regras internas, algumas derivações parciais podem ser incompletas |
| Estrutura X′, estrutura de frases nua, árvore de componentes simplificada, árvore de rótulos de características | Stanza, Charniak | Stanza pode retroceder para Charniak, usando então regras internas |

Selecione **Regras integradas** para pular o modelo, sem precisar desinstalar os recursos já baixados. Ao selecionar um modelo, o menu exibirá o status de instalação ou o total ainda não baixado. Os dois modelos Stanza e o AJ-BERT compartilham o UDPipe, e os dependências ausentes serão automaticamente marcados durante o download. É possível também marcar **Dicionário de inglês** para referência em análise offline. Verifique os recursos e os tamanhos antes de clicar em **Baixar e instalar**.

O botão **Analisador** exibe as preferências. As árvores em inglês geradas nesta sessão serão marcadas acima do campo original com o algoritmo realmente utilizado. Ao abrir a panela é possível ver **Árvore atual**, por exemplo, "Stanza → UDPipe" indica que os resultados do UDPipe foram utilizados. A alteração do algoritmo preserva a árvore atual, o texto a ser enviado e o histórico de ações. Para analisar novamente a árvore automaticamente gerada, é possível clicar em **Analisar novamente**. As árvores manualmente modificadas, as árvores com parênteses e os dados de entrada pendentes de submissão não exibirão este botão. Pressionar Enter no campo original ainda permite submissão ativa.

#### Usar AJ-BERT em telemóveis, tablets e computadores {#桌面端使用-aj-bert}

1. Na panel **Analisador** da árvore de componentes em inglês, marque o recurso AJ-BERT. Mantenha a seleção automática para que ele seja usado preferencialmente após a instalação. A primeira download de AJ-BERT e UDPipe equivale a aproximadamente 158.3 MiB, enquanto com UDPipe já instalado, equivale a cerca de 142.2 MiB. É possível adicionar, opcionalmente, cerca de 7 MiB de recursos Charniak como reserva. Ao instalar o trinome pela primeira vez, recomenda-se reservar cerca de 331 MiB de espaço de armazenamento, e após a limpeza dos arquivos temporários no navegador, ocupam cerca de 165.3 MiB. O uso de memória no ambiente de execução pode ultrapassar 1 GiB.
2. Confirme que os recursos desejados estão marcados e clique em **Baixar e instalar**. Após o término, clique em **Analisar novamente** ou pressione Enter no campo original. O O AJ-BERT destina-se apenas às árvores de constituintes em inglês e requer um navegador compatível com WebAssembly SIMD.
3. Se houver falha na verificação do arquivo, conecte-se à internet e expanda **Baixar novamente**, reparando apenas os pacotes indicados. Em casos de baixa memória, é possível escolher **Charniak · Leve**. A seleção manual **Stanza · Standard** utilizará o modo padrão. Para restaurar a ordem padrão, desmarque novamente **Usar automaticamente o analisador instalado mais preciso**.

A seleção automática verifica os recursos disponíveis antes do início da análise. Se o AJ-BERT já estiver processando a frase, mas o resultado não passar pela verificação, o editor pulará para o Charniak instalado e, em seguida, recorrerá às regras internas. Assim, evita-se carregar dois modelos grandes consecutivamente para a mesma frase. AJ-BERT, dois pacotes Stanza e Hol-CCG são baixados diretamente da biblioteca. O dicionário morfológico é fornecido com a aplicação e não é necessário instalar esses modelos sintáticos.

Frases longas exigem especial atenção ao verbo principal, às fronteiras das orações subordinadas e aos vazios. Quando surgem múltiplas interpretações, é possível compará-las uma a uma.

### Frases longas e pontuação em inglês {#英语长句和标点}

Em `Which report did she say that John filed before the train arrived?`, os traços após `Which report` e `filed` compartilham um mesmo subíndice. O cláusula temporal introduzida por `before` modifica `filed`. Se o sujeito tiver também um cláusula relacional, o conectivo relacional e o seu traço usam um par de subíndices distintos. Para verbos que indicam sugestões ou pedidos, a cláusula `that` pode ser escrita no modo subjuntivo. O verbo no infinitivo é indicado por `VB`. A estrutura X′ é representada por `T subj`.

Ao determinar a posição do traço verbal, é possível colocar a palavra interrogativa de volta ao seu lugar original. `Who did she tell not to leave?` pergunta à pessoa informada, o traço está após `tell`. `Which book did she tell him not to read?` já possui `him`, o traço está após `read`. Os dois `not` modificam o predicado no infinitivo.

Quando o pronome relacional é omitido, também pode ser avaliado da mesma forma. `The book we have is old.` em que `we have` modifica `book`, a posição de objeto está após o verbo significativo `have`. Em `The book we have bought is old.`, `have` é o auxílio verbal do pretérito perfeito, a posição vazia está após `bought`. Os predicados principais das duas frases são `is old`.

Perguntas aninhadas também devem verificar a posição do complemento. `She asked which book to read.` em que `which book` é o complemento de `read`. `What did you use to open the door?` em que `open` já possui o complemento `the door`, `What` questiona a ferramenta utilizada, com traço de ação após `use`.

A estrutura coordenada deve ser analisada com base nos componentes de cada lado. Em `She knows who he is and where he lives.`, os dois períodos aninhados atuam como complemento de `knows`. Em `I knew what it was and told him.`, a coordenação ocorre entre os dois períodos verbais contidos em `knew` e `told`.

O mesmo formato `-ing` pode funcionar como agente nominal. Compare `I think that washing machines save time.` e `I think that washing machines saves time.`. A primeira frase afirma que a máquina de lavar roupas economiza tempo, `machines` é um sujeito no plural. A segunda frase afirma que a limpeza da máquina economiza tempo, `washing machines` é um [subordinado substantivo](https://universaldependencies.org/en/dep/csubj.html), `machines` atua como objeto de `washing`. Sem pistas claras de concordância verbal, é necessário considerar o contexto.

Ao omitir `that`, verifica-se primeiro qual complemento pode acompanhar o verbo anterior. Em `I think reading matters.`, `reading` é o sujeito de `matters`, e todo o período subordinado atua como complemento de `think`. Em `I remember reading books.`, `reading` atua diretamente como complemento de `remember`, e `books` é o objeto de `reading`.

#### Pontuação e citações {#标点和引语}

A árvore de componentes segue as diretrizes da [Penn Treebank: Guia de Pontuação, seção 3](https://languagelog.ldc.upenn.edu/myl/PennTreebank1995.pdf). Os pontos em `[. ?]` representam os sinais de pontuação no final das frases, enquanto o ponto de interrogação é o símbolo utilizado no texto original. Os sinais de pontuação no final das frases geralmente são colocados no extremo externo da frase; as pontuações dentro das citações são mantidas dentro das próprias citações. A árvore de componentes simplificada exclui as pontuações desnecessárias. Quando um ponto de interrogação está faltando, o analisador ainda consegue identificar frases interrogativas e outras estruturas gramaticais, mas não irá preencher automaticamente o ponto de interrogação.

A árvore de dependências segue a [regra punct de Universal Dependencies](https://universaldependencies.org/u/dep/punct.html). A vírgula entre elementos coordenados costuma ligar-se ao elemento seguinte. Aspas, parênteses e vírgulas que delimitam um inciso ligam-se, quando possível, ao mesmo núcleo interno. As dependências inseridas manualmente ou importadas mantêm a anotação original.

Em `“Can I go?” asked my sister.`, `sister` é o sujeito de `asked`, e o verbo predikativo `go` está conectado a `asked` por [ccomp](https://universaldependencies.org/u/dep/ccomp.html). Pergunta conectada a `go`, ponto externo conectado a `asked`. Quando uma frase inserida é colocada no meio de uma oração, como `They will, I think, arrive early.`, o verbo da frase inserida `think` é conectado a `arrive` por meio de [parataxis](https://universaldependencies.org/u/dep/parataxis.html).

Em `“Which book,” the teacher asked us, “did you buy?”`, duas citações formam a mesma pergunta. `Which book` continua correspondendo à posição do objeto de `buy`, enquanto `asked` é o núcleo da interjeição. As aspas, as duas vírgulas e o ponto de interrogação são mantidos na posição original. Se houver uma pausa no discurso seguida por uma nova frase, como `I — I think it works.`, as regras locais colocarão o primeiro `I` e o hífen marcado dentro de `EDITED`, e a árvore de dependência conectará o primeiro `I` ao segundo usando [reparandum](https://universaldependencies.org/u/dep/reparandum.html).

Perguntas adicionais possuem seu próprio sujeito e verbo. Em `She will leave, won’t she?`, a vírgula acompanha a pergunta adicional, e o auxílio verbal da pergunta adicional é conectado a `leave` por meio de [parataxis](https://universaldependencies.org/u/dep/parataxis.html#tag-questions), e o ponto de interrogação no final marca a pergunta inteira.

Após a vírgula pode haver uma pergunta completa, uma solicitação ou uma partícula de tom. `She is right, do you agree?` em que `agree` possui seu próprio sujeito `you`, `do` é um auxílio verbal. `Close the door, please.` em que `please` está conectado a `Close` por meio de `discourse`. As ações dos dois lados podem compartilhar o mesmo sujeito, como `She made dinner, washed the dishes.` com `made` e `washed`, nesse caso a vírgula conecta-se ao verbo seguinte.

Em `@Mina, I agree.`, `I` é o sujeito, `@Mina` como [termo de chamada](https://universaldependencies.org/en/dep/vocative.html) conectado a `agree`, a vírgula acompanha o termo de chamada. Se for escrito como `@Mina replied.`, a conta própria pode atuar como sujeito. O nome de autoria explícito com dois pontos, como `RT @Mina:`, será mantido na camada do discurso de acordo com [o análise do Tweebank](https://aclanthology.org/N18-1088/).

Ao gerar dependências, o analisador distingue unidades ortográficas e palavras sintáticas segundo as [regras de segmentação do UD para o inglês](https://universaldependencies.org/en/index.html#tokenization-and-word-segmentation). A unidade `well-known` da árvore de constituintes pode ser dividida em `well`, um hífen e `known`. Palavras prefixadas como `e-mail` permanecem inteiras. Os números no `15%` são seguidos por porcentagem. Há variações entre bancos de dados na anotação de hífen, abreviações e pontuação.

#### Expressões de tempo, sujeitos e elipses {#时间主语和省略}

A expressão de tempo depende do componente que a modifica. `I am leaving at 8am.` em que o primeiro `am` é um auxílio verbal, e o segundo `am` modifica o tempo `8`. Em `The 8 pm meeting was short.`, toda a expressão temporal modifica o centro do verbo `meeting`. Em `Next year we will start.`, `Next year` é um advérbio de tempo inicial e pode ser reconhecido mesmo sem vírgula.

Ao encontrar estruturas com sujeito externo como `It is clear that they left.`, marque `It` como [expl](https://universaldependencies.org/u/dep/expl.html), e o verbo do cláusula `left` será conectado a `clear` por [csubj](https://universaldependencies.org/en/dep/csubj.html). O escopo das preposições, a fronteira das orações subordinadas e os elementos omitidos podem necessitar de contexto para sua interpretação. O `?` no árvore CCG indica que a combinação de categorias não foi concluída.

Se o verbo do infinitivo já foi omitido, por exemplo em resposta a `I want to.`, a árvore de dependência usa `to` para representar o complemento restante de acordo com as [regras de omissão do UD](https://universaldependencies.org/v2/ellipsis.html), marcado como `xcomp`. O sistema não adicionará automaticamente um verbo na árvore.

Perguntas com cópula seguem as [regras do UD para a cópula em inglês](https://universaldependencies.org/en/dep/cop.html). Em `What is that?`, o predicativo `What` é a raiz da árvore de dependências e `that` é o sujeito. Em `What is wrong?`, `What` atua como sujeito e `wrong` é a raiz. Após o sujeito pode haver uma oração subordinada com pronome relativo omitido. Compara `What is the book he is reading?` e `What is the teacher you met doing?`, na primeira oração, `he is reading` modifica `book`, e na segunda oração, `doing` é o verbo principal.

### Notação com colchetes rotulados {#带标签的括号记法}

Ao copiar uma árvore sintática, utilize [colchetes com rótulo](https://lexicon.hum.uu.nl/zoek.pl?lemma=Labeled+bracketing&lemmacode=577). Para cada par de colchetes, escreva primeiro a categoria e, em seguida, os subcomponentes na ordem lexical. Por exemplo, `[S [NP [DT The] [NN student]] [VP [VBD left]]]`. Utilize aspas duplas para colocar textos compostos em um único nó folha, por exemplo, `[NP "the student"]`. Colar o texto copiado exatamente na árvore de derivação CCG atual preservará a estrutura da árvore CCG. Para restaurar a estrutura da árvore e as configurações de análise em outro dispositivo ou novo canvas, utilize o JSON.

Frases e traços compartilham índices. Por exemplo, em `[CP [DP_i [D Which] [N book]] [C′ [C did] [TP [DP Jo] [VP [V read] [DP t_i]]]]]`, o `t_i` corresponde à inteira `DP_i`. Também pode ser escrito como `DP_1` e `t_1`. `V^0` representa o morfema com índice. Os subíndices também podem ser usados para cópias de posição inferior, como `[DPᵢ Kim]` e `⟨Kim⟩ᵢ`. Ao continuar a deslocamento, os mesmos subíndices são mantidos. Quando há múltiplas posições de cópia, escolhe-se **Desvincular movimento** na posição desejada para restauração.

Também é possível inserir uma árvore de parênteses simples no estilo [Penn Treebank](https://languagelog.ldc.upenn.edu/myl/PennTreebank1995.pdf), como `((S (NP-SBJ (NNP Kim)) (VP (VBD left)) (. .)))`. Ao copiar, use colchetes e mantenha as etiquetas funcionais. O editor reconhece as correspondências `WHNP-1` e `(-NONE- *T*-1)`. Ao alternar a árvore inteira para análise em cópia, as cópias e os pontos de destino usam os subíndices correspondentes, enquanto a árvore original mantém a notação Penn.

**Conexões entre nós folha** é uma gramática de desenho opcional. Por exemplo, em `[S [NP Kim] [VP [V^0 saw] [NP "the book" ->1]]]`, os três nós folha da esquerda para a direita são `Kim`, `saw` e `the book`. `->1` de `the book` para `Kim`, `<-1` em direção oposta, `<>1` com setas em ambas as extremidades. Ao final de cada nó folha, insira no máximo uma instrução de ligação, separadas por espaço. A sequência de números começa no 1; ela deve apontar para outro nodo folha na árvore. É preferível usar conexões manuscritas, pois isso não permite determinar se a transposição sintática é válida. Após desativar as setas de transposição, você pode copiar os nós sem precisar usar instruções de conexão. Ao copiar, basta recalcular a sequência de números com base nos nós visíveis.

### Como ler as setas de movimento {#怎样读移位箭头}

As regras a seguir são usadas para explicar este conjunto de predefinições pedagógicas. A conexão automática verifica apenas as estruturas marcadas na árvore, e não pode validar semanticamente, restrições de ilhas ou etapas omitidas no processo de derivação.

- **Ponto de queda**. Cada número deve ter um único componente de nível superior. Não pode conter a posição de nível inferior própria, e deve exercer [domínio de componente (c-command)](https://gawron.sdsu.edu/syntax/lectures/lec3.htm). O editor localiza, ao longo do componente de nível superior, o primeiro ponto de divisão e verifica se a posição vazia está presente em outra ramificação. Rótulos unários são tratados da mesma forma para a posição em questão. Repetições normais de subíndices, numerações de formatação e a relação de co-referência entre `PRO`, `pro` não são suficientes para gerar setas. [Aula 11 do MIT em Sintaxe](https://ocw.mit.edu/courses/24-902-language-and-its-structure-ii-syntax-fall-2015/652fd9df69a4c84a71863b89118daaca_MIT24_902F15_Class11.pdf) discute o PRO em estruturas de controle.
- **Frase e palavra central**. Frases interrogativas geradas automaticamente têm como ponto final a [integra da frase](https://ocw.mit.edu/courses/24-902-language-and-its-structure-ii-syntax-fall-2015/c8a77ae46237e0acaa426a2e1cb5e61a_MIT24_902F15_Class4.pdf#page=20). Mesmo com apenas um `who`, quando houver `WHNP`, marca-se na `WHNP`. A `What are you doing?` tem duas cadeias na análise X′ aqui. A posição do objeto `t₁` aponta para o `NP₁` que contém `What`. Os auxiliares chegam ao `t₂` sob `V`, ao `t₂` sob `T` e ao `are₂` sob `C`. O pré-definido GB utiliza `I`. Vagas explicitamente marcadas como centro não podem funcionar como ponto de ancoragem em um núcleo nominal.
- **Sujeito interrogativo em uma passiva**. Na análise automática de `Who has been invited?`, o paciente depois de `invited` sobe primeiro para a posição de sujeito (movimento A), depois para a posição interrogativa inicial (movimento A′). Os dois passos usam o mesmo índice. Em `Who was talked to?`, a posição de origem fica após a preposição `to`. A frase `Who has sung?` está no perfeito ativo. O particípio sozinho não indica uma lacuna de objeto. A árvore escrita deve ser formada apenas com ligações entre os pontos marcados. Para mais informações, consulte o [curso oferecido pela SDSU sobre questões relacionadas à posição dos elementos na frase](https://gawron.sdsu.edu/syntax/course_core/final11/wh_movement.pdf#page=7).
- **Deslocamento contínuo e extração paralela**. As mesmas cadeias são conectadas progressivamente conforme os níveis preservados na árvore. Quando um passo é oculto, conecta-se à posição seguinte visível. Entre posições vazias no mesmo nível, não se faz inferência sobre a ordem. As cópias em nível inferior devem corresponder ao conteúdo lido dos elementos em nível superior. Na [extração em estruturas coordenadas](https://users.metu.edu.tr/home102/martina/wwwhome/NELS_2017_handout_15.10.2017_final_NF.pdf#page=3), como `What did John buy and Mary sell?`, as lacunas após `buy` e `sell` apontam para o mesmo sintagma que contém `What`. Se cada oração coordenada tiver um sintagma interrogativo próprio, há duas cadeias de movimento.
- **Cadeias diferentes**. Na árvore de constitução do `The book I read was written by Mary`, a relação com a posição após `read` corresponde a um cláusula relativa que modifica o `The book`, enquanto a posição após `written` corresponde ao sujeito completo `The book I read`. O número de cada relação permite distinguir esses dois tipos de vínculo. Aqui, o cláusula relativa sem relação é representada por um marcador de antecendente simplificado e uma posição vazia, sem a inclusão adicional de um operador vazio na figura. [Aula 8 do MIT em Lingfern](https://ocw.mit.edu/courses/24-902-language-and-its-structure-ii-syntax-fall-2015/f0dfb029367851998eda3baf1ca42127_MIT24_902F15_Class8.pdf#page=10) discute a movimentação do A em frases passivas.

### Comparar interpretações {#比较读法}

Durante a análise automática de frases em inglês, pode aparecer uma sugestão para verificar a fronteira da oração principal, da oração subordinada ou do alcance de orações coordenadas. Por exemplo, dois analisadores de dependência local podem interpretar o verbo da oração principal de forma diferente, ou quando múltiplas orações subordinadas estão aninhadas, é possível verificar primeiro a parte indicada pela sugestão. As sugestões fornecem apenas uma direção para a verificação, sem indicar a precisão. A ausência de sugestão não exclui a possibilidade de erros.

Quando uma análise local identifica múltiplas estruturas, o botão **Alternativa** ao lado do título exibe a leitura atual. Ao clicar, é possível comparar diretamente as posições de afixos, classes sintáticas ou formas de composição. A árvore sintática gerada automaticamente pode ser acessada clicando em **Comparar leituras** ao lado do campo de entrada. Quando existem múltiplas leituras plausíveis, a versão com diferença de leitura é exibida por padrão. Pode alternar entre candidatos para visualizar e editar cada árvore separadamente, sem necessidade de chamar o AI para o processo de reconhecimento ou alteração.

Por exemplo, `I saw the man with a telescope.` com `with a telescope` pode modificar `saw`, ou também `man`. No estrutura X′, escolha `PP←V'` ou `PP←N'` para ver a árvore correspondente. O `who lives nearby` em `I met the sister of the teacher who lives nearby.` pode modificar `sister` ou `teacher`. Os candidatos dependem do resultado de análise local e do dicionário; ao mudar uma análise, exibem no máximo seis opções, incluindo a preferida. Ao inserir diretamente árvores com parênteses ou estruturas definidas, os níveis existentes são mantidos.

O nome que acompanha um verbo de percepção pode ter duas interpretações. Ao analisar `I saw the bus stop.` com regras locais, **Alternativa** com `NP` representa "vi a estação do ônibus", e `NP + VB` representa "vi o ônibus parando". Na árvore de dependência, o objeto da primeira leitura é `stop`, o objeto da segunda leitura é `bus`, `stop` é [complemento aberto](https://universaldependencies.org/en/dep/xcomp.html).

## Analisar uma palavra {#分析单词}

Ao primeiramente alterar para **Árvore morfológica**, o campo de entrada e a árvore exibirão `ungrammatically`. Do radical até a palavra inteira é `grammar` → `grammatical` → `ungrammatical` → `ungrammatically`. Assim como a árvore sintática, após limpeza é possível desfazer; deixar em branco e reabrir a página restaura o exemplo.

Use **Teoria → Idioma de análise** para especificar manualmente a linguagem, depois insira uma palavra. As seções a seguir listam exemplos e alcance de análise por linguagem.

- [Inglês](#英语形态覆盖) · [Francês](#法语形态覆盖) · [Italiano, Espanhol, Português](#意大利语西班牙语葡萄牙语形态覆盖)
- [alemão, russo, polonês, húngaro, finlandês](#德语俄语波兰语匈牙利语芬兰语形态覆盖) · [indonésio e malaiês](#印尼语和马来语形态覆盖) · [turco](#土耳其语形态覆盖)
- [chinês, japonês, coreano, tagalo, suaíli, hindi, tâmil, persa, urdu, árabe, hebraico, vietnamita, tailandês](#其他十三种语言的形态覆盖)

Insira outras palavras e pressione Enter para mudar. Como exemplo, `unlockable` indica um caso, `un- [lock -able]` significa que não é possível travar, `[un- lock] -able` significa que é possível desbloquear. Use **Alternativa** para alternar, mantendo as edições separadamente. As duas estruturas utilizam uma ordem adicional diferente, conforme explicado no [Aula de morfologia da Universidade de Pensilvânia](https://babel.ling.upenn.edu/courses/Fall_2005/ling001/morphology.html).

| Informações conhecidas | Entrada | Método de tratamento |
| --- | --- | --- |
| Morfologia | `governmental` | Exibição camada por camada `govern` (V) → `government` (N) → `governmental` (Adj) |
| Limites de morfologia | `govern + ment + al`、`happy + -ness` | Tente corresponder aos passos de formação de palavras suportados. Ao haver apenas evidência de fronteira, mantenha os inputs paralelos; a hierarquia será verificada pelo usuário. |
| Ordem de formação de palavras | `govern → government → governmental` | Crie camadas intermediárias em ordem. Também aceita `->`. Estes são os passos fornecidos pelo usuário, devem ser verificados novamente. |
| Nível conhecido ou modelo personalizado | `[blackboards [blackboard black board] -s]` | Manter a ordem dos ramos, editar a etiqueta do nó selecionado |
| criar manualmente | Editar `X` em árvore em branco | Adicione filhos nó a nível por nível através do menu de nós. Caso já haja um rascunho, salve-o primeiro; é possível desfazer a limpeza. |

Arraste os nós para alterar as relações de pai e filho, use os botões de movimento esquerdo e direito para ajustar a ordem entre nós do mesmo nível. Os nós selecionados podem ser editados com rótulos. O rascunho atual será automaticamente restaurado. Antes de alternar para outra palavra, use **Salvar** para nomear a obra, e depois aberta a partir do histórico. Para modificar a classe gramatical, características ou associações especiais, é possível indicar o assistente para realizar a alteração ou editar o JSON exportado e reimportá-lo.

## Morfologia do inglês {#英语形态覆盖}

Insira `unpredictability`, do radical até a palavra inteira é `predict` (V) → `predictable` (Adv) → `unpredictable` (Adv) → `unpredictability` (N). Cada etapa pode ser editada individualmente. O input `un + predict + able + ity` também gera essa árvore.

O gerador realiza uma busca reversa pelos radicais, seguindo as relações de formação de palavras no dicionário, e constrói árvores com base na classe gramatical, variações ortográficas e na sequência de adição de sufixos. A busca utiliza o método de busca em largura do [Crosstem](https://github.com/droidmaximus/crosstem), combinando-se com os dados do MorphyNet, do Open English WordNet e do conjunto de treinamento SIGMORPHON em inglês. Veja os detalhes na [fonte dos dados, licença e método de reconstrução](../../../public/licenses/english-morphology/README.md).

Um termo pode exibir no máximo 6 candidatos. Ao encontrar diferentes pronúncia, verifique a classe gramatical e a hierarquia contextualmente. Por exemplo, `teachers'` pode ser analisado como plural seguido de marcador possessivo, enquanto `'s` isolado pode ter outras interpretações. Em casos em que haja apenas evidência de entrada ou classe gramatical, mantenha a palavra original e indique «evidência insuficiente», sem transformar diretamente o termo em raiz livre. A análise automática na tabela está sujeita às limitações dos radicais e regras incorporados.

| Tipo | Pode gerar localmente ou fornecer candidatos | Precisa de informações complementares ou representação manual |
| --- | --- | --- |
| Palavras simples, radicais | `cat` como radicais livres, `cranberry` com [componentes aglutinantes](https://faculty.washington.edu/ogihara/L400/morphology1.pdf#page=11) | Palavras desconhecidas podem ser mantidas como nó único. Sem evidências, não são inferidas origens ou significados derivados. |
| Derivação e grafia | [Derivação em camadas](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/5-8-how-to-draw-morphological-trees/) e [restrições morfológicas](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/5-5-derivational-morphology/) como `governmental`, `unhappiness`. O [escrevimento superficial](https://pressbooks.pub/essentialsoflinguistics2cl/chapter/5-2-types-of-morphology-affixes-and-beyond/) de `happy` é `happi-`, `impossible` registra `in- → im-` | Palavras novas, prefixos e sufixos definidos pelo usuário ou palavras polisêmicas podem complementar a classe gramatical, a divisão em morfemas, a forma superficial e as associações adicionais |
| Composição e mistura | `blackboards` Primeiro composto, depois adição de plural, `sunflowerseeds` composição recursiva, `truckdrivers` inclui derivação, composição e afixação | Relações compostas, coordenadas, centros especiais ou estruturas com múltiplos ramos não listadas podem ser inseridas usando parênteses e entrada associada |
| Derivação | `walks` pode funcionar como substantivo no plural ou como verbo no presente do terceiro pessoa do singular. Também suporta alguns tempos verbais, participios, modos, comparações e superlativos. Alguns [pronomes pessoais](https://dictionary.cambridge.org/us/grammar/british-grammar/subject-and-object-pronouns) como `him` podem indicar também pessoa, número, gênero e caso. | Distinga `her`, `walked` etc. com base no contexto. Características sintáticas podem ser preenchidas em múltiplas opções, sem presumir que todos os nomes em inglês possuam caráter sintático |
| Derivação, forma zero | `bottle` substantivo ou verbo derivado, `two sheep` opcional [zero plural](https://cr.middlebury.edu/public/usoltan/intd0112a-s07-html/content/class9_morphology.pdf#page=3) | Verifique a classe gramatical ou a quantidade, pode anotar manualmente operações unárias ou explícitas `∅` |
| Sobreposição | [Overlaping comparativo](https://languagelog.ldc.upenn.edu/myl/llog/SaladSalad.pdf) `salad-salad` e [overlaping por eco](https://lingphil.mit.edu/papers/steriade/steriade1988Sanskrit.pdf#page=6) `book-shmook` registram a cópia do objeto, o escopo e a funcionalidade possível | Maiúsculas, minúsculas, acentuação e contexto podem afetar a interpretação. Outros domínios podem ser anotados manualmente com `copies` |
| Inserção e candidatos a prefixos | [Inserção expressiva](https://alic.sites.unlv.edu/chapter-12-3-word-formation-by-derivation/) `fan-damn-tastic` Marque o ponto de inserção. [Análise em torno da base lexical](https://linguisticapragensia.ff.cuni.cz/wp-content/uploads/sites/12/2018/07/Ales_Klegr_53-70.pdf) Se houver controvérsia sobre `embolden`, exiba como candidato a verificar | Formas em inglês limitadas. Pode-se usar `inside`, `around` para preencher intervalos e outros análises, sem assumir regras universais e produtivas de sufixos em inglês |
| Formas irregulares e não concatenadas | [Variações internas e formação aditiva](https://cr.middlebury.edu/public/usoltan/intd0112a-s07-html/content/class9_morphology.pdf#page=6) como `sing → sang`, `mouse → mice`, `go → went`, expressas por operações e correspondência formal. Partes [verbos irregulares](https://dictionary.cambridge.org/grammar/british-grammar/irregular-verbs) ainda conseguem distinguir o pretérito perfeito do particípio, como `wrote / written` | Outras mudanças internas, elementos interrompidos e correspondências entre raízes e formas são adicionados e associados manualmente; não são fornecidos regras de geração para outros idiomas |
| Agrupamento, concatenação | [Redução e aglutinação](https://msuweb.montclair.edu/~feldmana/esslli13/HanaFeldmanESSLLI2013-Day1.pdf#page=73) como `lab`, `smog`, `brunch` registram os fragmentos de origem separadamente | Fontes não listadas são preenchidas pelo usuário. A palavra-fonte não se torna automaticamente um subnó da palavra atual |

## Morfologia do francês {#法语形态覆盖}

Insira `inutilement` em **Árvore morfológica** e pressione **Enter**. Adicione `in-` ao advérbio `utile`, depois adicione `-ment` ao `inutile` para formar um advérbio. Ao ativar a anotação detalhada, é possível ver a correspondência entre a raiz e a escrita real. A análise é realizada localmente, e pode ser usada também após a preparação do cache offline.

| Entrada | Resultados verificáveis |
| --- | --- |
| `impossibilités` | `possible → impossible → impossibilité → impossibilités`. O prefixo de negação é escrito como `im-`, `impossible` antes de `-ité` é escrito como `impossibil-` |
| `malheureusement` | Pode alternar entre as estruturas internas `mal- + heureux` e `malheur + -eux`, e depois comparar a posição de afixação `-ment` |
| `heureuses`、`mangées` | Verifique os marcadores femininos e plurais em adjetivos ou participios passados. Vários recursos gramaticais dos verbos podem compartilhar o mesmo sufixo |
| `désengage` | Verifique as cinco formas do indicativo, do subjuntivo e do imperativo. `1SG` representa a primeira pessoa do singular, `3SG` representa a terceira pessoa do singular, `Ind`, `Sub` e `Imp` referem-se, respectivamente, a esses três modos. |
| `chevaux`、`sommes` | Resgatam, respectivamente, `cheval` e `être`. Mudanças irregulares podem ser expressas por um nó de operação |
| `porte-monnaie`、`portefeuille` | Conservar os elementos verbo e nome, hífen e correspondência de forma. Tratar apenas compostos com evidência. |

As palavras homófonas inglês-francês são mantidas com a leitura inglesa conhecida em ausência de contexto. Para comparar `internationalisation`, alterne manualmente **Francês** e **Inglês** na seção **Teoria → Idioma de análise**, submetendo a mesma palavra. O verbo entre as duas leituras é `internationaliser` e `internationalise`.

[Lista de palavras em francês](../../../public/licenses/french-morphology/README.md) provém de MorphyNet, UniMorph e SIGMORPHON. O dicionário pode omitir formas comuns e pode manter relações de formação raras ou controversas. Mantém a estrutura linear quando há fronteiras de morfemas, e mantém a palavra inteira quando não há divisão confiável. Pode-se escrever diretamente `mal- + heureux + -ment`, `possible → impossible → impossibilité` ou uma árvore entre parênteses para especificar a análise.

## Morfologia do italiano, espanhol e português {#意大利语西班牙语葡萄牙语形态覆盖}

Insira uma palavra em **Árvore morfológica** e pressione **Enter**. Após a primeira conexão com a internet para carregar o cache, todos os dicionários podem ser usados offline. Escolha o idioma em **Teoria → Idioma de análise** para definir a leitura padrão. A linguagem da interface e a linguagem de análise são configurações separadas.

| Linguagem | Entradas testáveis | Ponto principal de verificação |
| --- | --- | --- |
| italiano | `inter- + nazione + -ale` | Primeiro forme `nazione` em `nazionale`, depois adicione `inter-`. A forma superficial da palavra é `nazion`. |
| italiano | `sono`、`dimmelo` | Compara os candidatos de número singular e plural correspondentes na mesma grafia entre `Io sono` e `Loro sono`. O segundo verbo pode ser verificado no comando de `dire` e nos dois pronomes adjuntos. |
| espanhol | `increíblemente`、`hablábamos` | Verifique o nível da `creíble → increíble → increíblemente` e os sufixos acumulados do pretérito perfeito na primeira pessoa do plural. |
| espanhol | `dámelo`、`lápices` | Ver o acento em pronomes aderentes e as mudanças ortográficas quando `lápiz` passa para o plural. |
| português | `corações`、`pães`、`mãos` | Comparar os três nomes que terminam com `-ão` no plural. |
| português | `falamos`、`falámos`、`falarmos` | Compara o presente e o passado em candidatos. Usa `para nós falarmos` e `quando nós falarmos` para distinguir o infinitivo e o futuro hipotético. |

Identificação automática mantém as leituras claras já definidas nos dicionários inglês e francês. Ao encontrar palavras homófonas translinguísticas como `fui`, é possível escolher manualmente o espanhol ou o português, seguido da comparação entre `ser` e `ir`. Por exemplo, `Yo fui a Madrid` e `Eu fui ao Brasil` indicam a ação de ir a um lugar, com o verbo correspondente `ir`. Palavras isoladas podem não permitir uma determinação única da língua. O dicionário possui cobertura limitada para formas irregulares, variações regionais, compostos e pronomes adjuntos; em casos de resultados incertos, é possível utilizar etapas claras de formação de palavras ou editar diretamente o nó. [Fonte e explicações sobre a construção do dicionário](../../../public/licenses/romance-morphology/README.md)

## Morfologia do alemão, russo, polonês, húngaro e finlandês {#德语俄语波兰语匈牙利语芬兰语形态覆盖}

Na **Teoria → Idioma de análise**, selecione o idioma, insira uma palavra no campo de texto original. Pode expandir os nós para ver a escritura e as características sintáticas da raiz da palavra nessa camada. Quando uma forma palavra possui múltiplas leituras, escolha na **Alternativa** a análise que se ajusta ao contexto.

| Linguagem | Pode digitar | Ponto de atenção |
| --- | --- | --- |
| alemão | `Häusern`、`Arbeitszimmer`、`aufgestanden` | Compare a alternância vocálica e a terminação do dativo plural em `Haus → Häuser → Häusern`. O elemento de ligação `-s-` em compostos aparece separado. No particípio, `ge-…-en` se liga ao mesmo verbo. |
| russo | `читательницами`、`книги`、`учусь`、`водопровод` | Verifique a hierarquia dos sufixos de número plural em construção de caso. Mude a candidata `книги` e compare o caso de posse no singular com o caso de número no plural. O sufixo reverso `-ся` pode ser representado por `-сь`. O composto `водопровод` tem `-о-` ligando dois radicais. |
| polonês | `książkami`、`czytającymi`、`napisałbym`、`najpiękniejszy` | Ferramenta para comparar a forma plural do caso de objeto de substantivos e participios. Também é possível verificar a raiz verbal no pretérito e no condicional, bem como os prefixos do superlativo acima do comparativo. |
| húngaro | `barátságtalanságban`、`házainkban`、`könyvekkel` | Ver derivados multilayer, acesórios de marcação de caso fora dos marcadores e a assimilação de consoantes de `-vel`. |
| finlandês | `taloissammekin`、`kädessäni` | Verifique, de dentro para fora, os marcadores de plural, caso, posse e artigos derivados. Compara a escrita de `käsi` e `käde-`. |

Formas isoladas `Kinder`, `domami` e `on` também podem ser encontradas no dicionário de inglês ou italiano, e o modo automático preservará as leituras existentes. Para analisar o uso dessas palavras em alemão, polonês e finlandês, selecione manualmente a língua correspondente. Palavras não registradas, compostos raramente encontrados e palavras homófonas podem ser mantidas como unidades inteiras ou apresentar múltiplas divisões. Também é possível usar `Haus + -er + -n`, `talo + -i + -ssa + -mme + -kin` ou etapas de formação morfológica para definir fronteiras. [Origem do dicionário e explicações sobre a reconstrução](../../../public/licenses/paradigm-morphology/README.md)

## Morfologia do indonésio e do malaio {#印尼语和马来语形态覆盖}

Em **Teoria → Idioma de análise**, selecione o idioma indonésio ou malaio. Ambos os idiomas compartilham muitas palavras de forma semelhante; o modo automático leva em consideração o contexto já preenchido. Apenas palavras isoladas como `membaca` não são suficientes para distinguir os idiomas de forma confiável. É preferível selecionar os idiomas manualmente; quando o banco de palavras não for suficiente, as palavras inteiras podem ser mantidas.

| Entrada | Ver na árvore morfológica |
| --- | --- |
| `menulis`、`menyapu` | A base de palavra é `tulis` e `sapu`. Expanda o nó e compare a grafia real de `meN-` com a variação inicial da base de palavra. Pode-se inserir `meN- + sapu` ou `meny- + sapu`. |
| `membacakan`、`dibacakan` | Primeiro forme `bacakan`, depois compare os prefixos ativos e passivos. Também pode inserir `baca → bacakan → membacakan`. |
| `kebaikan`、`pembacaan` | As duas partes estão anexadas ao mesmo radical. Tente `ke- + baik + -an` ou `peN- + baca + -an`. |
| `buku-buku`、`lelaki`、`tetamu` | Compara sobreposição total e parcial, verificando a base de palavra para a qual os componentes de cópia apontam. No último exemplo, escolha o malaiês. |
| `buku-bukunya`、`mereka` | Candidatos para troca. Vamos comparar as formas diferentes de usar pronomes, vocábulos específicos ou pronomes no verbo no caso `-nya`. |
| Indonésio `bersepeda`, `kesehatan`, Malay `berbasikal`, `kesihatan` | Vale ressaltar que as palavras que não estão listadas em nenhum dicionário não são proibidas naquela língua. |

A lista local de palavras é baseada principalmente na grafia latina padrão, podendo faltar pronúncia para formas orais, dialectais, grupos de palavras com espaços e algumas formas irregulares. [Fonte dos dados, método de geração e limitações](../../../public/licenses/malindo-morphology/README.md)

## Morfologia do turco {#土耳其语形态覆盖}

Na **Teoria → Idioma de análise**, escolha o turco. O reconhecimento automático mantém os acertos do dicionário existente, sugere palavras curtas e formas morfológicas para seleção manual. Após digitar a palavra completa, pressione **Enter** para alternar entre candidatos e abrir a anotação morfológica para ver a raiz da palavra e sua escrita na camada seguinte.

| Experimente | Estruturas observáveis |
| --- | --- |
| `işlevlerimizden` | `işlev + ler + imiz + den`. Primeiro o plural, depois o possessivo no plural da primeira pessoa, e finalmente o caso de distância. |
| `kitabım`、`kitap + -ım` | O radical é mantido `kitap`, e exibe o stem `kitab` quando seguido por um vogal. |
| `evleri` | Comparar o caso de objeto plural e diferentes interpretações de posse. Pode-se preencher o contexto `Onların evleri güzel.` para ajudar na ordenação. |
| `gidiyorduk`、`geleceğim` | Verifique as camadas de aspecto, tempo verbal e pessoa, ou examine as variações ortográficas do sufixo para futuro quando combinado com a pessoa. |
| `gelemeyebilirsiniz` | `gel + eme + yebil + ir + siniz`. Verifique, respectivamente, as camadas "não pode vir" e "pode não vir". |
| `İstanbul’da`、`Türkiye'nin` | Conservar maiúsculas e acentos. Análise com acento exige nomes próprios no dicionário. |

Pode-se complementar manualmente a análise de fronteiras morfológicas, etapas de formação de palavras ou árvores em parênteses. Entradas comuns são tratadas como uma única palavra; pequenas palavras interrogativas, frases inteiras, raízes não incluídas e variações não regulares podem exigir tratamento manual. Quando não houver correspondência exata, a palavra inteira é mantida.

## Morfologia de outros 13 idiomas {#其他十三种语言的形态覆盖}

Na **Teoria → Idioma de análise**, escolha um idioma, insira uma palavra e pressione **Enter**. Palavras curtas podem pertencer a vários idiomas. É possível selecionar um idioma, fornecer a classe gramatical e o contexto em que a palavra aparece, para comparar com os candidatos. No máximo, seis leituras serão exibidas.

| Linguagem | Pode tentar uma entrada | Ver pontos principais |
| --- | --- | --- |
| tagalo | `lumiliban` | Radical `liban`, cópia do início do sílaba e posição do sufixo `um` |
| suaíli | `amefua` | Núcleo, tempo e forma verbal. Classe de substantivo e número indicados separadamente |
| chinês | `对接点`、`買賣`、`学生们` | Hierarquia composta, coordenação, pluralidade e sobreposição. Alguns vocabulários alheios mantêm a palavra inteira. |
| japonês | `会わない`、`食べさせられました` | Formas de dicionário, variações de radical, causatividade, passiva, cortesia e tempo. Caracteres chineses puros podem ser escolhidos manualmente para japonês |
| coreano | `무너졌다`、`읽으셨다` | Dicionário, contração, hiperbolo, pretérito e sufixo de terminação |
| hindi | `किताबों` | O plural e o caso accusativo podem compartilhar um mesmo sufixo. Além disso, são suportados o acordos de adjetivos, o tempo habitual e o futuro parcial. |
| tâmil | `மரங்களில்` | A marcação de caso de plural ocorre antes da forma escrita do radical e dos sílabas vocálicas |
| persa | `کتاب‌ها`、`نمی‌رفتم` | Espaço em branco é mantido no original da palavra. Agora, os processos de radical, radical no passado, negação e posse são tratados separadamente. |
| urdu | `کتابوں` | Números, gráficos e gênero. Palavras com escrita semelhante podem ser selecionadas manualmente. |
| árabe | `كتب`、`كَتَبَ`、`كُتِبَ`、`كُتُب` | Raízes e modelos do padrão moderno. Acentuações de vogais curtas existentes podem excluir leituras incompatíveis |
| hebraico | `אבדה`、`אָבְדָה`、`אֲבֵדָה` | Comparação entre verbos e nomes com e sem diacríticos de vogal |
| vietnamita | `máy bay`、`vui vẻ` | Os itens registrados mantêm um espaço único entre os sílabas. O overlap utiliza registros no dicionário e regras parciais de tonalidade. |
| tailandês | `โรงเรียน`、`เด็กๆ` | O escopo completo indicado pelos compostos e pelos símbolos de sobreposição |

Geração local limitada a um único item de palavra. São verificados espaços em branco dentro de palavras em vietnamita, espaços antes dos marcadores de sobreposição em thai e espaços semiautomáticos em persa. Não copie frases inteiras para obtenção de tokenização. Em modelos, compactação e mudança fonética, a forma no dicionário pode diferir da escrita real nesta camada. É possível verificar as duas formas e as relações correspondentes nos rótulos dos nós. Em casos de evidência insuficiente, é possível manter a palavra inteira ou inserir manualmente os limites de morfemas, etapas ou árvores entre parênteses. [Fonte dos pacotes de palavras e licença](../../../public/licenses/multilingual-morphology/README.md)

## Escolher uma teoria e comparar estruturas {#选择理论与对比结构}

Escolha o tipo de árvore sintática. Há um conjunto pré-definido para árvores de constituição, estruturas X′ e estruturas de frases nulas. Ao lado dos títulos das quatro demais tipos de árvore, exibe-se apenas **Competências**.

Por exemplo, selecione **X-barra**, insira `The girl loves sushi.`, clique em **Teoria**, escolha **DP TP CP** e depois expanda **Comparar**. Na figura, `The` está em D, `girl` está no complemento NP de D. Em relação à oração, o sujeito e o projeção centrada em T formam TP, com CP no nível raiz.

Duas visualizações prévias adaptar-se-ão automaticamente ao espaço disponível, sendo dispostas umas acima das outras em ordem pré- e pós-aplicação em telas estreitas. Clique no ícone de cópia ao lado do texto entre colchetes para copiar a estrutura completa correspondente, sem precisar primeiro aplicá-la à árvore atual. Árvores com mais de 240 nós exibem apenas o texto entre colchetes copiável.

Clique no ícone **Restaurar padrões** ao lado de **Predefinição** para selecionar uma teoria interna da árvore atual. A árvore de componentes volta para PSG, a árvore X-bar volta para NP TP (CP) e a estrutura de frase exposta volta para BPS. A árvore morfológica volta para baseada em morfemas. A configuração da língua, as definições de exibição e os pré-definidos salvos permanecem inalterados.

Confirme e clique em **Aplicar à árvore**. Este passo pode ser desfeito e repetido. Fechar a panela descarta as mudanças de árvore ainda não aplicadas.

Escolha **Personalizado**, ajuste as configurações e insira o nome; aperte Enter ou clique em **Salvar** para adicioná-lo a **Minhas predefinições**. Diferentes tipos de árvore podem utilizar o mesmo nome de pré-definição.

Selecione um item de **Minhas predefinições**, modifique a teoria, analise a linguagem ou altere as configurações, e clique em **Atualizar predefinição** em **Avançado** para manter o nome original e atualizar as configurações. Para manter o pré-definido, insira um novo nome, clique em **Salvar como** ou pressione Enter. Se outro dispositivo já atualizou esta pré-definida, poderá salvar as alterações atuais ou escolher novamente uma pré-definida para carregar as configurações mais recentes.

No menu de lista, clique no lápis para renomear, pressione Enter para salvar ou Esc para cancelar. Clique no lixo, depois clique no lixo vermelho na mesma linha para confirmar, clique no sinal de exclamação para cancelar. A remoção de predefinições preserva as árvores já aplicadas.

Após a ativação do sincronização com GitHub, os pré-definidos de sintaxe e morfologia em um mesmo arquivo serão sincronizados com o histórico de aprendizagem, incluindo nome, linguagem de análise, teoria e configurações de exibição. A sincronização também transmite renomeações e exclusões. Após a exclusão, qualquer renomeação realizada em outro dispositivo em modo offline não fará com que o pré-definido reapareça. O histórico do repositório GitHub pode continuar a conter versões anteriores. A habilidade de interruptor e as orientações personalizadas são salvas localmente.

### Análise sintática {#句法分析}

| Árvore | Configuração inicial | Análise adotada |
| --- | --- | --- |
| Árvore de constituição | NP S | Sintaxe de estrutura de frase (PSG), permite múltiplos ramos e preserva as fronteiras de cláusulas |
| Árvore de constituição | NP S (CP) | Introduzir CP por meio de estruturas incorporadas e perguntas |
| Estrutura X′ | NP TP (CP) | Análise X-bar, distinção entre núcleo, projeção intermediária e projeção máxima; frases nominais com NP, cláusulas com TP |
| Estrutura X′ | DP TP (CP) | Com D como centro de uma estrutura nominal, permite D vazio |
| Estrutura X′ | DP TP CP | No análise acima, também crie um CP para a oração principal aplicável |
| Estrutura X′ | GB NP IP CP | Teoria de Governança e Restrição (GB), utiliza IP, CP, VP para o sujeito e traços de traço |
| Estrutura explícita | BPS | Marque os nós resultantes da fusão com marcadores de núcleo, omitindo as camadas X′ e as projeções unárias |
| Estrutura explícita | MP DP vP TP CP | Uma análise according ao Método Mais Simples (MP), com marcação de categorias de projeção e introdução de vP e cópias de baixa posição conforme necessário |

O `(CP)` nos predefinições indica a escolha automática pelo modelo. O BPS utiliza rótulos de centro, e, após a modificação das opções de sintaxe avançada, gera rótulos de categoria conforme a configuração personalizada.

Em **Avançado** é possível ajustar separadamente DP, D vazio, forma de cláusula, alcance de CP, sujeito dentro de VP, vP e modo de ramificação. A direção pode ser especificada de forma global ou por categoria de frase. A direção influencia a análise de complementos e a posição do centro sem voz, mantendo a ordem superficial das palavras. As projeções completas e as projeções nulas adotam um modelo binário; o ponto de inserção do sujeito dentro de VP deve estar em um nível superior de IP ou TP. Em caso de conflito, ajuste primeiro as opções indicadas na tela.

A projeção adicional é inserida apenas quando a estrutura correspondente é identificada. Por exemplo, `John did not leave.` contém `not` que pode entrar em NegP, e o complemento de `He is happy.` pode ser colocado em PredP. VoiceP, AspP, ModP, AgrP, NumP, DegP e PossP também dependem da análise já existente. Relações semânticas, valência e controle devem ser verificadas em contexto. É possível comparar os controladores do PRO em `John persuaded Mary to leave.` e `John promised Mary to leave.`.

**Movimento** opcionalmente, traços ou cópias. Cópias de nível inferior usam textos entre colchetes subscritos para referenciar componentes de nível superior. **Visualização** controla índices, setas, cópias de nível inferior, componentes vazios, projeções unárias, projeções intermediárias, X⁰ e estilo acentuado. Após serem ocultados, os dados permanecem, mas podem ser reexibidos ao selecioná-los novamente. O pré-definido selecionado representa um tipo de análise pedagógica. O assistente pode comparar outras hipóteses, enquanto as regras locais verificam apenas restrições computáveis, não podem provar a validade de uma derivação completa, uma interpretação semântica ou um sistema de características.

### Análise morfológica {#形态分析}

**Baseado em morfemas** preserva as relações de composição hierárquica, **Morfologia Distribuída** separa os radicais por categoria e os elementos de classe. É possível escolher seis frameworks de análise em **Avançado**.

| Framework | Conteúdos que podem ser verificados na estrutura |
| --- | --- |
| baseado em morfemas | raízes, radicais, sufixos e estruturas hierárquicas, incluindo a ordem diferente de adição de elementos em uma mesma forma verbal |
| baseado em léxico | Relações de composição entre morfemas, classes sintáticas de entrada e saída e formas derivacionais |
| Item e Arranjo | Unidades com evidência de fronteira são listadas na ordem original. Variações internas, sobreposição etc. são mantidas com a estrutura correspondente. |
| Item e Processo | Operações sobre morfemas e suas saídas, por exemplo `mouse → mice` |
| Palavra e Paradigma | Forma completa, morfologia e grau atual do paradigma. Por exemplo, `went` está associado a `GO` com o tempo passado. `?` indica características indeterminadas; os outros graus exigem evidência adicional |
| Morfologia Distribuída | Róton, classificação e centro funcional e sua realização superficial. Por exemplo, `teachers` pode exibir √TEACH, v, n e Num. A inserção vocabular e a escolha de formas morfológicas ainda exigem suporte de materiais linguísticos |

Escolha primeiro **Idioma de análise** e indique as etapas de formação que conhece para uma palavra de outro idioma. Por exemplo, em turco `ev → evler → evlerim`, em indonésio `buku → buku-buku`, em tagalo `sulat → sumulat` ou em árabe `k-t-b → kataba`. O editor registra os casos de afixação, reduplicação, inserção ou entrelaçamento conforme as formas fornecidas. Essas etapas são pistas que você dá para a análise. Ao inserir apenas uma palavra não dividida e pressionar Enter, todos os 26 idiomas no menu são tratados pelo analisador local. O falha no carregamento do dicionário não transferirá a palavra para a IA.

## Usar o assistente de IA no editor de árvores {#在树内使用-ai-助手}

Clique no ícone de bolha de diálogo no final da barra de ferramentas na parte superior-direita para abrir o assistente de IA. Após o abrir, o ícone será oculto; para fechar o assistente, clique no **×** na lateral ou pressione Esc, e o ícone será restaurado. No computador, é possível arrastar a barra lateral para ajustar sua largura. Ao entrar ou sair do modo de tela cheia, as conversas atuais e as entradas não enviadas serão mantidas. Em modo de tela cheia, pressione primeiro Esc para fechar o assistente, e depois pressione novamente para sair do modo de tela cheia.

Clique no ícone de lápis na barra de título **Nova conversa**, mantenha a conversa original e inicie a partir de um contexto vazio. Clique no ícone do relógio para abrir **Histórico de conversas**, selecione um trecho de conversa de obra atual para continuar com as perguntas. **Definições do assistente → Limpar conversa** remove apenas a conversa atual. Abrir histórico ou alternar conversa não ativa o modelo e não modifica a árvore.

Árvore de estrutura, escrita e parceiro do dia compartilham o modelo de escrita e a intensidade de pensamento do arquivo atual. Quando não é especificado um modelo de escrita, utiliza-se o modelo padrão global. Escolha a fonte do modelo no [Configurações → Assistente AI](https://lingfern.com/settings/assistant).

- **API** Adicione a chave, obtenha os modelos disponíveis ou preencha manualmente o ID do modelo.
- **Servidor MCP → Agente externo** Clique em **Copiar instruções de conexão**. Em até 5 minutos, envie as [instruções](../../../docs/lingfern-agent.en.md) em privado a um agente capaz de fazer solicitações HTTP e continuar recebendo tarefas. Mantenha a sessão aberta. Após o emparelhamento, o Lingfern seleciona automaticamente esse agente e um modelo disponível. Antes de enviar o pedido, confira o código de ligação no separador original. O pareamento pelo site dispensa instalação local. Clientes que só aceitam MCP nativo têm um [método de acesso com autorização própria](../../../docs/mcp-clients.md#use-a-native-mcp-connector).

Um modelo compartilhado por duas fontes. Exibe um deslizante quando a intensidade de pensamento é regulada e exibe um botão de relâmpago quando **Modo rápido** é ativado. O modo rápido está desativado por padrão; sua ativação pode aumentar o consumo ou os custos. Para consultar materiais externos, é possível abrir **Servidor MCP** no menu do assistente, executar manualmente as ferramentas ou selecionar as ferramentas para uso em solicitações futuras. Verifique cada parâmetro e resultado sequencialmente. O conteúdo retornado pelos ferramentas serve apenas como referência e não pode ser usado para modificar diretamente os nós ou substituir o framework de análise.

- Descreva diretamente a tarefa. Perguntar «por que aqui é NP?» permite discutir a base para essa decisão; perguntar «qual a diferença ao usar DP?» permite uma análise comparativa. Quando necessário analisar diretamente na árvore, diga «vamos analisar com DP» ou «verifique, qualquer problema trate imediatamente». Quando necessário construir uma árvore independente, envie juntamente com a frase ou forma verbal e a exigência. A avaliação do modelo sobre expressões implícitas pode estar incorreta; verifique os resultados.
- Como exemplo com `[S [NP Birds] [VP sing]]`, adicionar um marcador de função para o sujeito pode transformar `NP` em `NP-SBJ`. Se se deseja usar uma análise DP, é necessário ajustar simultaneamente a estrutura de projeção. Apenas alterar o nome de `NP` para `DP` será bloqueado pela verificação; a árvore original será mantida.
- A operação de “silêncio” pode ser realizada em toda a árvore de nós. Após selecionar um nó, o campo **Subárvore selecionada** no área de entrada será utilizado para limitar o escopo da operação. A projeção local permite alterar individualmente um componente da estrutura da árvore de nós. Para ver as mudanças nos nós, expanda os campos **Alterações aplicadas** ou **Alterações** na resposta atual. Na versão atual, é possível reverter a operação anterior a partir da resposta correspondente. O editor também oferece os botões **Desfazer** e **Refazer**.
- A solicitação em cada diálogo altera apenas a análise obtida nesse momento. É possível afirmar claramente «todo este diálogo usa X-bar» ou «essa árvore a partir de agora usa IP». As preferências de conversa são válidas dentro da página atual e a configuração das árvores segue o rascunho.
- **Revisão com IA** fornece apenas descobertas e sugestões. Os nós podem ser localizados, aceitos individualmente ou combinados com sugestões compatíveis. Se uma sugestão já estiver listada, é possível dizer "a segunda" ou "nenhuma". A utilização de diferentes leituras preserva a árvore original e outros candidatos válidos. Ao selecionar **Corrigir com IA**, envie diretamente para tratar de erros claros. Passos inválidos interrompem as alterações em conjunto.
- Línguas e outros idiomas são revisados, corrigidos e editados conforme as árvores exibidas no painel e as teorias correspondentes. A configuração para análise é usada apenas para a criação de árvores. Quando uma subturma possui teoria independente, as configurações locais são aplicadas nesse escopo. Frases dobradas em triângulos também são verificadas quanto à sua estrutura interna.
- Por exemplo, o IP no árvore GB não muda de nome devido à presença de um TP comum em outra análise. Ao ajustar a categoria do núcleo na árvore X′, é necessário também tratar as projeções intermediárias e as frases correspondentes. Se houver conflito após a sugestão de alteração, a revisão manterá a explicação e desativará a modificação. Sugestões que geram conflito após a fusão devem ser analisadas separadamente.
- Habilidades de sintaxe e morfologia incluem análise, revisão, edição, explicação e análise de ambiguidade. A sintaxe possui teste de componentes e a morfologia possui análise de composição. Para ativar ou desativar tarefas ou preencher orientações personalizadas no fluxo **Teoria → Competências**, use `/`, `@` ou **＋** para especificar a habilidade ou pacote de habilidades atuais. Os nomes das habilidades integradas são escritos em inglês, mas ainda podem ser buscados usando a linguagem atual da interface. Os módulos de importação de página de escrita e as orientações internas da árvore são separados.
- Com árvore ou texto original, selecione a habilidade desejada e envie diretamente. Por exemplo, ao inserir `/歧义分析` na interface em chinês, escolha **Structural Ambiguity** ou **Morphological Ambiguity**, depois pressione Enter. O assistente lerá as diferentes interpretações conforme a linguagem da interface, mantendo a árvore atual. A seleção da habilidade não envia requisições. Enviar editais de habilidades individualmente pode corrigir erros claros; quando apenas o texto original está disponível, a habilidade de análise pode construir a árvore. É necessário especificar o problema ou indicar a língua de resposta para complementar.
- **Definições do assistente → Rever após gerar** desativada por padrão, válida apenas para a página aberta. Uma revisão somente de leitura é ativada quando um termo comum, frase ou grupo de palavras é enviado manualmente e gerado com sucesso. Ações como digitação, arrastar, modo de corte e importação não acionam a revisão automaticamente. As árvores originais são mantidas tanto na revisão automática quanto manual. Comentários legíveis aparecem na conversa; apenas sugestões aprovadas possuem o botão de aceitação.
- Quando uma solicitação é enviada no assistente, o provedor de API ou agente externo selecionado recebe informações como o texto original, a árvore atual, a posição selecionada, a configuração de análise, as instruções da tarefa, as opções pendentes e o histórico de conversas. O limite da seleção é aplicado ao alcance, mas a análise pode ainda consultar a árvore inteira. Para a árvore grande, prioriza-se a transmissão do nó selecionado, seus antepassados e nós vizinhos; em casos necessários, complementa-se com um trecho local. O rascunho anterior não é enviado junto com a árvore atual. Não inclua credenciais no input, na árvore ou nas orientações personalizadas.
- O assistente verificará a conexão das árvores, a forma original ou a ordem das palavras, as citações, as regras rígidas da teoria atual e o estado do rascunho no momento da solicitação. Erros de dados e conflitos explícitos impedirão a gravação. Contextos, análises opcionais e diferenças puras de anotação serão deixados para revisão. Respostas de parada, falhas, expiração e operações fora dos limites não sobrescreverão a edição atual. Em caso de erro nos parâmetros do tool, o assistente solicitará automaticamente uma correção no máximo uma vez. A verificação de leitura pode usar a mesma resposta do modelo. Caso haja interrupção de conexão ou timeout na requisição, confirme o conteúdo atual e clique em **Tentar novamente**.

## Salvar, transferir e exportar {#保存迁移和导出}

- Rascunhos, nós selecionados, histórico de conversa e registros de desfazer são diferenciados por arquivo local e obra. Cada conversa conserva os 20 últimos mensagens. Após atualização, restaura o máximo de 10 etapas de desfazer e 10 etapas de refazer. Rascunhos e sessões sem nome são salvos apenas no local. Cópias de segurança de arquivos não incluem conversas.
- Use **Salvar** para nomear cada análise; reabra no histórico. Para candidatos diferentes, use nomes distintos. Os nomes dos instantâneos são sincronizados com o histórico de consulta e estão incluídos no arquivo ZIP. Os diálogos salvos são sincronizados com o registro de aprendizagem. Ao abrir o mesmo instantâneo em outro dispositivo, clique em **Histórico de conversas** para selecionar o diálogo a continuar. A sincronização conserva apenas o texto da conversa e o resumo das alterações, não permitindo a reprodução das operações de modificação originais. Quando a árvore sintática antiga falta campos de análise, utiliza os dados da árvore sintática em inglês, mantendo a estrutura e os nós da árvore.
- **Copiar texto** copia apenas o corpo da árvore. As árvores de dependência usam texto linha a linha, enquanto as demais usam colchetes com rótulos. Os nós com nomes iguais usados para formatação são automaticamente numerados, mas não são incluídos no texto. Quando são exibidos os setas de deslocamento, os índices comuns necessários para o deslocamento de frases serão mantidos, mesmo que os subíndices estejam ocultos na tela. Ao inserir, cole diretamente uma árvore, sem linhas explicativas. Use JSON quando é necessário manter as configurações de árvore, teoria e exibição.
- Nomes de arquivo longos são abreviados na exportação e recebem um código curto. Você pode mudar o nome antes de salvar sem alterar a árvore.
- Em **Exportar**, clique na extensão ao lado do nome do arquivo e escolha **LaTeX**.
- **Inserir a árvore em um artigo** — Selecione **Copiar preâmbulo** e cole o conteúdo antes de `\begin{document}`. Depois selecione **Copiar código da árvore** e cole o código onde a árvore deve aparecer no texto.
- **Compilar a árvore separadamente** — Selecione **Copiar documento completo** e cole o conteúdo em um arquivo `.tex` vazio ou selecione **Baixar** para salvar o mesmo código-fonte. Compile o arquivo com XeLaTeX.
- A instalação completa do TeX Live permite compilar árvores nos 26 idiomas de análise. Recomendamos XeLaTeX ou LuaLaTeX. Para o pdfLaTeX, o navegador inclui no preâmbulo alguns glifos e o texto pesquisável correspondente. Após alterar os rótulos, baixe novamente o arquivo ou copie as duas partes de novo. Se o navegador bloquear a leitura da tela de desenho, use XeLaTeX ou LuaLaTeX.

  | ambiente copiado | seção introdução do artigo |
  | --- | --- |
  | `\begin{forest}` | `\usepackage{forest}` `\useforestlibrary*{linguistics}` |
  | `\begin{dependency}` | `\usepackage{tikz-dependency}` |
  | `\begin{tikzpicture}` | `\usepackage{tikz}` |

- LaTeX mantém as configurações de exibição atuais e as anotações de forma expandidas. Os subíndices e superíndices dentro dos nós são tratados conforme marcadores de formatação, enquanto o texto restante será escapado. Ao exibir setas de deslocamento, arcos de dependência multilayer ou nomes de relações com múltiplos ramos, a exportação utiliza coordenadas TikZ para preservar a hierarquia e a direção das conexões. Ao definir cores, fontes, tamanhos, alinhamento, espaçamento entre camadas, linhas triangulares ou conectores no final, o TikZ é utilizado. Árvores particularmente profundas ou largas serão automaticamente escalonadas.
- Ao editar em ambas as direções, exporte **JSON** e cole o conteúdo do arquivo no campo de entrada original, pressionando Enter para reabri-lo. O JSON conserva os IDs dos nós, níveis, classes morfológicas, anotações, relações, convenções de análise, teoria e configurações de exibição da árvore. O JSON convertido pode conter ainda rascunhos anteriores; antes de compartilhar, verifique-os todos. O arquivo não inclui diálogos nem chaves. Os parênteses indicam apenas rótulos e níveis, não armazenam todos os atributos. SVG, PNG, WebP, JPEG e PDF são usados para exibição. Para árvores grandes, recomenda-se usar SVG.
- Limite de uma árvore única de 5,000 nós, 1,000 níveis de profundidade, com o máximo de 200 caracteres por rótulo de nó. Textos ou anotações longos podem exceder o contexto do assistente ou a capacidade local de rascunho. Ao encontrar avisos de limite, exporte o JSON primeiro.

## Referências teóricas {#理论参考}

[Essência da Lingüística - Capítulo sobre X′](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/x-bar-theory-introduction/) explica o núcleo e a projeção, o capítulo sobre [testes de componente](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/identifying-phrases-constituency-tests/) descreve como validar as fronteiras de componentes. A análise de DP pode ser consultada em [Estudo de Abney sobre expressões nominais](https://dspace.mit.edu/bitstream/handle/1721.1/14638/18147826-MIT.pdf#page=3). A movimentação, relações de escolha, elevação e controle podem ser comparadas com [Aulas de Sintaxe em MIT](https://ocw.mit.edu/courses/24-902-language-and-its-structure-ii-syntax-fall-2003/pages/lecture-notes/). Uma análise sobre Merge e Agree encontra-se em [Aulas do curso Minimalist Inquiries](https://ocw.mit.edu/courses/24-952-advanced-syntax-spring-2007/9f8a608c5dbdebc17fad85a6031e7429_minimalist_hdt.pdf).

A distinção entre modelos morfológicos pode ser comparada com o [modelo de descrição sintática de Hockett](https://babel.ucsc.edu/~hank/Hockett.pdf#page=1) e o [discussão teórica em Introducing Morphology](https://www.cambridge.org/highereducation/books/introducing-morphology/301B4B3CEB4045756E2112603B719426/theoretical-challenges/D15CDE4D340350614F619B5B31D588A2). A morfologia distribuída pode ser consultada no [artigo sobre interface entre sintaxe e morfologia de Embick e Noyer](https://academic.oup.com/edited-volume/28175/chapter-abstract/213049359) e nas [notas de Marantz sobre inserção e bloqueio vocabular](https://web.mit.edu/marantz/Public/StonyBrook/MarantzBlckngHO.pdf).
