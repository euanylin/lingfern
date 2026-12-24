---
title: "Fontes e cobertura dos dicionários morfológicos"
description: "Verifique os dados de 13 idiomas, incluindo japonês e árabe padrão moderno, os critérios de seleção, os limites da análise e a reconstrução dos índices."
---

O Lingfern distribui os dados compilados dos treze idiomas sob [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). O [texto da licença](../../../public/ipa/CC-BY-SA-4.0.txt) está disponível offline. Os créditos abaixo mantêm os termos originais de cada componente. Os pacotes de dados são separados do código e dos materiais de avaliação.

## Wikcionário em inglês {#english-wiktionary}

© [contribuidores do Wiktionary em Inglês](https://en.wiktionary.org/wiki/Wiktionary:Copyrights), utilizados sob a licença CC BY-SA 4.0. Para atribuição por entrada, use a palavra-chave no [Wiktionary em Inglês](https://en.wiktionary.org/wiki/Special:Search), na seção de idioma e no seu **histórico de edições**. O endereço é `https://en.wiktionary.org/wiki/HEADWORD#LANGUAGE`, com a palavra-chave URL-encoded e espaços substituídos por sublinhados. Para grafias inflexionadas e alternativas, consulte o léxico ligado e a entrada para a grafia completa. [Exemplo de entrada](https://en.wiktionary.org/wiki/学校#Japanese) e [histórico de edição](https://en.wiktionary.org/w/index.php?title=学校&action=history).

Os arquivos de linguagem foram pós-processados com [kaikki.org](https://kaikki.org/dictionary/) extratos do dump da Wiktionary em inglês 2026-10-01, extraídos em 2026-10-30 usando [Wiktextract](https://github.com/tatuylonen/wiktextract/tree/19f9a3006a405fb7bfb40193dca41c7117a009a5) e [wikitextprocessor](https://github.com/tatuylonen/wikitextprocessor/tree/6f96ddf5f3466707f1869fe6618390fd77dfd109). Créditos a Tatu Ylonen e aos contribuidores da ferramenta de extração. As URLs de origem abaixo podem conter uma versão mais recente.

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

Lingfern filtra entradas por idioma, script e classes léxicas utilizáveis, normaliza a ortografia, seleciona inflexões e informações estruturadas sobre compostos, afixos e reduplação, funde registros duplicados e comprime os dados. O pacote chinês inclui também contagens de posições dos caracteres e correspondências de variantes. O pacote urdu incorpora spellings em urdu a partir de headwords em hindi. O pacote árabe utiliza leituras de palavras funcionais complementares. Os índices omitem definições e exemplos. As estruturas e classificações propostas são geradas pelo Lingfern.

## Japonês {#japanese}

Este aplicativo utiliza o [JMdict](https://www.edrdg.org/dokuwiki/doku.php?id=wiki_index.php_jmdict-edict_dictionary_project), direitos autorais de James William Breen e do Grupo de Pesquisa e Desenvolvimento de Dicionários Eletrônicos, sob [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Veja o [termo de licença do EDRDG](https://www.edrdg.org/edrdg/licence.html), a [cópia local no formato HTML](../../../public/licenses/multilingual-morphology/EDRDG-licence.txt) e a [documentação local no formato wiki](../../../public/licenses/multilingual-morphology/JMdict-documentation.txt).

A versão em inglês foi convertida para JSON pelo [scriptin/jmdict-simplified](https://github.com/scriptin/jmdict-simplified) na versão [3.6.2+20261215195728](https://github.com/scriptin/jmdict-simplified/releases/download/3.6.2%2B20261215195728/jmdict-eng-3.6.2%2B20261215195728.json.zip). O Lingfern seleciona formas escritas, leituras, classes de palavras, formas comuns e classes de verbos e adjetivos, em seguida as combina com os dados do Wiktionary em japonês. Não distribui glosses do JMdict.

## Árabe padrão moderno {#modern-standard-arabic}

[Camel Morph MSA v1.0](https://github.com/CAMeL-Lab/camel_morph) © 2024 por [New York University Abu Dhabi](https://nyuad.nyu.edu) está licenciado sob [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Texto da licença local](../../../public/licenses/lingfern/CC-BY-4.0.txt).

Christian Khairallah, Salam Khalifa, Reham Marzouk, Mayar Mohamadein Nassar and Nizar Habash (2024). [Camel Morph MSA. A Large-Scale Open-Source Morphological Analyzer for Modern Standard Arabic](https://aclanthology.org/2024.lrec-main.240/). LREC-COLING 2024.

O Lingfern seleciona e comprime stems, spellings de lémas, raízes, padrões validados, características gramaticais, registros de clíti e tabelas de compatibilidade, além de pesos léxicos a partir do [banco de dados oficial](https://raw.githubusercontent.com/CAMeL-Lab/camel_morph/aaa39653c2a53ebacf087f0b98e7f7cfb55cca81/official_releases/lrec-coling2024_release/databases/camel-morph-msa/camel_morph_msa_v1.0.db). Omite classes de nomes próprios, entradas de backoff e glosses. O aplicativo fornece seu próprio código de correspondência, realização e classificação. O pacote combinado inclui as leituras adicionais do Wiktionary mencionadas acima.

## Reproduzir a compilação {#reproduction}

Os nomes originais dos arquivos, os endereços de origem e os digests SHA-256 estão em `scripts/morphology-dictionaries-sources.json` na distribuição de origem do Lingfern. Mantenha os arquivos originais fora do aplicativo. Descompacte o arquivo JMdict inglês fixado como `jmdict-eng.json`. A partir da raiz do repositório, o Node 24 pode reproduzir e verificar os dados compactados offline.

```sh
node scripts/morphology-dictionaries.mjs /path/to/sources --check
```

A compilação do aplicativo comum e os analisadores locais não fazem requisições aos serviços de origem.
