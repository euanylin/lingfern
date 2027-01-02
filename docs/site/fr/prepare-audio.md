---
title: "Préparation de supports d’écoute en anglais dans Colab"
description: "Choisissez le traitement adapté à la source, préparez les enregistrements dans une session dédiée et vérifiez les conditions d’utilisation de corpus comme FLEURS."
---

Utilisez la CLI Colab configurée et un environnement autorisé réservé à la tâche. Respectez les [contraintes du corpus](../../../content/corpus/README.md#review-scope) sur les données publiques, la confidentialité, le matériel et l’admission. Pour la création locale des paquets, consultez [Contenu communautaire](../../../community-content.md). Vérifiez les empreintes du manifeste et du code en lisant les journaux de préparation.

## Choisir le traitement adapté à chaque source {#choose-a-source-specific-pipeline}

Lisez les manifestes d’entrée et vérifiez quelles sources restent en attente. Ne réutilisez des données que si elles correspondent octet par octet et si le périmètre de collecte est identique.

| Source | Ordre de traitement |
|---|---|
| LibriSpeech test-clean et cinq émissions de la NOAA et de la NASA avec leurs enregistrements | `listening-expansion-colab.py` → `listening-asr-colab.py` → `listening-original-text-colab.py` → `listening-agency-colab.py` → `listening-agency-asr-colab.py` → `listening-candidates-colab.mjs`. Exécutez ces étapes dans le même espace de travail. La dernière utilise les résultats des deux sources. Placez le script d’alignement dans `/content/spoken-align.py` et `spoken-listening-clips.mjs` dans le même dossier que `listening-candidates-colab.mjs`. |
| FLEURS Anglais | `fleurs-listening-allowlist.json` → `python3 -E listening-fleurs-colab.py --stage self-test` → `--stage acquire --workers 4`. L'acquisition conserve tous les candidats en attente |
| LibriSpeech train-clean-360 | `listening-diverse-scope.json` → `python3 -E listening-diverse-colab.py --stage self-test` → `--stage run`. Passez `--partition train-clean-360` lors de la sélection des extraits, de l’exportation et du contrôle local. |
| LibriSpeech train-clean-100 | `python3 -E listening-scale-colab.py --stage acquire` → `--stage text` → `--stage asr` → `listening-scale-candidates-colab.py` → `python3 -E listening-scale-export.py --stage export --source-parts` |

Pour `train-clean-100` et `train-clean-360`, placez `listening-scale-colab.py`, `listening-original-text-colab.py` et `listening-asr-colab.py` dans le même dossier que les autres scripts de la partition concernée. La reconnaissance automatique de la parole nécessite un GPU compatible avec CUDA pour les deux partitions. Le script principal de `train-clean-360` nécessite un GPU A100.

Conservez l’intégralité des FLAC originaux, les transcriptions, les métadonnées, les informations sur l’édition et les justificatifs des droits. Décodez entièrement les originaux. Gardez les contrôles des scripts sur l’hôte officiel fixé, l’extraction, l’identité et les prérequis de la source.

La reconnaissance vocale indépendante (ASR) sert au diagnostic. Consignez la révision du modèle, les empreintes des fichiers, les dépendances, les réglages et l’appareil. Pour les traitements en volume, conservez `word_timestamps=True`, désactivez la détection d’activité vocale et réglez la largeur du faisceau sur 1. Toute modification nécessite un examen et de nouvelles données comparatives. Ne réutilisez les diagnostics en cache que si les empreintes du modèle, des options et de la source concordent. Choisissez le matériel selon le débit mesuré.

## Vérifier l’admissibilité des enregistrements préparés {#qualify-prepared-audio}

Gardez les extraits privés et en attente jusqu’à l’admission de la source. Notez l’œuvre originale et le texte exact. Vérifiez séparément les droits sur le texte et sur l’enregistrement dans chaque région. Consignez l’alignement continu de la transcription avec les justificatifs, le décodage complet, les limites en échantillons et en temps, les marges techniques et le contexte. Suspendez l’usage des œuvres à forte teneur religieuse dans leur intégralité et des extraits au contexte incertain. Vérifiez séparément la musique des émissions des agences et les voix de tiers. Conservez les transcriptions brutes en majuscules et reliez le texte affiché aux passages exacts de l’original. Évitez les raccords et le remplissage.

Vérifiez l’aptitude à l’enseignement et à la notation ainsi que la diversité des œuvres d’origine pour un même exercice. Après installation, testez hors ligne la lecture, le déplacement dans l’audio, la sauvegarde et la restauration des réponses. Consignez l’appareil réel et l’environnement de test. La concordance avec l’ASR, le décodage, la licence du jeu de données et la lecture ne valent que pour leur volet respectif. Conservez les métadonnées d’écoute et les restrictions sur les sources. L’admission exige la vérification des sources, des droits, de l’alignement, des médias et de la pertinence pédagogique.

## Périmètre des données publiques de FLEURS en anglais {#fleurs-english-public-input-scope}

La [liste publique des sources autorisées](../../../scripts/fleurs-listening-allowlist.json) régit la collecte. Chaque article doit avoir ses propres justificatifs de provenance et de droits. Identifiez les originaux avant de compter les œuvres distinctes. Maintenez en attente toutes les lignes à examiner. [Fiche de la source](https://huggingface.co/datasets/google/fleurs/blob/d7c758a6dceecd54a98cac43404d3d576e721f07/README.md)

Pour une nouvelle tâche FLEURS, placez la liste autorisée, le script de collecte et `listening-scale-colab.py` dans `/content/lingfern-listening-diverse-20261011/processing-code/fleurs/`. Exécutez les commandes FLEURS dans ce dossier et conservez les fichiers intacts. La reconnaissance vocale nécessite aussi `listening-asr-colab.py` et un GPU A100. L’export nécessite `listening-scale-export.py`.

Transférez uniquement la liste publique fixée et les scripts de traitement vers l’environnement réservé à la tâche. Utilisez la CLI Colab configurée, sans Drive ni données privées des apprenants.

```sh
python3 -E listening-fleurs-colab.py --stage self-test
python3 -E listening-fleurs-colab.py --stage acquire --workers 4
```

Les trois partitions sont nécessaires et les octets comme les empreintes doivent correspondre exactement. Conservez les archives sources, les métadonnées, les résultats du décodage complet, les empreintes des fichiers et des enregistrements, les exclusions, les empreintes du code et les journaux des tâches. L’exécution de `python3 -E listening-fleurs-asr-colab.py --stage run --workers 4` nécessite une autorisation distincte. Après vérification des originaux et des métadonnées, le script réalise les diagnostics avec la révision prévue du modèle. L’option `--stage self-test` vérifie les limites locales. Consignez le modèle, les options, les dépendances, les liens avec les sources, les échantillons CPU et GPU après préchauffage, les échecs et les durées.

Pour le diagnostic du GPU, vérifiez que l’environnement a accès aux bibliothèques CUDA et cuDNN. Effectuez et consignez un préchauffage avec le modèle exact. [Configuration requise pour le GPU](https://github.com/SYSTRAN/faster-whisper#gpu)

## Autocontrôle et justificatifs d’exécution dans le cloud {#self-check-and-cloud-evidence}

Exécutez `python3 -E listening-scale-colab.py --stage self-test` dans le cloud avec les dépendances nécessaires aux tests avec PyAV et au décodage de toutes les trames audio. Séparez la collecte, le texte et la source, l’ASR, l’encodage et le décodage, et la mise en attente liée au sens ou aux médias. Consignez pour chaque étape le chemin et l’empreinte SHA du code exécuté ainsi que la durée. Figez le code de chaque étape avant l’exportation. Conservez les travaux interrompus, les résultats immuables de chaque étape et les exclusions appliquées.

Avant d’exporter LibriSpeech, créez `processing-code/phase-code-manifest.json` dans le répertoire de la tâche, `/content/lingfern-listening-scale-20261009` pour `train-clean-100` ou `/content/lingfern-listening-diverse-20261011/librispeech-360` pour `train-clean-360`. Pour chaque étape (`acquire`, `text`, `asr`, `candidates`), créez un objet JSON avec le chemin relatif du script exécuté dans `path`, commençant par `processing-code/`, et son empreinte en minuscules dans `sha256`.

Limitez les traitements en arrière-plan et les transferts si nécessaire, sans afficher l’état privé de la CLI. Exportez l’archive originale complète ou ses parties liées à leurs empreintes avec les résultats, manifestes, exclusions, pages de provenance et de droits et preuves de diagnostic.

Pour FLEURS, exécutez `python3 -E listening-fleurs-export.py --stage export` dans Colab une fois les diagnostics des trois partitions disponibles.

## Vérifier les fichiers récupérés en local {#local-retrieval-verification}

Remplacez les chemins d’exemple par des chemins privés et choisissez de nouveaux noms de sortie. Affectez à `FLEURS_MANIFEST_SHA256` et `SCALE_MANIFEST_SHA256` les empreintes des manifestes relevées séparément dans Colab pour chaque export.

Pour test-clean, utilisez l’archive commune et le registre correspondant. Prévoyez un seul enregistrement ASR par candidat non exclu et une seule fiche pour chacune des cinq émissions de la NOAA et de la NASA. Placez les scripts d’écoute dans le même dossier. Python doit prendre en charge `hashlib.file_digest` et `tarfile.data_filter`.

```sh
python3 -E scripts/listening-colab-check.py --self-test
python3 -E scripts/listening-colab-check.py private/test-clean.zip private/test-clean-manifest.json private/test-clean-checked private/test-clean-verification.json
```

En cas d’export séparé des données de la NOAA ou de la NASA, comparez le manifeste, chaque fichier de l’archive, les sources, l’audio et les droits aux résultats des scripts de l’agence. N’utilisez pas le vérificateur de test-clean pour ces exports. L’intégrité de l’archive seule ne suffit pas à admettre la source.

Vérifiez les originaux complets de FLEURS et les justificatifs avec les commandes suivantes.

```sh
python3 -E scripts/listening-fleurs-export.py --stage self-test
python3 -E scripts/listening-fleurs-export.py --stage check --parts private/fleurs-parts --destination private/fleurs-checked --manifest-sha256 "$FLEURS_MANIFEST_SHA256"
```

Si la CLI ne parvient pas à transférer les gros volumes, conservez les parties vérifiées. Récupérez les six mêmes fichiers officiels (archives et TSV) de la liste autorisée. Vérifiez que tailles et empreintes SHA correspondent exactement aux copies dans le cloud. Passez `--original-sources private/fleurs-originals` à la commande de vérification. Récupérez des originaux identiques à l’octet près sans prétraiter localement un corpus de remplacement. Le contrôle confronte tous les justificatifs, chaque fichier original complet et chaque enregistrement aux métadonnées et diagnostics exacts. Conservez les fiches des sources restant à vérifier et maintenez les mises en attente. Les originaux privés et les justificatifs du cloud nécessitent une récupération séparée, car les instantanés du projet les excluent.

Utilisez les commandes suivantes pour vérifier l’exportation en volume.

```sh
python3 -E scripts/listening-scale-export.py --stage self-test
python3 -E scripts/listening-scale-export.py --stage check --parts private/scale-parts --destination private/scale-checked --original-archive private/train-clean-100.tar.gz --manifest-sha256 "$SCALE_MANIFEST_SHA256"
```

Avec `--stage check`, `--data-only` permet de poursuivre si aucune archive originale n’est fournie et si le manifeste ne mentionne aucune partie exportée de l’original. Pour vérifier les parties de l’original exportées avec `--source-parts`, omettez `--original-archive` et son chemin. Si vous indiquez une archive, le script ignore ces parties. Si `completeSourceArchivePending` vaut `true` dans `scale-local-verification.json`, vérifiez l’archive originale et son contenu avant l’admission.

Pour train-clean-360, passez `--partition train-clean-360` lors de la sélection des extraits, de l’exportation et du contrôle local. Avant l’exportation, figez le code de collecte, de traitement du texte, d’ASR et de sélection ainsi que tous les scripts auxiliaires, y compris pour les étapes reprises. Utilisez une nouvelle destination et vérifiez chaque partie, le ZIP reconstitué, chaque fichier et l’empreinte officielle de l’original. Une archive officielle récupérée localement à l’octet près atteste la provenance. Consignez le résultat pour chaque original. Excluez les extraits en attente de la préparation finale et des groupes thématiques.

Après récupération et vérification des résultats, libérez uniquement l’environnement de la tâche lorsqu’il est inactif. Consignez l’état réel du travail et la libération éventuelle de l’environnement. Ne publiez les sources admises que selon la procédure approuvée de création et de publication des paquets.

## Reprise du téléchargement et suivi de la provenance de FLORES {#download-recovery-and-flores-provenance-continuation}

Conservez les téléchargements partiels dont l’empreinte est incorrecte ainsi que les originaux existants. Comparez les empreintes du script de contrôle et du décodeur à celles du manifeste d’exécution.

`python3 -E listening-fleurs-provenance-colab.py --stage inspect` récupère l’archive officielle de FLORES et les justificatifs des droits du commit fixé, vérifie chaque entrée du tar et conserve l’archive. Lisez l’en-tête des métadonnées avant `--stage map`. Cette étape relie les lignes sur la valeur exacte de `rawTranscription` et conserve les lignes sans correspondance ou avec plusieurs correspondances.

## Vérification des livres sources et des transferts {#original-book-and-transfer-checks}

Exécutez `python3 -E scripts/listening-original-text-colab.py --self-test` avant de reprendre la préparation interrompue d’un livre. Laissez en attente les sources en échec. Pour une reprise partielle, fournissez une somme de contrôle vérifiée. Pour le contrôle local d’un lot, fournissez l’empreinte SHA du manifeste relevée indépendamment.
