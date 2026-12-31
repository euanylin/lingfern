---
title: "Raízes, afixos e flexão em inglês"
description: "Veja como o analisador percorre famílias de palavras e usa classes gramaticais e variações ortográficas para ordenar as possíveis análises."
---

Os analisadores de [francês](../../../public/licenses/french-morphology/README.md), [italiano, espanhol e português](../../../public/licenses/romance-morphology/README.md) e [alemão, russo, polonês, húngaro e finlandês](../../../public/licenses/paradigm-morphology/README.md) percorrem o grafo da mesma forma. Cada página explica as fontes dos dados, os filtros, as licenças e a reconstrução dos dicionários.

## Algoritmo {#algorithm}

O Lingfern adapta a [busca do Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) de Avinash Bhojanapalli e inclui o [aviso original da licença MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt). A busca em largura segue os vínculos com os nós pais. O tamanho da família lexical em inglês influencia a ordem dos resultados. Cada caminho registra a categoria e a ordem das ligações. Vários caminhos podem levar à mesma base. O código em TypeScript reconstrói constituintes intermediários, compostos e formas flexionadas. O navegador dispensa serviços em Python ou Rust.

## Dados {#data}

O índice de morfologia inglesa adaptado em `content/morphology-en.json` e a tabela de consulta do dicionário derivada dele em `src/shared/dictionary-inflections.json` são distribuídos sob a licença [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). O [texto completo da licença](../../../public/ipa/CC-BY-SA-3.0.txt) está disponível offline. Os materiais originais mantêm suas respectivas condições.

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia (2021), [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). Os [dados de inglês](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/eng) do MorphyNet e dos colaboradores do Wiktionary têm licença [CC BY-SA 3.0](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license). O Lingfern filtra variações ortográficas, verifica mudanças de categoria, agrupa as bases admitidas por afixo e preserva as exceções de flexão.
- Khuyagbaatar Batsuren e a [equipe da tarefa compartilhada SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/), [dados de treinamento por palavra em inglês](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv), [CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). A tarefa integra o trabalho dos colaboradores do Wiktionary, do UniMorph, do MorphyNet e do Universal Dependencies. O Lingfern extrai os limites internos dos compostos e verifica seus componentes no léxico. Outras formas unidas se baseiam em componentes recorrentes e registros no dicionário. A estrutura das árvores e a classificação dos candidatos são adaptações do Lingfern.
- [Open English WordNet](https://github.com/globalwordnet/english-wordnet/releases/tag/2025-edition) e Princeton WordNet. O Lingfern extrai classes gramaticais, formas flexionadas e relações lexicais para verificar e complementar o índice. Consulte os [créditos do dicionário](../../../public/dictionary/oewn-2025/README.md), a [licença CC BY 4.0](../../../public/dictionary/oewn-2025/LICENSE.md) e a [licença do Princeton WordNet](../../../public/dictionary/oewn-2025/WNDB_License.txt).

## Reproduzir a compilação {#reproduction}

Salve os quatro arquivos públicos a seguir no mesmo diretório local fora da árvore de código-fonte. O compilador verifica os hashes SHA-256 antes de usá-los.

- [eng.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.derivational.v1.tsv)
- [eng.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.inflectional.v1.tsv)
- [eng.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv)
- [english-wordnet-2025-json.zip](https://en-word.net/static/english-wordnet-2025-json.zip)

Na raiz do projeto, execute `node scripts/morphology-lexicon.mjs /path/to/files --check` para comparar o índice compilado byte a byte. Omita `--check` para gerá-lo novamente. A compilação normal e o aplicativo usam o índice incluído no repositório e dispensam esses downloads.

## Avaliação {#evaluation}

Execute `node_modules/.bin/vitest run tests/morphology.test.ts tests/structure-tree.test.ts` para verificar a estrutura dos constituintes, as ligações, a ortografia, a categoria e o funcionamento do editor. Execute `node scripts/morphology-benchmark.mjs --index` para verificar a reconstrução ortográfica e as ligações nos derivados, compostos e formas irregulares incluídos. A verificação inclui árvores com um único nó e não avalia a precisão linguística.

Para um diagnóstico separado da segmentação, salve os [rótulos do teste de inglês do SIGMORPHON](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.test.gold.tsv) fora da árvore de código-fonte e execute `node scripts/morphology-benchmark.mjs /path/to/eng.word.test.gold.tsv`. O compilador nunca lê esse arquivo. O diagnóstico verifica a sequência exata dos rótulos das folhas para palavras formadas por letras ASCII minúsculas. Informa separadamente as correspondências com a primeira análise e com pelo menos uma análise. Há sobreposição com as fontes do MorphyNet. Os rótulos não avaliam a ordem de ligação, as classes gramaticais nem as interpretações alternativas. Uma forma irregular pode ter um único segmento de superfície e um lema subjacente diferente.
