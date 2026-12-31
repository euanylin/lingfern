---
title: "Objectifs et critères d’évaluation en lecture et en écoute"
description: "Reliez chaque unité aux compétences visées, aux supports admissibles, aux indices attendus et au barème. Découvrez les limites des statistiques de couverture."
---

Lancez `node scripts/teaching-coverage.mjs` pour lister par niveau les 36 groupes d’objectifs de lecture et d’écoute. Dans les [éléments par cellule](../../../docs/teaching-coverage-matrix.json), cherchez le numéro de l’unité suivi de `-R` ou `-L` pour retrouver la source, les conditions de notation et les preuves d’application à une autre œuvre. Les supports et les nombres dépendent des données consignées.

Les supports restent en anglais. Aux niveaux A1–A2, les consignes suivent la langue de l’interface si une traduction existe. Aux niveaux B1–C2, elles sont en anglais. Les boutons de navigation et d’action suivent la langue de l’interface. Ces règles s’appliquent aussi aux exercices enregistrés.

Les consignes pour débutants doivent être compréhensibles sans avoir recours à la langue maternelle. Les tâches avancées demandent de distinguer les réserves qui nuancent les affirmations, les auteurs de ces affirmations, leurs positions et les désaccords non résolus. Lorsqu'il existe plusieurs interprétations rationnelles, il faut préciser les critères de notation ou autoriser une réponse ouverte.

## Des unités pédagogiques aux exercices {#从单元到练习}

