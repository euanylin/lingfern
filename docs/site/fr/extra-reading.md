---
title: "Sources et choix des lectures complémentaires"
description: "Recherchez les textes par organisme et vérifiez leur champ d’utilisation, leur classement thématique et les critères d’inclusion dans les packs de lecture."
---

[Indice de lecture](../../../content/corpus/additional.json) · [Carte de thème](../../../content/corpus/additional-topics.json) · [Cycle de l’eau](../../../content/corpus/usgs-water-cycle.json) · [Révision du journal](../../../content/corpus/reading-expansion-source-review.json)

## Organismes sources {#agency-sources}

Exécutez `node scripts/additional-corpus.mjs --test` pour des vérifications locales sans collecte. Avec l'archive conservée, `node scripts/additional-corpus.mjs` reconstruit les enregistrements de NASA, NOAA et USGS à partir du répertoire racine. Les entrées manquantes pour NASA et NOAA sont récupérées depuis des sites officiels approuvés. Pour USGS seul, utilisez `node scripts/additional-corpus.mjs --usgs`.

Ne pas inclure les citations ni les passages dépendants de diagrammes dans la base. Ne pas présenter des extraits ou des tâches générés comme des publications officielles d'organismes.

Vérifiez les copies archivées dans `raw/` en fonction de [provenance](../../../content/corpus/additional/provenance.json) et des termes de `policies/`. Les URLs en direct peuvent changer. Ne pas inclure les éléments de navigation, les médias tiers et les marquages dans les extraits.

NASA autorise l'utilisation factuelle et éditoriale avec mention et sans implication d'endossement ; conserve la politique officielle de NASA ainsi que ses restrictions spécifiques pour les médias tiers, les identifiants et l'attribution des sorties générées par l'IA. NOAA autorise la copie/distribution de ses informations publiques sauf indication contraire, en exigeant une reconnaissance et interdisant toute attribution trompeuse du gouvernement ou son endorsement. Aucune des sources n'est relancée comme contenu Lingfern, CC0 ou une déclaration globale de domaine public du gouvernement. Il n’y a pas de photos, d’enregistrements, de schémas, de vidéos ou d’autres éléments de ce type distribués ici.

Utilisez l'analyse du texte source pour vérifier les paragraphes inclus, les exclusions, les crédits et les hachages. Utilisez le schéma de corpus et les vérifications du générateur pour examiner des exemples de pratique. Interprétez l'admission du texte source de manière indépendante des niveaux des apprenants, du lecteur installé et de la vérification de la déployabilité.
