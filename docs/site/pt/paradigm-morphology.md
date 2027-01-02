---
title: "Análise de formas com paradigmas flexionais"
description: "Consulte as tabelas de flexão do alemão, russo, polonês, húngaro e finlandês e os limites da identificação do radical de uma forma flexionada."
---

O Lingfern distribui os dicionários adaptados em `content/morphology-{de,ru,pl,hu,fi}.json`, as contagens de caracteres em `content/morphology-paradigm-profiles.json` e as entradas de teste derivadas das fontes sob a licença [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). O [texto completo da licença](../../../public/ipa/CC-BY-SA-3.0.txt) está disponível offline. Dê crédito aos projetos e colaboradores indicados abaixo e aos colaboradores do Lingfern, indique as alterações e mantenha as condições de CompartilhaIgual aplicáveis às adaptações desses dados.

## Fontes {#sources}

- Khuyagbaatar Batsuren, Gábor Bella e Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). O Lingfern usa [estes arquivos](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a) para a derivação em alemão, russo, polonês, húngaro e finlandês e para a flexão em russo, húngaro e finlandês. Atribua os créditos aos editores do Wiktionary que contribuíram.
- Khuyagbaatar Batsuren e a [equipe da tarefa compartilhada SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/). Os [conjuntos de treinamento por palavra em russo e húngaro](https://github.com/sigmorphon/2022SegmentationST/tree/ac161e1107e423577e922b05f8c43c6ebad6722a/data) fornecem evidências de segmentação e pares exatos para compostos. Os rótulos de desenvolvimento e teste são usados só pelo comando opcional de comparação.
- O projeto [UniMorph](https://unimorph.github.io/) e seus colaboradores. Os dados de [alemão](https://github.com/unimorph/deu/tree/d226d2112d3490d8f04ece10d4538123d4297a39) e [húngaro](https://github.com/unimorph/hun/tree/20d5e04211bbab3dd689c99637356a8eab7c5fd7) dão crédito ao Wiktionary em inglês. Christo Kirov, Ryan Cotterell e Khuyagbaatar Batsuren converteram os dados de húngaro, validados por Judit Ács e Gábor Bella. As versões em [russo](https://github.com/unimorph/rus/tree/50dcabfd0a04bd4d187ffb0d5cdd54af94863dec) e [finlandês](https://github.com/unimorph/fin/tree/fe0a2707244ed2ce2fe5d92a4a57c92271b32e1f) dão crédito aos colaboradores da Wikipédia.
- [UniMorph Polish](https://github.com/unimorph/pol/tree/021f30fde6529be8433ec2f0e41b062f1c694c4c) · `pol.xz` · [Słownik gramatyczny języka polskiego (SGJP)](https://sgjp.pl/). Autores · Marcin Woliński, Zygmunt Saloni, Robert Wołosz, Włodzimierz Gruszczyński, Danuta Skowrońska & Zbigniew Bronk. Conversão para UniMorph · Witold Kieraś. Saloni et al., *Słownik gramatyczny języka polskiego*, 3.ª edição (2015). Woliński & Kieraś, *The On-Line Version of Grammatical Dictionary of Polish* (LREC 2016). O arquivo separado do Wikcionário `pol` serve apenas para comparação.
- O algoritmo de percurso adapta o [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) de Avinash Bhojanapalli. O [aviso original da licença MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt) acompanha a implementação.

## Alterações e limites {#modifications-and-limits}

O Lingfern normaliza a grafia em NFC e mantém palavras isoladas, derivações classificadas, conjuntos de traços e alterações documentadas para cada lema. O compilador elimina linhas duplicadas e paradigmas de várias palavras ou negativos sem suporte, agrupa alterações idênticas e compacta cada dicionário em separado. As frequências dos caracteres servem apenas para ordenar consultas em alfabeto latino. Compostos hipotéticos, extensões produtivas e leituras concorrentes recebem uma indicação de incerteza.

- Em alemão, a busca ignora a diferença entre maiúsculas e minúsculas. O compilador recupera as partículas separáveis com base no infinitivo, exclui compostos truncados e inclui as formas modernas do dativo sem marca ao lado das formas em -e ainda em uso. O analisador distingue o elemento de ligação do sufixo de caso e reconhece a marca descontínua do particípio.
- Em russo, a busca aceita е no lugar de ё quando faltam os dois pontos. O compilador ajusta o sinal duro final à grafia moderna, preenche lacunas entre fontes e elimina rótulos de tempo truncados que duplicam particípios passados. O posfixo reflexivo pode seguir uma forma finita registrada à parte. Os substantivos de um composto mantêm as formas completas e os radicais visíveis dos dois lados de о ou е. As formas supletivas verificadas constam de uma lista separada.
- Em polonês, a segunda pessoa em -sz recebe a marca de singular e a forma em -cie, a de plural. As formas sintéticas de não passado dos verbos perfectivos recebem o futuro. Particípios afirmativos e substantivos verbais mantêm a declinação. O compilador exclui particípios ativos negativos sem o rótulo NEG final.
- O húngaro usa formas possessivas documentadas seguidas de marcas de caso, inclusive sufixos assimilados. Em finlandês, o caso pode preceder o possessivo e há limites para as sequências de clíticos. O compilador remove exemplos que tratam formas possessivas ou declinadas como novos lemas. As classes de flexão selecionadas aplicam-se também a käsi, vuosi, kieli, päivä e sade. Os nomes de agente finlandeses em -aja/-äjä e -ija/-ijä pertencem a classes distintas.
- `scripts/morphology-supplements.mjs` lista paradigmas adicionais, correções por tipo e relações de prioridade menor. As análises cobrem algumas leituras de palavras isoladas. Sentidos lexicalizados, dialetos, nomes, compostos incomuns e formas muito produtivas podem exigir análise manual.

Em alemão, -en pode ser um sufixo de derivação quando há registo dos dois substantivos e da relação entre eles. O particípio não leva ge- após um prefixo inseparável. Nos adjetivos terminados em -er ou -em, um substantivo com inicial maiúscula logo a seguir pode orientar a escolha da forma que concorda com ele. O editor mostra até seis leituras por ordem de prioridade. Se uma leitura admitir várias estruturas, podem aparecer até mais duas árvores no fim da lista.

Em húngaro, os limites marcados com + permitem recuperar alternâncias do radical e derivações em -ik documentadas. Se o substantivo tiver paradigma próprio e um componente curto mudar de radical no plural, a palavra inteira pode surgir em primeiro lugar. A leitura composta continua disponível. Se também houver uma derivação a partir do núcleo verbal, a árvore completa do composto precede a leitura marcada com MorphyNet. Ambas mantêm o modificador.

## Reproduzir a compilação {#reproduction}

Use o ambiente Node.js e as dependências do projeto junto com `xz`. Salve os arquivos com os nomes originais e confira os URLs e hashes SHA-256 indicados em `scripts/morphology-paradigms-sources.json`. O compilador lê 16 arquivos. O MorphyNet fornece uma tabela de derivação para cada um dos cinco idiomas e três tabelas de flexão para russo, húngaro e finlandês. Acrescente dois arquivos de treinamento do SIGMORPHON e seis do UniMorph (`deu`, `rus`, `pol.xz`, `hun`, `fin.1`, `fin.2`). Mantenha intactos o ZIP de russo e o XZ de polonês.

```sh
node --max-old-space-size=4500 scripts/morphology-paradigms.mjs /path/to/files --check
node scripts/morphology-paradigms-benchmark.mjs --check
node scripts/morphology-paradigms-benchmark.mjs --review --check
node scripts/morphology-paradigms-benchmark.mjs --evaluation --check
node scripts/morphology-paradigms-benchmark.mjs --index
node scripts/morphology-paradigms-benchmark.mjs --projections
node scripts/morphology-paradigms-benchmark.mjs ru /path/to/files/rus.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs hu /path/to/files/hun.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs de /path/to/files/deu.inflectional.v1.tsv
node scripts/morphology-paradigms-benchmark.mjs pl /path/to/files/pol
```

Omita `--check` para gerar novamente os dicionários e o perfil de busca. A compilação normal e a análise local dispensam o acesso aos repositórios de origem.

Com `--check`, os mesmos limites se aplicam a cada conjunto de cada idioma. A primeira leitura deve coincidir em pelo menos 170 de 200 casos. Admite-se a segmentação indevida de no máximo 3 em cada 100 palavras de controle.

Em cada idioma, as amostras de regressão, revisão e diagnóstico têm listas distintas de palavras anotadas, sem sobreposição. A revisão exclui formas com caso ambíguo e compostos sem fronteiras marcadas. A amostra não filtrada preserva esses casos para diagnóstico. A comparação com o SIGMORPHON verifica apenas a sequência das folhas, sem validar a estrutura interna, a classe gramatical ou a flexão. Os arquivos separados do MorphyNet para alemão e do UniMorph para polonês medem a coincidência dos substantivos por lema, grafia, caso e número. Há sobreposição entre as fontes.
