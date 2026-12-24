---
title: "Sources et couverture des dictionnaires morphologiques"
description: "Vérifiez les données lexicales de 13 langues, dont le japonais et l’arabe standard moderne, les critères de sélection, les limites et les étapes de reconstruction."
---

Lingfern distribue les données compilées des treize langues sous [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Le [texte de la licence](../../../public/ipa/CC-BY-SA-4.0.txt) est disponible hors ligne. Chaque composant cité ci-dessous conserve ses conditions d’origine. Les packs sont distincts du code de l’application et des ressources d’évaluation.

## Wiktionnaire anglophone {#english-wiktionary}

© [contributeurs de Wiktionary en anglais](https://en.wiktionary.org/wiki/Wiktionary:Copyrights), utilisés sous CC BY-SA 4.0. Pour une attribution par entrée, utilisez le mot-clé sur [Wiktionary en anglais](https://en.wiktionary.org/wiki/Special:Search), la section langue, et son onglet **Historique**. L'adresse est `https://en.wiktionary.org/wiki/HEADWORD#LANGUAGE` avec le mot-clé URL-encodé et les espaces remplacés par des underscores. Pour les formes inflexionnées et les orthographies alternées, consultez le lemme lié ainsi que l'entrée correspondant à l'orthographe complète. [Exemple d'entrée](https://en.wiktionary.org/wiki/学校#Japanese) et [historique de modification](https://en.wiktionary.org/w/index.php?title=学校&action=history).

Les fichiers de langue sont des extraits post-traités [kaikki.org](https://kaikki.org/dictionary/) issus du dump de Wiktionary en anglais 2026-10-01, extraits le 2026-10-30 à l'aide de [Wiktextract](https://github.com/tatuylonen/wiktextract/tree/19f9a3006a405fb7bfb40193dca41c7117a009a5) et de [wikitextprocessor](https://github.com/tatuylonen/wikitextprocessor/tree/6f96ddf5f3466707f1869fe6618390fd77dfd109). Merci à Tatu Ylonen et aux contributeurs de l'outil d'extraction. Les URLs sources ci-dessous pourraient pointer vers une version plus récente.

- [tagalog](https://kaikki.org/dictionary/Tagalog/kaikki.org-dictionary-Tagalog.jsonl.gz) · `tl`
- [swahili](https://kaikki.org/dictionary/Swahili/kaikki.org-dictionary-Swahili.jsonl.gz) · `sw`
- [vietnamien](https://kaikki.org/dictionary/Vietnamese/kaikki.org-dictionary-Vietnamese.jsonl.gz) · `vi`
- [thaï](https://kaikki.org/dictionary/Thai/kaikki.org-dictionary-Thai.jsonl.gz) · `th`
- [persan](https://kaikki.org/dictionary/Persian/kaikki.org-dictionary-Persian.jsonl.gz) · `fa`
- [Hindi](https://kaikki.org/dictionary/Hindi/kaikki.org-dictionary-Hindi.jsonl.gz) · `hi`
- [ourdou](https://kaikki.org/dictionary/Urdu/kaikki.org-dictionary-Urdu.jsonl.gz) · `ur`
- [tamoul](https://kaikki.org/dictionary/Tamil/kaikki.org-dictionary-Tamil.jsonl.gz) · `ta`
- [hébreu](https://kaikki.org/dictionary/Hebrew/kaikki.org-dictionary-Hebrew.jsonl.gz) · `he`
- [Coréen](https://kaikki.org/dictionary/Korean/kaikki.org-dictionary-Korean.jsonl.gz) · `ko`
- [Japonais](https://kaikki.org/dictionary/Japanese/kaikki.org-dictionary-Japanese.jsonl.gz) · `ja`
- [chinois](https://kaikki.org/dictionary/Chinese/kaikki.org-dictionary-Chinese.jsonl.gz) · `zh`
- [Arabe](https://kaikki.org/dictionary/Arabic/kaikki.org-dictionary-Arabic.jsonl.gz) · `ar`

Lingfern filtre les entrées par langue, script et classes lexicales utilisables, normalise l'orthographe, sélectionne les inflections et les composés structurés, les affixes et les reduplications, fusionne les enregistrements dupliqués et comprime les données. Le pack chinois inclut également les comptages de positions des caractères et les correspondances des variants. Le pack urdou intègre des orthographies urdou explicites tirées des racines hindi. Le pack arabe utilise des lectures de mots fonctionnels complémentaires. Les index omettent les définitions et les exemples. Les structures et les classements proposés sont produits par Lingfern.

## Japonais {#japanese}

Cette application utilise [JMdict](https://www.edrdg.org/dokuwiki/doku.php?id=wiki_index.php_jmdict-edict_dictionary_project), copyright James William Breen et le groupe de recherche et de développement du dictionnaire électronique, sous [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Voir l'[énoncé de licence EDRDG](https://www.edrdg.org/edrdg/licence.html), la [copie locale au format HTML](../../../public/licenses/multilingual-morphology/EDRDG-licence.txt) et la [documentation du projet en format wiki](../../../public/licenses/multilingual-morphology/JMdict-documentation.txt).

La version anglaise a été convertie au format JSON par [scriptin/jmdict-simplified](https://github.com/scriptin/jmdict-simplified) dans la version [3.6.2+20261215195728](https://github.com/scriptin/jmdict-simplified/releases/download/3.6.2%2B20261215195728/jmdict-eng-3.6.2%2B20261215195728.json.zip). Lingfern sélectionne les formes écrites, les prononciations, les classes de mots, les formes courantes et les classes de verbes et adverbes, puis les combine avec les données du Wiktionnaire japonais. Il ne distribue pas les définitions de JMdict.

## Arabe standard moderne {#modern-standard-arabic}

[Camel Morph MSA v1.0](https://github.com/CAMeL-Lab/camel_morph) © 2024 par [New York University Abu Dhabi](https://nyuad.nyu.edu) est soumis à la licence [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Texte de la licence local](../../../public/licenses/lingfern/CC-BY-4.0.txt).

Christian Khairallah, Salam Khalifa, Reham Marzouk, Mayar Mohamadein Nassar and Nizar Habash (2024). [Camel Morph MSA. A Large-Scale Open-Source Morphological Analyzer for Modern Standard Arabic](https://aclanthology.org/2024.lrec-main.240/). LREC-COLING 2024.

Lingfern sélectionne et comprime les formes racinées, les orthographies des lémas, les racines, les modèles validés, les caractéristiques grammaticales, les enregistrements de clitiques, les tables de compatibilité et les poids lexicaux depuis la [base de données officielle](https://raw.githubusercontent.com/CAMeL-Lab/camel_morph/aaa39653c2a53ebacf087f0b98e7f7cfb55cca81/official_releases/lrec-coling2024_release/databases/camel-morph-msa/camel_morph_msa_v1.0.db). Elle omite les classes de noms propres, les entrées de backoff et les glosses. L'application fournit son propre code de correspondance, de réalisation et de classement. Le paquet de données combiné inclut les lectures supplémentaires attribuées ci-dessus provenant de Wiktionary.

## Reproduire la compilation {#reproduction}

Les noms d'origine des fichiers, les adresses sources et les digests SHA-256 sont présents dans `scripts/morphology-dictionaries-sources.json` dans la distribution source de Lingfern. Conservez les fichiers d'origine en dehors de l'application. Décompressez le fichier JMdict anglais bloqué sous forme de `jmdict-eng.json`. À partir du répertoire du dépôt, Node 24 peut reproduire et vérifier les données compressées en mode hors ligne.

```sh
node scripts/morphology-dictionaries.mjs /path/to/sources --check
```

La compilation de l'application standard et les analyseurs locaux ne font pas de demande aux services sources.
