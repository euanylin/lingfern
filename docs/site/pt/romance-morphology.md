---
title: "Morfologia do italiano, do espanhol e do português"
description: "Compare as fontes de derivação e flexão nas três línguas e o tratamento de mudanças ortográficas, formas irregulares e pronomes clíticos."
---

O Lingfern distribui os dicionários adaptados `content/morphology-{it,es,pt}.json` e os contadores de caracteres `content/morphology-profiles.json` sob [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). O [licenciamento completo](../../../public/ipa/CC-BY-SA-3.0.txt) está disponível offline. Atribua os projetos de origem, seus contribuidores, os contribuidores do Wiktionary e do Wikipedia e os contribuidores do Lingfern, identifique as alterações e mantenha os termos de compartilhamento obrigatório aplicáveis aos dados adaptados.

## Fontes e alterações {#sources-and-changes}

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). Os arquivos de derivação e inflexão da versão 1 para [Italiano](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/ita), [Espanhol](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/spa) e [Português](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/por) fornecem pares de palavras-pai, categorias, afixos e formas inflixadas derivadas do Wiktionary. [Licença de origem](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license).
- [UniMorph](https://unimorph.github.io/) contribuidores. O Lingfern preenche as células faltantes de verbos nos paradigmas para [Italiano](https://github.com/unimorph/ita/blob/fa2cc6ce173643e748bd8f4162709365bdc98805/README.md), [Espanhol](https://github.com/unimorph/spa/blob/b9655efb0e5ce0f99809badaa7f4e93017ab8430/README.md) e [Português](https://github.com/unimorph/por/blob/fc2778e08e2da476d9d2f27f15f218b1cbb25ad5/README.md). Cada versão ligada lista sua atribuição e os termos CC BY-SA 3.0.
- Khuyagbaatar Batsuren · [SIGMORPHON 2022 shared task](https://aclanthology.org/2022.sigmorphon-1.11/). Os splits de treinamento de [Italiano](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/ita.word.train.tsv) e [Espanhol](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/spa.word.train.tsv) fornecem evidência de palavras inteiras e de fronteiras, incluindo candidatos a composto em italiano. [Licença de origem e atribuição upstream](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). O português não utiliza nenhum split do SIGMORPHON.
- A busca em largura com parentesco compartilhado adapta [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) por Avinash Bhojanapalli. O [aviso MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt) acompanha a implementação.

O Lingfern normaliza o Unicode, mapeia pacotes de características, filtra categorias conflitantes e pares opacos, adiciona alternativas ortográficas e formas irregulares selecionadas, e compila reescritas reversíveis agrupadas por léxico. Deriva contagens de trigramas de caracteres quantizados a partir dessas dicionários para ordenar buscas locais. Leituras inferidas ou concorrentes podem precisar de correção. A ordem de leitura é um heurístico.

As seguintes referências gramaticais indicam regras individuais. Nenhum outro conjunto de tabelas ou gravações está incluído.

- Os participios italianos seguem a [descrição do Treccani sobre o acordo](https://www.treccani.it/enciclopedia/participio_%28La-grammatica-italiana%29/). As formas auxiliares e os pronomes compostos seguem [Zanichelli](https://staticmy.zanichelli.it/catalogo/assets/a03.9788808128300.pdf#page=24), [Collins](https://www.collinsdictionary.com/it/coniugazione/italiano/avere) e [Treccani](https://www.treccani.it/enciclopedia/pronomi-personali_%28La-grammatica-italiana%29/).
- A ênfase em palavras em espanhol segue as diretrizes da [guia de ortografia do RAE](https://www.rae.es/diccionario-estudiante/docs/ortografia.pdf#page=16).
- As formas irregulares foram verificadas contra a [Infopédia para morrer](https://www.infopedia.pt/dicionarios/verbos-portugueses/morrer) e o Priberam para [repor](https://dicionario.priberam.org/conjugar/reposto) e [eleger](https://www.dicionario.priberam.org/conjugar/eleger).
- A grafia em português e os enclíticos são baseados nas discussões do Ciberdúvidas sobre [o final passado -ámos](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-norma-e-as-terminacoes--amos-e--amos/27730), [a anexação do pronome](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/pronomes-pessoais/6149) e [as formas -lo e -no](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-origem-de--lo-e--no-pronome-pessoal--o/34400).

## Reproduzir a compilação {#reproduction}

Use os URLs pinados e os valores SHA-256 nos `scripts/morphology-romance-sources.json`. Coloque os doze inputs de build sob seus nomes de manifesto em um único diretório local. Inclua as partes de inflexão em espanhol, o arquivo em português nomeado `pt.inflectional.v1.tsv` e os arquivos UniMorph sem extensão `ita`, `spa` e `por`. Os quatro arquivos de desenvolvimento e teste são opcionais e excluídos do compilador.

A partir da raiz do repositório com Node 24,, execute os comandos a seguir. Omita `--check` do comando do compilador para regenerar os índices. A validação lê os dados públicos e os casos de regressão sintéticos localmente.

```sh
node scripts/morphology-romance.mjs /path/to/files --check
node scripts/morphology-romance-benchmark.mjs --check
node scripts/morphology-romance-benchmark.mjs --evaluation --check
node scripts/morphology-romance-benchmark.mjs --index
node scripts/morphology-romance-benchmark.mjs it /path/to/files/ita.word.test.gold.tsv
node scripts/morphology-romance-benchmark.mjs es /path/to/files/spa.word.test.gold.tsv
```

As verificações opcionais SIGMORPHON medem sequências de folhas exatas para o alfabeto em minúsculas suportado. Os dados de origem têm sobreposição com outros dicionários. Essas comparações não podem validar a ordem dos pais, a categoria ou as características gramaticais.
