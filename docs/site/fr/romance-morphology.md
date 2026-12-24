---
title: "Morphologie de l’italien, de l’espagnol et du portugais"
description: "Comparez les sources de dérivation et de flexion des trois langues ainsi que le traitement des variantes orthographiques, des formes irrégulières et des clitiques."
---

Lingfern distribue les dictionnaires adaptés `content/morphology-{it,es,pt}.json` et les compteurs de caractères `content/morphology-profiles.json` sous [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). La [licence complète](../../../public/ipa/CC-BY-SA-3.0.txt) est disponible en mode hors ligne. Citer les projets de source, leurs contributeurs, les contributeurs de Wiktionary et de Wikipedia ainsi que ceux de Lingfern, identifier les modifications et conserver les termes de partage obligatoire applicables aux données adaptées.

## Sources et modifications {#sources-and-changes}

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). Les fichiers de dérivation et de conjugaison pour [Italien](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/ita), [Espagnol](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/spa) et [Portugais](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/por) fournissent des paires de parents, des catégories, des affixes et des formes conjuguées issues de Wiktionary. [Licence de la source](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license).
- [UniMorph](https://unimorph.github.io/) contributeurs. Lingfern remplit les cellules manquantes des verbes dans les paradigmes pour [Italien](https://github.com/unimorph/ita/blob/fa2cc6ce173643e748bd8f4162709365bdc98805/README.md), [Espagnol](https://github.com/unimorph/spa/blob/b9655efb0e5ce0f99809badaa7f4e93017ab8430/README.md) et [Portugais](https://github.com/unimorph/por/blob/fc2778e08e2da476d9d2f27f15f218b1cbb25ad5/README.md). Chaque version publiée indique son attribution et les termes CC BY-SA 3.0.
- Khuyagbaatar Batsuren · [défi SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/). Les splits de mots [Italien](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/ita.word.train.tsv) et [Espagnol](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/spa.word.train.tsv) fournissent des preuves de mots complets et de frontières, y compris des candidats de composés italiens. [Licence de la source et attribution des composantes](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). Le portugais n'utilise pas de split SIGMORPHON.
- La recherche de parent en largeur partagée adapte [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) par Avinash Bhojanapalli. Son [avis MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt) accompagne l'implémentation.

Lingfern normalise les caractères Unicode, mappe des ensembles de caractéristiques, filtre les catégories en conflit et les paires opaques, ajoute des alternances orthographiques et des formes irrégulières sélectionnées, et compile des réécritures inversibles regroupées par lemme. Il extrait des compteurs de trigrammes de caractères quantisés à partir de ces dictionnaires pour ordonner des recherches locales. Des lectures inférées ou concurrentes peuvent nécessiter une correction. L'ordre de lecture est un heuristique.

Les références grammaticales suivantes font appel à des règles individuelles. Aucune table ou enregistrement supplémentaire n'est fournie.

- Les participes italiens suivent la description de l'entente du [Treccani](https://www.treccani.it/enciclopedia/participio_%28La-grammatica-italiana%29/). Les formes auxiliaires et les pronoms combinés suivent [Zanichelli](https://staticmy.zanichelli.it/catalogo/assets/a03.9788808128300.pdf#page=24), [Collins](https://www.collinsdictionary.com/it/coniugazione/italiano/avere) et [Treccani](https://www.treccani.it/enciclopedia/pronomi-personali_%28La-grammatica-italiana%29/).
- L’accentuation des enclitiques espagnols suit le [guide orthographique de la RAE](https://www.rae.es/diccionario-estudiante/docs/ortografia.pdf#page=16).
- Les formes irrégulières en portugais ont été vérifiées contre [Infopédia pour morrer](https://www.infopedia.pt/dicionarios/verbos-portugueses/morrer) et Priberam pour [repor](https://dicionario.priberam.org/conjugar/reposto) et [eleger](https://www.dicionario.priberam.org/conjugar/eleger).
- L'orthographe portugaise et les enclitiques sont basés sur les discussions de Ciberdúvidas sur [l'ending passé -ámos](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-norma-e-as-terminacoes--amos-e--amos/27730), [l'attachement des pronoms](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/pronomes-pessoais/6149) et [les formes -lo et -no](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-origem-de--lo-e--no-pronome-pessoal--o/34400).

## Reproduire la compilation {#reproduction}

Utilisez les URLs marquées et les valeurs SHA-256 de `scripts/morphology-romance-sources.json`. Placer les douze entrées de construction sous leurs noms de manifeste dans un seul répertoire local. Inclure les parties d'inflection en espagnol, le fichier portugais nommé `pt.inflectional.v1.tsv` et les fichiers UniMorph sans extension `ita`, `spa` et `por`. Les quatre fichiers de développement et de test sont optionnels et ne sont pas inclus dans la compilation.

À partir du répertoire racine avec Node 24,, exécutez les commandes suivantes. Omettez `--check` dans la commande du compilateur pour régénérer les indices. La validation lit les données publiques et les cas de régression synthétiques localement.

```sh
node scripts/morphology-romance.mjs /path/to/files --check
node scripts/morphology-romance-benchmark.mjs --check
node scripts/morphology-romance-benchmark.mjs --evaluation --check
node scripts/morphology-romance-benchmark.mjs --index
node scripts/morphology-romance-benchmark.mjs it /path/to/files/ita.word.test.gold.tsv
node scripts/morphology-romance-benchmark.mjs es /path/to/files/spa.word.test.gold.tsv
```

Les vérifications SIGMORPHON optionnelles mesurent les séquences de feuilles exactes pour l'alphabet en minuscules supporté. Les données sources se chevauchent avec d'autres dictionnaires. Ces comparaisons ne peuvent pas valider l'ordre des nœuds parents, la catégorie ou les caractéristiques grammaticales.
