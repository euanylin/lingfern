---
title: "Análise de formas com paradigmas flexionais"
description: "Consulte as tabelas de flexão do alemão, russo, polonês, húngaro e finlandês e os limites da identificação do radical de uma forma flexionada."
---

Os dicionários adaptados em `content/morphology-{de,ru,pl,hu,fi}.json`, os contadores de caracteres em `content/morphology-paradigm-profiles.json` e as entradas de teste derivadas da fonte são compartilhados sob [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). O [texto completo](../../../public/ipa/CC-BY-SA-3.0.txt) está disponível offline. Atribua os projetos e contribuidores abaixo e os contribuidores do Lingfern, identifique as modificações e mantenha os termos share-alike nas adaptações desses dados.

## Fontes {#sources}

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). O Lingfern utiliza a versão [v1](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a) para derivados em alemão, russo, polonês, húngaro e finlandês, e para inflexões em russo, húngaro e finlandês. Agradeça os editores da Wiktionary.
- Khuyagbaatar Batsuren · [equipe da tarefa compartilhada SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/). Os [conjuntos de treino por palavra em russo e húngaro](https://github.com/sigmorphon/2022SegmentationST/tree/ac161e1107e423577e922b05f8c43c6ebad6722a/data) fornecem evidências de segmentação e pares exatos para compostos. Os rótulos de desenvolvimento e teste são usados só pelo comando opcional de comparação.
- O projeto [UniMorph](https://unimorph.github.io/) e seus contribuidores. [Alemão](https://github.com/unimorph/deu/tree/d226d2112d3490d8f04ece10d4538123d4297a39) e [Hungria](https://github.com/unimorph/hun/tree/20d5e04211bbab3dd689c99637356a8eab7c5fd7) agradecem a English Wiktionary. Conversão em húngaro por Christo Kirov, Ryan Cotterell e Khuyagbaatar Batsuren, validação por Judit Ács e Gábor Bella. As versões [Russo](https://github.com/unimorph/rus/tree/50dcabfd0a04bd4d187ffb0d5cdd54af94863dec) e [Finnlandês](https://github.com/unimorph/fin/tree/fe0a2707244ed2ce2fe5d92a4a57c92271b32e1f) agradecem aos contribuidores da Wikipedia.
- [UniMorph Polish](https://github.com/unimorph/pol/tree/021f30fde6529be8433ec2f0e41b062f1c694c4c) · `pol.xz` · [Słownik gramatyczny języka polskiego (SGJP)](https://sgjp.pl/). Autores · Marcin Woliński, Zygmunt Saloni, Robert Wołosz, Włodzimierz Gruszczyński, Danuta Skowrońska & Zbigniew Bronk. Conversão para UniMorph · Witold Kieraś. Saloni et al., *Słownik gramatyczny języka polskiego*, 3.ª edição (2015). Woliński & Kieraś, *The On-Line Version of Grammatical Dictionary of Polish* (LREC 2016). O arquivo separado do Wikcionário `pol` serve apenas para comparação.
- A navegação adapta o trabalho de Avinash Bhojanapalli [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs). A notificação original [MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt) acompanha a implementação.

## Alterações e limites {#modifications-and-limits}

O Lingfern normaliza a grafia para NFC e mantém palavras isoladas, derivações tipografadas, pacotes de características e edições específicas de léxico comprovadas. Realiza deduplicação de linhas, exclui paradigmas multipalavra e negativos não suportados, agrupa edições idênticas e comprime cada dicionário separadamente. Os contadores de caracteres definem a ordem das buscas possíveis com caracteres latinos. Eles nunca estabelecem uma derivação. Adivinhações de compostos, extensões produtivas e leituras concorrentes são marcadas como incertas.

- A busca em alemão considera o caso. O compilador recupera partículas separáveis a partir da evidência do infinitivo, exclui compostos truncados e adiciona formas modernas e não marcadas em dativo ao lado das formas que sobrevivem com -e. O analisador distingue um elemento de ligação de um sufixo de caso e trata um marcador participial interrompido.
- A busca por russo aceita a falta do sinal ё como fallback. O compilador moderniza os acentos finais duros, preenche lacunas entre fontes e filtra rótulos de tempo truncados que duplicam participios passados. Um sufixo reflexivo pode seguir uma forma finita separadamente atestada. Nomes ligados mantêm suas formas completas e os estes superficiais em torno de о ou е. Formas suppletivas são listadas separadamente.
- As tags para formas da segunda pessoa em -sz e -cie são alinhadas ao singular e ao plural. As formas sintéticas não-passadas de verbos perfeitos recebem o tempo futuro. Os participis afirmativos e os nomes verbais mantêm suas declinações. O compilador exclui também participios ativos negativos com etiqueta NEG final ausente.
- O húngaro utiliza possessivos com marcadores de caso, incluindo sufixos assimilados. O finlandês permite o caso antes da posse e sequências de clítics limitados. O compilador filtra exemplos que citam palavras possuídas ou acentuadas como novos lémos. Estende as classes de inflexão selecionadas para käsi, vuosi, kieli, päivä e sade. Os nomes agente na língua finlandesa utilizam classes separadas para -aja/-äjä e -ija/-ijä.
- `scripts/morphology-supplements.mjs` lista paradigmas adicionais, correções tipificadas e relações dadas prioridade reduzida. Essas análises descrevem leituras selecionadas de palavras isoladas. Significados lexicalizados, dialetos, nomes, compostos incomuns e formas altamente produtivas podem exigir análise manual.

## Reproduzir a compilação {#reproduction}

Use a versão do Node do projeto e as dependências, juntamente com o comando `xz`. Salve os bytes originais sob os nomes base em `scripts/morphology-paradigms-sources.json`. Ela lista URLs imutáveis e valores SHA-256. Os inputs do build 16 são as cinco tabelas de derivação do MorphyNet, suas três tabelas de inflexão (mantenha o ZIP russo intocado), dois arquivos de treinamento do SIGMORPHON, e UniMorph `deu`, `rus`, `pol.xz`, `hun`, `fin.1` e `fin.2`. Não desempacote nem renomeie os dois inputs comprimidos.

```sh
node --max-old-space-size=4500 scripts/morphology-paradigms.mjs /path/to/files --check
node scripts/morphology-paradigms-benchmark.mjs --check
node scripts/morphology-paradigms-benchmark.mjs --review --check
node scripts/morphology-paradigms-benchmark.mjs --evaluation
node scripts/morphology-paradigms-benchmark.mjs --index
node scripts/morphology-paradigms-benchmark.mjs --projections
node scripts/morphology-paradigms-benchmark.mjs ru /path/to/files/rus.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs hu /path/to/files/hun.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs de /path/to/files/deu.inflectional.v1.tsv
node scripts/morphology-paradigms-benchmark.mjs pl /path/to/files/pol
```

Omita `--check` no compilador para regenerar todos os dicionários e o perfil de busca. Builds normais e análises em tempo de execução não precisam de acesso a esses repositórios.

Regressão, revisão e amostras de origem não filtradas utilizam vocabulários anotados disjuntos em cada idioma. O conjunto de revisão verifica exemplos de origem após a filtragem de casos concorrentes e compostos não marcados. O conjunto não filtrado mantém esses conflitos para diagnóstico. As comparações opcionais SIGMORPHON medem sequências de folhas, que não conseguem estabelecer a conexão interna, a categoria ou a precisão inflexional. Os arquivos separados de MorphyNet alemão e UniMorph polonês medem o sobreposição do dicionário de substantivos por léxico, ortografia, caso e número. Fontes de entrada têm sobreposição.