Dans [Aujourd’hui](https://lingfern.com/today), configurez séparément la lecture et l’écoute. Vous pouvez choisir plusieurs thèmes et types de questions. Si vous ne sélectionnez manuellement qu’un extrait, suivez l’invite pour en choisir un autre tiré d’une œuvre différente ou revenez à la sélection automatique. Deux extraits d’une même œuvre ne prouvent pas le transfert à une autre œuvre.

Comparez d’abord les questions aux objectifs et aux critères d’évaluation de l’unité, puis distinguez [entraînement et test](../../../docs/README.zh-CN.md#readme-practice). En entraînement, vous disposez d’indices et pouvez demander une correction par IA après l’envoi de vos réponses. Pendant un test, ni les indices ni l’aide de l’IA ne sont disponibles. Les chiffres de couverture indiquent les combinaisons de tâches et de supports vérifiées. Ils ne permettent pas de déduire le niveau de l’apprenant ni ses acquis.

## Supports et portée des données {#材料与证据边界}

Le cours gratuit s’adresse aux personnes de 16 ans et plus. Les dons ne changent rien à l’accès. Chacun peut choisir la difficulté selon son objectif. Le poids des activités enregistrées ne diminue pas avec le temps. Il n’y a ni série de jours consécutifs imposée, ni classement, ni niveaux à débloquer. La possibilité de conserver ses réponses, de réessayer hors ligne et de quitter l’activité prime sur les animations et les éléments décoratifs.

Le nombre de sources est limité et plusieurs objectifs peuvent s’appuyer sur une même œuvre, même si les extraits, les compétences ou les fenêtres diffèrent. Pour vérifier l’application dans un nouveau contexte, utilisez l’identifiant de l’œuvre et l’historique des rencontres avec celle-ci pour tous les objectifs. Si les supports manquent, arrêtez la génération et maintenez les blocages des sources et les restrictions de droits. La lecture par logiciel, le décodage complet et la concordance avec la reconnaissance automatique de la parole (ASR) font l’objet de contrôles distincts.

## Critères de sélection des supports longs {#长材料准入边界}

Ce tableau guide le choix des supports. La longueur seule ne détermine pas la difficulté et n’intervient pas dans la notation. On peut travailler des objectifs avancés avec des textes courts. La capacité à mettre plusieurs textes en relation doit être étayée par des éléments spécifiques.

| Niveau visé | Longueur du texte en mots | Durée de l’enregistrement en secondes |
| --- | --- | --- |
| A1 | 10–80 | 5–35 |
| A2 | 50–180 | 20–75 |
| B1 | 150–400 | 45–150 |
| B2 | 300–750 | 90–240 |
| C1 | 500–1 200 | 120–360 |
| C2 | 700–1 800 ou plusieurs textes | 180–480 ou plusieurs parties |

La [liste d’admission des enregistrements longs](../../../content/corpus/long-listening-admission.json) indique les conditions applicables à chaque extrait. Plusieurs découpages d’une même œuvre ne comptent que pour une source. Chaque extrait publié doit conserver les mentions d’attribution, les indications de modification, les conditions de partage à l’identique applicables et les restrictions territoriales.

Les [tests d’admission des enregistrements longs](../../../tests/spokenLongAdmission.test.ts) vérifient la correspondance entre l’œuvre, l’enregistrement et l’extrait. L’admission d’un texte long ne suffit pas à valider un type de question donné.

## Vérification locale {#本地核验}

Installez les dépendances selon les [instructions de développement](../../../docs/development.md) et lancez les commandes à la racine du projet. Le contrôle utilise les supports et packs du dépôt. Le rapport consigne les empreintes des sources et des entrées du générateur. Le script crée le répertoire `private/corpus` et préserve les rapports existants. À chaque nouvelle exécution, choisissez un nom de fichier inédit composé de lettres latines minuscules, de chiffres et de traits d’union.

| Portée de la vérification | Commandes |
| --- | --- |
| Échantillonnage par niveau et compétence, vérification de la longueur des matériels, de la durée, du type de question et du score | `node scripts/check-starting-points.mjs` |
| Vérifier aussi si, après installation de tous les packs, on peut travailler le même objectif sur une autre œuvre | `node scripts/check-starting-points.mjs --installed --output=private/corpus/starting-point-installed.json` |
| Calcul de la couverture selon les différents historiques d’apprentissage | `node scripts/check-starting-points.mjs --coverage --coverage-output=private/corpus/teaching-sample.json` |

Le rapport d’échantillonnage est enregistré par défaut dans `private/corpus/starting-point-verification.json`. Utilisez `--output=private/corpus/starting-point-<name>.json` pour indiquer un autre nom de fichier. Lancez le calcul de la couverture séparément et spécifiez un nouveau fichier avec `--coverage-output`.

Dans le rapport de couverture, `rows` résume les résultats dans les conditions habituelles et `verifiedPairs` ne présente que les paires d’exercices créées à partir de deux œuvres différentes pour le même objectif et dont la notation a été vérifiée.

Sans thème, centre d’intérêt ou objectif de révision précisé, les exercices de lecture B1–C2 et les exercices d’écoute utilisant des packs d’enregistrements locaux privilégient deux œuvres qui ne figurent pas encore dans l’historique de l’apprenant. En lecture, l’empreinte de la source détermine le thème de regroupement. Les supports sans étiquette sont regroupés par série de sources. En écoute, l’empreinte du pack installé permet de retrouver son thème dans le catalogue. Les packs hors catalogue participent séparément au tirage. Si le choix est trop restreint, il reste possible d’utiliser des extraits encore non étudiés d’œuvres déjà rencontrées.

Au premier tirage, les voyages, la vie quotidienne, les langues, l’alimentation, l’environnement et le sport forment un groupe de six thèmes. Si d’autres catégories sont aussi disponibles, chaque thème disponible de ce groupe obtient une chance de plus. Si les autres catégories sont au moins deux fois aussi nombreuses que les thèmes disponibles de ce groupe, chacun de ces thèmes obtient encore une chance. Le second extrait vient d’une autre œuvre permettant de travailler le même objectif, sans pondération par thème. Le téléchargement automatique ne se déclenche qu’en cas de manque de supports locaux. Pour ce téléchargement, sans préférence d’intérêt, chaque thème admissible a la même probabilité. Les étiquettes de source servent au tirage et ne déterminent pas le thème réel de chaque extrait.

Faute de seconde œuvre adaptée, certains types de questions peuvent céder la place à une paire d’exercices à trous en écoute automatique ou en lecture automatique par thème. En lecture courte, la priorité va aux tableaux et aux exercices d’association complets, en respectant les plafonds de champs de réponse par texte et pour l’ensemble des exercices. Après installation de supports complémentaires, un exercice rétabli ne compte comme application entre packs qu’après vérification des deux œuvres, du type de question, de la provenance des enregistrements et du résultat généré pour le type demandé. Si l’utilisateur précise un type de question, aucun remplacement automatique par un exercice à trous n’a lieu.

## Limites des conclusions {#证据与结论限制}

Les décomptes, le repérage des extraits candidats et les alignements ASR en cache ne remplacent pas la vérification du texte source ou de la transcription exacte, de la qualité technique, du barème pédagogique et, le cas échéant, de la récupération hors ligne.

Les résultats des tâches fondées sur des règles renseignent uniquement sur les objectifs pédagogiques dans les conditions du tableau. L’estimation du niveau CEFR, les notes d’examen, θ, l’erreur standard et les effets de l’apprentissage nécessitent des mesures indépendantes. Pour en déduire un niveau de compétence, il faut aussi une banque d’items étalonnée, des réponses représentatives, une comparaison des algorithmes et des preuves de la validité de l’interprétation. Consultez les [niveaux](https://www.coe.int/en/web/common-european-framework-reference-languages/level-descriptions), les [descripteurs](https://www.coe.int/en/web/common-european-framework-reference-languages/cefr-descriptors) et les [éléments de mise en relation des examens](https://www.coe.int/en/web/common-european-framework-reference-languages/relating-examinations-to-the-cefr) du Conseil de l’Europe. Le périmètre et les conditions de validation du produit figurent dans les [limites de la validation avant publication](../../../docs/release-runbook.md#acceptance-boundaries).
