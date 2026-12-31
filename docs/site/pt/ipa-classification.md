---
title: "Fonemas, fones e variedades regionais na tabela IPA"
description: "Conheça os inventários sonoros de 13 idiomas, a distinção entre fonemas e realizações fonéticas e as variedades de referência para comparar pronúncias."
---

Em **Biblioteca → Referência**, abra [Tabela de sons IPA](https://lingfern.com/library/ipa). A interface está disponível em 14 idiomas e oferece inventários sonoros de 13 línguas. As interfaces em chinês simplificado e tradicional usam o mesmo inventário do mandarim.

## Comparar idiomas {#comparing-languages}

Como nas configurações, os dois menus seguem a ordem alfabética dos nomes das línguas em inglês. O mandarim aparece uma só vez na posição do chinês para os dois sistemas de escrita. A ordem de seleção define a língua principal, a de comparação e a ordem das colunas nos detalhes.

A visualização “Simples” agrupa as entradas de uma variedade linguística por função. A visualização “Detalhada” mostra as mesmas entradas no quadro fonético. Selecione uma segunda língua para comparar as análises. Se desmarcar a principal, a segunda passa a ser a principal. Se desmarcar as duas, aparece o quadro de referência do IPA, com [t͡s] e [k͡p] como exemplos de ligadura. Nesse quadro, selecionar um símbolo reproduz o áudio sem abrir o painel de detalhes. A opção “Simples” lembra a língua principal mesmo quando nenhuma está selecionada em “Detalhada”. Ao mudar a principal, você sai do modo de referência. A segunda língua é mantida, a menos que coincida com a nova principal.

Um círculo de linha contínua indica a língua principal e um de linha tracejada, a de comparação. Dois círculos indicam que o **mesmo símbolo** aparece nas duas listas. A articulação e a função fonológica podem ser diferentes. **Apenas fonemas** marca apenas os fonemas vocálicos e consonantais da análise adotada para cada língua, inclusive os de empréstimos. **Todos os símbolos** circula todas as entradas das línguas selecionadas e **Nenhum** oculta os círculos. O quadro, os exemplos e as gravações ficam disponíveis nas três opções.

A largura do seletor se ajusta às línguas escolhidas. O menu fica no lugar ao marcar ou desmarcar uma língua. Se você tentar selecionar uma terceira, um aviso breve informa o limite e mantém as duas escolhas. As [preferências do quadro](../../../src/app/useIpaPreferences.ts) ficam salvas localmente no IndexedDB de cada perfil. A seleção inicial é o inglês com as marcações ativadas. Mudar o idioma da interface preserva a seleção. Na visualização “Detalhada”, os títulos, eixos, nomes das categorias e notas explicativas do quadro ficam sempre em inglês. O seletor de línguas, as funções de cada língua, as classes de sons nos detalhes e os avisos de disponibilidade seguem o idioma da interface.

## Como ler os inventários de sons {#reading-the-inventories}

O [adaptador de inventários](../../../src/app/ipaInventories.ts) reúne o [catálogo de inglês](../../../public/ipa/entries.json) validado e os demais perfis. As duas visualizações usam a mesma legenda, **Fonema / /** e **Fone [ ]**. Na visualização “Simples”, os alofones aparecem entre os fones. Em “Detalhada”, classes articulatórias como *tap* (tepe) e *nasal* descrevem o som produzido. A variedade linguística determina se o contraste é fonêmico. Consulte [Essentials of Linguistics, §4.1](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/4-1-phonemes-and-allophones/).

| Notação | O que está exibindo | Exemplo |
| --- | --- | --- |
| / / | Uma forma fonológica. Na seção de fonemas, cada entrada representa uma unidade distintiva, mesmo quando se usam vários símbolos para escrevê-la. | Mandarim · 鸡 /t͡ɕ/ / 七 /t͡ɕʰ/ |
| [ ] | A transcrição fonética de um fone, de uma sequência de fones ou de um contorno tonal. | Mandarim · 诗 [ɻ̩] / 小 [iau] |
| / / → [ ] | Uma realização possível no exemplo. À esquerda da seta também pode haver uma sequência ou uma unidade abstrata. | Inglês · *butter* /t/ → [ɾ], Alemão · *besser* /əʁ/ → [ɐ] |
| T3 → [˧˩˧] | Uma categoria tonal e seu contorno quando a sílaba é pronunciada isoladamente. O tom pode distinguir palavras com as mesmas vogais e consoantes. | Mandarim · 马 *mǎ* |

Selecione /t/ em inglês para ouvir dois de seus alofones em *butter* e *button*. Em espanhol, compare o /ɾ/ de *pero* com o /r/ de *perro*. Ao comparar os dois idiomas, você verá dois anéis em torno de ɾ. Se escolher **Apenas fonemas**, só o anel do espanhol ficará visível. [A Open University explica os sons do r em espanhol](https://www.open.edu/openlearn/mod/oucontent/view.php?id=106240&section=_unit5.6.1)

Os links nos detalhes permitem comparar gravações que diferem em um só segmento, como *tea* / *key*, 鸡 / 七, [불 / 뿔 / 풀](https://www.korean-linguistics.com/wp-content/uploads/2020/08/0631_AATK_perception-of-three-way-contrast_NaYoung.pdf), *avó* / *avô*, лук / люк, [डाल / ढाल](https://api.pageplace.de/preview/DT0400.9781317306580_A25638504/preview-9781317306580_A25638504.pdf). A tabela de vozeamento do inglês organiza os pares por traços. As palavras de exemplo não precisam formar pares mínimos. O histórico de consulta armazena apenas o símbolo original, portanto exibe esse símbolo sem inferir uma língua ou adicionar colchetes de transcrição.

A tabela conta **entradas didáticas**, incluindo alguns sons condicionados pelo contexto, sons de empréstimos linguísticos e combinações de sons. O total não indica o número de fonemas distintivos. Cada exemplo ilustra a pronúncia em uma variedade específica. As listas apresentam apenas uma seleção de realizações contextuais, consoantes geminadas, sequências com semivogais e sons de empréstimos menos comuns. A comparação abrange os segmentos e os tons do mandarim em sílabas isoladas. Não inclui o sândi, os fenômenos da fala encadeada, o acento tonal nem a entoação.

| Língua e modelo | Simples / Detalhada | Análise e fontes |
| --- | ---: | --- |
| Inglês americano geral | 43 / 43 | O modelo é rótico e distingue LOT de THOUGHT. Pela [convenção de Yale](https://documents.law.yale.edu/sites/default/files/pronunciation_notes_charis_sil_0.pdf), usa-se /əɹ/ para [a vogal tônica [ɝ] e a átona [ɚ]](https://nascl.rc.nau.edu/gramle-transcription/). As duas visualizações acrescentam às 41 entradas as realizações contextuais [ɾ] e [ʔ] de /t/. [Tepe no inglês americano](https://sites.class.unt.edu/~leubank/chapter.two.pdf) · [Oclusiva glotal em *button*](https://apling.engl.iastate.edu/wp-content/uploads/sites/221/2019/07/10th-Annual-PSLLT-Proceedings-FINAL.pdf#page=429) |
| Mandarim · Pequim | 53 / 53 | A [análise de cinco vogais](https://researchers.westernsydney.edu.au/files/94853159/uws_71052.pdf#page=119) adota /i y u a ə/. A vogal média se realiza como [ɤ] em 鹅. O som [ɚ] de 儿 é um exemplo fonético sem forma subjacente atribuída. As aproximantes silábicas, as semivogais e as finais complexas também têm entradas fonéticas. Os contornos dos quatro tons em sílabas isoladas seguem a descrição de [Lee & Zee](https://doi.org/10.1017/S0025100303001208). O terceiro tom desce e depois sobe [˧˩˧]. O tom neutro depende do contexto. [Análises da vogal média](https://www.sciencedirect.com/science/article/pii/S0024384117302450) · [Vogais e tons do mandarim](https://www.phonetik.uni-muenchen.de/studium/skripten/languagedemos/Demos/mandarin.html) |
| Japonês · Tóquio | 37 / 37 | Cinco timbres vocálicos com contraste de duração. /N/ indica uma nasal de uma mora e /Q/ a primeira mora de uma consoante geminada. [ɴ] é uma realização possível de /N/, que [varia até no fim do enunciado](https://www.cambridge.org/core/journals/journal-of-the-international-phonetic-association/article/production-of-the-utterancefinal-moraic-nasal-in-japanese-a-realtime-mri-study/560B70DE7334F30F54E18D0486785E66). A análise das africadas segue [Okada](https://doi.org/10.1017/S002510030000445X). [Ito, Kubozono & Mester](https://people.ucsc.edu/~ito/papers/2017_ito_kubozono_mester_geminate.pdf) |
| Coreano · Seul | 48 / 48 | Sete monotongos. ㅐ e ㅔ se fundem e são representados por /e/ na transcrição ampla. As dez sequências com semivogal aparecem separadamente. As oclusivas e africadas distinguem três séries (frouxa, aspirada e tensa). Na coda silábica, [vários contrastes se neutralizam](https://linguistics.berkeley.edu/PhonLab/documents/2015/Kang_dissertation_2015.pdf#page=47). A forma de origem de [t̚] em 옷 vale apenas para essa palavra. [Lee, Kim & Chung, §2](https://www.isca-archive.org/interspeech_2022/lee22k_interspeech.pdf) · [Consoantes de Seul](https://openscholar.uga.edu/record/26936/files/Lee_uga_0077E_16065.pdf) |
| Francês · Paris | 35 / 35 | Três vogais nasais contrastivas. O modelo não trata /œ̃/ nem /ɑ/ como fonemas independentes. O /ŋ/ em fim de palavra ocorre em empréstimos. [Fougeron & Smith](https://doi.org/10.1017/S0025100300004874) |
| Espanhol · centro de Espanha | 46 / 46 | O modelo distingue /θ/ e /s/ (distinción) e adota o yeísmo urbano. A série palatal resultante da fusão é representada por /ʝ/. Entre vogais, [β̞ ð̞ ɣ̞] ilustram realizações aproximantes das oclusivas. A vibrante simples contrasta com a múltipla. [Martínez-Celdrán, Fernández-Planas & Carrera-Sabaté](https://doi.org/10.1017/S0025100303001373) |
| Alemão padrão do norte | 46 / 46 | Mantém-se o contraste de /ɛː/ longo e indica-se a duração de forma explícita. Nesta análise, [ç] e [χ] são realizações de /x/ conforme o contexto. O som [ɐ] ilustra a vocalização na terminação -er. As africadas aparecem como combinações. [Kohler](https://doi.org/10.1017/S0025100300004084) |
| Português · São Paulo | 49 / 49 | Sete vogais orais tônicas. As vogais nasais são analisadas como vogal seguida de coda nasal /N/. Para a vogal central, usa-se [ɐ̃]. O r forte tem realizações velares neste modelo. Antes de vogais anteriores altas, ocorrem [tʃ dʒ]. [Barbosa & Albano](https://doi.org/10.1017/S0025100304001756) |
| Italiano padrão central | 37 / 37 | Sete vogais tônicas e entradas separadas para /j w/. A duração das consoantes distingue palavras. Entre vogais, [ɾ] ilustra uma realização de /r/. [Rogers & d’Arcangeli](https://doi.org/10.1017/S0025100304001628) |
| Russo padrão | 46 / 46 | A descrição da pronúncia de São Petersburgo adota seis vogais. Usa-se /ʂ ʐ t͡ɕ ɕː/ para a série de sibilantes. Distinguem-se pares de consoantes palatalizadas e não palatalizadas. Algumas reduções vocálicas aparecem como realizações fonéticas. [Yanushevskaya & Bunčić](https://doi.org/10.1017/S0025100314000395) |
| Árabe padrão moderno | 38 / 38 | A letra ج representa uma africada, ظ uma interdental, e خ e غ duas uvulares. As quatro consoantes enfáticas mantêm a marca ˤ. As vogais longas contrastam com as breves. Cada consoante geminada e cada um dos dois ditongos aparecem como uma unidade. [Aljasser & Vitevitch, tabelas 1–2](https://sll.ku.edu/sites/sll/files/images/PDFs/AljasserVitevitch.pdf) · [Thelwall & Sa’adeddin](https://doi.org/10.1017/S0025100300004266) |
| Hindi padrão · norte da Índia | 58 / 58 | Séries dentais e retroflexas, oclusivas aspiradas e com voz soprosa, tepes, duração e nasalização. O /æ/ é marginal e ocorre em empréstimos do inglês. [Ohala](https://sail.usc.edu/~lgoldste/General_Phonetics/Final_Project/Hindi.pdf) · [Pandey, tabela 6](https://cse.iitk.ac.in/users/cs671/2015/resources/pandey-14_akshara-to-sound-rules-for-hindi.pdf) · [Grafia dos exemplos em híndi](https://docs.aws.amazon.com/polly/latest/dg/ph-table-hindi.html) |
| Indonésio padrão | 36 / 36 | Seis vogais, três ditongos no fim da raiz e algumas variantes em sílabas fechadas. O modelo distingue /t̪/ dental de /d/ alveolar. O som [ʔ] exemplifica a realização de /k/ na coda silábica. As fricativas de empréstimos são identificadas. [Soderberg & Olson](https://doi.org/10.1017/S0025100308003320) |

## Alcance da tabela e das gravações {#chart-and-recording-boundaries}

Fern Phonetic usa dois subconjuntos WOFF2 locais de [Andika](https://software.sil.org/downloads/r/andika/Andika-7.000.zip) sob a [SIL Open Font License](../../../public/licenses/fern-phonetic/OFL.txt). O [script de preparação da fonte](../../../scripts/subset-ipa-font.py) mantém as letras de base e os sinais combinantes na mesma fonte para que o navegador posicione os sinais corretamente.

Cada símbolo ocupa uma única posição na comparação. Em /tʃ dʒ/, omite-se a ligadura opcional. Os sons sem casa própria no quadro básico são agrupados por categoria entre as vogais, as consoantes pulmônicas ou os tons. Ditongos e vogais róticas usam as mesmas linhas em todas as línguas. Cada linha reúne os sons da categoria que aparecem em pelo menos um dos inventários selecionados. As marcas de /pʰ/, /ɕː/, /t̪ʰ/ e /ɑ̃/ são mantidas. Exemplos de diacríticos como ẽ continuam a ilustrar a notação mesmo quando a sequência consta de um inventário. As casas vazias do quadro de consoantes ficam sem especificação. As sombreadas indicam articulações consideradas impossíveis.

O símbolo no alto do painel de detalhes serve apenas de título. Selecione o símbolo no quadro para ouvir a gravação ou a transcrição na linha de uma língua para ouvir a pronúncia nessa língua. Selecione de novo o som em reprodução para interrompê-lo. Por exemplo, o mandarim e o inglês compartilham o símbolo ɚ. A língua principal toca primeiro. Selecione [ɚ] na linha do mandarim e [ɚ] após /əɹ/ → na linha do inglês. Ouça os exemplos para comparar 儿 com a vogal átona de *father*.

O [catálogo de sons](../../../public/ipa/full-sounds.json) associa 126 símbolos a 125 ficheiros. As vogais inglesas ɝ e ɚ partilham uma gravação. As amostras de cinco ditongos e duas vogais róticas estão identificadas como específicas do inglês e só são reproduzidas quando essa língua está selecionada. As restantes 119 entradas ilustram sons do AFI. Algumas consoantes incluem uma vogal de apoio. Nas gravações de [ʜ] e [ʢ] ouvem-se vibrantes epiglóticas. O inventário inglês inclui 39 gravações distintas de palavras. As [gravações adicionais](../../../public/ipa/LANGUAGE_SOURCES.json) têm de corresponder à língua, ao tipo e ao exemplo ou som exato. Cada língua ocupa uma linha. Gravações diferentes têm botões próprios, com etiquetas acessíveis que distinguem exemplos gerais de exemplos específicos de cada língua. As gravações em falta são assinaladas e não são substituídas. O quadro usa caminhos locais. Os créditos disponíveis offline indicam títulos, autores, ligações para as licenças, identificadores de revisão, SHA-1 da fonte, SHA-256 do ficheiro local e edições do áudio. Os testes de integridade e reprodução não permitem confirmar a pronúncia ou o sotaque de cada gravação.

## Áudio e uso offline {#audio-and-offline-use}

O aplicativo guarda os dois pequenos catálogos das tabelas fonéticas no cache. Assim que o service worker assume o controle da página, você pode abrir as tabelas sem conexão e sem instalar o pacote de áudio. Para ouvir todas as gravações offline, instale o pacote IPA. Se um catálogo não carregar, o aplicativo tenta de novo quando a conexão volta. Uma nova tentativa manual ignora as entradas vencidas do cache HTTP. A troca de idioma interrompe a reprodução e libera a fonte de áudio anterior. Os detalhes continuam visíveis na parte inferior da tela durante a rolagem.

Os exemplos são reproduzidos à velocidade original. Pode ouvir uma palavra inteira ou um excerto de uma frase, como um radical, uma sílaba ou uma sequência de sons. Para isolar o verbo árabe عَلَّمَ de فعلّمه, retiraram-se a conjunção e o pronome objeto. A pronúncia de خُبْز foi extraída da palavra الخبز no [conjunto de teste de árabe do FLEURS](https://huggingface.co/datasets/google/fleurs/blob/70bb2e84b976b7e960aa89f1c648e09c59f894dd/data/ar_eg/test.tsv). O par coreano 세 · 새 é reproduzido por esta ordem em duas gravações com créditos separados.

Algumas demonstrações incluem uma vogal de apoio, parte da vogal vizinha ou o fechamento de uma consoante longa. O catálogo contém 114 demonstrações alongadas. Em algumas, foi usado o [método de sobreposição e soma do Praat](https://www.fon.hum.uva.nl/praat/manual/Sound__Lengthen__overlap-add____.html) com uma [curva de duração](https://www.fon.hum.uva.nl/praat/manual/DurationTier.html) que varia gradualmente nas pontas. Nas demais, o contorno original da frequência fundamental orientou a interpolação entre ciclos vizinhos nos trechos vozeados. Os créditos indicam o método e o fator máximo de alongamento no trecho escolhido. Para avaliar a duração natural, ouça as palavras de exemplo.

Em mandarim, [uə] e [iu] isolam a semivogal e a vogal antes da consoante nasal final de 婚 e 胸, respectivamente. Cada trecho vem da gravação da própria palavra. Os dois trechos vozeados foram alongados por interpolação sincronizada com os ciclos da voz. Um filtro passa-altas de 175 Hz e outro passa-baixas de 4,8 kHz reduzem o ruído grave e o chiado. Os ajustes são específicos desses trechos. Usá-los para filtrar a aspiração e a fricção ocultaria pistas importantes.

Seis demonstrações usam cópias mais lentas das gravações originais. São 蛙 [ua] em mandarim, いい /iː/ em japonês, 왜 [we], 예 [je] e 와 [wa] em coreano e hoy [oi̯] em espanhol. Só o exemplo coreano 위 usa `demonstrates` para compartilhar a gravação completa com [wi].

O tratamento pode incluir filtros passa-altas e passa-baixas, redução espectral adaptativa de ruído, atenuação nas pausas e transições curtas nas pontas. As notas indicam o trecho de origem, as transições, o ganho e as margens de reprodução. O [teste no navegador](../../../tests/browser/ipa-languages.spec.ts) mede a duração audível contando quadros de 10 ms cujo nível fica no máximo 19 dB abaixo do quadro mais intenso da gravação. Isso exclui o silêncio acrescentado. O teste também verifica as pausas entre repetições de consoantes e mede as frequências graves e agudas residuais após a decodificação de [uə] e [iu]. Essas medições complementam os testes de escuta.

Os quatro tons do mandarim são trechos distintos da [gravação de *ma* feita por Wolfdog](https://commons.wikimedia.org/wiki/File:FourMandarinTones.ogg). Nas duas visualizações, o contorno de cada tom e o exemplo correspondente reproduzem o mesmo trecho. A voz do terceiro tom é a mesma dos outros três, embora o pacote também contenha uma gravação separada de 马. Os cortes ficam nos intervalos de silêncio. Os trechos mantêm a licença [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) do original.

As variedades indicadas servem de modelo de pronúncia para o ensino. As informações sobre a localização e o dialeto de cada falante variam de arquivo para arquivo. A verificação das fontes e as medições acústicas, por si sós, não comprovam o sotaque local nem a realização de cada palavra em contexto. Gravações ambíguas, sem licença ou com dados contraditórios ficam fora do catálogo.

### Sons com gravações {#recording-coverage}

As **572 entradas didáticas** oferecem áudio para **542 combinações distintas de idioma e exemplo**. Ao todo, cobrem 223 símbolos do AFI. A contagem é feita por idioma. Um exemplo que aparece em várias entradas conta apenas uma vez em cada idioma. Todos os 113 símbolos interativos no gráfico de referência também possuem demonstrações. As amostras de notação continuam sendo auxiliares visuais.

O catálogo de idiomas contém 500 gravações de exemplos e 172 demonstrações, entre elas os quatro tons. Com as 125 gravações básicas e os 39 exemplos da tabela de inglês, são 836 MP3. O pacote offline também conserva os 39 arquivos originais em inglês para as atividades de escuta salvas, totalizando 875 MP3. Os campos `playback` nos [créditos das gravações em inglês](../../../public/ipa/SOURCES.json) apontam para as cópias processadas usadas na tabela.

| Idioma | Exemplos gravados / exemplos distintos | Demonstrações / entradas |
| --- | ---: | ---: |
| Inglês | 41 / 41 | 43 / 43 |
| Mandarim | 53 / 53 | 53 / 53 |
| Japonês | 37 / 37 | 37 / 37 |
| Coreano | 44 / 44 | 48 / 48 |
| Francês | 34 / 34 | 35 / 35 |
| Espanhol | 41 / 41 | 46 / 46 |
| Alemão | 44 / 44 | 46 / 46 |
| Português | 46 / 46 | 49 / 49 |
| Italiano | 35 / 35 | 37 / 37 |
| Russo | 43 / 43 | 46 / 46 |
| Árabe | 36 / 36 | 38 / 38 |
| Hindi | 53 / 53 | 58 / 58 |
| Indonésio | 35 / 35 | 36 / 36 |

A tabela mostra alguns sons e as palavras associadas a eles nos créditos das gravações.

| Idioma | Som | Exemplo gravado |
| --- | --- | --- |
| Italiano | /ɲ/ | [gnomi](https://en.wiktionary.org/wiki/gnomi), plural de *gnomo* |
| Hindi | /ʈ/ | [टोप](https://en.wiktionary.org/wiki/टोप) |
| Hindi | /ɖʱ/ | [ढाल](https://en.wiktionary.org/wiki/ढाल), combinado com डाल do mesmo falante |
| Hindi | [kː] | [मक्का](https://en.wiktionary.org/wiki/मक्का) |
| Indonésio | /oj/ | [aboi](https://en.wiktionary.org/wiki/aboi) |

## Dados e atribuição {#data-and-attribution}

Para consultar a origem de uma gravação, abra [Sobre](https://lingfern.com/settings/about). Expanda **IPA chart demonstrations** para a tabela de referência, **English IPA word list** para os exemplos em inglês ou **Additional IPA recordings** para os demais idiomas. Cada item traz o link da fonte, o nome de quem forneceu a gravação, as condições de uso e os ajustes feitos no áudio.

- [Classificação](../../../src/app/fullIpa.ts) · [Inventário e gravações](../../../tests/reference.test.ts) · [Comparações linguísticas](../../../tests/browser/ipa-languages.spec.ts) · [Playback e disposição](../../../tests/browser/ipa-tables.spec.ts)
- A classificação é uma adaptação da tabela de 2026 da Associação Fonética Internacional sob a licença [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). As gravações e o código do aplicativo têm condições de uso próprias. A tabela oficial e suas condições de reutilização estão no site da [Associação Fonética Internacional](https://www.internationalphoneticassociation.org/content/ipa-chart).
- As fichas de [sons](../../../public/ipa/PHONEME_SOURCES.json) e [exemplos](../../../public/ipa/SOURCES.json) indicam os créditos, a revisão da fonte, o hash e a licença de cada arquivo. As gravações vêm do Wikimedia Commons e incluem material atribuído a Dvortygirl. A tabela interativa do AFI é uma referência externa com condições de uso próprias para o áudio.
- As [fichas de gravações por idioma](../../../public/ipa/LANGUAGE_SOURCES.json) informam a fonte, o falante ou projeto, a licença, os hashes do original e da cópia local e o tratamento do áudio. Quando pertinente, também identificam o arquivo dentro do pacote, o início e o fim do trecho e os créditos de uma segunda fonte. O hash da fonte corresponde ao áudio original dentro do pacote compactado. O aplicativo fornece apenas arquivos de áudio locais.
- Listas de palavras e demonstrações incluem [Wikimedia Commons e Lingua Libre](https://commons.wikimedia.org/wiki/Help:Lingua_Libre/Download_datasets), [Shtooka e outras coleções SWAC](https://fsi-languages.yojik.eu/audiocollections/audiocollections.html) e [Tofugu e WaniKani](https://github.com/tofugu/japanese-vocabulary-pronunciation-audio).
- Outras leituras provêm do [MLCommons Multilingual Spoken Words Corpus](https://mlcommons.org/datasets/multilingual-spoken-words/), [Google FLEURS](https://huggingface.co/datasets/google/fleurs), [Multilingual LibriSpeech](https://www.openslr.org/94/) e [Digital Green](https://huggingface.co/datasets/DigiGreen/Agri_STT_Benchmarking_Dataset). Mashael Muhanna leu [لِنَعُدَّ الحَيَوَانَاتِ](https://storybookscanada.ca/stories/ar/0327/) e [صغير الحمار](https://storybookscanada.ca/stories/ar/0201/) para a Storybooks Canada.
- [ipachart.com](https://www.ipachart.com/) é uma referência de layout. [Cambridge](https://dictionary.cambridge.org/us/help/phonetics) e [Oxford](https://www.oxfordlearnersdictionaries.com/about/english/pronunciation_english) serviram de referência para as decisões sobre a pronúncia e a transcrição do inglês.
