---
title: "Raízes, afixos e flexão em inglês"
description: "Veja como o analisador percorre famílias de palavras e usa classes gramaticais e variações ortográficas para ordenar as possíveis análises."
---

Os analisadores [Francês](../../../public/licenses/french-morphology/README.md), [Italian, Spanish e Portuguese](../../../public/licenses/romance-morphology/README.md) e [German, Russian, Polish, Hungarian e Finnish](../../../public/licenses/paradigm-morphology/README.md) utilizam o mesmo percurso de grafos. Cada notificação ligada documenta os dados, filtros, licenças e etapas de reconstrução.

## Algoritmo {#algorithm}

O Lingfern adapta a [traversada Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) de Avinash Bhojanapalli. O [aviso original MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt) acompanha a implementação. O Lingfern mantém a busca em largura sobre os links de pai e utiliza o tamanho da família em inglês como sinal de classificação. Monitora a história de categoria e de anexação de cada caminho, permite que caminhos concorrentes atinjam a mesma base e reconstrói constituídos intermediários, compostos e inflexões em TypeScript. O navegador executa sem serviço Python ou Rust.

## Dados {#data}

O índice morfológico em inglês adaptado no `content/morphology-en.json` está distribuído sob [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). O [licenciamento completo](../../../public/ipa/CC-BY-SA-3.0.txt) está disponível offline. Os materiais originais mantêm os seus respectivos termos.

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia (2021), [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). O Lingfern utiliza [English v1](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/eng) do MorphyNet e os contribuintes do Wiktionary, [CC BY-SA 3.0](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license). O Lingfern filtra mudanças de ortografia, verifica transições de categoria, agrupa as bases licenciadas por sufixo e mantém as exceções inflectionais.
- Khuyagbaatar Batsuren · [SIGMORPHON 2022 shared task](https://aclanthology.org/2022.sigmorphon-1.11/), [dados de treinamento em nível de palavra em inglês](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv), [CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). A tarefa integra o trabalho dos contribuidores do Wiktionary, UniMorph, MorphyNet e Universal Dependencies. O Lingfern extrai limites de composto e verifica os membros contra o léxico. Formas combinadas adicionais utilizam componentes recorrentes e evidência diccionária. A estrutura de árvore e a classificação dos candidatos são adaptações do Lingfern.
- [Open English WordNet 2025](https://github.com/globalwordnet/english-wordnet/releases/tag/2025-edition) e Princeton WordNet. O Lingfern extrai classes de palavras, inflexões e relações léxicas para validar e complementar o índice. Veja as [créditos do dicionário](../../../public/dictionary/oewn-2025/README.md), [CC BY 4.0](../../../public/dictionary/oewn-2025/LICENSE.md) e a [licença do Princeton WordNet](../../../public/dictionary/oewn-2025/WNDB_License.txt).

## Reproduzir a compilação {#reproduction}

Coloque os seguintes quatro arquivos públicos juntos em um diretório local fora da árvore de fonte. O compilador verifica seus digests SHA-256 antes do uso.

- [eng.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.derivational.v1.tsv)
- [eng.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.inflectional.v1.tsv)
- [eng.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv)
- [english-wordnet-2025-json.zip](https://en-word.net/static/english-wordnet-2025-json.zip)

A partir da raiz do projeto, execute `node scripts/morphology-lexicon.mjs /path/to/files --check` para comparar o índice compilado byte a byte. Omita `--check` para regenerá-lo. A build normal e o aplicativo usam o índice commitado. Ambos funcionam sem essas downloads.

## Avaliação {#evaluation}

Execute `node_modules/.bin/vitest run tests/morphology.test.ts tests/structure-tree.test.ts` para verificação de estrutura constituinte, anexação, ortografia, categoria e editor. Execute `node scripts/morphology-benchmark.mjs --index` para verificar a reconstrução ortográfica e os links de anexação entre as derivações, compostos e formas irregulares incorporadas. Isso inclui resultados de único nó e não avalia a precisão linguística.

Para um diagnóstico separado de segmentação, salve os [rótulos do teste de English do SIGMORPHON](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.test.gold.tsv) fora da árvore de origem e execute `node scripts/morphology-benchmark.mjs /path/to/eng.word.test.gold.tsv`. O compilador nunca lê este arquivo. O diagnóstico verifica sequências exatas de rótulos de folhas para palavras em ASCII minúsculas. Relata correspondências de primeira escolha e de qualquer candidato separadamente. As fontes têm sobreposição com o MorphyNet. As etiquetas não avaliam a ordem de anexação, as classes sintáticas ou interpretações alternativas. Em particular, uma forma irregular pode ter um único segmento superficial e um léxico subjacente diferente.
