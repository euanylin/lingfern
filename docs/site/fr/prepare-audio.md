---
title: "Préparation de supports d’écoute en anglais dans Colab"
description: "Choisissez le traitement adapté à la source, préparez les enregistrements dans une session dédiée et vérifiez les conditions d’utilisation de corpus comme FLEURS."
---

Utilisez le CLI Colab configuré et un runtime propriétaire de tâche autorisé. Respectez les [contraintes du corpus](../../../content/corpus/README.md#review-scope) pour les entrées publiques, la confidentialité, l'infrastructure et l'acceptation. Le [contenu communautaire](../../../community-content.md) gère l'emballage local. Vérifiez les hachages du manifeste et du code lors de l'interprétation des enregistrements de préparation.

## Choisir le traitement adapté à chaque source {#choose-a-source-specific-pipeline}

Lisez les manifestes d'entrée et les fichiers sources. Réutilisez les acquisitions correspondant aux octets et au portée nécessaires.

| Portée | Stages existants, dans l'ordre de dépendance |
|---|---|
| LibriSpeech test-clean | `listening-expansion-colab.py` → `listening-asr-colab.py` → `listening-original-text-colab.py` → `listening-candidates-colab.mjs` |
| Corrigé les paires programme/audios officiels des agences | `listening-agency-colab.py` → `listening-agency-asr-colab.py` → `listening-candidates-colab.mjs` |
| FLEURS Anglais | `fleurs-listening-allowlist.json` → `listening-fleurs-colab.py --stage self-test` → `--stage acquire --workers 4`. L'acquisition conserve tous les candidats en attente |
| LibriSpeech train-clean-360 | `listening-diverse-scope.json` → `listening-diverse-colab.py --stage self-test` → `--stage run`. Utilisez `--partition train-clean-360` pour les étapes de scale pertinentes |
| LibriSpeech train-clean-100 | `listening-scale-colab.py --stage acquire` → `--stage text` → `--stage asr` → `listening-scale-candidates-colab.py` → `listening-scale-export.py --stage export --source-parts` |

Conserver l'original FLAC, le transcript, les métadonnées, l'édition et la preuve des droits. Décoder complètement les originaux et garder les scripts avec leur hôte officiel fixe, leur extraction, leur identité et leurs garde-fous requis de source.

L'ASR indépendant est diagnostique. Enregistrez la révision du modèle et les hachages des fichiers, les dépendances, les paramètres et l'appareil. Conservez `word_timestamps=True`, le VAD désactivé et la taille de beam 1 dans le modèle existant sauf si une modification revue est accompagnée de preuves de comparaison nouvelles. Utiliser les diagnostics en mémoire uniquement lorsque les hachages du modèle, des options et de la source sont identiques. Choisir l'hardware en fonction du débit mesuré.

## Vérifier l’admissibilité des enregistrements préparés {#qualify-prepared-audio}

Conserver les candidats privés et en attente par admission de source. Enregistrer le travail original et le texte exact, séparer les textes régionaux et les droits de diffusion, aligner le transcript continu/éléments de preuve, décodage complet, échantillon et frontières temporelles, marges techniques et contexte de source. Conserver des œuvres fortement religieuses et des contextes non résolus tels qu'ils sont tenus. Vérifier séparément les contenus musicaux et les voices tierces. Conserver les transcriptions brutes en majuscules et associer le texte affiché aux segments d'origine exacts. Éviter tout assemblage ou padding.

Vérifier les enseignants et les évaluations compatibles, les racines originales distinctes pour la même opération, et le téléchargement en mode hors ligne, recherche et sauvegarde/reprise. Enregistrer le dispositif réel et l'environnement de test. L'accord ASR, la décodage, la licence du dataset et la reproduction couvrent chacun leur propre champ. Conservez les métadonnées d'écoute et les titres sources. L'admission utilise les sources, les droits, les alignements, les supports sonores et les vérifications pédagogiques listés ici.

## Périmètre des données publiques de FLEURS en anglais {#fleurs-english-public-input-scope}

La [liste publique autorisée](../../../scripts/fleurs-listening-allowlist.json) gère les opérations d’acquisition. Chaque article concerné doit avoir des droits d’auteur indépendants et des preuves de sa provenance. Il est nécessaire de distinguer les différents œuvres après avoir identifié leurs origines. Toutes les données en attente doivent être maintenues en attente. [Carte de source](https://huggingface.co/datasets/google/fleurs/blob/d7c758a6dceecd54a98cac43404d3d576e721f07/README.md)

Téléchargez uniquement la liste d'autorisation publique fixe et les scripts de traitement sur l'environnement de exécution propriétaire ; exécutez via le CLI Colab configuré, sans Drive ni entrées privées des apprenants :

```sh
python3 listening-fleurs-colab.py --stage self-test
python3 listening-fleurs-colab.py --stage acquire --workers 4
```

Exiger les trois partitions et une conservation exacte des octets et des hachages. Conserver les archives sources, les métadonnées, les résultats complets de décodage, les hachages de fichiers et d'enregistrements, les exclusions, les hachages de code et les journaux des tâches. L'instance autorisée `listening-fleurs-asr-colab.py --stage run --workers 4` utilise des diagnostics de révision fixe après vérification des fichiers d'origine et des métadonnées. Son `--stage self-test` vérifie les limites locales. Conserver le modèle, les options, les dépendances, les liaisons de source, les échantillons préchauffés CPU/GPU, les échecs et les temps de traitement dans l'enregistrement d'exécution.

Pour les diagnostics GPU, vérifiez les bibliothèques CUDA et cuDNN visibles par le runtime et enregistrez une phase de préchauffage à l'aide du modèle exact. [Requirements GPU publiés](https://github.com/SYSTRAN/faster-whisper#gpu)

## Autocontrôle et justificatifs d’exécution dans le cloud {#self-check-and-cloud-evidence}

Exécutez `listening-scale-colab.py --stage self-test` dans le cloud où les dépendances réelles de PyAV/frames complets sont disponibles. Gardez les phases d'acquisition, de texte/source, de reconnaissance vocale (ASR), d'encodage/décodage et de traitement sémantique/holding média séparées, chacune avec des chemins de code de traitement réels (SHA) et des temps d'exécution. Verrouillez le code de la phase de freeze avant l'export. Conserve les travaux interrompus et les sorties de phase immuables avec les exclusions appliquées à chacun.

Utilisez des aides de fond/transfer de type limité lorsque nécessaire, sans afficher l'état privé de la ligne de commande. Exportez l'archive originale complète ou les parties limitées par hachage, accompagnées des sorties traitées, des manifestes, des exclusions, des pages source/droits et des preuves diagnostiques. `--data-only` est un récupération incomplète de la source originale, et non une acceptation complète.

## Vérifier les fichiers récupérés en local {#local-retrieval-verification}

Pour l'archive de test-clean, utilisez Python 3.12+ et le ledger de test-clean correspondant :

```sh
python3 scripts/listening-colab-check.py --self-test
python3 scripts/listening-colab-check.py <downloaded-zip> <manifest-json> <new-private-destination> <verification-json>
```

Les exports d'agences nécessitent une vérification exacte de leur manifeste/membre/source/son/droits par rapport aux sorties du driver de l'agence ; ne pas exécuter le vérificateur fixe et net sur eux ni considérer l'intégrité générale de l'archive comme acceptation de la source.

Pour FLEURS complètes, originaux et preuves :

```sh
python3 scripts/listening-fleurs-export.py --stage self-test
python3 scripts/listening-fleurs-export.py --stage export
python3 scripts/listening-fleurs-export.py --stage check --parts <downloaded-parts> --destination <new-private-directory> --manifest-sha256 <independently-recorded-cloud-manifest-sha>
```

Si l'envoi en grande partie via CLI échoue, conservez les parties vérifiées. Récupérez les six octets officiels d'archive/TSV de la liste autorisée fixe, vérifiez les tailles cloud/official exactes et les SHA, puis transmettez `--original-sources <verified-original-directory>` à vérification. Ceci est une récupération identique au niveau des octets, pas un prétraitement de corpus de remplacement local. L'analyse vérifie tous les membres de preuve, chaque fichier original complet et chaque membre audio original, contre des métadonnées/diagnostic littérales, en conservant les racines non résolues et les retentions. Les originaux privés et les preuves cloud nécessitent un recouvrement séparé ; les snapshots de projet les excluent.

Pour l'export des échelles :

```sh
python3 scripts/listening-scale-export.py --stage self-test
python3 scripts/listening-scale-export.py --stage check --parts <downloaded-directory> --destination <new-private-directory> --original-archive <complete-original-tar> --manifest-sha256 <independently-recorded-cloud-manifest-sha>
```

Pour train-clean-360, passer `--partition train-clean-360` aux candidats, exporter et vérification locale. Congéler l'acquisition réelle, le texte, le système de reconnaissance vocale et le code candidat, ainsi que tous les outils d'aide avant l'exportation, y compris toute phase reprise. Utilisez une destination nouvelle et vérifiez chaque composante, le ZIP reconstruit, chaque membre et le digest officiel d'origine. Un archive officielle identique au byte récupéré localement fournit une preuve d'origine. Enregistrer le résultat de chaque clip original et de chaque clip retenu en dehors des groupes finaux et des thèmes.

Après avoir récupéré et vérifié les sorties requises, libérez uniquement le runtime inactif propre à la tâche. Enregistrez l'état réel de la tâche et libérez l'état. Publiez uniquement les sources validées via la procédure de packaging et de release approuvée.

## Reprise du téléchargement et suivi de la provenance de FLORES {#download-recovery-and-flores-provenance-continuation}

Conserver les parties avec hachage erroné et les originaux existants. Vérifier les hachages du pilote et du décodeur contre leur manifeste de lancement.

`listening-fleurs-provenance-colab.py --stage inspect` récupère l'archive officielle de FLORES et les documents de droits de commit corrigés, vérifie tous les membres du tar et conserve l'archive. Vérifiez l'en-tête des métadonnées avant `--stage map`, qui fusionne littéralement `rawTranscription` et conserve les lignes non correspondantes et ambigües.

## Vérification des livres sources et des transferts {#original-book-and-transfer-checks}

Exécutez `python3 scripts/listening-original-text-colab.py --self-test` avant de reprendre la préparation du livre interrompu. Conservez les sources échouées. Fournissez un hachage vérifié pour un récupération partielle et un manifeste SHA enregistré indépendamment pour des vérifications locales. `--data-only` laissé la vérification des membres d'origine en attente.
