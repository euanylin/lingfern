---
title: "Construção e avaliação do índice morfológico de francês"
description: "Confira as fontes do MorphyNet para francês, os filtros aplicados aos verbetes e o procedimento para reproduzir e avaliar o índice local."
---

## Fontes e termos de uso {#sources-and-terms}

O Lingfern distribui o índice de francês adaptado em `content/morphology-fr.json` sob a licença [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). O [texto completo da licença](../../../public/ipa/CC-BY-SA-3.0.txt) está disponível offline. Dê crédito aos projetos de origem e aos colaboradores do Wiktionary e do Lingfern, indique as alterações e mantenha as condições de CompartilhaIgual aplicáveis às adaptações desses dados.

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/), [dados de francês](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/fra). A [licença de origem](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license) abrange os pares de palavras, as categorias, as flexões e as segmentações provenientes do Wiktionary.
- Khuyagbaatar Batsuren, [equipe da tarefa compartilhada SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/), [dados de treinamento para a segmentação de palavras em francês](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv), [CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). A tarefa usa dados do Wiktionary, MorphyNet, UniMorph e Universal Dependencies. O Lingfern identifica os limites entre os elementos das palavras compostas, as palavras inteiras e os radicais recorrentes.
- [Paradigmas do francês fornecidos pelos colaboradores do UniMorph](https://github.com/unimorph/fra/tree/f672f8cceb2d5f5a1e2241b5622c8845f8274635), [CC BY-SA 3.0](https://github.com/unimorph/fra/blob/f672f8cceb2d5f5a1e2241b5622c8845f8274635/README.md). O Lingfern preenche as lacunas na conjugação apenas dos verbos já registrados no léxico flexional.
- O francês compartilha com o [analisador de inglês](../../../public/licenses/english-morphology/README.md) a busca em largura pelos vínculos com os nós pais. A adaptação do [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) de Avinash Bhojanapalli segue a [licença MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt).

O Lingfern normaliza o texto em Unicode, mapeia traços gramaticais, elimina entradas conflitantes e análises opacas, complementa as formas irregulares e registra as mudanças de grafia. Agrupa as reescritas permitidas por paradigma. O analisador reconstrói as árvores e ordena as alternativas no dispositivo. Convém verificar relações inferidas e leituras ambíguas. A cobertura varia conforme o lema, a grafia, o registro e a análise.

## Reproduzir a compilação {#reproduction}

Coloque esses quatro arquivos juntos fora do repositório. O compilador verifica cada SHA-256 antes do uso.

- [fra.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.derivational.v1.tsv)
- [fra.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.inflectional.v1.tsv)
- [fra.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv)
- [fra](https://raw.githubusercontent.com/unimorph/fra/f672f8cceb2d5f5a1e2241b5622c8845f8274635/fra)

A partir da raiz do projeto, execute `node scripts/morphology-french.mjs /path/to/files --check` para comparar o índice byte a byte. Omita `--check` para regenerá-lo. Aplicação e builds comuns utilizam os dados compilados sem contato com as fontes.

## Avaliação {#evaluation}

Execute `node scripts/morphology-french-benchmark.mjs` para o conjunto de regressão local, ou adicione `--index` para verificação de estrutura e ortografia no índice embutido. Para um diagnóstico separado de segmentação, passe o caminho para os [rótulos de teste em francês](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.test.gold.tsv). O compilador nunca lê esse arquivo. As etiquetas de segmentação cobrem apenas sequências de folhas. Elas compartilham fontes subjacentes com o índice e não avaliam a ordem de anexação ou a escolha da leitura.
