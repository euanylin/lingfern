---
title: "Sources et couverture des dictionnaires morphologiques"
description: "Vérifiez les données lexicales de 13 langues, dont le japonais et l’arabe standard moderne, les critères de sélection, les limites et les étapes de reconstruction."
---

Lingfern distribue les données compilées des treize langues sous [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Le [texte de la licence](../../../public/ipa/CC-BY-SA-4.0.txt) est disponible hors ligne. Chaque composant cité ci-dessous conserve ses conditions d’origine. Les packs sont distincts du code de l’application et des ressources d’évaluation.

## Wiktionnaire anglophone {#english-wiktionary}

© [contributeurs de Wiktionary en anglais](https://en.wiktionary.org/wiki/Wiktionary:Copyrights). Données utilisées sous licence CC BY-SA 4.0. Pour l’attribution de chaque entrée, consultez le mot-vedette sur [Wiktionary en anglais](https://en.wiktionary.org/wiki/Special:Search), la section de la langue concernée et l’onglet **View history**. L’adresse est `https://en.wiktionary.org/wiki/HEADWORD#LANGUAGE`. Remplacez les espaces par des traits de soulignement et encodez le mot-vedette pour l’URL. Pour les formes fléchies et les variantes orthographiques, consultez aussi le lemme lié et l’entrée de la forme complète. [Exemple d’entrée](https://en.wiktionary.org/wiki/学校#Japanese) et [historique des modifications](https://en.wiktionary.org/w/index.php?title=学校&action=history).

Les fichiers par langue proviennent des extractions traitées par [kaikki.org](https://kaikki.org/dictionary/). Les données du Wiktionnaire anglais du 2026-10-01 ont été extraites le 2026-10-30 avec [Wiktextract](https://github.com/tatuylonen/wiktextract/tree/19f9a3006a405fb7bfb40193dca41c7117a009a5) et [wikitextprocessor](https://github.com/tatuylonen/wikitextprocessor/tree/6f96ddf5f3466707f1869fe6618390fd77dfd109). Merci à Tatu Ylonen et aux contributeurs de ces outils. Les liens ci-dessous peuvent désormais mener à des données plus récentes.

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

Lingfern filtre les entrées par langue, écriture et catégorie, normalise la graphie et retient les flexions et les informations structurées de composition, d’affixation et de réduplication. Il fusionne les doublons et compresse les données. Le paquet chinois contient aussi les fréquences par position et les variantes de caractères. Le paquet ourdou reprend les graphies en ourdou explicites des entrées en hindi. Le paquet arabe ajoute des lectures de mots grammaticaux. Les index omettent définitions et exemples. Lingfern propose les structures et les classe.

## Japonais {#japanese}

Cette application utilise [JMdict](https://www.edrdg.org/dokuwiki/doku.php?id=wiki_index.php_jmdict-edict_dictionary_project), copyright James William Breen et l’Electronic Dictionary Research and Development Group, sous [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Voir l'[énoncé de licence EDRDG](https://www.edrdg.org/edrdg/licence.html), la [copie locale au format HTML](../../../public/licenses/multilingual-morphology/EDRDG-licence.txt) et la [documentation du projet en format wiki](../../../public/licenses/multilingual-morphology/JMdict-documentation.txt).

Lingfern utilise les [données JSON de JMdict en anglais](https://github.com/scriptin/jmdict-simplified/releases/download/3.6.2%2B20261215195728/jmdict-eng-3.6.2%2B20261215195728.json.zip) fournies par [scriptin/jmdict-simplified](https://github.com/scriptin/jmdict-simplified). Il combine les graphies, lectures, catégories, formes fréquentes et classes verbales et adjectivales avec les données japonaises du Wiktionnaire. Les gloses de JMdict sont exclues.

## Arabe standard moderne {#modern-standard-arabic}

[Camel Morph MSA](https://github.com/CAMeL-Lab/camel_morph) © 2024 par [New York University Abu Dhabi](https://nyuad.nyu.edu) est soumis à la licence [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Copie locale de la licence](../../../public/licenses/lingfern/CC-BY-4.0.txt).

Christian Khairallah, Salam Khalifa, Reham Marzouk, Mayar Mohamadein Nassar and Nizar Habash (2024). [Camel Morph MSA. A Large-Scale Open-Source Morphological Analyzer for Modern Standard Arabic](https://aclanthology.org/2024.lrec-main.240/). LREC-COLING 2024.

Lingfern sélectionne et compresse les radicaux, les graphies des lemmes, les racines, les schèmes validés, les traits grammaticaux, les clitiques, les tables de compatibilité et les poids lexicaux de la [base officielle](https://raw.githubusercontent.com/CAMeL-Lab/camel_morph/aaa39653c2a53ebacf087f0b98e7f7cfb55cca81/official_releases/lrec-coling2024_release/databases/camel-morph-msa/camel_morph_msa_v1.0.db). Il écarte les classes de noms propres, les entrées de repli et les gloses. L’application assure la mise en correspondance, la réalisation et le classement. Le paquet contient aussi les lectures du Wiktionnaire citées plus haut.

## Reproduire la compilation {#reproduction}

`scripts/morphology-dictionaries-sources.json` indique les noms de fichiers, les adresses d’origine et les empreintes SHA-256. Conservez les originaux hors de l’application. Extrayez le fichier anglais de JMdict indiqué sous le nom `jmdict-eng.json`. À la racine du dépôt, la commande suivante permet de reconstruire et de vérifier les paquets hors ligne dans l’environnement Node.js du projet.

```sh
node scripts/morphology-dictionaries.mjs /path/to/sources --check
```

La compilation ordinaire de l’application et les analyseurs locaux n’envoient aucune requête aux services d’origine.
