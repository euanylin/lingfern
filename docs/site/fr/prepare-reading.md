---
title: "Textes de lecture et extraits de Wikiquote avec Colab CLI"
description: "Traitez les passages et les citations séparément, limitez l’échantillonnage des données publiques et vérifiez les sources avant d’intégrer les résultats."
---

Suivez les [contraintes du corpus](../../../content/corpus/README.md#review-scope) en matière de confidentialité, de matériel, d’échantillonnage et de validation. Pour la création des paquets locaux, consultez le [guide des contenus communautaires](../../../community-content.md). Conservez les manifestes d’acquisition de Wikiquote, les empreintes des sources et les décisions d’exclusion dans `private/wikiquote/`.

## Définir le périmètre du traitement des données publiques {#prepare-a-scoped-public-workload}

1. Vérifiez les droits et les restrictions avant de choisir les tâches dans les [fiches des sources](../../../content/corpus/README.md#recovery-and-provenance). Maintenez le blocage de PG4710. Ne transférez que les données publiques figurant explicitement dans la liste des sources autorisées.
2. Vérifiez les entrées et sorties du script de pilotage. Pour Wikiquote, utilisez les scripts de création du paquet et d’exécution ci-dessous, les listes des éditions et œuvres autorisées et la recherche de correspondances textuelles exactes.
3. La première commande vérifie le ZIP de Wikiquote. S’il manque, ajoutez `--inputs private/wikiquote/colab/inputs` à la commande. Dans ce répertoire distinct, restaurez à partir de copies vérifiées le fichier `content/corpus/gutenberg.json` figé pour les 35 livres, `content/corpus/raw/` et les données de `private/wikiquote/` (`inventory.py`, `disambiguation-pageids.json`, `expansion/`). Laissez le corpus de travail intact. En local, `--self-test` utilise des ZIP synthétiques pour vérifier les chemins, le manifeste, l’intégrité des fichiers et la protection contre l’écrasement des résultats. Le test de l’analyseur de citations s’exécute dans le cloud.

```sh
python3 -E scripts/wikiquote-colab-bundle.py
python3 -E scripts/wikiquote-colab-run.py --self-test
```

Comparez les empreintes du paquet et du manifeste aux valeurs fixées dans le script de pilotage. Distinguez le contrôle local des preuves d’exécution dans le cloud.

Pour les lectures hors Wikiquote, les trois scripts nécessitent les fichiers source, les licences et les registres archivés. Copiez `reading-expansion-colab.py` sans le modifier dans `/content/reading-expansion-colab-scope-reviewed.py` avant de lancer `reading-expansion-additional-colab.py` ou `reading-expansion-scope-colab.py`. Le contrôle du périmètre accepte uniquement les 2 424 paragraphes prévus et les métadonnées du registre correspondant. Vérifiez séparément les sources et les droits d’utilisation de tout nouveau contenu.

## Exécuter dans un environnement réservé à cette tâche {#execute-on-a-task-owned-runtime}

Utilisez la CLI Colab configurée et le fichier d’état privé `private/colab-cli/sessions.json`. Consultez l’aide de la CLI installée, vérifiez que la session appartient à cette tâche et contrôlez son état avant d’affecter son identifiant à `LINGFERN_COLAB_SESSION`. Gardez les identifiants de connexion confidentiels et ne montez pas Drive.

```sh
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" upload -s "$LINGFERN_COLAB_SESSION" private/wikiquote/colab/public-corpus-bundle.zip /content/public-corpus-bundle.zip
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" exec -s "$LINGFERN_COLAB_SESSION" -f scripts/wikiquote-colab-run.py --timeout 1800
```

Dans l’environnement cloud réel, effectuez tous les contrôles d’intégrité des sources, les exclusions, la préparation et, si nécessaire, le filtrage des contenus religieux. Conservez les limites d’origine, les identifiants racines des citations et des œuvres, les justificatifs précis de la licence et de l’édition et le statut de chaque candidat (admis, en attente ou exclu). Vérifiez séparément le sens et la provenance. Le seul contrôle de la structure ne vaut pas acceptation d’une citation.

En cas d’échec du transfert, conservez les parties vérifiées et le relevé de la tentative infructueuse. Utilisez les outils de transfert par blocs de taille limitée pour les gros volumes de données publiques en entrée et en sortie. Maintenez les contrôles d’intégrité et de chemin, conservez les résultats produits dans le cloud et attendez la fin des traitements en cours avant de changer de matériel.

## Récupérer les résultats, les intégrer et libérer l’environnement {#retrieve-integrate-and-release}

Récupérez en ligne de commande l’archive, le manifeste détaillé par fichier, les empreintes du code, les journaux d’exclusion et de provenance ainsi que les relevés d’exécution, de matériel et de durée. Vérifiez chaque partie, l’archive reconstituée, chacun de ses fichiers et toutes les sommes de contrôle officielles des entrées. Assurez-vous que chaque entrée a un résultat documenté. Conservez les originaux dont le traitement a échoué ou dont l’utilisation reste en attente.

Intégrez uniquement les résultats vérifiés et assortis de droits d’utilisation établis au processus existant de création des thèmes et ressources. Vérifiez l’exécution dans le cloud, puis contrôlez les sources, les paquets, le générateur, la notation, le fonctionnement après installation et hors ligne, et la récupération selon les besoins. Conservez le plafond de citations Wikiquote par session lors de la génération ordinaire.

Une fois les résultats requis récupérés et vérifiés, libérez uniquement l’environnement réservé à cette tâche, à condition qu’il soit inactif.

```sh
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" stop -s "$LINGFERN_COLAB_SESSION"
```

Consignez l’exécution réelle, la récupération des résultats et la libération de l’environnement dans le journal privé daté. Avant toute publication autorisée, validez séparément les droits et l’acceptation du contenu dans le produit.
