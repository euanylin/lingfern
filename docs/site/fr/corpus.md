---
title: "Sélection et vérification des corpus de lecture et d’écoute"
description: "Remontez aux sources des textes et des enregistrements, puis examinez les critères d’admission et les éléments retenus pour générer les exercices sur l’appareil."
---

[Décisions de préparation](../../../content/corpus/runtime-audit.json) · [Objectifs pédagogiques](../../../docs/teaching-coverage-matrix.md) · [Paquets installables](../../../public/resources/catalogue.json)

Comptez séparément les articles, les extraits, les enregistrements, les objectifs et les archives ZIP. Dans le catalogue, `sources.packs` répertorie les packs thématiques de lecture et de compréhension orale, `offline.groups` décrit les fichiers de chaque ressource hors ligne et `downloads.packs` indique les ressources disponibles au format ZIP. Consultez [Installer une archive ZIP](../../../community-content.md#installing-a-zip) pour connaître les chemins d’installation et savoir comment reprendre un lot.

## Périmètre de la vérification {#review-scope}

Les décisions relatives aux droits prises lors de la collecte restent valables pour les contenus inchangés. Réexaminez les sources, éditions ou conditions d’utilisation nouvelles ou modifiées et les éléments contradictoires. Laissez le contenu en attente si les droits ou le contexte restent incertains. Notez qui a effectué la vérification, son périmètre, les empreintes des fichiers et les exclusions. Vous pouvez vous aider de l’IA. L’écoute est facultative. La concordance de la transcription automatique (ASR) avec le texte ne suffit à établir ni la correspondance avec la source ni la pertinence pédagogique. Pour une voix de synthèse destinée aux débutants, vérifiez séparément les droits sur le fichier produit, signalez la synthèse vocale et documentez la provenance.

Pour les collectes par lots, utilisez un environnement d’exécution Colab CLI que vous gérez. Limitez-vous aux données et au code publics expressément autorisés. Ne montez pas Drive et ne transmettez ni identifiants ni données privées. Choisissez le matériel en fonction du débit mesuré et du coût. Récupérez et vérifiez les résultats avant de libérer l’environnement. Dans chaque lot, les nouveaux extraits admissibles provenant d’autres sources doivent être plus nombreux que les extraits admissibles de Wikiquote. Les citations quotidiennes proviennent exclusivement de Wikiquote en anglais. Les passages bibliques et les contenus à caractère fortement religieux restent exclus.

## Récupération et traçabilité des sources {#recovery-and-provenance}

Avant de déplacer l’espace de travail, sauvegardez `private/corpus/spoken/` séparément. Conservez ensemble l’index de reprise, les enregistrements, le HTML d’origine et les crédits. [Rapport de collecte](../../../content/corpus/spoken-report.json)

N’exécutez qu’une seule instance du [programme de traitement](../../../scripts/spoken-process.mjs) à la fois. En cas d’interruption, reprenez au dernier point de contrôle. [Test de reprise](../../../tests/spoken-process-batch.test.mjs)

## Références des sources {#source-references}

- <https://commons.wikimedia.org/wiki/Category:Spoken_English_Wikipedia>
- <https://www.mediawiki.org/wiki/API:Categorymembers>
- <https://www.mediawiki.org/wiki/API:Imageinfo>
- <https://api.wikimedia.org/core/v1/wikipedia/en/revision/82457296/html> (réponse de révision complète vérifiée)
- <https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use>

Conservez la licence propre à chaque enregistrement. Vérifiez les droits et les obligations d’attribution du texte séparément des droits sur l’audio. La clause de partage dans les mêmes conditions continue de s’appliquer aux contenus sous CC BY-SA. La licence générale du projet ne remplace pas ces dispositions.

## Diagnostic et actualisation facultatifs {#optional-diagnostics-and-refresh}

Pour vérifier un échantillon, exécutez `HF_HUB_OFFLINE=1 "$HOME/.local/share/uv/tools/mlx-whisper/bin/python" scripts/spoken-audit.py 1000` avec l’outil de transcription de mlx-audio-notes déjà installé et le modèle en cache. Dans le [rapport de contrôle](../../../content/corpus/spoken-audit-report.json), comparez le nombre de paires disponibles au nombre de paires effectivement vérifiées. Python et les poids du modèle ne sont nécessaires que dans l’environnement de préparation.

Vérifiez les collectes en cours avant de mettre à jour les seules métadonnées demandées. Préservez les fichiers d’origine, les révisions et les exclusions. Les enregistrements existants sous CC BY et CC BY-SA conservent leurs conditions d’attribution et, le cas échéant, de partage dans les mêmes conditions. Une mise à jour du catalogue ne doit pas réintégrer les enregistrements écartés.

Pour la préparation dans le cloud, consultez les procédures de [lecture et Wikiquote](../../../scripts/wikiquote-colab-cli.md) et de [compréhension orale](../../../scripts/listening-colab.md). Les guides sur les [packs thématiques](../../../community-content.md) et la [publication](../../../docs/release-runbook.md) décrivent la création de packs locaux et les vérifications avant publication.
