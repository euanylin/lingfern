---
title: "Morfologia do italiano, do espanhol e do português"
description: "Compare as fontes de derivação e flexão nas três línguas e o tratamento de mudanças ortográficas, formas irregulares e pronomes clíticos."
---

O Lingfern distribui os dicionários adaptados em `content/morphology-{it,es,pt}.json` e as contagens de caracteres em `content/morphology-profiles.json` sob a licença [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). O [texto completo da licença](../../../public/ipa/CC-BY-SA-3.0.txt) está disponível offline. Dê crédito aos projetos de origem, a seus colaboradores e aos colaboradores do Wiktionary, da Wikipédia e do Lingfern, indique as alterações e mantenha as condições de CompartilhaIgual aplicáveis às adaptações desses dados.

## Fontes e alterações {#sources-and-changes}

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). Os ficheiros de derivação e flexão de [italiano](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/ita), [espanhol](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/spa) e [português](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/por) fornecem pares de bases e derivados, categorias, afixos e formas flexionadas do Wiktionary. [Licença de origem](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license).
- Colaboradores do [UniMorph](https://unimorph.github.io/). O Lingfern completa as formas verbais ausentes com base nos paradigmas do [italiano](https://github.com/unimorph/ita/blob/fa2cc6ce173643e748bd8f4162709365bdc98805/README.md), do [espanhol](https://github.com/unimorph/spa/blob/b9655efb0e5ce0f99809badaa7f4e93017ab8430/README.md) e do [português](https://github.com/unimorph/por/blob/fc2778e08e2da476d9d2f27f15f218b1cbb25ad5/README.md). Cada versão vinculada indica os créditos e as condições da licença CC BY-SA 3.0.
- Khuyagbaatar Batsuren e a [equipe da tarefa compartilhada do SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/). Os dados de treinamento de [italiano](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/ita.word.train.tsv) e [espanhol](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/spa.word.train.tsv) fornecem exemplos de palavras inteiras e limites entre morfemas, incluindo possíveis compostos italianos. [Licença e atribuição das fontes originais](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). O português não usa dados do SIGMORPHON.
- O algoritmo compartilhado de busca em largura dos nós pais é uma adaptação do [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs), de Avinash Bhojanapalli. A implementação inclui o [aviso da licença MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt).

O Lingfern normaliza o texto em Unicode, mapeia conjuntos de traços, elimina categorias conflitantes e pares opacos, acrescenta algumas alternâncias gráficas e formas irregulares e agrupa as regras reversíveis por lema. As frequências quantizadas dos trigramas de caracteres desses dicionários determinam a ordem das consultas locais. A classificação é aproximada. Leituras inferidas ou concorrentes podem exigir correção.

Algumas regras se baseiam nas referências gramaticais a seguir. Nenhum outro conjunto de tabelas ou gravações está incluído.

- A concordância dos particípios italianos segue a [descrição da Treccani](https://www.treccani.it/enciclopedia/participio_%28La-grammatica-italiana%29/). As formas auxiliares e as combinações de pronomes seguem [Zanichelli](https://staticmy.zanichelli.it/catalogo/assets/a03.9788808128300.pdf#page=24), [Collins](https://www.collinsdictionary.com/it/coniugazione/italiano/avere) e [Treccani](https://www.treccani.it/enciclopedia/pronomi-personali_%28La-grammatica-italiana%29/).
- A acentuação das formas espanholas com pronomes enclíticos segue o [guia ortográfico da RAE](https://www.rae.es/diccionario-estudiante/docs/ortografia.pdf#page=16).
- As formas irregulares do português são conferidas com [a entrada morrer na Infopédia](https://www.infopedia.pt/dicionarios/verbos-portugueses/morrer) e as entradas [repor](https://dicionario.priberam.org/conjugar/reposto) e [eleger](https://www.dicionario.priberam.org/conjugar/eleger) no Priberam.
- A grafia e os enclíticos do português seguem as explicações do Ciberdúvidas sobre [a terminação do pretérito -ámos](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-norma-e-as-terminacoes--amos-e--amos/27730), [a ligação dos pronomes ao verbo](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/pronomes-pessoais/6149) e [as formas -lo e -no](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-origem-de--lo-e--no-pronome-pessoal--o/34400).

## Reproduzir a compilação {#reproduction}

Use os URLs e os valores SHA-256 indicados em `scripts/morphology-romance-sources.json`. Coloque os 12 arquivos necessários no mesmo diretório local, com os nomes do manifesto. Inclua as duas partes dos dados de flexão do espanhol, o arquivo de português `pt.inflectional.v1.tsv` e os arquivos do UniMorph sem extensão `ita`, `spa` e `por`. Os 4 arquivos de desenvolvimento e teste são opcionais e ficam fora da compilação.

Na raiz do repositório, execute os comandos a seguir no ambiente Node.js do projeto. Para gerar os índices novamente, retire `--check` do comando de compilação. A verificação usa dados públicos e casos sintéticos de regressão no próprio dispositivo.

```sh
node scripts/morphology-romance.mjs /path/to/files --check
node scripts/morphology-romance-benchmark.mjs --check
node scripts/morphology-romance-benchmark.mjs --evaluation --check
node scripts/morphology-romance-benchmark.mjs --index
node scripts/morphology-romance-benchmark.mjs it /path/to/files/ita.word.test.gold.tsv
node scripts/morphology-romance-benchmark.mjs es /path/to/files/spa.word.test.gold.tsv
```

As verificações opcionais SIGMORPHON medem sequências de folhas exatas para o alfabeto em minúsculas suportado. Os dados de origem têm sobreposição com outros dicionários. Essas comparações não podem validar a ordem dos nós pais, a categoria ou as características gramaticais.
