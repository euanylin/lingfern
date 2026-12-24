---
title: "Textes de lecture et extraits de Wikiquote avec Colab CLI"
description: "Traitez les passages et les citations séparément, limitez l’échantillonnage des données publiques et vérifiez les sources avant d’intégrer les résultats."
---

Suivez les [contraintes du corpus](../../../content/corpus/README.md#review-scope) en matière de confidentialité, d'infrastructure, d'échantillonnage et d'acceptation. Le [contenu communautaire](../../../community-content.md) possède le packaging local. Conservez les manifestes d'acquisition de Wikiquote, les hachages sources et les décisions d'exclusion sous `private/wikiquote/`.

## Définir le périmètre du traitement des données publiques {#prepare-a-scoped-public-workload}

1. Sélectionner les enregistrements de travail à partir de [source records](../../../content/corpus/README.md#recovery-and-provenance) après vérification des droits et des retentions. Conserver PG4710 retenu. Télécharger uniquement les entrées publiques explicitement autorisées.
2. Vérifiez les entrées et sorties du pilote. Wikiquote utilise les scripts bundle et run, les listes d'approbation pour édition et travail, ainsi que des correspondants exacts de texte. Utilisez `reading-expansion-colab.py`, `reading-expansion-additional-colab.py` et `reading-expansion-scope-colab.py` pour de nouvelles lectures non-Wikiquote où les listes d'approbation s'appliquent.
3. Créez le bundle public de Wikiquote et exécutez son parser/local/chemin/manifest de vérification automatique :

```sh
python3 scripts/wikiquote-colab-bundle.py
python3 scripts/wikiquote-colab-run.py --self-test
```

Compare les hachages du bundle et du manifest avec les valeurs de référence du pilote. Garantir que le contrôle local reste séparé des preuves d'exécution dans le cloud.

## Exécuter dans un environnement réservé à cette tâche {#execute-on-a-task-owned-runtime}

Utilisez le CLI Colab configuré et le fichier d'état privé `private/colab-cli/sessions.json`. Vérifiez l'aide du CLI installé et confirmez l'ownership et l'état avant de définir `LINGFERN_COLAB_SESSION` sur l'identifiant de session de la tâche. Gardez les credentials confidentielles et laissez le Drive non monté.

```sh
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" upload -s "$LINGFERN_COLAB_SESSION" private/wikiquote/colab/public-corpus-bundle.zip /content/public-corpus-bundle.zip
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" exec -s "$LINGFERN_COLAB_SESSION" -f scripts/wikiquote-colab-run.py --timeout 1800
```

Exécutez l'intégrité, l'élimination et la préparation du code source, ainsi que les vérifications relatives au matériel religieux, dans l'espace cloud réel. Conservez les frontières d'origine, les racines de travail et de citation, la preuve exacte de licence/édition, et tous les résultats d'admission, de conservation ou d'exclusion des candidats. Analyser les résultats sémantiques et sources séparément ; les candidats structuraux ne sont pas considérés comme des citations.

En cas d'échec de transfert, conservez les parties vérifiées et le reçu de l'essai échoué. Utilisez les aides de transfert limitées pour des entrées et sorties publiques importantes. Gardez les vérifications d'intégrité et de chemin en place, conservez la sortie produite dans le cloud et laissez le traitement actif s'achever avant de modifier l'hardware.

## Récupérer les résultats, les intégrer et libérer l’environnement {#retrieve-integrate-and-release}

Récupérez l'archive, le manifeste par fichier, les hachages de code, les journaux d'exclusion et de provenance, ainsi que les preuves d'exécution, de dispositif et de timing via l'interface en ligne de commande. Vérifiez chaque composante, l'archive reconstruite, chaque membre et tout hachage d'entrée officiel. Confirmez la conservation d'entrée/sortie et conservez les versions échouées et retenu.

Utilisez des sorties vérifiées et autorisées dans le pipeline existant de sujet et de ressource. Vérifiez l'exécution en nuage, puis exécutez les vérifications appropriées de source, de package, de générateur, de scoring, de mode installé/ hors ligne et de récupération. Conservez la limite de Wikiquote au niveau de la session dans la génération ordinaire.

Après avoir récupéré/verifié les sorties requises et que le runtime possédé est en état d'attente, libérez ce runtime uniquement :

```sh
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" stop -s "$LINGFERN_COLAB_SESSION"
```

Enregistrer l'exécution réelle, la récupération et la libération au moment de l'exécution dans un journal privé daté. Appliquer des droits et une acceptation de produit séparés avant toute publication autorisée.
