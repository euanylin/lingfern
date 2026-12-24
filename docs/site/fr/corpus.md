---
title: "Sélection et vérification des corpus de lecture et d’écoute"
description: "Remontez aux sources des textes et des enregistrements, puis examinez les critères d’admission et les éléments retenus pour générer les exercices sur l’appareil."
---

[Décisions de préparation](../../../content/corpus/runtime-audit.json) · [Objectifs pédagogiques](../../../docs/teaching-coverage-matrix.md) · [Paquets installables](../../../public/resources/catalogue.json)

Compte les articles, les extraits, les enregistrements, les objectifs et les ZIPs séparément. Dans le catalogue, `sources.packs` liste les paquets de thèmes pour la lecture et l'écoute. `offline.groups` décrit les fichiers présents dans chaque ressource hors ligne, et `downloads.packs` indique lesquels de ces ressources disposent d'un ZIP. Pour les chemins d'installation et la manière de reprendre un batch, voir [Installation d'un ZIP](../../../community-content.md#installing-a-zip).

## Périmètre de la vérification {#review-scope}

Les décisions sur les droits au moment de la collecte concernent des matières inchangées. Les sources, éditions, termes ou preuves en conflit doivent être revues. Les droits ou le contexte non résolus restent en attente. Enregistrer le réviseur, l'ensemble du champ, les hachages et les exclusions. Une révision assistée par l'IA est acceptée. L'audition est facultative. Un accord ASR seul ne permet ni de garantir l'alignement source ni de prouver l'adaptation pédagogique. Pour un débutant, les enregistrements synthétiques nécessitent des droits d'exploitation distincts, une étiquetage et une traçabilité.

L'acquisition en masse utilise un runtime CLI Colab propriétaire, avec des données et du code public explicitement autorisés. Aucun montage de Drive, aucun credential ni entrée privée. Le choix du matériel dépend du débit mesuré et du coût. Récupérez et vérifiez les résultats avant de libérer ce runtime. Les extraits non-Wikiquote admissibles doivent être plus nombreux que les extraits Wikiquote admissibles dans le batch d'acquisition. Wikiquote en anglais est la seule source quotidienne de citations. Conserver les exclusions pour la Bible et les matériels fortement religieux.

## Récupération et traçabilité des sources {#recovery-and-provenance}

Sauvegarder `private/corpus/spoken/` séparément lors du déplacement du espace de travail. Conserver l'index récupérable, les enregistrements, le HTML brut et les crédits ensemble. [Rapport d'acquisition](../../../content/corpus/spoken-report.json)

Exécuter un [traitement](../../../scripts/spoken-process.mjs) à la fois. Recouvrer le travail interrompu à partir de ses points de récupération. [Tests de récupération](../../../tests/spoken-process-batch.test.mjs)

## Références des sources {#source-references}

- <https://commons.wikimedia.org/wiki/Category:Spoken_English_Wikipedia>
- <https://www.mediawiki.org/wiki/API:Categorymembers>
- <https://www.mediawiki.org/wiki/API:Imageinfo>
- <https://api.wikimedia.org/core/v1/wikipedia/en/revision/82457296/html> (réponse de révision complète vérifiée)
- <https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use>

Conserver les licences d'enregistrement individuelles inchangées. Les droits sur le texte et l'attribution sont séparés des droits sur l'audio ; les contenus sous CC BY-SA conservent leurs conditions de partage obligatoire. Une licence projet globale ne doit pas remplacer ces termes.

## Diagnostic et actualisation facultatifs {#optional-diagnostics-and-refresh}

Pour un diagnostic ciblé, exécutez `HF_HUB_OFFLINE=1 "$HOME/.local/share/uv/tools/mlx-whisper/bin/python" scripts/spoken-audit.py 1000` avec le transcribeur mlx-audio-notes installé et le modèle en cache. Comparez les paires disponibles avec le nombre réel vérifié dans le [rapport d'audit](../../../content/corpus/spoken-audit-report.json). Python et les poids du modèle appartiennent à l'environnement de préparation.

Mettre à jour les métadonnées uniquement pour une portée demandée après vérification des collecteurs actifs. Conserver les octets d'origine, les révisions et les exclusions. Les enregistrements anciens sous CC BY/CC BY-SA conservent leurs propres conditions d'attribution et de partage. Les métadonnées du répertoire mis à jour ne peuvent pas intégrer des enregistrements rejetés.

Utilisez le workflow [lecture et Wikiquote](../../../scripts/wikiquote-colab-cli.md) et le workflow [écoute](../../../scripts/listening-colab.md) pour la préparation cloud. Consultez le workflow [paquetage des thèmes](../../../community-content.md) pour les packages locaux et le [runbook de publication](../../../docs/release-runbook.md) pour les vérifications de publication.
