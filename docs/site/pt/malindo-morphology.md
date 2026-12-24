---
title: "Dicionários morfológicos de malaio e indonésio"
description: "Consulte a integração do MALINDO Morph com o Wordnet Bahasa e as limitações na análise de afixos, reduplicações e formas ambíguas."
---

Os contribuidores do Lingfern adaptaram o dicionário compartilhado em `content/morphology-malindo.json` a partir das fontes abaixo. Os dados adaptados estão disponíveis em [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) com os [termos completos](../../../public/licenses/lingfern/CC-BY-4.0.txt) e a notificação de direitos autorais e permissão do Wordnet Bahasa. Preserve estas credenciais, identifique as modificações e inclua as notificações aplicáveis ao redistribuir.

## Fontes e alterações {#sources-and-changes}

- [MALINDO Morph · 2024](https://github.com/matbahasa/MALINDO_Morph/tree/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3), Hiroki Nomoto, Hannah Choi, David Moeljadi & Francis Bond. [Documentação e declaração de licença · CC BY 4.0](https://github.com/matbahasa/MALINDO_Morph/blob/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3/readme.md). Nomoto et al. (2018), *MALINDO Morph*. Nomoto (2020), [Towards genuine stemming and lemmatization in Malay/Indonesian](https://www.anlp.jp/proceedings/annual_meeting/2020/pdf_dir/F4-3.pdf).
- [Wordnet Bahasa](https://github.com/omwn/omw-data/tree/406bf83b3c507a3d1f26e88252d5d66893fd36bf/wns/msa) é um projeto do Open Multilingual Wordnet. Os direitos autorais pertencem a 2011–2015 Francis Bond e seus colaboradores. A [notificação original do MIT](../../../public/licenses/malindo-morphology/Wordnet-Bahasa-MIT.txt) lista todos os detentores dos direitos autorais. Os campos de definição para a língua indonésia e o malaio padrão fornecem informações separadas sobre a pertença à língua e as partes do discurso. As definições não são incluídas nesse texto.
- Lingfern seleciona linhas verificadas MALINDO (`cc` e `ec`) do Kamus, Leipzig, Frogstory-David e Melayu-Standard-Lisan. Faz filtragem de ortografia e análises não suportadas, verifica formas e famílias nos dois léxicos, aplica regras de ortografia e categoria, verifica cada caminho reconstruindo sua superfície, combina caminhos idênticos e comprime o resultado. IDs de origem identificam a evidência para cada caminho. Um ID pode referir-se à forma ativa ou ao hospedeiro subjacente de uma forma gerada.
- Um stem transitivo pode licenciar uma forma bruta e uma passiva. Alguns terminações produtivas são mantidos com confiança reduzida entre as duas línguas. Repetições regulares de nomes conhecidos e pronomes ou partículas anexados são verificadas contra um hospedeiro licenciado no momento da consulta. O Lingfern fornece as árvores resultantes, a ordem, as mudanças de ortografia, as preferências linguísticas e as interpretações. Espelhos ortográficos, formas lexificadas, linguagem coloquial, dicionários incompletos e anexação incerta podem exigir uma escolha manual.

## Recompilação offline {#offline-rebuild}

Use a versão do Node.js definida pelo projeto. Baixe `malindo_dic_2024.tsv`, `wn-data-ind.tab` e `wn-data-zsm.tab` pelos endereços indicados em `scripts/morphology-malindo-sources.json`. Salve os três arquivos na mesma pasta sem alterar os nomes nem o conteúdo. Na raiz do repositório, execute `node scripts/morphology-malindo.mjs /path/to/files --check` com o caminho dessa pasta para verificar os hashes e comparar o resultado byte a byte com a versão do repositório. Omita `--check` para gerar o pacote novamente. A compilação e a análise não precisam de conexão.

Dados anotados para avaliação externa opcional · [UniMorph Indonesian](https://github.com/unimorph/ind) · Clara Vania, Totok Suhardijanto & Zahroh Nuriah. Os dados não entram na compilação nem no dicionário distribuído.
