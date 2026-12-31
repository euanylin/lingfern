---
title: "Morphologie de l’italien, de l’espagnol et du portugais"
description: "Comparez les sources de dérivation et de flexion des trois langues ainsi que le traitement des variantes orthographiques, des formes irrégulières et des clitiques."
---

Lingfern distribue les dictionnaires adaptés dans `content/morphology-{it,es,pt}.json` et les décomptes de caractères dans `content/morphology-profiles.json` sous licence [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). Le [texte intégral de la licence](../../../public/ipa/CC-BY-SA-3.0.txt) est disponible hors ligne. Citez les projets sources, leurs contributeurs et les personnes qui contribuent au Wiktionnaire, à Wikipédia et à Lingfern. Indiquez les modifications et respectez les clauses de partage dans les mêmes conditions applicables aux adaptations de ces données.

## Sources et modifications {#sources-and-changes}

- Khuyagbaatar Batsuren, Gábor Bella et Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). Les fichiers de dérivation et de flexion de l’[italien](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/ita), de l’[espagnol](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/spa) et du [portugais](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/por) fournissent des couples base–dérivé, des catégories, des affixes et des formes fléchies issus du Wiktionnaire. [Licence de la source](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license).
- Contributeurs d’[UniMorph](https://unimorph.github.io/). Lingfern complète les formes verbales manquantes à partir des paradigmes de l’[italien](https://github.com/unimorph/ita/blob/fa2cc6ce173643e748bd8f4162709365bdc98805/README.md), de l’[espagnol](https://github.com/unimorph/spa/blob/b9655efb0e5ce0f99809badaa7f4e93017ab8430/README.md) et du [portugais](https://github.com/unimorph/por/blob/fc2778e08e2da476d9d2f27f15f218b1cbb25ad5/README.md). Chaque version citée précise les mentions d’attribution et les conditions de la licence CC BY-SA 3.0.
- Khuyagbaatar Batsuren et [l’équipe de la tâche partagée SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/). Les données d’entraînement pour l’[italien](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/ita.word.train.tsv) et l’[espagnol](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/spa.word.train.tsv) documentent les mots entiers et les frontières entre morphèmes, notamment pour de possibles composés italiens. [Licence et attribution des sources d’origine](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). Le portugais n’utilise pas de données SIGMORPHON.
- L’algorithme commun de recherche en largeur des nœuds parents est adapté de [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) d’Avinash Bhojanapalli. La mise en œuvre inclut la [notice de licence MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt).

Lingfern normalise les chaînes Unicode, associe les faisceaux de traits, écarte les catégories incompatibles et les paires opaques, ajoute certaines alternances graphiques et formes irrégulières, puis regroupe les transformations réversibles par lemme. Les fréquences quantifiées des trigrammes de caractères issus des dictionnaires guident l’ordre des recherches locales. Le classement reste indicatif. Les lectures déduites ou concurrentes peuvent nécessiter une correction.

Les références grammaticales suivantes servent de base à certaines règles. Aucun tableau ni enregistrement supplémentaire n’est inclus.

- L’accord des participes italiens suit [la description de Treccani](https://www.treccani.it/enciclopedia/participio_%28La-grammatica-italiana%29/). Les formes des auxiliaires et les combinaisons de pronoms s’appuient sur [Zanichelli](https://staticmy.zanichelli.it/catalogo/assets/a03.9788808128300.pdf#page=24), [Collins](https://www.collinsdictionary.com/it/coniugazione/italiano/avere) et [Treccani](https://www.treccani.it/enciclopedia/pronomi-personali_%28La-grammatica-italiana%29/).
- L’accentuation des formes espagnoles à pronoms enclitiques suit [le guide orthographique de la RAE](https://www.rae.es/diccionario-estudiante/docs/ortografia.pdf#page=16).
- Les formes irrégulières du portugais sont vérifiées à l’aide de [l’entrée morrer d’Infopédia](https://www.infopedia.pt/dicionarios/verbos-portugueses/morrer) et des entrées [repor](https://dicionario.priberam.org/conjugar/reposto) et [eleger](https://www.dicionario.priberam.org/conjugar/eleger) de Priberam.
- La graphie et les enclitiques du portugais suivent les explications de Ciberdúvidas sur [la terminaison du passé -ámos](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-norma-e-as-terminacoes--amos-e--amos/27730), [le rattachement des pronoms](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/pronomes-pessoais/6149) et [les formes -lo et -no](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-origem-de--lo-e--no-pronome-pessoal--o/34400).

## Reproduire la compilation {#reproduction}

Utilisez les URL et les valeurs SHA-256 indiquées dans `scripts/morphology-romance-sources.json`. Placez les 12 fichiers requis dans un même répertoire local en conservant les noms du manifeste. Incluez les deux parties des données de flexion de l’espagnol, le fichier portugais `pt.inflectional.v1.tsv` et les fichiers UniMorph sans extension `ita`, `spa` et `por`. Les 4 fichiers de développement et de test sont facultatifs et exclus de la compilation.

À la racine du dépôt, exécutez les commandes suivantes dans l’environnement Node.js du projet. Retirez `--check` de la commande de compilation pour régénérer les index. La vérification utilise en local des données publiques et des cas de régression synthétiques.

```sh
node scripts/morphology-romance.mjs /path/to/files --check
node scripts/morphology-romance-benchmark.mjs --check
node scripts/morphology-romance-benchmark.mjs --evaluation --check
node scripts/morphology-romance-benchmark.mjs --index
node scripts/morphology-romance-benchmark.mjs it /path/to/files/ita.word.test.gold.tsv
node scripts/morphology-romance-benchmark.mjs es /path/to/files/spa.word.test.gold.tsv
```

Les vérifications SIGMORPHON optionnelles mesurent les séquences de feuilles exactes pour l'alphabet en minuscules supporté. Les données sources se chevauchent avec d'autres dictionnaires. Ces comparaisons ne peuvent pas valider l'ordre des nœuds parents, la catégorie ou les caractéristiques grammaticales.
