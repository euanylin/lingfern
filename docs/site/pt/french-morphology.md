---
title: "Construção e avaliação do índice morfológico de francês"
description: "Confira as fontes do MorphyNet para francês, os filtros aplicados aos verbetes e o procedimento para reproduzir e avaliar o índice local."
---

## Fontes e termos de uso {#sources-and-terms}

O Lingfern distribui seu índice aprimorado em francês no `content/morphology-fr.json` sob [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). O [texto da licença](../../../public/ipa/CC-BY-SA-3.0.txt) está disponível offline. Cite os projetos de origem, os contribuidores do Wiktionary e os contribuidores do Lingfern, indique as alterações e mantenha os termos de compartilhamento obrigatórios aplicáveis aos dados adaptados.

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/), [Francês v1](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/fra). A [licença de uso](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license) abrange pares, categorias, inflexão e segmentação derivadas do Wiktionary.
- Khuyagbaatar Batsuren · [SIGMORPHON 2022 shared task](https://aclanthology.org/2022.sigmorphon-1.11/), [divisão de treinamento de palavra em francês](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv), [CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). A tarefa utiliza Wiktionary, MorphyNet, UniMorph e Universal Dependencies. O Lingfern utiliza essa divisão para fronteiras de compostos, palavras inteiras e evidência de estes recorrentes.
- [Contribution dos usuários do UniMorph, paradigmas em francês](https://github.com/unimorph/fra/tree/f672f8cceb2d5f5a1e2241b5622c8845f8274635), [CC BY-SA 3.0](https://github.com/unimorph/fra/blob/f672f8cceb2d5f5a1e2241b5622c8845f8274635/README.md). O Lingfern mantém células ausentes para verbos registrados no léxico de inflexão.
- O Lingfern compartilha uma travessia em largura dos links de pai com o [analisador de inglês](../../../public/licenses/english-morphology/README.md), adaptado a partir do [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) por Avinash Bhojanapalli. O [aviso MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt) se aplica àquela adaptação.

O Lingfern normaliza o Unicode, mapeia características gramaticais, filtra entradas conflitantes e análises opacas, complementa formas irregulares, registra mudanças na grafia superficial e agrupa reescritas licenciadas por paradigma. O analisador reconstrói árvores e classifica alternativas no dispositivo. Relações inferidas e leituras ambíguas exigem revisão. A cobertura varia conforme o léxico, ortografia, registro e análise.

## Reproduzir a compilação {#reproduction}

Coloque esses quatro arquivos juntos fora do repositório. O compilador verifica cada SHA-256 antes do uso.

- [fra.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.derivational.v1.tsv)
- [fra.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.inflectional.v1.tsv)
- [fra.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv)
- [fra](https://raw.githubusercontent.com/unimorph/fra/f672f8cceb2d5f5a1e2241b5622c8845f8274635/fra)

A partir da raiz do projeto, execute `node scripts/morphology-french.mjs /path/to/files --check` para comparar o índice byte a byte. Omita `--check` para regenerá-lo. Aplicação e builds comuns utilizam os dados compilados sem contato com as fontes.

## Avaliação {#evaluation}

Execute `node scripts/morphology-french-benchmark.mjs` para o conjunto de regressão local, ou adicione `--index` para verificação de estrutura e ortografia no índice embutido. Para um diagnóstico separado de segmentação, passe o caminho para os [rótulos de teste em francês](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.test.gold.tsv). O compilador nunca lê esse arquivo. As etiquetas de segmentação cobrem apenas sequências de folhas. Elas compartilham fontes subjacentes com o índice e não avaliam a ordem de anexação ou a escolha da leitura.
