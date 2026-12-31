---
title: "Dicionários morfológicos de malaio e indonésio"
description: "Consulte a integração do MALINDO Morph com o Wordnet Bahasa e as limitações na análise de afixos, reduplicações e formas ambíguas."
---

Os colaboradores do Lingfern adaptaram o dicionário compartilhado em `content/morphology-malindo.json` a partir das fontes abaixo. Os dados adaptados são distribuídos sob a licença [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), com o [texto integral da licença](../../../public/licenses/lingfern/CC-BY-4.0.txt) e o aviso de direitos autorais e permissões do Wordnet Bahasa. Ao redistribuir os dados, preserve estes créditos, indique as modificações e inclua os avisos aplicáveis.

## Fontes e alterações {#sources-and-changes}

- [MALINDO Morph · 2024](https://github.com/matbahasa/MALINDO_Morph/tree/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3), Hiroki Nomoto, Hannah Choi, David Moeljadi & Francis Bond. [Documentação e declaração de licença · CC BY 4.0](https://github.com/matbahasa/MALINDO_Morph/blob/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3/readme.md). Nomoto et al. (2018), *MALINDO Morph*. Nomoto (2020), [Towards genuine stemming and lemmatization in Malay/Indonesian](https://www.anlp.jp/proceedings/annual_meeting/2020/pdf_dir/F4-3.pdf).
- [Wordnet Bahasa](https://github.com/omwn/omw-data/tree/406bf83b3c507a3d1f26e88252d5d66893fd36bf/wns/msa) do Open Multilingual Wordnet. Copyright 2011–2015 Francis Bond e colaboradores. O [aviso original da licença MIT](../../../public/licenses/malindo-morphology/Wordnet-Bahasa-MIT.txt) lista todos os titulares dos direitos autorais. Os campos de lema em indonésio e malaio padrão fornecem informações distintas sobre o idioma e a classe gramatical das palavras. As definições são excluídas.
- O Lingfern seleciona linhas verificadas do MALINDO (`cc` e `ec`) de Kamus, Leipzig, Frogstory-David e Melayu-Standard-Lisan. Filtra grafias e análises sem suporte, compara formas e famílias com os dois léxicos e aplica regras de grafia e categoria. Reconstrói a forma de superfície para verificar cada caminho, reúne os caminhos idênticos e compacta os dados. O identificador da fonte pode indicar a forma ativa ou a base de uma forma gerada.
- Um radical transitivo pode admitir uma forma sem afixos e uma passiva. Algumas terminações produtivas nas duas línguas são mantidas com menor grau de confiança. A consulta verifica a reduplicação regular de substantivos conhecidos e a ligação de pronomes ou partículas a uma base permitida. O Lingfern define as árvores, a ordem, as mudanças de grafia, as preferências de idioma e as interpretações. Homografia, lexicalização, fala coloquial, lacunas e ligações ambíguas podem exigir uma escolha manual.

## Recompilação offline {#offline-rebuild}

Use a versão do Node.js definida pelo projeto. Baixe `malindo_dic_2024.tsv`, `wn-data-ind.tab` e `wn-data-zsm.tab` pelos endereços indicados em `scripts/morphology-malindo-sources.json`. Salve os três arquivos na mesma pasta sem alterar os nomes nem o conteúdo. Na raiz do repositório, execute `node scripts/morphology-malindo.mjs /path/to/files --check` com o caminho dessa pasta para verificar os hashes e comparar o resultado byte a byte com a versão do repositório. Omita `--check` para gerar o pacote novamente. A compilação e a análise não precisam de conexão.

Dados anotados para avaliação externa opcional · [UniMorph Indonesian](https://github.com/unimorph/ind) · Clara Vania, Totok Suhardijanto & Zahroh Nuriah. Os dados não entram na compilação nem no dicionário distribuído.
