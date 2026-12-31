---
title: "Sources et choix des lectures complémentaires"
description: "Recherchez les textes par organisme et vérifiez leur champ d’utilisation, leur classement thématique et les critères d’inclusion dans les packs de lecture."
---

[Index des lectures](../../../content/corpus/additional.json) · [Carte thématique](../../../content/corpus/additional-topics.json) · [Cycle de l’eau](../../../content/corpus/usgs-water-cycle.json) · [Vérification des sources des articles de revues](../../../content/corpus/reading-expansion-source-review.json)

## Organismes sources {#agency-sources}

Exécutez `node scripts/additional-corpus.mjs --test` pour effectuer les vérifications locales sans collecte de données. Si vous disposez de l’archive conservée, exécutez `node scripts/additional-corpus.mjs` depuis la racine du projet pour reconstruire les enregistrements de la NASA, de la NOAA et de l’USGS. Les données manquantes de la NASA et de la NOAA sont récupérées sur des sites officiels autorisés. Pour les seuls enregistrements de l’USGS, utilisez `node scripts/additional-corpus.mjs --usgs`.

Ne pas inclure les citations ni les passages incomplets qui dépendent de diagrammes dans la base. Ne pas présenter des extraits ou des tâches générés comme des publications officielles d'organismes.

Vérifiez les copies archivées dans `raw/` à l’aide des [justificatifs de provenance](../../../content/corpus/additional/provenance.json) et des conditions de `policies/`. Les pages en ligne peuvent changer. Excluez des extraits les éléments de navigation, les médias de tiers et les marques.

La NASA autorise la réutilisation à des fins d’information ou de rédaction à condition de citer la source sans suggérer que la NASA approuve cette utilisation. Respectez sa politique officielle et les restrictions propres aux médias de tiers, aux identifiants et à l’attribution des contenus générés par IA. Sauf indication contraire, la NOAA autorise la copie et la diffusion de ses informations publiques à condition de citer la source sans attribuer de manière trompeuse la paternité ou l’approbation au gouvernement. Les contenus de ces deux sources ne sont placés ni sous une licence de Lingfern ni sous CC0. Leur origine gouvernementale ne permet pas de les considérer tous comme relevant du domaine public dans le monde entier. Aucune image, aucun enregistrement, diagramme, clip vidéo ou signe distinctif de tiers n’est distribué ici.

Appuyez-vous sur le rapport de vérification des sources conservé pour contrôler les paragraphes retenus, les exclusions, les crédits et les empreintes des fichiers. Examinez les exercices à l’aide du schéma du corpus et des contrôles du générateur. Distinguez l’admission d’une source, les niveaux des apprenants, la lecture audio après installation des ressources et la vérification du déploiement.
