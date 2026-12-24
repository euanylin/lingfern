---
title: "Objectifs et critères d’évaluation en lecture et en écoute"
description: "Reliez chaque unité aux compétences visées, aux supports admissibles, aux indices attendus et au barème. Découvrez les limites des statistiques de couverture."
---

Lancez `node scripts/teaching-coverage.mjs` pour lister par niveau les 36 groupes d’objectifs de lecture et d’écoute. Dans les [éléments par cellule](../../../docs/teaching-coverage-matrix.json), cherchez le numéro de l’unité suivi de `-R` ou `-L` pour retrouver la source, les conditions de notation et les preuves d’application à une autre œuvre. Les supports et les nombres dépendent des données consignées.

Matériel en anglais conservé tel quel. A1–A2 indique de suivre l'interface en présence d'une traduction, B1–C2 indique l'usage de l'anglais. Les boutons de navigation et de contrôle suivent la langue de l'interface ; les exercices enregistrés sont affichés selon cette règle.

La description de niveau initial doit permettre aux apprenants de comprendre sans recourir à leur langue maternelle. Les tâches avancées doivent distinguer les limites, les attributions, les positions et les divergences non résolues. Lorsqu'il existe plusieurs interprétations rationnelles, il faut préciser les critères de notation ou autoriser une réponse ouverte.

## Des unités pédagogiques aux exercices {#从单元到练习}

