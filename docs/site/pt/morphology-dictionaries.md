---
title: "Fontes e cobertura dos dicionários morfológicos"
description: "Verifique os dados de 13 idiomas, incluindo japonês e árabe padrão moderno, os critérios de seleção, os limites da análise e a reconstrução dos índices."
---

O Lingfern distribui os dados compilados dos treze idiomas sob [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). O [texto da licença](../../../public/ipa/CC-BY-SA-4.0.txt) está disponível offline. Os créditos abaixo mantêm os termos originais de cada componente. Os pacotes de dados são separados do código e dos materiais de avaliação.

## Wikcionário em inglês {#english-wiktionary}

© [colaboradores do Wiktionary em inglês](https://en.wiktionary.org/wiki/Wiktionary:Copyrights). Dados utilizados sob a licença CC BY-SA 4.0. Para atribuir os créditos de cada verbete, consulte a palavra de entrada no [Wiktionary em inglês](https://en.wiktionary.org/wiki/Special:Search), a seção do idioma correspondente e a aba **View history**. O endereço é `https://en.wiktionary.org/wiki/HEADWORD#LANGUAGE`. Substitua os espaços por sublinhados e codifique a palavra para a URL. Para formas flexionadas e variantes ortográficas, consulte também o lema indicado no link e o verbete da forma completa. [Exemplo de verbete](https://en.wiktionary.org/wiki/学校#Japanese) e [histórico de edições](https://en.wiktionary.org/w/index.php?title=学校&action=history).

Os arquivos por idioma vêm das extrações pós-processadas do [kaikki.org](https://kaikki.org/dictionary/). Os dados do dump do Wiktionary em inglês de 2026-10-01 foram extraídos em 2026-10-30 com [Wiktextract](https://github.com/tatuylonen/wiktextract/tree/19f9a3006a405fb7bfb40193dca41c7117a009a5) e [wikitextprocessor](https://github.com/tatuylonen/wikitextprocessor/tree/6f96ddf5f3466707f1869fe6618390fd77dfd109). Créditos a Tatu Ylonen e aos colaboradores das ferramentas de extração. Os URLs de origem abaixo podem fornecer uma versão mais recente.

- [tagalo](https://kaikki.org/dictionary/Tagalog/kaikki.org-dictionary-Tagalog.jsonl.gz) · `tl`
- [suaíli](https://kaikki.org/dictionary/Swahili/kaikki.org-dictionary-Swahili.jsonl.gz) · `sw`
- [vietnamita](https://kaikki.org/dictionary/Vietnamese/kaikki.org-dictionary-Vietnamese.jsonl.gz) · `vi`
- [tailandês](https://kaikki.org/dictionary/Thai/kaikki.org-dictionary-Thai.jsonl.gz) · `th`
- [persa](https://kaikki.org/dictionary/Persian/kaikki.org-dictionary-Persian.jsonl.gz) · `fa`
- [Hindi](https://kaikki.org/dictionary/Hindi/kaikki.org-dictionary-Hindi.jsonl.gz) · `hi`
- [urdu](https://kaikki.org/dictionary/Urdu/kaikki.org-dictionary-Urdu.jsonl.gz) · `ur`
- [tâmil](https://kaikki.org/dictionary/Tamil/kaikki.org-dictionary-Tamil.jsonl.gz) · `ta`
- [hebraico](https://kaikki.org/dictionary/Hebrew/kaikki.org-dictionary-Hebrew.jsonl.gz) · `he`
- [Coreano](https://kaikki.org/dictionary/Korean/kaikki.org-dictionary-Korean.jsonl.gz) · `ko`
- [Japonês](https://kaikki.org/dictionary/Japanese/kaikki.org-dictionary-Japanese.jsonl.gz) · `ja`
- [chinês](https://kaikki.org/dictionary/Chinese/kaikki.org-dictionary-Chinese.jsonl.gz) · `zh`
- [Árabe](https://kaikki.org/dictionary/Arabic/kaikki.org-dictionary-Arabic.jsonl.gz) · `ar`

O Lingfern filtra as entradas por idioma, sistema de escrita e categoria, normaliza a grafia e seleciona flexões e informações estruturadas sobre composição, afixos e reduplicação. Reúne as entradas duplicadas e compacta os dados. O pacote de chinês inclui frequências por posição e variantes de caracteres. O de urdu inclui as grafias em urdu indicadas em verbetes de hindi. O de árabe traz leituras adicionais de palavras funcionais. Os índices omitem definições e exemplos. O Lingfern propõe e ordena as estruturas.

## Japonês {#japanese}

Este aplicativo utiliza o [JMdict](https://www.edrdg.org/dokuwiki/doku.php?id=wiki_index.php_jmdict-edict_dictionary_project), direitos autorais de James William Breen e do Electronic Dictionary Research and Development Group, sob [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Veja o [termo de licença do EDRDG](https://www.edrdg.org/edrdg/licence.html), a [cópia local no formato HTML](../../../public/licenses/multilingual-morphology/EDRDG-licence.txt) e a [documentação local no formato wiki](../../../public/licenses/multilingual-morphology/JMdict-documentation.txt).

O Lingfern usa os [dados JSON do JMdict em inglês](https://github.com/scriptin/jmdict-simplified/releases/download/3.6.2%2B20261215195728/jmdict-eng-3.6.2%2B20261215195728.json.zip) de [scriptin/jmdict-simplified](https://github.com/scriptin/jmdict-simplified). Combina grafias, leituras, classes de palavras, formas comuns e classes de verbos e adjetivos com os dados de japonês do Wikcionário. As glosas do JMdict ficam de fora.

## Árabe padrão moderno {#modern-standard-arabic}

[Camel Morph MSA](https://github.com/CAMeL-Lab/camel_morph) © 2024 por [New York University Abu Dhabi](https://nyuad.nyu.edu) está licenciado sob [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Texto da licença local](../../../public/licenses/lingfern/CC-BY-4.0.txt).

Christian Khairallah, Salam Khalifa, Reham Marzouk, Mayar Mohamadein Nassar and Nizar Habash (2024). [Camel Morph MSA. A Large-Scale Open-Source Morphological Analyzer for Modern Standard Arabic](https://aclanthology.org/2024.lrec-main.240/). LREC-COLING 2024.

O Lingfern seleciona e compacta radicais, grafias de lemas, raízes, padrões validados, traços gramaticais, clíticos, tabelas de compatibilidade e pesos lexicais da [base de dados oficial](https://raw.githubusercontent.com/CAMeL-Lab/camel_morph/aaa39653c2a53ebacf087f0b98e7f7cfb55cca81/official_releases/lrec-coling2024_release/databases/camel-morph-msa/camel_morph_msa_v1.0.db). Exclui as classes de nomes próprios, as entradas de contingência e as glosas. O aplicativo faz a correspondência, a realização das formas e a classificação. O pacote reúne também as leituras adicionais do Wikcionário citadas acima.

## Reproduzir a compilação {#reproduction}

`scripts/morphology-dictionaries-sources.json` lista os nomes originais dos arquivos, os endereços das fontes e os hashes SHA-256. Guarde os originais fora do aplicativo. Extraia o arquivo indicado do JMdict em inglês com o nome `jmdict-eng.json`. Na raiz do repositório, execute o comando a seguir no ambiente Node.js do projeto para reconstruir e conferir os pacotes offline.

```sh
node scripts/morphology-dictionaries.mjs /path/to/sources --check
```

A compilação normal do aplicativo e os analisadores locais não enviam solicitações aos serviços de origem.
