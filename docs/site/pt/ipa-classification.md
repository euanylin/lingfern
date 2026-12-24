---
title: "Fonemas, fones e variedades regionais na tabela IPA"
description: "Conheça os inventários sonoros de 13 idiomas, a distinção entre fonemas e realizações fonéticas e as variedades de referência para comparar pronúncias."
---

Abra o [Tabela de sons IPA](https://lingfern.com/library/ipa) em **Biblioteca → Referência**. Ela possui 13 inventários linguísticos em 14 idiomas de interface. Ambos os interfaces em chinês usam o mesmo inventário mandarim.

## Comparar idiomas {#comparing-languages}

Ambos os menus de idioma seguem a ordem alfabética inglesa utilizada nas Configurações. O mandarim ocupa a posição chinesa em ambos os scripts. A ordem em que você seleciona os idiomas determina seus papéis e a ordem das colunas detalhadas.

Simple mostra uma variedade, agrupada pelo papel de cada entrada. Detalhado localiza as mesmas entradas em um mapa fonético. Escolha um segundo idioma para comparar sua análise com o primeiro. Limpe o principal para promover a comparação linguística, ou limpe ambos para ver o gráfico de IPA. No modo de referência, os exemplos do tirante são [t͡s] e [k͡p]. Ao selecionar um símbolo, exibe-se a demonstração sem abrir o painel de detalhes. Simple lembra seu idioma principal quando Detailed não possui seleção. Mudar esse idioma remove o modo de referência e mantém a segunda escolha, a menos que ela duplique o novo principal.

Um anel sólido marca a língua principal e um anel tracejado marca a comparação. Dois anéis indicam que o **mesmo símbolo** ocorre em ambas as listas. A articulação e o status fonológico podem diferir. **Apenas fonemas** limita os anéis de cada língua aos fonemas vocálicos e consonantais da análise escolhida, incluindo fonemas emprestados. Escolha **Todos os símbolos** para circundelar cada entrada nas línguas selecionadas ou **Nenhum** para ocultar os anéis. O gráfico, exemplos e áudio permanecem disponíveis em todos os três modos.

O picker corresponde à seleção atual. Seu menu permanece no lugar enquanto você marca ou remove idiomas. Tentar selecionar um terceiro idioma exibe temporariamente o limite e mantém as duas escolhas intactas. A configuração [chart setting](../../../src/app/useIpaPreferences.ts) é localizada em um perfil no IndexedDB. O inglês com marcações habilitadas é o padrão. A alteração da linguagem da interface preserva a seleção. No modo Detalhado, os títulos dos gráficos, eixos, nomes das categorias e as notas explicativas estão sempre em inglês. Os controles de idioma, papéis, classificações sonoras nos detalhes e mensagens de disponibilidade seguem o idioma da interface.

## Como ler os inventários de sons {#reading-the-inventories}

O [adaptador de inventários](../../../src/app/ipaInventories.ts) combina o [catálogo de inglês](../../../public/ipa/entries.json) validado com os demais perfis. As duas visualizações usam a legenda **Fonema / /** e **Fone [ ]**. Na visualização simples, os alofones aparecem em Fones. Em classes articulatórias como *tap* e *nasal*, descreve-se o fone. Se houver contraste fonético depende da variedade linguística. Veja [Essentials of Linguistics, §4.1](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/4-1-phonemes-and-allophones/).

| Notação | O que está exibindo | Exemplo |
| --- | --- | --- |
| / / | Uma forma fonológica. Em uma seção de fonema, cada entrada é uma unidade contrastiva, mesmo que escrita com vários caracteres. | Mandarim · 鸡 /t͡ɕ/ / 七 /t͡ɕʰ/ |
| [ ] | Transcrição fônica de um fone, uma sequência ou um traço de tom. | Mandarim · 诗 [ɻ̩] / 小 [iau] |
| / / → [ ] | Uma possível realização no exemplo. A fonte pode também ser uma sequência ou uma unidade abstrata. | Inglês · *butter* /t/ → [ɾ], Alemão · *besser* /əʁ/ → [ɐ] |
| T3 → [˧˩˧] | Uma categoria de tom e um contorno de citação para essa categoria. O tom pode distinguir palavras independentemente do inventário de vogais e consoantes. | Mandarim · 马 *mǎ* |

Selecione Inglês /t/ para ouvir os exemplos *butter* e *button* para dois alófonos. Compare o espanhol /ɾ/ em *pero* com /r/ em *perro*. Na comparação inglês-espanhol, o ɾ tem duas "anéis" por padrão e apenas o anel espanhol sob **Apenas fonemas**. [A Open University sobre róticos em espanhol](https://www.open.edu/openlearn/mod/oucontent/view.php?id=106240&section=_unit5.6.1)

Os links nos detalhes permitem comparar gravações que diferem em um só segmento, como *tea* / *key*, 鸡 / 七, [불 / 뿔 / 풀](https://www.korean-linguistics.com/wp-content/uploads/2020/08/0631_AATK_perception-of-three-way-contrast_NaYoung.pdf), *avó* / *avô*, лук / люк, [डाल / ढाल](https://api.pageplace.de/preview/DT0400.9781317306580_A25638504/preview-9781317306580_A25638504.pdf). A tabela de vozeamento do inglês organiza os pares por traços. As palavras de exemplo não precisam formar pares mínimos. O histórico de consulta armazena apenas o símbolo original, portanto exibe esse símbolo sem inferir uma língua ou adicionar colchetes de transcrição.

A tabela conta **entradas de ensino**. Os contadores incluem phones contextuais selecionados, sons de empréstimo e combinações. Eles não medem o número de fonemas contrastivos. Exemplos ilustram o som indicado em uma variedade. As listas de realizações condicionais, geminatas, sequências de glide e empréstimos menos comuns são seletivas. O escopo é segmental, mais os tons de citação mandarim. Sandhi, processos de fala conectada, acento de pitch e intonação estão fora desta comparação.

| Língua e modelo | Simples / Detalhado | Análise e fontes |
| --- | ---: | --- |
| Inglês, Geral Americano | 43 / 43 | O modelo é rótico e distingue LOT de THOUGHT. Pela [convenção de Yale](https://documents.law.yale.edu/sites/default/files/pronunciation_notes_charis_sil_0.pdf), usa-se /əɹ/ para [a vogal tônica [ɝ] e a átona [ɚ]](https://nascl.rc.nau.edu/gramle-transcription/). As duas visualizações acrescentam às 41 entradas as realizações contextuais [ɾ] e [ʔ] de /t/. [Tepe no inglês americano](https://sites.class.unt.edu/~leubank/chapter.two.pdf) · [Oclusiva glotal em *button*](https://apling.engl.iastate.edu/wp-content/uploads/sites/221/2019/07/10th-Annual-PSLLT-Proceedings-FINAL.pdf#page=429) |
| Mandarim, Pequim | 53 / 53 | A [análise de cinco vogais](https://researchers.westernsydney.edu.au/files/94853159/uws_71052.pdf#page=119) adota /i y u a ə/. A vogal média se realiza como [ɤ] em 鹅. O som [ɚ] de 儿 é um exemplo fonético sem forma subjacente atribuída. As aproximantes silábicas, as semivogais e as finais complexas também têm entradas fonéticas. Os quatro contornos de citação seguem [Lee & Zee](https://doi.org/10.1017/S0025100303001208), incluindo o dip [˧˩˧]. O tom neutro depende do contexto. [Análises de vogal central](https://www.sciencedirect.com/science/article/pii/S0024384117302450) · [Vogais e tons em mandarim](https://www.phonetik.uni-muenchen.de/studium/skripten/languagedemos/Demos/mandarin.html) |
| Japonês, Tokio | 37 / 37 | Cinco qualidades com contraste de duração. /N/ e /Q/ indicam um nasal moráfico e a primeira mora de um geminado. [ɴ] ilustra uma realização possível de /N/, que [varia mesmo no final da frase](https://www.cambridge.org/core/journals/journal-of-the-international-phonetic-association/article/production-of-the-utterancefinal-moraic-nasal-in-japanese-a-realtime-mri-study/560B70DE7334F30F54E18D0486785E66). A análise de afrição segue [Okada](https://doi.org/10.1017/S002510030000445X). [Ito, Kubozono & Mester sobre geminação](https://people.ucsc.edu/~ito/papers/2017_ito_kubozono_mester_geminate.pdf) |
| Coreano, Seoul contemporâneo | 48 / 48 | Sete monofthongs com ㅐ e ㅔ fundidos, escritos amplamente /e/. As dez sequências de glides são separadas. Os plosivos e africados contrastam séries lenis, aspiradas e tensas. Em caudas, vários contrastes [neutralize](https://linguistics.berkeley.edu/PhonLab/documents/2015/Kang_dissertation_2015.pdf#page=47). A fonte apresentada para [t̚] em 옷 é específica para essa palavra. [Lee, Kim & Chung, §2](https://www.isca-archive.org/interspeech_2022/lee22k_interspeech.pdf) · [Consoantes de Seul](https://openscholar.uga.edu/record/26936/files/Lee_uga_0077E_16065.pdf) |
| Francês, Paris | 35 / 35 | Três vogais nasais contrastantes. Sem /œ̃/ ou /ɑ/ separados neste modelo. O final /ŋ/ pertence a empréstimos. [Fougeron & Smith](https://doi.org/10.1017/S0025100300004874) |
| Espanhol, região central da Espanha | 46 / 46 | Distinção e urbanismo yeísta. /θ/ e /s/ contrastam. Utilizamos /ʝ/ para a série palatal unificada. A ocorrência intervocalica [β̞ ð̞ ɣ̞] ilustra as realizações de aproximação de consoantes. O tap contrasta com o trilho. [Martínez-Celdrán, Fernández-Planas & Carrera-Sabaté](https://doi.org/10.1017/S0025100303001373) |
| Alemão, padrão do norte | 46 / 46 | Mantém a contraste do longo /ɛː/. O comprimento é explícito. [ç] e [χ] são leituras contextuais de /x/ nessa análise. A vocalização de [ɐ] ilustra o final -er. Africatas são exibidas como combinações. [Kohler](https://doi.org/10.1017/S0025100300004084) |
| Português, região de São Paulo, Brasil | 49 / 49 | Sete vogais orais acentuadas. Para vogais nasais, adotamos uma análise de vogal mais coda nasal /N/, utilizando [ɐ̃] para a vogal central. O rótico forte tem realizações velares nesse modelo. [tʃ dʒ] ocorrem antes de vogais frontais altas. [Barbosa & Albano](https://doi.org/10.1017/S0025100304001756) |
| Italiano, variação central mainstream | 37 / 37 | Sete vogais acentuadas, /j w/ separadas, e duração contrastante de consoantes. O [ɾ] intervocalico ilustra /r/. [Rogers & d’Arcangeli](https://doi.org/10.1017/S0025100304001628) |
| Russo, padrão contemporâneo | 46 / 46 | A ilustração de São Petersburgo utiliza uma análise com seis vogais. Usamos /ʂ ʐ t͡ɕ ɕː/ para a série sibilantes, distinguimos os pares palatalizados e mostramos reduções vocais selecionadas como realizações. [Yanushevskaya & Bunčić](https://doi.org/10.1017/S0025100314000395) |
| Árabe, Moderno Standard | 38 / 38 | Africado ج, interdental ظ, uvular خ e غ. Os quatro emfáticos mantêm ˤ. Vozes longas contrastam com vogais curtos. Geminatas e os dois ditongos têm entradas integras. [Aljasser & Vitevitch, tabelas 1–2](https://sll.ku.edu/sites/sll/files/images/PDFs/AljasserVitevitch.pdf) · [Thelwall & Sa’adeddin](https://doi.org/10.1017/S0025100300004266) |
| Hindi, padrão do norte | 58 / 58 | Série dentais e retroflexas, paradas aspiradas e com voz respiratória, flaps, duração e nasalização. /æ/ é marginal em empréstimos ingleses. [Ohala](https://sail.usc.edu/~lgoldste/General_Phonetics/Final_Project/Hindi.pdf) · [Pandey, tabela 6](https://cse.iitk.ac.in/users/cs671/2015/resources/pandey-14_akshara-to-sound-rules-for-hindi.pdf) · [exemplos de grafia em hindi](https://docs.aws.amazon.com/polly/latest/dg/ph-table-hindi.html) |
| Indonésio, padrão | 36 / 36 | Seis vogais, três díptongs finais de raiz e variantes selecionadas de sílaba fechada. Dental /t̪/ contrasta com alveolar /d/ no modelo. [ʔ] ilustra coda /k/. Fricativas de empréstimo são rotuladas. [Soderberg & Olson](https://doi.org/10.1017/S0025100308003320) |

## Alcance da tabela e das gravações {#chart-and-recording-boundaries}

O gráfico utiliza dois subconjuntos locais de WOFF2 do [Andika 7.000](https://software.sil.org/downloads/r/andika/Andika-7.000.zip) sob a [Licença Aberta SIL](../../../public/licenses/fern-phonetic/OFL.txt). Para reconstruir o Fern Phonetic, instale `fonttools[woff]==4.69.1` em um ambiente isolado de Python e execute `python scripts/subset-ipa-font.py /path/to/Andika-7.000`. Mantenha as letras básicas e os marcadores combinados no mesmo face para que o navegador possa utilizar as tabelas de posicionamento da fonte.

Cada símbolo tem um alvo de comparação. As grafias existentes /tʃ dʒ/ omitem a barra de ligação opcional. Sons sem uma célula base exata são agrupados por categoria sob vogais, consoantes pulmonares ou tons. Díptongs e vogais rótiros usam as mesmas linhas de categoria para todas as línguas. Cada linha contém a união dos inventários selecionados. Sons como /pʰ/, /ɕː/, /t̪ʰ/ e /ɑ̃/ mantêm seus modificadores. Exemplos de diacríticos, como ẽ, permanecem como exemplos de notação mesmo quando um inventário contém essa sequência. Slots consonantícios em branco são não especificados. Casas sombreadas indicam articulações julgadas impossíveis.

O símbolo no topo do painel de detalhes é uma legenda estática. Selecione o símbolo no gráfico para reproduzir seu áudio. Selecione a transcrição em uma linha de língua para ouvir a demonstração dessa língua. Selecionar novamente o som ativo interrompe a reprodução. O mandarim e o inglês usam o símbolo ɚ. O idioma principal toca primeiro. Selecione [ɚ] na linha do mandarim e [ɚ] após /əɹ/ → na linha do inglês. Ouça os exemplos para comparar 儿 com a vogal átona de *father*.

O [catálogo de sons](../../../public/ipa/full-sounds.json) associa os símbolos 126 a os arquivos 125. Sete dessas associações utilizam amostras específicas do idioma inglês para os cinco ditongos e as duas vogais rítmicas. Esses sons são reproduzidos apenas nos textos em inglês, e estão rotulados de acordo com esse idioma. As outras 119 associações representam os sons IPA. Um voo portador pode acompanhar consoantes. Os registros de [ʜ] e [ʢ] utilizam realizações epiglóticas trilhadas. As entradas de ensino em inglês ligam-se a 39 exemplos gravados distintos. Os [registros adicionais](../../../public/ipa/LANGUAGE_SOURCES.json) são correspondentes por idioma, tipo de recurso e exemplo ou som exato. Quando um gravamento é específico para uma língua, o gráfico o utiliza apenas para essa língua. Quando dois gravamentos diferem, os detalhes oferecem controles de reprodução separados. Os nomes das línguas aparecem nas linhas. Rótulos e descrições de botões acessíveis identificam gravações gerais em IPA e amostras específicas por idioma. Gravações ausentes permanecem marcadas no painel. A build extrai apenas os caminhos para o gráfico. Nomes, autores, links de licença, IDs de revisão, SHA-1, local SHA-256 e edições permanecem nos créditos offline. Gravações ausentes não possuem fallback de reprodução. A integridade do arquivo e a verificação de reprodução no navegador não certificam o acento ou a precisão de cada gravação ao ouvido.

## Áudio e uso offline {#audio-and-offline-use}

Ambos os catálogos pequenos são pré-carregados com a aplicação. Após o service worker assumir o controle, os gráficos podem ser abertos sem conexão ou sem o pacote de áudio IPA instalado. Instale o pacote de recursos IPA para reproduzir todos os áudios distribuídos offline. Requisições de catálogo falhas são retentas quando o navegador se conecta à internet. Uma tentativa manual evita a utilização de entradas em cache HTTP obsoletas. Alterar a linguagem interrompe a reprodução e descarta a fonte de áudio antiga. O painel de detalhes permanece no fundo ao scrollar.

Os exemplos reproduzem-se a velocidade em que foram gravados. Incluem leituras de palavras individuais e trechos de frases. Um trecho pode isolar um radical, uma sílaba ou uma sequência. Por exemplo, o verbo árabe 'al-lama' provém de 'falāmih', com a conjunção e o pronome objeto removidos. A leitura de خُبْز provém de الخبز no conjunto de testes [Arabic FLEURS](https://huggingface.co/datasets/google/fleurs/blob/70bb2e84b976b7e960aa89f1c648e09c59f894dd/data/ar_eg/test.tsv). O par coreano 세 · 새 apresenta duas leituras creditadas, na ordem.

Algumas demonstrações sonoras incluem um voo portador, parte de um voo adjacente ou a fechamento de um consoante longo. O catálogo inclui 114 demonstrações alongadas. Algumas utilizam [Praat overlap-add](https://www.fon.hum.uva.nl/praat/manual/Sound__Lengthen__overlap-add____.html) com um tier de duração [tapered](https://www.fon.hum.uva.nl/praat/manual/DurationTier.html). Outros utilizam a contorno original de pitch para interpolar entre ciclos adjacentes em intervalos voazados. Cada crédito fornece o método e o fator máximo de duração na região selecionada. Use exemplos para avaliar o tempo natural.

As consoantes [uə] e [iu] isolam o som de glissamento e as vogais que se encontram antes da terminação nasal, como em “婚” e “胸”. Cada uma delas utiliza a mesma gravação como exemplo. As partes do texto que são alongadas são processadas com interpolação sincrônica com o pitch, e filtragem em frequências de 175 Hz e 4.8 kHz, a fim de reduzir os efeitos de ruído e zumbido. Essas configurações são específicas para os dois trechos voazidos. Filtrar aspiração e fricção da mesma forma would obscure cues úteis.

Seis demonstrações usam cópias mais lentas das gravações originais. São 蛙 [ua] em mandarim, いい /iː/ em japonês, 왜 [we], 예 [je] e 와 [wa] em coreano e hoy [oi̯] em espanhol. Só o exemplo coreano 위 usa `demonstrates` para compartilhar a gravação completa com [wi].

O processamento pode incluir filtos de alta e baixa passa, redução de ruído espectral adaptativo, atenuação em intervalos de silêncio e desaparecimento rápido em bordas. As notas de processamento identificam o intervalo de origem para excertos, desaparecimentos, margens de ganho e margens de reprodução. A [regressão no navegador](../../../tests/browser/ipa-languages.spec.ts) mede a duração auditiva contando quadros de 10 ms dentro de 19 dB de cada quadro mais alto do áudio. Isso exclui o preenchimento silencioso. Também verifica os intervalos silenciosos entre demonstrações repetidas de consoantes e mede as frequências residuais baixas e altas nas demonstrações decodificadas [uə] e [iu]. Essas verificações complementam os testes de escuta.

Amostras de tons mandarim são fragmentos separados de [os quatro tons de Wolfdog no *ma*](https://commons.wikimedia.org/wiki/File:FourMandarinTones.ogg). Para cada ton, tanto a contorno quanto o exemplo correspondente reproduzem o mesmo clip em ambas as vistas. O terceiro tom utiliza o mesmo locutor dos outros três tons. No entanto, o pacote também contém uma gravação separada de “马”. Cada trecho é apresentado em silêncio. A versão original, que é creditada como autoria, está disponível em [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). As excertos mantêm essa licença.

As variações documentadas descrevem os modelos de ensino. A localização do falante e os metadados dialectais variam de arquivo para arquivo. A fonte e as verificações acústicas não podem certificar, de forma independente, um acento local ou uma realização contextual para cada palavra. Exclua gravações conflitantes, ambíguas ou não autorizadas do catálogo.

### Sons com gravações {#recording-coverage}

As **572 entradas didáticas** oferecem áudio para **542 combinações distintas de idioma e exemplo**. Ao todo, cobrem 223 símbolos do AFI. A contagem é feita por idioma. Um exemplo que aparece em várias entradas conta apenas uma vez em cada idioma. Todos os 113 símbolos interativos no gráfico de referência também possuem demonstrações. As amostras de notação continuam sendo auxiliares visuais.

O catálogo linguístico contém 500 gravações de exemplo e 172 demonstrações, incluindo os clips dos quatro tons. Juntamente com 125 gravações base e 39 exemplos de gráfico em inglês, esses totalizam 836 arquivos MP3. O pacote offline também mantém todos os arquivos em inglês originais 39 para atividades de escuta salvas, totalizando 875 arquivos MP3. Os campos `playback` no link [Créditos em inglês](../../../public/ipa/SOURCES.json) apontam para cópias processadas do gráfico.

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

Exemplos de mapeamentos som-a-palavra nos créditos de gravação incluem os seguintes.

| Idioma | Som | Exemplo gravado |
| --- | --- | --- |
| Italiano | /ɲ/ | [gnomi](https://en.wiktionary.org/wiki/gnomi), plural de *gnomo* |
| Hindi | /ʈ/ | [टोप](https://en.wiktionary.org/wiki/टोप) |
| Hindi | /ɖʱ/ | [ढाल](https://en.wiktionary.org/wiki/ढाल), combinado com डाल do mesmo falante |
| Hindi | [kː] | [मक्का](https://en.wiktionary.org/wiki/मक्का) |
| Indonésio | /oj/ | [aboi](https://en.wiktionary.org/wiki/aboi) |

## Dados e atribuição {#data-and-attribution}

Para rastrear um clip, abra [Sobre](https://lingfern.com/settings/about). Expanda **IPA chart demonstrations** para visualizar a tabela de referência; **English IPA word list** para ver os exemplos em inglês; ou **Additional IPA recordings** para visualizar as outras gravações relacionadas ao IPA. Cada entrada do menu está vinculada à sua fonte, e lista o contribuidor, os termos e as edições realizadas.

- [Classificação](../../../src/app/fullIpa.ts) · [Inventário e gravações](../../../tests/reference.test.ts) · [Comparações linguísticas](../../../tests/browser/ipa-languages.spec.ts) · [Playback e disposição](../../../tests/browser/ipa-tables.spec.ts)
- A tabela 2026 da International Phonetic Association fornece a classificação adaptada de acordo com [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). As gravações e os códigos utilizados na aplicação mantêm seus termos separados. A tabela oficial e os termos utilizados nela estão disponíveis na [International Phonetic Association](https://www.internationalphoneticassociation.org/content/ipa-chart).
- Créditos por arquivo, revisões de origem, hashes e licenças estão no [créditos de gravação de fonema](../../../public/ipa/PHONEME_SOURCES.json) e [créditos de exemplo](../../../public/ipa/SOURCES.json). As gravações provêm do Wikimedia Commons, incluindo materiais creditados a Dvortygirl. O gráfico interativo da IPA é uma referência externa com termos sonoros separados.
- Os [créditos de gravação de linguagem](../../../public/ipa/LANGUAGE_SOURCES.json) incluem a fonte, o falante ou o projeto, a licença, o hash original, o hash local e o processamento para cada trecho. Quando aplicável, especificam também o membro do arquivado, as fronteiras do trecho e os créditos para uma segunda fonte. Os hashes de origem se aplicam ao arquivo de áudio original dentro de um arquivado. As builds fornecem apenas áudio local.
- Listas de palavras e demonstrações incluem [Wikimedia Commons e Lingua Libre](https://commons.wikimedia.org/wiki/Help:Lingua_Libre/Download_datasets), [Shtooka e outras coleções SWAC](https://fsi-languages.yojik.eu/audiocollections/audiocollections.html) e [Tofugu e WaniKani](https://github.com/tofugu/japanese-vocabulary-pronunciation-audio).
- Outras leituras provêm do [MLCommons Multilingual Spoken Words Corpus](https://mlcommons.org/datasets/multilingual-spoken-words/), [Google FLEURS](https://huggingface.co/datasets/google/fleurs), [Multilingual LibriSpeech](https://www.openslr.org/94/) e [Digital Green](https://huggingface.co/datasets/DigiGreen/Agri_STT_Benchmarking_Dataset). Mashael Muhanna leu [لِنَعُدَّ الحَيَوَانَاتِ](https://storybookscanada.ca/stories/ar/0327/) e [صغير الحمار](https://storybookscanada.ca/stories/ar/0201/) para a Storybooks Canada.
- [ipachart.com](https://www.ipachart.com/) é uma referência de layout. [Cambridge](https://dictionary.cambridge.org/us/help/phonetics) e [Oxford](https://www.oxfordlearnersdictionaries.com/about/english/pronunciation_english) forneceram decisões sobre a pronúncia e transcrição inglesa.