Dans [Aujourd’hui](https://lingfern.com/today), configurez la lecture et l'écoute. Les thèmes et les types de questions peuvent être sélectionnés de manière multiple. Lors de la sélection manuelle, si une seule pièce est choisie, suivez l'indication pour sélectionner une autre pièce provenant d'une œuvre différente, ou retournez la sélection à l'automatique. Deux extraits tirés d'une même œuvre ne peuvent pas servir de preuve d'origine différente.

Lors de la vérification des exercices, comparez d'abord les objectifs de l'unité et les critères d'évaluation, puis distinguez [exercices et tests](../../../docs/README.zh-CN.md#readme-practice). Les exercices offrent des indices ; après soumission, il est possible de demander un corrigé par IA. Pendant les tests, aucun indice ni aide de l'IA n'est fourni. Le nombre d'unités couvertes reflète les tâches et combinaisons de matériel validés, et ne permet pas de déduire le niveau ou les progrès d'apprentissage du learner.

## Supports et portée des données {#材料与证据边界}

Le cours est accessible aux apprenants âgés de 16 ans et plus, gratuit et sans impact de dons sur l'utilisation. Les apprenants peuvent choisir un niveau de difficulté en fonction de leur objectif. Les enregistrements des activités ne se dégradent pas, il n'y a pas de nécessité de parcourir continuellement, de classement ou de débloquage de niveaux. La capacité de l'apprenant à conserver ses réponses, à réessayer en mode hors ligne ou à quitter l'application est prioritaire par rapport aux effets visuels ou aux éléments décoratifs.

La base de sources est limitée et présente des surcharges entre cibles. Différents fragments, compétences et fenêtres peuvent provenir du même œuvre originale. Lors de l'application dans de nouveaux contextes, les identifiants d'œuvre originale et les enregistrements de contact multi-cibles sont consultés. En cas de manque de matériau, la génération est interrompue et la freeze de source ainsi que les restrictions sur les droits sont conservées. Le logiciel décrit respectivement la portée des vérifications concernant la reproduction, la décodage complet et la cohérence du système de reconnaissance vocale.

## Critères de sélection des supports longs {#长材料准入边界}

Le tableau suivant peut servir de référence pour le choix des matériels. La longueur ne permet pas de déterminer seul le niveau de difficulté et n'est pas prise en compte dans l'évaluation. Les textes courts peuvent être utilisés pour travailler des objectifs avancés, mais la compétence intertextuelle nécessite des preuves correspondantes.

| Objectif | Nombre de mots lus | secondes d'écoute |
| --- | --- | --- |
| A1 | 10–80 | 5–35 |
| A2 | 50–180 | 20–75 |
| B1 | 150–400 | 45–150 |
| B2 | 300–750 | 90–240 |
| C1 | 500–1,200 | 120–360 |
| C2 | 700–1,800 ou plusieurs articles | 180–480 ou plusieurs parties |

[Liste d'entrée pour l'écoute longue](../../../content/corpus/long-listening-admission.json) enregistre les conditions d'application par fragment. Différentes versions d'un même texte, même source, comptent comme une seule source. Chaque fragment publié doit conserver l'attribution, les notes de modification, les conditions de partage identiques et les restrictions géographiques.

[Test d'entrée pour l'écoute longue](../../../tests/spokenLongAdmission.test.ts) couvre l'original, l'enregistrement et le match de fragments. L'accès à un texte long ne peut pas remplacer la preuve spécifique à chaque type de question.

## Vérification locale {#本地核验}

Installez les dépendances en suivant les instructions figurant dans [Instructions de développement](../../../docs/development.md). Exécutez le script dans le répertoire racine du projet. Utilisez les matériaux et les fichiers de ressources fournis par le dépôt, et enregistrez les informations relatives à l’origine de ces fichiers ainsi que les valeurs de hachage correspondant aux entrées fournies par le générateur. Le script créera un fichier nommé `private/corpus`, en conservant les rapports existants. Lors de l’exécution répétée, utilisez un nom de fichier nouveau. Les noms doivent être composés de lettres minuscules, de chiffres et de tirets.

| Portée de la vérification | Commandes |
| --- | --- |
| Échantillonnage par niveau et compétence, vérification de la longueur des matériels, de la durée, du type de question et du score | `node scripts/check-starting-points.mjs` |
| Vérifier si l'installation de tous les paquets de ressources permet de pratiquer un autre appareil avec le même objectif | `node scripts/check-starting-points.mjs --installed --output=private/corpus/starting-point-installed.json` |
| Statistiques du taux de couverture selon les conditions de suivi des apprentissages | `node scripts/check-starting-points.mjs --coverage --coverage-output=private/corpus/teaching-sample.json` |

Le rapport de sampling est par défaut `private/corpus/starting-point-verification.json`, il peut être enregistré sous un autre nom avec `--output=private/corpus/starting-point-<name>.json`. Le calcul des statistiques est exécuté de manière indépendante et nécessite `--coverage-output` pour spécifier le nouveau fichier.

Lorsqu'aucun thème, intérêt ou objectif de révision n'est spécifié, B1–C2 recherche et utilise des enregistrements locaux en priorité pour l'écoute, en s'appuyant sur deux œuvres inconnues. La lecture est regroupée par thème correspondant à l'hash de la source, et les matériels non marqués sont regroupés par série de source. L'écoute recherche le thème dans le dossier correspondant à l'hash de l'installation, tandis que les packages en dehors du dossier participent à l'extraction. Des matériaux insuffisants peuvent être utilisés, à condition que des fragments inconnus de œuvres familières soient intégrés.

Lors de l'extration du premier texte, les thèmes « voyage », « quotidien », « langage », « alimentation », « environnement » et « sport » bénéficient chacun d'une opportunité supplémentaire lorsqu'ils sont mélangés avec d'autres catégories. Quand le nombre d'éléments d'autres catégories atteint le double du nombre de catégories disponibles parmi ces six thèmes, chacun en bénéficie encore une fois. Le deuxième texte est sélectionné parmi d'autres œuvres supportant l'objectif d'entraînement identique, sans pondération par thème. Téléchargement automatique déclenché uniquement lorsque la quantité de matériau local est insuffisante, et les thèmes sont équitablement probables lorsqu'aucun préférence d'intérêt n'est exprimée. Les étiquettes de source sont utilisées uniquement pour le tirage au sort et ne permettent pas de déterminer le thème réel de chaque texte sélectionné.

Lorsque l'œuvre originale appropriée manque pour les exercices d'écoute automatique ou de lecture thématique, certains types d'exercices peuvent être réduits à des exercices à compléter en deux parties. Pour les lectures courtes, les exercices de tableau et de correspondance sont conservés par priorité, tant que les points de réponse restent dans les limites définies par le matériel et l'ensemble de l'exercice. Après installation des matériels complémentaires, les exercices restaurés ne peuvent être comptabilisés dans l'application transversale que si les deux œuvres originales, les types d'exercices, l'association au enregistrement audio et le résultat généré pour le type d'exercice ont été vérifiés. Ne pas passer automatiquement en type de réponse à remplir lors de la spécification du type de question.

## Limites des conclusions {#证据与结论限制}

Compter, localiser les candidats et mettre en cache les alignements ASR ne peuvent pas remplacer une transcription précise du texte source, l'évaluation technique, les évaluations pédagogiques ou l'analyse de récupération en mode hors ligne.

Les preuves de tâches réglementaires sont validées uniquement pour les performances des objectifs pédagogiques dans des conditions de colonnes. L'estimation de la compétence CEFR, les notes d'examen, θ, l'erreur standard et l'efficacité d'apprentissage nécessitent des preuves d'évaluation indépendantes. L'inférence de la compétence requiert également des preuves de calibration de la banque de questions, de données de réponses représentatives, de comparaisons algorithmiques et de validité d'interprétation. Consultez les [niveaux](https://www.coe.int/en/web/common-european-framework-reference-languages/level-descriptions), les [descripteurs](https://www.coe.int/en/web/common-european-framework-reference-languages/cefr-descriptors) et les [éléments de mise en relation des examens](https://www.coe.int/en/web/common-european-framework-reference-languages/relating-examinations-to-the-cefr) du Conseil de l’Europe. Le périmètre et les conditions de validation du produit figurent dans les [limites de la validation avant publication](../../../docs/release-runbook.md#acceptance-boundaries).
