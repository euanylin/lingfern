---
title: "Manual do editor de árvores"
description: "Crie árvores a partir de frases, expressões entre colchetes ou palavras. Compare análises sintáticas e morfológicas, edite os nós e escolha o formato de saída."
---

Na Biblioteca, abra [Árvore de estrutura](https://lingfern.com/library/trees). Clique no título da página, “Árvore sintática” ou “Árvore morfológica”, para mudar de modo. A opção **Idioma de análise** vem definida como **Automático**. Ao gerar cada árvore, o editor identifica o idioma no dispositivo com base no sistema de escrita, no [ELD](https://github.com/nitotm/efficient-language-detector-js) e nos dicionários locais. Em árvores entre colchetes, considera as palavras dos nós folha. Mudar o idioma da interface não altera o idioma da análise.

Palavras curtas, textos multilíngues e idiomas próximos podem ser difíceis de identificar. Em caso de dúvida, o editor costuma aplicar as regras do inglês. Se o tipo de árvore aceitar predefinições teóricas, abra **Teoria** ao lado do título da página para escolher um idioma ou salvar “Automático” em uma predefinição pessoal.

A sintaxe do inglês pode ser analisada no dispositivo. A análise morfológica local está disponível nas 26 línguas do menu. Os dicionários e as regras variam e uma palavra desconhecida pode ficar inteira. Se não houver analisador local para a língua e o tipo de árvore selecionados, premir **Enter** no campo do texto original abre o assistente de IA e envia a frase ou palavra ao modelo configurado. O pedido inclui o texto introduzido, as definições e as instruções de análise ativas. Exclui a árvore anterior e o histórico da conversa. Use **Shift+Enter** para mudar de linha. As árvores entre parênteses, os esquemas com avanço, a notação de dependências, as etapas de formação de palavras e os ficheiros importados são processados localmente. Se a análise local falhar, surge um erro e o texto não é enviado automaticamente.

Quando o modelo não estiver configurado, em modo offline ou caso haja falha na análise, a árvore original e a entrada são mantidos. Após a configuração do modelo ou após a recuperação da conexão com a internet, pressione **Enter** de novo para enviar a solicitação. Os resultados serão aplicados apenas após validação com o texto original, ordem das palavras e estrutura. É possível desfazer a operação. Alterações no texto original durante a análise anularão a solicitação atual.

Mudar o tipo de árvore ou a teoria nunca envia o texto automaticamente. Para idiomas que exigem o assistente, o editor tenta primeiro converter localmente entre estruturas de constituintes, X′ e estrutura sintagmática nua. O texto e o idioma devem continuar os mesmos e a árvore gerada não pode ter edições manuais. Se faltarem classes gramaticais, uma subárvore usar sua própria teoria ou a validação falhar, a árvore original permanece na tela. Para solicitar outra análise, escolha uma predefinição em **Teoria**, selecione **Usar na próxima análise** e pressione **Enter** no campo do texto original.

Experimente 我读书 (“Eu leio livros”). Com **DP TP CP**, examine os núcleos e as projeções intermediárias de CP, TP e DP. Com **GB NP IP CP**, observe IP e o vestígio do sujeito dentro do predicado. Se o assistente fornecer informações suficientes sobre os constituintes e as classes gramaticais, o editor completa as projeções localmente conforme a teoria escolhida. Em caso de dúvida sobre a estrutura, pode pedir uma única correção ao mesmo modelo. Se o conflito persistir, mantém a árvore original. Mesmo após a validação, pode haver ambiguidade quanto à classe gramatical, ao ponto de ligação ou ao significado.

## Criar e editar uma árvore {#建树与编辑}

Em **Árvore sintática**, você pode criar árvores de constituintes, árvores simplificadas ou anotadas com traços, estruturas X′, estruturas sintagmáticas nuas, árvores de dependência e derivações CCG. Digite uma frase ou um sintagma em inglês, uma árvore entre colchetes ou um esquema com recuos. Pressione `Enter` para desenhar a árvore ou `Shift+Enter` para mudar de linha.

- Com o foco em um nó, use `↑` e `↓` para ir ao nó visível anterior ou seguinte na ordem da árvore. `←` volta ao pai visível e `→` leva ao primeiro filho visível. `Home` e `End` levam ao primeiro e ao último nó. Mover o foco mantém a seleção.
- Pressione a barra de espaço para selecionar um nó e depois `Enter` para editar o rótulo. Abra o menu do nó com um clique direito, um toque longo ou `Shift+F10`. Pressione `8` para ver os atalhos.
- Se a opção **Movimento** estiver disponível, ative-a e arraste o constituinte até o novo nó pai. Pelo teclado, pressione `5` no nó de origem para ativar o modo, use as setas para chegar ao novo pai e confirme com `Enter`. Pressione `Esc` para sair. Na árvore de dependência, o núcleo muda e a ordem das palavras é mantida.

Os dependentes diretos do mesmo núcleo seguem a ordem das palavras na tela. Leitores de tela podem informar o nível, a posição entre nós irmãos, o rótulo do pai e, quando aplicável, a relação de dependência e o número da ocorrência. Para o primeiro `Kim`, a descrição `saw · nsubj · 1/2` indica que ele é o sujeito de `saw` e que há dois nós com o rótulo `Kim`.

Abra **Estilo** ao lado do título para ajustar a aparência da árvore. O painel mostra apenas as opções disponíveis para a árvore atual. Por exemplo, **Setas de movimento** só aparece se houver relações de movimento ou conexões entre folhas visíveis. O editor guarda as preferências no dispositivo para cada perfil e as reutiliza ao criar ou gerar novamente uma árvore sintática. Abrir uma árvore salva restaura seu próprio estilo sem alterar as preferências. Se você mudar uma opção em uma árvore antiga, apenas essa preferência será atualizada. **Restaurar padrões** aplica o estilo padrão à árvore atual e às próximas. A configuração das setas de movimento é salva separadamente.

A opção **Estilo → Setas de movimento** vem desativada. Ao ativá-la, cada seta liga um vestígio ou uma cópia inferior à próxima posição de chegada visível da mesma cadeia. Conforme o espaço disponível, a linha chega ao nó pela lateral ou por baixo. Se faltarem vestígios ou cópias, verifique as categorias vazias e as cópias inferiores em **Teoria → Visualização**. Ocultar as setas preserva os índices e as relações de movimento.

A hierarquia da árvore e os índices compartilhados determinam a ordem do movimento, independentemente da direção do texto e da posição horizontal dos nós. Se uma cadeia atravessa subárvores com teorias diferentes, cada posição inferior usa um vestígio ou uma cópia conforme as configurações da subárvore correspondente. Ao mudar o tipo de árvore, só são conectadas as posições de movimento mantidas na nova estrutura. As derivações CCG representam a extração por categorias e regras de combinação, sem setas de movimento de sintagmas.

Com **Topo**, os níveis vão da raiz para baixo. **Alinhar folhas** coloca todas as folhas na mesma linha. Com **Base**, os níveis vão das folhas para cima. As setas de movimento contornam nós, ramos e outras setas. Ao alinhar as folhas ou a base, as setas podem passar por baixo da última linha. Um pequeno espaço marca os cruzamentos inevitáveis. Na árvore de dependência, os arcos apontam para as palavras dependentes e o nome de cada relação aparece acima do arco.

Em **Estilo**, ative **Triângulos para grupos de palavras** para que o gerador agrupe sintagmas simples como `the old book` em um único nó folha com um triângulo acima. A opção **Agrupar palavras consecutivas** também funciona sozinha e permite agrupar palavras consecutivas ao lado de um modificador. O agrupamento automático preserva os limites das orações, os vestígios e os índices de movimento. Desative as duas opções para retomar a análise palavra por palavra. Se você editou o sintagma agrupado ou ajustou a estrutura manualmente, use “Desfazer” para retornar à análise original.

No painel de estilo, você pode colorir os nós por tipo, numerar automaticamente os nós não terminais com rótulos iguais, ocultar as linhas terminais e ajustar o alinhamento, a fonte, o tamanho e o espaço entre níveis. A numeração automática só afeta a apresentação e pula os índices numéricos já usados na árvore. Se uma cadeia de movimento usa ₁ e ₂, a numeração dos nós com rótulos iguais começa em ₃. Ative **Prévia em tempo real** para atualizar a área de desenho ao inserir uma árvore válida entre colchetes. As árvores digitadas à mão mantêm suas ramificações. Coloque entre aspas duplas o texto dos nós com várias palavras ou ative **Agrupar palavras consecutivas** antes de digitar. O campo destaca o trecho entre colchetes que contém o cursor.

### Escolher um analisador de inglês offline {#选择英语离线分析器}

Abra **Analisador** acima da árvore sintática ou escolha o tipo de árvore em **Conteúdo offline → Referências → Árvore sintática**. A opção **Usar automaticamente o analisador instalado mais preciso** vem ativada por padrão. Para cada tipo de árvore, o editor segue a ordem da tabela e usa o primeiro modelo compatível com o dispositivo e instalado com todas as dependências. Se nenhum modelo estiver pronto, usa as regras integradas. A seleção automática não inicia downloads.

Escolha um analisador no menu ou desmarque a seleção automática para manter o analisador atual. A escolha fica salva no dispositivo por perfil e tipo de árvore. Instalar um novo modelo não altera a escolha manual. Se o modelo escolhido estiver ausente, o editor usa uma alternativa temporária. Reinstale o modelo para voltar a usá-lo ou marque a opção novamente para restaurar a seleção automática.

| Tipo de árvore | Modelos opcionais | Se o modelo escolhido estiver indisponível ou o resultado não passar na validação |
| --- | --- | --- |
| Árvore de constituintes | AJ-BERT, Stanza, Charniak | Se o modelo escolhido for AJ-BERT ou Stanza, o editor tenta usar o Charniak se estiver instalado. Se necessário, usa as regras integradas |
| Árvore de dependência | Stanza, UDPipe | Se o Stanza falhar, o editor tenta usar o UDPipe se estiver instalado. Se necessário, usa as regras integradas |
| Árvore de derivação CCG | Hol-CCG | O editor usa as regras integradas. Algumas derivações podem ficar incompletas. |
| X-barra, Estrutura sintagmática nua, Árvore de sintagmas simplificada, Árvore anotada com traços | Stanza, Charniak | Se o Stanza falhar, o editor tenta usar Charniak se estiver instalado e, se necessário, recorre às regras integradas |

Selecione **Regras integradas** para analisar o texto sem modelos e manter os recursos instalados. O menu indica se cada modelo está instalado ou quanto falta baixar. Os dois modelos do Stanza e o AJ-BERT usam o UDPipe. O download inclui automaticamente as dependências que faltam. Você também pode selecionar **Dicionário de inglês** para consultar palavras offline. Confira os recursos e seus tamanhos e escolha **Baixar e instalar**.

O botão **Analisador** mostra sua preferência. Para árvores em inglês geradas nesta sessão, o analisador usado aparece acima do campo de texto. No painel, em **Árvore atual**, “Stanza → UDPipe” indica que o editor usou o resultado do UDPipe. A troca de analisador mantém a árvore, o texto ainda não enviado e o histórico de edições que podem ser desfeitas. Clique em **Analisar novamente** para uma árvore gerada automaticamente sem edições manuais. O botão fica oculto para árvores editadas manualmente, árvores inseridas entre colchetes e textos ainda não enviados. Você também pode enviar o texto pressionando Enter no campo de entrada.

#### Usar AJ-BERT em telemóveis, tablets e computadores {#桌面端使用-aj-bert}

1. No painel **Analisador** da árvore de constituintes em inglês, marque o pacote AJ-BERT. Mantenha a seleção automática ativada para dar prioridade a ele após a instalação. O primeiro download do AJ-BERT com o UDPipe tem cerca de 158.3 MiB, ou 142.2 MiB se o UDPipe já estiver instalado. Você pode incluir o Charniak como alternativa por mais 7 MiB aproximadamente. Reserve cerca de 331 MiB de espaço para instalar os três pacotes pela primeira vez. Depois que o navegador remove os arquivos temporários, eles ocupam cerca de 165.3 MiB. A página pode usar mais de 1 GiB de memória durante a execução.
2. Confirme que os recursos desejados estão marcados e clique em **Baixar e instalar**. Após o término, clique em **Analisar novamente** ou pressione Enter no campo original. O AJ-BERT destina-se apenas às árvores de constituintes em inglês e requer um navegador compatível com WebAssembly SIMD.
3. Se houver falha na verificação do arquivo, conecte-se à internet e expanda **Baixar novamente**, reparando apenas os pacotes indicados. Em casos de baixa memória, é possível escolher **Charniak · Leve**. Selecionar **Stanza · Padrão** manualmente fixa o modo padrão. Para restaurar a ordem de seleção automática, marque novamente **Usar automaticamente o analisador instalado mais preciso**.

A seleção automática considera os recursos disponíveis antes da análise. Se o AJ-BERT for a primeira opção, mas estiver em pausa ou o resultado não passar na verificação, o editor ignora o Stanza para essa frase e tenta usar o Charniak se estiver instalado. Se necessário, recorre às regras integradas. Isso evita carregar dois modelos grandes em sequência para a mesma frase. O AJ-BERT, os dois pacotes do Stanza e o Hol-CCG podem ser baixados diretamente da Biblioteca. Os dicionários morfológicos vêm com o aplicativo e funcionam sem esses modelos sintáticos.

Frases longas exigem especial atenção ao predicado da oração principal, aos limites das orações subordinadas e às posições vazias. Quando surgem múltiplas interpretações, é possível compará-las uma a uma.

### Frases longas e pontuação em inglês {#英语长句和标点}

Em `Which report did she say that John filed before the train arrived?`, `Which report` e o vestígio que se segue a `filed` têm o mesmo índice. A oração temporal introduzida por `before` modifica `filed`. Se o sujeito contiver uma oração relativa, o pronome relativo e o seu vestígio recebem um índice próprio. Depois de um verbo que expresse uma recomendação ou exigência, a oração introduzida por `that` pode usar o conjuntivo. A forma de base do verbo recebe a etiqueta `VB`. A árvore X′ assinala esta leitura com `T subj`.

Para localizar o vestígio, volte a colocar a expressão interrogativa na posição de origem. `Who did she tell not to leave?` pergunta quem recebeu a instrução, pelo que o vestígio fica depois de `tell`. Em `Which book did she tell him not to read?`, `him` já ocupa essa posição e o vestígio fica depois de `read`. Em ambas as frases, `not` nega o predicado da oração infinitiva.

O mesmo método funciona quando se omite o pronome relativo. Em `The book we have is old.`, `we have` modifica `book` e a posição do objeto fica vazia depois do verbo lexical `have`. Em `The book we have bought is old.`, `have` é o auxiliar do present perfect e a posição vazia segue-se a `bought`. O predicado da oração principal é `is old` nas duas frases.

Verifique também a posição do objeto nas interrogativas indiretas. Em `She asked which book to read.`, `which book` é o objeto de `read`. Em `What did you use to open the door?`, `open` já tem `the door` como objeto. Como `What` pergunta qual foi o instrumento usado, o seu vestígio fica depois de `use`.

Identifique os elementos coordenados. Em `She knows who he is and where he lives.`, as duas interrogativas indiretas são complementos de `knows`. Em `I knew what it was and told him.`, coordenam-se dois sintagmas verbais, um com `knew` e outro com `told`.

Uma forma em `-ing` também pode modificar um nome. Compare `I think that washing machines save time.` e `I think that washing machines saves time.`. Na primeira frase, as máquinas de lavar poupam tempo. O núcleo do sujeito plural é `machines`. Na segunda, o que poupa tempo é lavar máquinas. Aqui `washing machines` é uma [oração com função de sujeito](https://universaldependencies.org/en/dep/csubj.html) e `machines` é o objeto de `washing`. Se a concordância não resolver a dúvida, consulte o contexto.

Quando `that` é omitido, verifique que complementos o verbo anterior admite. Em `I think reading matters.`, `reading` é o sujeito de `matters` e a oração subordinada inteira completa `think`. Em `I remember reading books.`, `reading` completa diretamente `remember` e `books` é o objeto de `reading`.

#### Pontuação e citações {#标点和引语}

As árvores de constituintes seguem a [secção 3 do guia de pontuação do Penn Treebank](https://languagelog.ldc.upenn.edu/myl/PennTreebank1995.pdf). Em `[. ?]`, o ponto identifica a categoria de pontuação final e o ponto de interrogação é o caráter que aparece no texto. A pontuação final costuma ligar-se ao nível mais externo. A de uma citação fica dentro dela. A árvore simplificada omite a pontuação. Mesmo sem ponto de interrogação final, o analisador pode reconhecer perguntas pelos sintagmas interrogativos e pela inversão. A pontuação original mantém-se.

A árvore de dependências segue a [regra punct de Universal Dependencies](https://universaldependencies.org/u/dep/punct.html). A vírgula entre elementos coordenados costuma ligar-se ao elemento seguinte. Aspas, parênteses e vírgulas que delimitam um inciso ligam-se, quando possível, ao mesmo núcleo interno. As dependências inseridas manualmente ou importadas mantêm a anotação original.

Em `“Can I go?” asked my sister.`, `sister` é o sujeito de `asked`. O predicado da citação, `go`, liga-se a `asked` pela relação [ccomp](https://universaldependencies.org/u/dep/ccomp.html). O ponto de interrogação liga-se a `go` e o ponto final a `asked`. Quando uma oração intercalada interrompe a frase, como em `They will, I think, arrive early.`, o seu predicado `think` liga-se a `arrive` pela relação [parataxis](https://universaldependencies.org/u/dep/parataxis.html).

Em `“Which book,” the teacher asked us, “did you buy?”`, as duas partes da citação formam uma única pergunta. `Which book` continua a corresponder à posição de objeto de `buy` e `asked` é o núcleo da oração intercalada que identifica quem fala. Os dois pares de aspas, as duas vírgulas e o ponto de interrogação mantêm-se nas suas posições. Se a pessoa interromper a frase e recomeçar, como em `I — I think it works.`, as regras locais agrupam o primeiro `I` e o travessão em `EDITED`. A árvore de dependências liga o primeiro `I` ao segundo pela relação [reparandum](https://universaldependencies.org/u/dep/reparandum.html).

A interrogativa de confirmação no fim da frase tem sujeito e predicado próprios. Em `She will leave, won’t she?`, a vírgula liga-se a essa interrogativa e o auxiliar liga-se a `leave` pela relação [parataxis](https://universaldependencies.org/u/dep/parataxis.html#tag-questions). O ponto de interrogação final aplica-se à pergunta inteira.

Uma vírgula também pode introduzir uma pergunta completa, um pedido ou um marcador discursivo. Em `She is right, do you agree?`, `agree` tem o seu próprio sujeito `you` e o auxiliar `do`. Em `Close the door, please.`, `please` liga-se a `Close` pela relação `discourse`. Dois verbos podem partilhar o sujeito, como `made` e `washed` em `She made dinner, washed the dishes.`. Nesse caso, a vírgula liga-se ao segundo verbo.

Em `@Mina, I agree.`, `I` é o sujeito. O nome `@Mina` liga-se a `agree` como [vocativo](https://universaldependencies.org/en/dep/vocative.html). A vírgula associa-se ao vocativo. Em `@Mina replied.`, o próprio nome da conta é o sujeito. Ao partilhar uma publicação, a indicação explícita da autoria seguida de dois pontos, como `RT @Mina:`, mantém-se no nível do discurso, segundo o [Tweebank](https://aclanthology.org/N18-1088/).

A análise de dependências distingue unidades ortográficas de palavras sintáticas segundo as [regras de segmentação do UD para o inglês](https://universaldependencies.org/en/index.html#tokenization-and-word-segmentation). A árvore de constituintes pode tratar `well-known` como uma unidade e a de dependências apresentar `well`, o hífen e `known` em separado. As palavras com prefixo, como `e-mail`, mantêm-se inteiras. Em `15%`, o número modifica o sinal de percentagem. A anotação de hífenes, abreviaturas e pontuação varia de corpus para corpus.

#### Expressões de tempo, sujeitos e elipses {#时间主语和省略}

Verifique o que a expressão de tempo modifica. Em `I am leaving at 8am.`, o primeiro `am` é um verbo auxiliar e o segundo `am` especifica a hora `8`. Em `The 8 pm meeting was short.`, a expressão de tempo completa modifica o núcleo do sujeito, `meeting`. Em `Next year we will start.`, o modificador temporal `Next year` no início da frase é reconhecível mesmo sem vírgula.

Em estruturas com extraposição do sujeito, como `It is clear that they left.`, a árvore marca `It` como [expl](https://universaldependencies.org/u/dep/expl.html). O predicado da oração subordinada, `left`, liga-se a `clear` pela relação [csubj](https://universaldependencies.org/en/dep/csubj.html). O contexto pode ser necessário para determinar a que se liga um sintagma preposicional, os limites de uma oração relativa e o que foi omitido. Numa árvore CCG, `?` assinala um ponto em que o analisador não conseguiu combinar as categorias.

Quando se omite o verbo no infinitivo, como na resposta `I want to.`, a árvore de dependências segue as [regras do UD sobre a elipse](https://universaldependencies.org/v2/ellipsis.html). A partícula `to` que resta representa o complemento e recebe a etiqueta `xcomp`. A árvore não acrescenta o verbo omitido.

As perguntas com cópula seguem as [diretrizes do UD para a cópula em inglês](https://universaldependencies.org/en/dep/cop.html). Em `What is that?`, `What` é o predicativo do sujeito e a raiz da árvore de dependências. O sujeito é `that`. Em `What is wrong?`, `What` é o sujeito e `wrong` é a raiz. O sujeito pode vir seguido de uma oração relativa sem pronome relativo expresso. Compare `What is the book he is reading?` e `What is the teacher you met doing?`. Na primeira pergunta, `he is reading` modifica `book`. Na segunda, `doing` faz parte do predicado da oração principal.

### Notação com colchetes rotulados {#带标签的括号记法}

Ao copiar uma árvore de dependência, cada linha mostra o número da palavra, a sua forma, o número do núcleo e a relação de dependência. Para as demais árvores sintáticas, o editor usa [colchetes com rótulos](https://lexicon.hum.uu.nl/zoek.pl?lemma=Labeled+bracketing&lemmacode=577). Em cada par de colchetes, escreva primeiro a categoria e depois os constituintes filhos na ordem das palavras, como em `[S [NP [DT The] [NN student]] [VP [VBD left]]]`. Use aspas duplas para colocar várias palavras em um único nó folha, como em `[NP "the student"]`. Se você colar o texto sem alterações na árvore de derivação CCG atual, o tipo CCG será mantido. Para restaurar o tipo de árvore e as configurações de análise em outro dispositivo ou em uma nova área de desenho, use JSON.

O sintagma e seu vestígio compartilham o mesmo índice. Por exemplo, em `[CP [DP_i [D Which] [N book]] [C′ [C did] [TP [DP Jo] [VP [V read] [DP t_i]]]]]`, o `t_i` corresponde a todo o `DP_i`. Também pode ser escrito como `DP_1` e `t_1`. `V^0` representa o núcleo com um zero sobrescrito. Você também pode usar letras como índices subscritos em cópias inferiores, como `[DPᵢ Kim]` e `⟨Kim⟩ᵢ`. Ao continuar o movimento, os mesmos subíndices são mantidos. Se houver várias posições inferiores, escolha **Desvincular movimento** na posição que deseja restaurar.

Você também pode inserir uma única árvore entre parênteses no estilo [Penn Treebank](https://languagelog.ldc.upenn.edu/myl/PennTreebank1995.pdf), como `((S (NP-SBJ (NNP Kim)) (VP (VBD left)) (. .)))`. Ao copiar, o editor usa colchetes e mantém os rótulos funcionais. Ele reconhece o par formado por `WHNP-1` e `(-NONE- *T*-1)`. Se você mudar a árvore inteira para a análise com cópias, cada cópia e sua posição de chegada recebem o mesmo índice numérico. A árvore original mantém a notação Penn.

As **conexões entre nós folha** são uma opção de desenho. Em `[S [NP Kim] [VP [V^0 saw] [NP "the book" ->1]]]`, as três folhas da esquerda para a direita são `Kim`, `saw` e `the book`. A instrução `->1` aponta de `the book` para `Kim`. Com `<-1` o sentido se inverte e com `<>1` há setas nas duas extremidades. Depois de cada folha, insira no máximo uma instrução de conexão, separada do rótulo por um espaço. A numeração começa em 1 e deve indicar outra folha da mesma árvore. As conexões manuais têm prioridade, mas não comprovam um movimento sintático. Desative as setas de movimento antes de copiar para omitir as instruções de conexão. Ao copiar, o editor recalcula os números usando apenas as folhas visíveis.

### Como ler as setas de movimento {#怎样读移位箭头}

Estas regras explicam as predefinições didáticas. As ligações automáticas seguem a estrutura indicada na árvore. Por si só, não permitem verificar o sentido, as restrições de ilha ou os passos omitidos na derivação.

- **Posição de chegada.** Cada índice deve identificar um único constituinte superior. Esse constituinte deve [c-comandar](https://gawron.sdsu.edu/syntax/lectures/lec3.htm) a posição inferior sem a conter. O editor sobe a partir do constituinte superior até ao primeiro nó com ramificações e procura a posição vazia noutro ramo. Uma sequência de nós com um único filho cada conta como uma posição. Índices repetidos, números do diagrama ou a correferência com `PRO` ou `pro` não bastam para gerar uma seta. A [aula 11 de sintaxe do MIT](https://ocw.mit.edu/courses/24-902-language-and-its-structure-ii-syntax-fall-2015/652fd9df69a4c84a71863b89118daaca_MIT24_902F15_Class11.pdf) aborda PRO nas construções de controlo.
- **Sintagmas e núcleos.** Na análise automática de perguntas, a posição de chegada corresponde ao [sintagma inteiro](https://ocw.mit.edu/courses/24-902-language-and-its-structure-ii-syntax-fall-2015/c8a77ae46237e0acaa426a2e1cb5e61a_MIT24_902F15_Class4.pdf#page=20). Mesmo que só contenha `who`, se existir um nó `WHNP`, o índice fica em `WHNP`. A análise X′ de `What are you doing?` tem aqui duas cadeias. O vestígio do objeto `t₁` aponta para o sintagma `NP₁` que contém `What`. O auxiliar parte de `t₂` sob `V`, passa por `t₂` sob `T` e chega a `are₂` sob `C`. A predefinição GB usa `I`. Uma posição vazia identificada explicitamente como núcleo não pode ser a posição intermédia de um sintagma nominal.
- **Sujeitos interrogativos em frases passivas.** Na análise automática de `Who has been invited?`, o paciente passa da posição a seguir a `invited` para a posição de sujeito (movimento A) e depois para a posição interrogativa inicial (movimento A′). Ambos os passos usam o mesmo índice. Em `Who was talked to?`, a posição de origem fica depois da preposição `to`. `Who has sung?` está no present perfect da voz ativa. O particípio passado por si só não indica uma posição de objeto vazia. Numa árvore introduzida à mão, as setas só ligam as posições assinaladas. Consulte os [apontamentos da SDSU sobre movimento interrogativo e passivas](https://gawron.sdsu.edu/syntax/course_core/final11/wh_movement.pdf#page=7).
- **Movimento sucessivo e extração em estruturas coordenadas.** A cadeia liga as posições de acordo com a hierarquia da árvore. Se ocultar um passo, a seta passa à posição visível seguinte. O editor não presume uma ordem entre posições vazias no mesmo nível. O conteúdo pronunciado das cópias inferiores deve coincidir com o do constituinte superior. Na [extração simultânea de todos os membros coordenados](https://users.metu.edu.tr/home102/martina/wwwhome/NELS_2017_handout_15.10.2017_final_NF.pdf#page=3), como em `What did John buy and Mary sell?`, as posições vazias após `buy` e `sell` apontam para o mesmo sintagma que contém `What`. Se cada oração tiver o seu próprio sintagma interrogativo, formam-se cadeias distintas.
- **Cadeias distintas.** Na árvore de constituintes de `The book I read was written by Mary`, a posição vazia após `read` corresponde a `The book`, o antecedente que a oração relativa modifica. A posição vazia após `written` corresponde ao sujeito completo `The book I read`. Os índices distinguem as duas relações. Esta análise simplificada liga o antecedente à posição vazia da relativa sem inserir um operador nulo. A [aula 8 de sintaxe do MIT](https://ocw.mit.edu/courses/24-902-language-and-its-structure-ii-syntax-fall-2015/f0dfb029367851998eda3baf1ca42127_MIT24_902F15_Class8.pdf#page=10) aborda o movimento A nas passivas.

### Comparar interpretações {#比较读法}

Durante a análise automática de frases em inglês, pode aparecer ao lado do campo de entrada uma sugestão para conferir a oração principal, os limites das subordinadas ou o alcance da coordenação. Confira primeiro a parte indicada, por exemplo, quando dois analisadores de dependência locais discordarem sobre o predicado da principal ou houver várias subordinadas encaixadas. O aviso orienta a revisão sem informar uma taxa de acerto. Pode haver erros mesmo sem aviso.

Quando a análise local identifica várias estruturas, o botão **Alternativa** ao lado do título mostra a leitura atual. Abra a lista para comparar os pontos de ligação, as classes gramaticais ou os processos de formação das palavras. Em árvores sintáticas de inglês geradas automaticamente, **Comparar leituras** ao lado do campo de entrada abre a mesma lista. Se houver várias leituras plausíveis, o editor destaca primeiro as diferenças. Você pode alternar entre as leituras para ver e editar cada árvore separadamente. Nem a identificação nem a troca exigem IA.

Em `I saw the man with a telescope.`, o sintagma `with a telescope` pode modificar `saw` ou `man`. Na estrutura X′, escolha `PP←V'` ou `PP←N'` para ver a árvore correspondente. A oração relativa `who lives nearby` em `I met the sister of the teacher who lives nearby.` pode modificar `sister` ou `teacher`. As alternativas dependem da análise local e do dicionário. Cada uma muda apenas um aspecto da análise. A lista mostra até seis leituras, incluindo a preferida. Ao inserir diretamente uma estrutura definida, como uma árvore entre colchetes, a hierarquia original é mantida.

O substantivo que segue um verbo de percepção pode ter duas leituras. Analise `I saw the bus stop.` com as regras locais. Em **Alternativa**, `NP` significa “Vi o ponto de ônibus” e `NP + VB` significa “Vi o ônibus parar”. Na árvore de dependência, o objeto da primeira leitura é `stop`. Na segunda, o objeto é `bus` e `stop` é um [complemento oracional aberto](https://universaldependencies.org/en/dep/xcomp.html).

## Analisar uma palavra {#分析单词}

Na primeira vez que você abre **Árvore morfológica**, o campo de entrada e a árvore mostram `ungrammatically`. Da raiz à palavra completa, a sequência é `grammar` → `grammatical` → `ungrammatical` → `ungrammatically`. Nos dois modos, se você deixar a árvore em branco após a limpeza, o exemplo reaparecerá ao reabrir o editor. Se iniciar uma conversa na árvore vazia, o editor manterá a árvore e a conversa.

Escolha o idioma em **Teoria → Idioma de análise** e digite uma palavra. As seções a seguir mostram exemplos e o alcance da análise em cada idioma.

- [Inglês](#英语形态覆盖) · [Francês](#法语形态覆盖) · [Italiano, Espanhol, Português](#意大利语西班牙语葡萄牙语形态覆盖)
- [alemão, russo, polonês, húngaro, finlandês](#德语俄语波兰语匈牙利语芬兰语形态覆盖) · [indonésio e malaio](#印尼语和马来语形态覆盖) · [turco](#土耳其语形态覆盖)
- [chinês, japonês, coreano, tagalo, suaíli, hindi, tâmil, persa, urdu, árabe, hebraico, vietnamita, tailandês](#其他十三种语言的形态覆盖)

Introduza outra palavra e pressione Enter para mudar de exemplo. Em `unlockable`, `un- [lock -able]` significa «que não se pode trancar» e `[un- lock] -able` significa «que se pode destrancar». Use **Alternativa** para alternar entre as análises. As alterações ficam guardadas em separado. Os [apontamentos de morfologia da Universidade da Pensilvânia](https://babel.ling.upenn.edu/courses/Fall_2005/ling001/morphology.html) explicam as duas ordens de afixação.

| Informação disponível | Exemplo de entrada | Resultado no editor |
| --- | --- | --- |
| Forma da palavra | `governmental` | Mostra as etapas `govern` (V) → `government` (N) → `governmental` (Adj). |
| Limites entre morfemas | `govern + ment + al`, `happy + -ness` | Procura etapas de formação compatíveis. Se só houver evidência dos limites, coloca as partes lado a lado para você verificar a hierarquia. |
| Ordem de formação | `govern → government → governmental` | Cria os níveis intermediários na ordem indicada. Também é possível usar `->`. Confira as etapas que você forneceu. |
| Hierarquia conhecida ou modelo personalizado | `[blackboards [blackboard black board] -s]` | Mantém a ordem dos ramos. |
| Construção manual | Edite `X` em uma árvore vazia | Adicione nós filhos pelo menu do nó, um nível por vez. Se necessário, salve o rascunho antes. **Limpar** abre uma árvore vazia separada. Antes de sair do editor, use **Desfazer** para recuperar a árvore anterior e a conversa associada a ela. |

Arraste um nó para mudar o nó pai. Use os botões de deslocamento para a esquerda e para a direita para reordenar os nós que têm o mesmo pai. Clique duas vezes em um nó para editar o rótulo. O editor restaura automaticamente o rascunho atual. Antes de mudar de palavra, escolha **Guardar** e dê um nome à árvore para reabri-la pelo histórico. Para alterar classes gramaticais, traços ou relações especiais, peça ao assistente ou edite o JSON exportado e importe-o novamente.

## Morfologia do inglês {#英语形态覆盖}

Digite `unpredictability`. Da raiz à palavra completa, a sequência é `predict` (V) → `predictable` (Adj) → `unpredictable` (Adj) → `unpredictability` (N). Você pode editar cada etapa separadamente. Digitar `un + predict + able + ity` também produz a mesma árvore.

O analisador local percorre os vínculos dos dicionários no sentido inverso para encontrar as bases. Constrói a árvore a partir das classes gramaticais, da grafia e da ordem dos afixos. Adapta a busca em largura do [Crosstem](https://github.com/droidmaximus/crosstem) e usa o MorphyNet, o Open English WordNet e os dados de treinamento em inglês do SIGMORPHON. [Fontes, licenças e reconstrução](../../../public/licenses/english-morphology/README.md)

O editor mostra até 6 análises por palavra. Confirme a classe gramatical e a hierarquia em função do contexto. Por exemplo, `teachers'` pode ser um plural seguido de uma marca de posse. A sequência `'s` isolada admite outras interpretações. Se apenas se conhecer a entrada do dicionário ou a classe gramatical, o editor mantém a palavra inteira, indica que faltam dados e não presume que seja uma raiz livre. As análises automáticas dependem das bases e regras disponíveis.

| Tipo | Análises e alternativas geradas no dispositivo | Precisa de informações complementares ou representação manual |
| --- | --- | --- |
| Palavras simples e raízes | Raízes livres como `cat` e [elementos presos](https://faculty.washington.edu/ogihara/L400/morphology1.pdf#page=11) em `cranberry`. | Uma palavra desconhecida pode ficar num único nó. Sem dados que o justifiquem, o editor não deduz a etimologia nem o significado de um elemento preso. |
| Derivação e grafia | `governmental` e `unhappiness` ilustram [vários níveis de derivação](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/5-8-how-to-draw-morphological-trees/) e [restrições de classe gramatical](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/5-5-derivational-morphology/). A [grafia de superfície](https://pressbooks.pub/essentialsoflinguistics2cl/chapter/5-2-types-of-morphology-affixes-and-beyond/) de `happy` é `happi-`. A entrada de `impossible` regista `in- → im-`. | Para palavras novas, afixos personalizados ou formas ambíguas, indique as classes gramaticais, a segmentação, as formas de superfície e as ligações adicionais. |
| Composição e processos mistos | Em `blackboards`, a composição antecede a marca do plural. `sunflowerseeds` contém compostos encaixados e `truckdrivers` combina derivação, composição e flexão. | Use colchetes e ligações para compostos não registados, coordenação, núcleos invulgares ou estruturas com vários ramos. |
| Flexão | `walks` pode ser um nome no plural ou um verbo na terceira pessoa do singular do presente. Também se incluem algumas formas de tempo, particípio, aspeto, comparativo e superlativo. Alguns [pronomes pessoais](https://dictionary.cambridge.org/us/grammar/british-grammar/subject-and-object-pronouns) como `him` podem indicar simultaneamente pessoa, número, género e caso. | Distinga as leituras de `her` e `walked` pelo contexto. Podem coexistir vários traços. O editor não pressupõe que todos os nomes ingleses tenham género gramatical. |
| Conversão e formas com marca zero | `bottle` pode ser um nome ou um verbo formado por conversão. Para `two sheep` existe uma análise com [plural de marca zero](https://cr.middlebury.edu/public/usoltan/intd0112a-s07-html/content/class9_morphology.pdf#page=3). | Confirme a classe gramatical ou o número. Acrescente manualmente uma operação unária ou um `∅` explícito. |
| Reduplicação | A [reduplicação contrastiva](https://languagelog.ldc.upenn.edu/myl/llog/SaladSalad.pdf) em `salad-salad` e a [reduplicação em eco](https://lingphil.mit.edu/papers/steriade/steriade1988Sanskrit.pdf#page=6) em `book-shmook` indicam o que se copia, a extensão da cópia e a sua possível função. | As maiúsculas, o acento e o contexto podem influenciar a interpretação. Marque outros segmentos manualmente com `copies`. |
| Inserção e possível circunfixação | A [inserção expressiva](https://alic.sites.unlv.edu/chapter-12-3-word-formation-by-derivation/) em `fan-damn-tastic` assinala o ponto de inserção. As [análises com um afixo que envolve a base](https://linguisticapragensia.ff.cuni.cz/wp-content/uploads/sites/12/2018/07/Ales_Klegr_53-70.pdf), como em `embolden`, são discutíveis e apresentam-se como propostas a verificar. | Só se incluem algumas formas inglesas. Use `inside` e `around` para outros segmentos e análises. O editor não pressupõe uma regra geral e produtiva de circunfixação em inglês. |
| Morfologia irregular e não concatenativa | As [alterações internas e a supleção](https://cr.middlebury.edu/public/usoltan/intd0112a-s07-html/content/class9_morphology.pdf#page=6), como `sing → sang`, `mouse → mice` e `go → went`, são representadas por operações e ligações entre formas. Em alguns [verbos irregulares](https://dictionary.cambridge.org/grammar/british-grammar/irregular-verbs), a análise distingue também o passado simples do particípio passado, como em `wrote / written`. | Acrescente manualmente operações e ligações para outras alterações internas, elementos descontínuos e correspondências entre raízes e padrões. Estas regras do inglês não geram formas de outras línguas. |
| Truncação e cruzamento vocabular | Em casos de [truncação e cruzamento vocabular](https://msuweb.montclair.edu/~feldmana/esslli13/HanaFeldmanESSLLI2013-Day1.pdf#page=73) como `lab`, `smog` e `brunch`, os fragmentos das palavras de origem são registados em separado. | Indique as palavras de origem que faltam. As palavras de origem não se tornam automaticamente nós filhos da palavra atual. |

## Morfologia do francês {#法语形态覆盖}

Insira `inutilement` em **Árvore morfológica** e pressione **Enter**. Acrescente `in-` ao adjetivo `utile` e depois `-ment` a `inutile` para formar um advérbio. Os rótulos detalhados mostram a relação entre a base e a grafia real. A análise é feita no dispositivo e funciona offline assim que o cache do aplicativo está pronto.

| Entrada | Resultados verificáveis |
| --- | --- |
| `impossibilités` | `possible → impossible → impossibilité → impossibilités`. O prefixo de negação é escrito `im-`. Antes de `-ité`, `impossible` assume a forma `impossibil-`. |
| `malheureusement` | Compare as estruturas internas `mal- + heureux` e `malheur + -eux` e verifique onde `-ment` se liga. |
| `heureuses`, `mangées` | Confira as marcas de feminino e de plural nos adjetivos e particípios passados. Uma terminação verbal pode expressar vários traços. |
| `désengage` | Compare as cinco leituras entre indicativo, subjuntivo e imperativo. `1SG` e `3SG` indicam a primeira e a terceira pessoa do singular. As siglas dos modos são `Ind`, `Sub` e `Imp`, respectivamente. |
| `chevaux`, `sommes` | Identifique as formas de origem `cheval` e `être`, respectivamente. Um único nó de operação pode representar uma alteração irregular. |
| `porte-monnaie`, `portefeuille` | O editor mantém o verbo e o substantivo, o hífen quando presente e as ligações entre as formas. Só são analisados compostos com evidências suficientes. |

Sem contexto, as leituras inglesas conhecidas têm prioridade quando o inglês e o francês compartilham a grafia. Em **Teoria → Idioma de análise**, escolha **Francês** e depois **Inglês**. Digite `internationalisation` em cada caso e compare os verbos intermediários `internationaliser` e `internationalise`.

O [léxico francês](../../../public/licenses/french-morphology/README.md) usa MorphyNet, UniMorph e SIGMORPHON. Podem faltar formas comuns e algumas derivações são raras ou controversas. Se só os limites forem conhecidos, a árvore fica plana. Sem uma divisão confiável, a palavra fica inteira. Especifique a análise com `mal- + heureux + -ment`, `possible → impossible → impossibilité` ou uma árvore entre colchetes.

## Morfologia do italiano, espanhol e português {#意大利语西班牙语葡萄牙语形态覆盖}

Insira uma palavra em **Árvore morfológica** e pressione **Enter**. Quando o aplicativo terminar de armazenar os dados em cache no primeiro acesso online, os três dicionários poderão ser usados offline. Escolha um idioma em **Teoria → Idioma de análise** para limitar as análises a esse idioma. O idioma da interface é configurado separadamente.

| Idioma | Exemplos de entrada | Ponto principal de verificação |
| --- | --- | --- |
| italiano | `inter- + nazione + -ale` | A partir de `nazione`, forma-se `nazionale` e depois acrescenta-se `inter-`. A base aparece na forma `nazion`. |
| italiano | `sono`, `dimmelo` | Compare o singular e o plural da mesma forma em `Io sono` e `Loro sono`. No segundo exemplo, identifique o imperativo de `dire` e dois pronomes clíticos. |
| espanhol | `increíblemente`, `hablábamos` | Observe a hierarquia em `creíble → increíble → increíblemente` e a desinência que reúne primeira pessoa, plural e pretérito imperfeito. |
| espanhol | `dámelo`, `lápices` | Observe o acento gráfico que aparece ao unir os pronomes ao verbo e a mudança de grafia quando `lápiz` passa para o plural. |
| português | `corações`, `pães`, `mãos` | Compare os plurais dos três substantivos terminados em `-ão`. |
| português | `falamos`, `falámos`, `falarmos` | Compare o presente e o passado. Use `para nós falarmos` e `quando nós falarmos` para distinguir o infinitivo pessoal do futuro do subjuntivo. |

A seleção automática dá prioridade às leituras claras do inglês e do francês. Para `fui`, selecione espanhol ou português e compare `ser` com `ir`. Tanto `Yo fui a Madrid` quanto `Eu fui ao Brasil` descrevem deslocamentos e usam formas de `ir`. Nem sempre é possível identificar o idioma de uma palavra isolada. A cobertura de formas irregulares, variantes regionais, compostos e clíticos é limitada. Em caso de dúvida, indique as etapas de formação da palavra ou edite os nós. [Fontes e reconstrução dos léxicos](../../../public/licenses/romance-morphology/README.md)

## Morfologia do alemão, russo, polonês, húngaro e finlandês {#德语俄语波兰语匈牙利语芬兰语形态覆盖}

Selecione um idioma em **Teoria → Idioma de análise** e insira uma palavra no campo do texto original. Expanda um nó para conferir a grafia e os traços gramaticais da base nesse nível. Se houver várias análises, escolha em **Alternativa** a que corresponde ao contexto.

| Idioma | Exemplos de entrada | O que observar |
| --- | --- | --- |
| alemão | `Häusern`, `Arbeitszimmer`, `aufgestanden` | Compare a mudança vocálica e a desinência do dativo plural em `Haus → Häuser → Häusern`. O composto mostra o elemento de ligação `-s-` em separado. As duas partes da marca de particípio `ge-…-en` se ligam ao mesmo verbo. |
| russo | `читательницами`, `книги`, `учусь`, `водопровод` | Acompanhe a derivação antes da desinência do instrumental plural. Em `книги`, compare genitivo singular e nominativo plural. O sufixo reflexivo `-ся` pode aparecer como `-сь`. Em `водопровод`, a vogal de ligação `-о-` une dois radicais. |
| polonês | `książkami`, `czytającymi`, `napisałbym`, `najpiękniejszy` | Compare o instrumental plural de substantivos e particípios. Observe também o radical do passado com a marca de condicional e o prefixo de superlativo acrescentado ao comparativo. |
| húngaro | `barátságtalanságban`, `házainkban`, `könyvekkel` | Examine os níveis de derivação, as desinências de caso após as marcas possessivas e a assimilação consonantal de `-vel`. |
| finlandês | `taloissammekin`, `kädessäni` | De dentro para fora, identifique as marcas de plural, caso e posse, seguidas do clítico. Compare a grafia de `käsi` com a de `käde-`. |

As formas isoladas `Kinder`, `domami` e `on` também aparecem nos dicionários de inglês ou italiano. A detecção automática conserva essas leituras. Selecione alemão, polonês e finlandês, respectivamente. Palavras desconhecidas, compostos raros e homógrafos podem ficar inteiros ou admitir várias divisões. Indique os limites com `Haus + -er + -n`, `talo + -i + -ssa + -mme + -kin` ou as etapas de formação. [Fontes e reconstrução dos léxicos](../../../public/licenses/paradigm-morphology/README.md)

## Morfologia do indonésio e do malaio {#印尼语和马来语形态覆盖}

Escolha indonésio ou malaio em **Teoria → Idioma de análise**. As duas línguas compartilham muitas formas. Uma palavra isolada como `membaca` não basta para distingui-las, por isso a detecção usa o contexto fornecido. A escolha manual tem prioridade. Sem evidência lexical suficiente, a palavra fica inteira.

| Entrada | Ver na árvore morfológica |
| --- | --- |
| `menulis`, `menyapu` | As bases são `tulis` e `sapu`. Expanda o nó e compare a grafia de `meN-` com a mudança no som inicial da base. Você pode inserir `meN- + sapu` ou `meny- + sapu`. |
| `membacakan`, `dibacakan` | Primeiro forme `bacakan`, depois compare os prefixos ativos e passivos. Também pode inserir `baca → bacakan → membacakan`. |
| `kebaikan`, `pembacaan` | As duas partes do circunfixo se ligam à mesma base. Experimente `ke- + baik + -an` ou `peN- + baca + -an`. |
| `buku-buku`, `lelaki`, `tetamu` | Compare a reduplicação total e a parcial. Verifique para qual base aponta a parte copiada. Selecione o malaio no último exemplo. |
| `buku-bukunya`, `mereka` | Alterne entre as análises para comparar os usos de `-nya` como possessivo e como determinante na primeira palavra e as estruturas de pronome e de verbo na segunda. |
| indonésio `bersepeda`, `kesehatan`, malaio `berbasikal`, `kesihatan` | Confira a base e a grafia em cada idioma. A ausência em um dos dicionários não impede o uso da palavra nessa língua. |

Os léxicos locais privilegiam a grafia latina padrão. Podem faltar formas coloquiais, dialetais ou irregulares e expressões com espaços. [Fontes, geração e limites](../../../public/licenses/malindo-morphology/README.md)

## Morfologia do turco {#土耳其语形态覆盖}

Selecione turco em **Teoria → Idioma de análise**. A detecção automática mantém as correspondências dos outros idiomas. A escolha manual ajuda com palavras curtas e homógrafos. Digite a palavra inteira e pressione **Enter**. Alterne entre as leituras e abra as notas de morfologia para comparar a base com sua grafia no nível seguinte.

| Experimente | Estruturas observáveis |
| --- | --- |
| `işlevlerimizden` | `işlev + ler + imiz + den`. A marca do plural vem primeiro, seguida do possessivo da primeira pessoa do plural e da desinência do ablativo. |
| `kitabım`, `kitap + -ım` | A raiz continua sendo `kitap`. Antes de uma vogal, o radical aparece como `kitab`. |
| `evleri` | Compare o acusativo plural com as leituras possessivas. Use `Onların evleri güzel.` como contexto para ajudar a ordenar as leituras. |
| `gidiyorduk`, `geleceğim` | Observe a ordem das marcas de aspecto progressivo, passado e pessoa e como muda a grafia do sufixo de futuro antes da marca de pessoa. |
| `gelemeyebilirsiniz` | `gel + eme + yebil + ir + siniz`. Compare os dois níveis de modalidade, “não poder vir” e “é possível que vocês não possam vir”. |
| `İstanbul’da`, `Türkiye'nin` | Preserve as maiúsculas, as minúsculas e o apóstrofo. Para analisar uma forma com apóstrofo, o nome próprio deve constar no dicionário. |

Você pode complementar a análise manualmente indicando os limites entre morfemas, as etapas de formação da palavra ou uma árvore entre colchetes. Uma entrada comum é tratada como uma única palavra. Partículas interrogativas escritas separadamente, frases inteiras, raízes ausentes do léxico e algumas formas irregulares podem exigir intervenção manual. Sem uma correspondência completa, a palavra fica inteira.

## Morfologia de outros 13 idiomas {#其他十三种语言的形态覆盖}

Selecione um idioma em **Teoria → Idioma de análise**, insira uma palavra e pressione **Enter**. Formas curtas podem ocorrer em vários idiomas. Indique o idioma, a classe gramatical e um contexto que contenha a palavra. Depois, compare até seis análises de cada vez.

| Idioma | Exemplos de entrada | O que observar |
| --- | --- | --- |
| tagalo | `lumiliban` | Identifique a base `liban`, a cópia da sílaba inicial e a posição do infixo `um`. |
| suaíli | `amefua`, `nitakuona`, `vitabu` | Observe sujeito e aspecto no primeiro verbo e futuro e objeto no segundo. A classe e o número do substantivo têm rótulos próprios. |
| chinês | `对接点`, `買賣`, `学生们`, `人人` | Compare, na ordem, composição, coordenação, plural e reduplicação. Alguns empréstimos ficam inteiros. |
| japonês | `会わない`, `食べさせられました` | Compare a forma de dicionário, mudanças do radical, causativo, voz passiva, polidez e tempo. Escolha japonês para palavras escritas apenas em kanji. |
| coreano | `무너졌다`, `읽으셨다` | Observe a forma de dicionário, as contrações, os honoríficos, o passado e as terminações de frase. |
| hindi | `किताबों`, `चलती` | Uma desinência nominal marca plural e caso oblíquo. O verbo mostra aspecto habitual e concordância no feminino. Há também concordância de adjetivos e algumas formas de futuro. |
| tâmil | `மரங்களில்` | O plural precede a marca de caso. A grafia permite recuperar o radical e os sinais vocálicos. |
| persa | `کتاب‌ها`, `نمی‌رفتم`, `کتاب‌هایم` | A grafia original preserva o caractere de não junção de largura zero. Compare plural, negação no passado e posse. O analisador distingue radicais de presente e de passado. |
| urdu | `کتابوں`, `کتابیں` | Compare os casos oblíquo e direto no plural e confira o gênero. Escolha urdu se a grafia for ambígua. |
| árabe | `كتب`, `كَتَبَ`, `كُتِبَ`, `كُتُب` | Compare raízes e padrões do árabe padrão moderno. As vogais breves escritas podem excluir certas leituras. |
| hebraico | `אבדה`, `אָבְדָה`, `אֲבֵדָה` | Compare as leituras sem pontos vocálicos com o verbo e o substantivo vocalizados. |
| vietnamita | `máy bay`, `vui vẻ` | Nos verbetes do dicionário, mantém-se um único espaço entre as sílabas. A reduplicação usa dados do dicionário e alguns padrões tonais. |
| tailandês | `โรงเรียน`, `เด็กๆ` | Examine o composto e a extensão completa do sinal de repetição. |

A análise local aceita uma unidade lexical por vez. Ela verifica separadamente os espaços internos das palavras vietnamitas, o espaço antes do sinal de repetição tailandês e os caracteres de não junção de largura zero do persa. O editor não separa em palavras uma frase colada. Padrões morfológicos, contrações e mudanças de som podem fazer com que a forma em determinado nível seja diferente da forma de dicionário. As notas do nó mostram as duas formas e a correspondência entre elas. Se faltarem evidências, mantenha a palavra inteira ou insira os limites entre morfemas, as etapas de formação ou uma árvore entre colchetes. [Fontes e licenças dos dicionários](../../../public/licenses/multilingual-morphology/README.md)

## Escolher uma teoria e comparar estruturas {#选择理论与对比结构}

Escolha primeiro o tipo de árvore sintática. As opções Constituintes, X-barra e Estrutura sintagmática nua têm listas próprias de predefinições. Nos outros quatro tipos, o botão **Teoria** ao lado do título passa a chamar-se **Competências**.

Selecione **X-barra** e digite `The girl loves sushi.`. Abra **Teoria**, escolha **DP TP CP** e expanda **Comparar**. Na árvore de comparação, `The` ocupa a posição D e `girl` está no sintagma nominal NP que funciona como complemento de D. Na oração, o sujeito se combina com uma projeção cujo núcleo é T para formar TP. A raiz da árvore é CP.

As duas prévias se ajustam ao espaço disponível. Em telas estreitas, a árvore original fica acima da proposta. Use o ícone de cópia ao lado de cada texto entre colchetes para copiar a estrutura inteira sem aplicá-la. Se a árvore tiver mais de 240 nós, só aparece o texto entre colchetes, que você pode copiar.

Selecione o ícone **Restaurar padrões** ao lado de **Predefinição** para restaurar a teoria padrão do tipo de árvore. Constituintes usa PSG, X-barra usa NP TP (CP), Estrutura sintagmática nua usa BPS e as árvores morfológicas usam Morpheme-based. O idioma de análise, as opções de visualização e as predefinições salvas são mantidos.

Após conferir o resultado, clique em **Aplicar à árvore**. Você pode desfazer e refazer essa ação. Ao fechar o painel, as alterações ainda não aplicadas à estrutura da árvore são descartadas.

Escolha **Personalizar**, ajuste as opções e digite um nome. Pressione Enter ou selecione **Salvar** para incluir a predefinição em **Minhas predefinições**. Você pode usar o mesmo nome em tipos diferentes de árvore.

Escolha uma opção em **Minhas predefinições** e ajuste a teoria, o idioma de análise ou a visualização. Para manter o nome, selecione **Atualizar predefinição** em **Avançado**. Para conservar a original, digite outro nome e escolha **Salvar como** ou pressione Enter. Se a predefinição foi atualizada em outro dispositivo, salve as alterações separadamente ou selecione a predefinição de novo para carregar os ajustes mais recentes.

No menu, selecione o lápis para renomear a predefinição. Pressione Enter para salvar ou Esc para cancelar. Para excluir, selecione a lixeira e depois a lixeira vermelha na mesma linha. Selecione o X para cancelar. A exclusão preserva as árvores às quais você aplicou a predefinição.

Com a sincronização do GitHub ativada, as predefinições de sintaxe e morfologia são sincronizadas com os registros de aprendizagem do perfil. Isso inclui nomes, idiomas de análise, teorias, opções de visualização, mudanças de nome e exclusões. Renomear uma predefinição em outro dispositivo sem conexão não restaura uma predefinição excluída. O histórico do repositório do GitHub pode reter cópias anteriores. A ativação das competências e as instruções personalizadas ficam salvas no dispositivo.

### Análise sintática {#句法分析}

| Tipo de árvore | Predefinição | Análise adotada |
| --- | --- | --- |
| Constituintes | NP S | A gramática de estrutura sintagmática (PSG) admite ramificação múltipla e mantém os limites das orações. |
| Constituintes | NP S (CP) | Introduz CP conforme o tipo de oração, por exemplo em orações encaixadas e interrogativas. |
| X-barra | NP TP (CP) | Distingue núcleos, projeções intermediárias e máximas. Usa NP para sintagmas nominais e TP para orações. |
| X-barra | DP TP (CP) | D é o núcleo da expressão nominal e pode ser nulo. |
| X-barra | DP TP CP | Acrescenta CP à análise anterior também nas orações principais que atendem às condições. |
| X-barra | GB NP IP CP | A teoria da regência e ligação (GB) usa IP, CP, sujeitos internos ao VP e vestígios. |
| Estrutura sintagmática nua | BPS | Os nós formados por Merge recebem o rótulo do núcleo. Os níveis X′ e as projeções unárias são omitidos. |
| Estrutura sintagmática nua | MP DP vP TP CP | Nesta análise do Programa Minimalista (MP), as projeções recebem rótulos de categoria. Quando necessário, acrescentam-se vP e cópias inferiores. |

Em uma predefinição, `(CP)` indica que o editor escolhe de acordo com o tipo de oração. BPS usa os rótulos dos núcleos. Se você alterar as opções avançadas de sintaxe, os rótulos de categoria seguem os novos ajustes.

Em **Avançado**, ajuste separadamente DP, D nulo, tipo de oração, escopo de CP, sujeito interno ao VP, vP e ramificação. Defina a direção do núcleo para toda a árvore ou por categoria sintagmática. A direção afeta a análise dos complementos e a posição dos núcleos silenciosos, mantendo a ordem superficial das palavras. As estruturas X′ completas e as projeções nuas têm ramificação binária. Um sujeito interno ao VP precisa de IP ou TP como destino do movimento. Em caso de conflito, verifique primeiro os itens indicados no painel.

O editor adiciona projeções quando reconhece a estrutura correspondente. Por exemplo, `not` em `John did not leave.` pode aparecer em NegP e o complemento predicativo de `He is happy.` em PredP. A presença de VoiceP, AspP, ModP, AgrP, NumP, DegP e PossP também depende da análise. Verifique o sentido, a valência e o controle no contexto. Compare quem controla PRO em `John persuaded Mary to leave.` e em `John promised Mary to leave.`.

Em **Movimento**, escolha vestígios ou cópias. A cópia inferior aparece entre colchetes angulares com o mesmo índice do constituinte superior. Em **Visualização**, ajuste índices, setas, cópias inferiores, categorias vazias, projeções unárias e intermediárias, X⁰ e a notação das primas. Os dados ocultos são preservados. Selecione a opção de novo para exibi-los. Cada predefinição ilustra uma análise para fins didáticos. Peça ao assistente que compare outras hipóteses. As regras locais só verificam restrições computáveis. Elas não comprovam a validade de uma derivação completa, de uma interpretação semântica ou de um sistema de traços.

### Análise morfológica {#形态分析}

**Morpheme-based** preserva as etapas de formação da palavra. **Distributed Morphology** distingue as raízes para as quais há evidência de categoria dos elementos que atribuem a categoria. Em **Avançado**, você pode escolher entre seis modelos.

| Framework | Conteúdos que podem ser verificados na estrutura |
| --- | --- |
| Morpheme-based | Raízes, bases, afixos e hierarquia, incluindo as diferentes ordens de afixação possíveis para a mesma palavra. |
| Lexeme-based | Relações de formação entre lexemas, classes gramaticais de entrada e saída e formas flexionadas. |
| Item and Arrangement | As unidades com limites comprovados aparecem em ordem. As mudanças internas e a reduplicação mantêm sua própria estrutura. |
| Item and Process | Uma operação sobre uma base e seu resultado, como em `mouse → mice`. |
| Word and Paradigm | A forma completa da palavra, o lexema e a célula correspondente do paradigma. Por exemplo, `went` relaciona `GO` ao passado. O sinal `?` indica um traço ainda indeterminado. Cada uma das demais células precisa de evidências próprias. |
| Distributed Morphology | Raízes, categorizadores, núcleos funcionais e realizações de superfície. A árvore de `teachers` pode mostrar √TEACH, v, n e Num. A inserção de vocabulário e a escolha dos alomorfes exigem dados da língua. |

Selecione primeiro **Idioma de análise** e informe as etapas que conhece da formação da palavra. Experimente `ev → evler → evlerim` em turco, `buku → buku-buku` em indonésio, `sulat → sumulat` em tagalo ou `k-t-b → kataba` em árabe. Com base nas formas fornecidas, o editor registra afixação, cópia, inserção ou intercalação. Essas etapas servem de pistas para a análise. Se você digitar uma única palavra sem segmentação e pressionar Enter, a análise é feita no dispositivo em qualquer um dos 26 idiomas do menu. Se o dicionário não carregar, a palavra não será enviada à IA.

## Usar o assistente de IA no editor de árvores {#在树内使用-ai-助手}

Clique no ícone de bolha de diálogo no final da barra de ferramentas na parte superior-direita para abrir o assistente de IA. Após o abrir, o ícone será oculto; para fechar o assistente, clique no **×** na lateral ou pressione Esc, e o ícone será restaurado. No computador, é possível arrastar a barra lateral para ajustar sua largura. Ao entrar ou sair do modo de tela cheia, as conversas atuais e as entradas não enviadas serão mantidas. Em modo de tela cheia, pressione primeiro Esc para fechar o assistente, e depois pressione novamente para sair do modo de tela cheia.

Selecione o lápis de **Nova conversa** para começar sem contexto anterior e manter a conversa antiga. O relógio abre o **Histórico de conversas**, onde você pode retomar uma conversa desta árvore. **Definições do assistente → Limpar conversa** exclui apenas a conversa atual. Abrir o histórico ou trocar de conversa mantém a árvore intacta e não envia solicitações ao modelo.

O editor de árvores, a área de Escrita e o companheiro de Hoje compartilham o modelo e o esforço de raciocínio definidos para Escrita no perfil atual. Se Escrita não tiver um modelo atribuído, o padrão global será usado. Escolha a fonte do modelo em [Configurações → Assistente de IA](https://lingfern.com/settings/assistant).

- **API** Guarde a chave. Adicione um modelo da lista ou introduza o respetivo ID e confirme. Depois, escolha esse modelo para a escrita.
- **Servidor MCP → Agente externo** Clique em **Copiar instruções de conexão**. Em até 5 minutos, envie as [instruções](../../../docs/lingfern-agent.en.md) em privado a um agente capaz de enviar solicitações HTTP pelo servidor e continuar recebendo tarefas. Mantenha a sessão aberta. Após o emparelhamento, o Lingfern seleciona automaticamente esse agente e um modelo disponível. Antes de enviar o pedido, confira o código de ligação no separador original. O pareamento pelo site dispensa instalação local. Clientes que só aceitam MCP nativo têm um [método de acesso com autorização própria](../../../docs/mcp-clients.md#use-a-native-mcp-connector). Com OAuth, o agente não recebe um código de pareamento. Confira o cliente autorizado e o modelo no Lingfern antes de enviar uma solicitação.

As duas fontes usam o mesmo seletor de modelo. Um controle deslizante aparece se for possível ajustar o esforço de raciocínio. Se o modelo oferecer o **Modo rápido**, aparece um botão de raio. Esse modo vem desativado e pode aumentar o consumo ou o custo. Para consultar informações externas, abra **Servidor MCP** no menu do assistente. Execute as ferramentas manualmente ou disponibilize-as para a próxima solicitação. Confira os argumentos e os resultados a cada uso. Os resultados servem de referência e não podem editar nós diretamente nem mudar o modelo teórico da análise.

- Descreva a tarefa com suas palavras. Pergunte “Por que isto é um NP?” para obter uma explicação ou “O que mudaria com uma análise em DP?” para comparar. Para alterar a árvore, peça “Desta vez use uma análise em DP” ou “Revise e corrija os erros”. Para criar uma árvore independente, envie a frase ou a forma da palavra com suas instruções. Confira o resultado, pois o modelo pode interpretar mal um pedido implícito.
- Em `[S [NP Birds] [VP sing]]`, você pode marcar a função de sujeito alterando `NP` para `NP-SBJ`. Para adotar uma análise DP, ajuste também a estrutura das projeções. Se apenas renomear `NP` para `DP`, a validação bloqueará a alteração e manterá a árvore original.
- Por padrão, o assistente pode trabalhar na árvore inteira. Selecione um nó para limitar as edições à **Subárvore selecionada** exibida na área de entrada. Uma projeção local pode alterar apenas um constituinte sintático. Expanda **Alterações aplicadas** ou **Alterações** na resposta para conferir as alterações nos nós. Você pode desfazer a edição pela resposta correspondente enquanto ela for a mais recente. O editor também oferece **Desfazer** e **Refazer**.
- Uma instrução pontual só afeta a análise daquela resposta. Você pode pedir “Use X-bar durante toda esta conversa” ou “De agora em diante, use IP para esta árvore”. A preferência da conversa vale na página atual. A configuração da árvore é salva com o rascunho.
- A opção **Revisão com IA** mostra apenas observações e sugestões. Selecione um nó para localizá-lo. Aceite as sugestões individualmente ou combine as compatíveis. Se aparecer uma lista de alternativas, você pode dizer “a segunda” ou “nenhuma”. Ao aplicar outra análise, a árvore original e as demais alternativas válidas são mantidas. Selecione **Corrigir com IA** e envie a solicitação para corrigir erros claros. Uma etapa inválida interrompe todo o conjunto de alterações.
- Em todos os idiomas, o assistente revisa, corrige e edita a árvore de acordo com o tipo de árvore e a teoria em uso na tela. As configurações de análise pendentes só se aplicam a uma nova árvore. Se uma subárvore tiver uma teoria própria, ela será mantida no âmbito dessa subárvore. A revisão também abrange a estrutura interna dos sintagmas recolhidos em triângulos.
- Por exemplo, o IP em uma árvore GB não muda de nome devido à presença de um TP comum em outra análise. Ao ajustar a categoria do núcleo na árvore X′, é necessário também tratar as projeções intermediárias e os sintagmas correspondentes. Se houver conflito após a sugestão de alteração, a revisão manterá a explicação e desativará a modificação. Sugestões que geram conflito após a fusão devem ser analisadas separadamente.
- As competências de sintaxe e morfologia permitem analisar, revisar, editar e explicar estruturas e examinar ambiguidades. A sintaxe também inclui testes de constituintes e a morfologia, a análise da formação de palavras. Em **Teoria → Competências**, ative ou desative tarefas e adicione instruções. Para esta solicitação, use `/` para escolher uma competência, `@` para um pacote ou **＋** para ver as duas opções. Os nomes e as instruções das competências integradas estão em inglês. Você pode pesquisar no idioma da interface. As extensões importadas em Escrita são independentes das instruções do editor de árvores.
- Se você já tem uma árvore ou o texto original, digite /Ambiguidade (na interface em chinês simplificado, `/歧义分析`). Escolha **Structural Ambiguity** em sintaxe ou **Morphological Ambiguity** em morfologia. A seleção por si só não envia a solicitação. Depois de escolher, pressione Enter para enviar. O assistente explica as interpretações no idioma da interface e mantém a árvore intacta. Envie apenas a competência de edição para corrigir erros claros. Se você só tiver o texto, use a competência de análise para gerar a árvore. Você pode acrescentar instruções para delimitar a pergunta ou escolher o idioma da resposta.
- A opção **Definições do assistente → Rever após gerar** vem desativada e só vale para a página aberta. Quando você envia manualmente uma palavra, frase ou sintagma em texto simples e a árvore é gerada, ocorre uma única revisão. Digitar, arrastar, mudar de modo e importar não iniciam essa revisão. Tanto a revisão automática quanto a manual preservam a árvore. Os comentários aparecem na conversa. O botão para aplicar uma proposta só aparece se ela passar pela validação.
- Ao enviar uma solicitação na conversa, o provedor de API ou agente externo escolhido recebe o texto original, a árvore atual, a seleção, as configurações de análise, as instruções, as escolhas pendentes e as mensagens recentes. A seleção limita a área que pode ser editada. A análise pode considerar a árvore inteira. Em árvores grandes, o nó selecionado, seus ancestrais e seus vizinhos têm prioridade. Se necessário, o assistente pode solicitar mais contexto local uma única vez. O rascunho anterior a uma conversão fica fora da solicitação. Não inclua credenciais no texto, na árvore nem nas instruções personalizadas.
- O assistente verifica as conexões da árvore, a forma ou a ordem das palavras, as referências, as restrições obrigatórias da teoria atual e o estado do rascunho no momento da solicitação. Dados inválidos e conflitos claros bloqueiam as alterações. O contexto, as análises alternativas e as diferenças de notação ficam para revisão. Solicitações interrompidas ou com falha, respostas desatualizadas e ações fora do escopo não sobrescrevem seu trabalho. Se os argumentos da ferramenta forem inválidos, o assistente pode pedir uma única correção automática. Uma revisão somente de leitura pode recorrer a uma resposta em texto do mesmo modelo. Se a conexão cair ou o tempo se esgotar, confira o trabalho antes de escolher **Tentar novamente**.

## Salvar, transferir e exportar {#保存迁移和导出}

- Cada perfil local guarda em separado o rascunho, o nó selecionado, as conversas e o histórico de cada árvore. Depois de recarregar a página, é possível desfazer até 10 ações e refazer até 10, conforme o espaço disponível. Depois de recarregar a página ou reabrir o editor, você não poderá mais desfazer a limpeza. Os rascunhos sem nome e as respetivas conversas ficam neste dispositivo. As cópias de segurança do perfil excluem as conversas.
- Se outra janela alterar o rascunho, a gravação automática para. Antes de recarregar a página, exporte a árvore em JSON e copie o texto que ainda não converteu numa árvore. Ao confirmar, abre o último rascunho guardado neste dispositivo.
- Use **Guardar** e dê um nome diferente a cada análise para a reabrir no histórico da Biblioteca. O histórico mostra as 100 entradas distintas mais recentes do dicionário, do dicionário de uso do inglês, da tabela IPA e das árvores em conjunto. Os nomes `Lesson` e `Lesson.pdf` geram registros separados.
- No **Histórico de consultas** da Biblioteca, selecione o nome para abrir a árvore padrão. Se as árvores forem diferentes, expanda **Árvores guardadas com este nome noutros dispositivos** e use a data e a hora da cópia para baixar o JSON. De cada dispositivo, só pode aparecer a última cópia verificável que não tenha sido apagada. Pode ser um rascunho antigo. Ao apagar a entrada, você também remove as cópias já sincronizadas com esse nome. Baixe antes as que quiser manter.
- O ZIP do perfil inclui as cópias com nome. Com a sincronização ativa, estas são transferidas com o histórico de consultas. Cada lote de sincronização pode ter até 250 KiB, incluindo os metadados. Se um lote com uma única árvore exceder o limite, a cópia fica apenas neste dispositivo. Exporte as árvores importantes também em JSON.
- As conversas guardadas que cumprem os requisitos são sincronizadas com os registos de aprendizagem. No outro dispositivo, abra a mesma cópia e selecione a conversa no **Histórico de conversas**. Apenas o texto da conversa e os resumos das alterações são transferidos. Não é possível repetir as operações de edição originais. Se uma árvore antiga não tiver campos de análise, o editor detecta automaticamente o idioma pelo texto dos nós terminais e mantém a estrutura e os nós originais.
- **Copiar texto** copia apenas o corpo da árvore. As árvores de dependência usam texto linha a linha, enquanto as demais usam colchetes com rótulos. A numeração automática dos nós com o mesmo nome serve apenas para exibição e não aparece no texto. Quando as setas de movimento estão visíveis, os índices compartilhados necessários ao movimento de sintagmas serão mantidos, mesmo que os subíndices estejam ocultos na tela. Ao inserir, cole diretamente uma árvore, sem linhas explicativas. Use JSON quando é necessário manter as configurações de árvore, teoria e exibição.
- Nomes de arquivo sugeridos muito longos são abreviados na exportação e recebem um código curto. Você pode mudar o nome antes de salvar sem alterar a árvore.
- Em **Exportar**, clique na extensão ao lado do nome do arquivo e escolha **LaTeX**.
- **Inserir a árvore em um artigo** — Selecione **Copiar preâmbulo** e cole o conteúdo antes de `\begin{document}`. Depois selecione **Copiar código da árvore** e cole o código onde a árvore deve aparecer no texto.
- **Compilar a árvore separadamente** — Selecione **Copiar documento completo** e cole o conteúdo em um arquivo `.tex` vazio ou selecione **Baixar** para salvar o mesmo código-fonte. Compile o arquivo com XeLaTeX.
- A instalação completa do TeX Live permite compilar árvores nos 26 idiomas de análise. Recomendamos XeLaTeX ou LuaLaTeX. Para o pdfLaTeX, o navegador inclui no preâmbulo alguns glifos e o texto pesquisável correspondente. Após alterar os rótulos, baixe novamente o arquivo ou copie as duas partes de novo. Se o navegador bloquear a leitura da tela de desenho, use XeLaTeX ou LuaLaTeX.

  | Ambiente copiado | Preâmbulo do documento |
  | --- | --- |
  | `\begin{forest}` | `\usepackage{forest}` `\useforestlibrary*{linguistics}` |
  | `\begin{dependency}` | `\usepackage{tikz-dependency}` |
  | `\begin{tikzpicture}` | `\usepackage{tikz}` |

- LaTeX mantém as configurações de exibição atuais e as anotações morfológicas expandidas. Os subíndices e superíndices dentro dos nós são tratados conforme marcadores de formatação, enquanto o texto restante será escapado. Ao exibir setas de deslocamento, arcos de dependência em vários níveis ou vários rótulos de relação nos ramos, a exportação utiliza coordenadas TikZ para preservar a hierarquia e a direção das conexões. Ao definir cores, fontes, tamanhos, alinhamento, espaçamento entre níveis, triângulos ou conexões com as folhas, o TikZ é utilizado. Árvores particularmente profundas ou largas serão automaticamente escalonadas.
- Para editar a árvore novamente mais tarde, exporte-a em **JSON** e cole o conteúdo do arquivo no campo de entrada original, pressionando Enter para reabri-lo. O JSON conserva os IDs dos nós, hierarquia, classes gramaticais, anotações, relações, convenções de análise, teoria e configurações de exibição da árvore. O JSON convertido pode conter ainda rascunhos anteriores; antes de compartilhar, verifique-os todos. O arquivo não inclui diálogos nem chaves. A notação entre colchetes representa apenas os rótulos e a hierarquia. SVG, PNG, WebP, JPEG e PDF são usados para exibição. Para árvores grandes, recomenda-se usar SVG.
- Cada árvore pode ter até 5.000 nós e 1.000 níveis, com no máximo 200 caracteres por rótulo. Se o texto ou as notas excederem a capacidade do contexto do assistente ou do rascunho local, exporte o JSON primeiro. A importação aceita até 4.000.000 de unidades de código UTF-16, incluindo espaços e quebras de linha. Se o arquivo exceder esse limite, guarde o original e encurte as notas longas em uma cópia antes de importá-la.

## Referências teóricas {#理论参考}

O [capítulo de Essentials of Linguistics sobre X′](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/x-bar-theory-introduction/) explica o núcleo e a projeção. O [capítulo sobre testes de constituintes](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/identifying-phrases-constituency-tests/) mostra como comparar os resultados para delimitar os constituintes. Para a análise em DP, consulte o [estudo de Abney sobre o sintagma nominal](https://dspace.mit.edu/bitstream/handle/1721.1/14638/18147826-MIT.pdf#page=3). As [notas das aulas de sintaxe do MIT](https://ocw.mit.edu/courses/24-902-language-and-its-structure-ii-syntax-fall-2003/pages/lecture-notes/) tratam de movimento, seleção, alçamento e controle. As [notas do curso Minimalist Inquiries](https://ocw.mit.edu/courses/24-952-advanced-syntax-spring-2007/9f8a608c5dbdebc17fad85a6031e7429_minimalist_hdt.pdf) apresentam uma análise de Merge e Agree.

Para distinguir os modelos morfológicos, consulte [os modelos de descrição gramatical de Hockett](https://babel.ucsc.edu/~hank/Hockett.pdf#page=1) e [a discussão teórica em Introducing Morphology](https://www.cambridge.org/highereducation/books/introducing-morphology/301B4B3CEB4045756E2112603B719426/theoretical-challenges/D15CDE4D340350614F619B5B31D588A2). Sobre morfologia distribuída, veja [o trabalho de Embick e Noyer sobre a interface entre sintaxe e morfologia](https://academic.oup.com/edited-volume/28175/chapter-abstract/213049359) e [as notas de aula de Marantz sobre inserção de vocabulário e bloqueio](https://web.mit.edu/marantz/Public/StonyBrook/MarantzBlckngHO.pdf).
