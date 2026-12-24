---
title: "Création et diffusion de cours communautaires en ZIP"
description: "Vérifiez les sources, les licences et les crédits, préparez un cours importable et contrôlez les textes et les enregistrements hors ligne pour chaque thème."
---

## Installer un fichier ZIP {#installing-a-zip}

Dans [Bibliothèque](https://lingfern.com/library), sélectionnez **Import de ressources → Importer un ZIP**. Sélectionnez jusqu'à 100 archives en même temps. Lingfern vérifie le nombre de fichiers et la limite de 100 Mo par fichier avant de commencer. Il vérifie et installe ensuite un fichier à la fois. Si un fichier ultérieur échoue ou si vous annulez, les installations effectuées restent disponibles. Vérifiez le nombre d'installations effectuées et réessayez uniquement les packages manquants.

| Ce que vous avez | Où l'utiliser ? |
| --- | --- |
| Un sujet ou une leçon de communauté ZIP | Importez le fichier d'origine dans le profil qui utilisera les leçons. Conservez le ZIP pour la récupération. |
| Un ZIP issu du catalogue de téléchargement public actuel | L'importe sans le réempaqueter. Le navigateur vérifie l'archive contre le catalogue et vérifie les fichiers individuels. Les ressources publiques installées sont partagées par les profils dans ce navigateur. |
| Une ressource marquée **Téléchargement direct uniquement, sans ZIP** | Sélectionnez-le sous **Contenu hors ligne** et choisissez **Télécharger**. Cela inclut AJ-BERT, les deux packages Stanza et Hol-CCG. |
| Un profil, une archive de rédaction ou de compagnon | Le restaurer dans [Sauvegarde](../../../README.md#readme-backup), [Rédaction](../../../docs/writing.md#storage-and-exchange) ou [l'éditeur complémentaire](../../../docs/growth.md), respectivement. |

## Créer un ZIP de leçon communautaire {#building-a-community-lesson-zip}

Utilisez l’exemple de paquet testé dans la [page correspondante](../../../tests/communityPack.test.ts) et le schéma de leçon fourni dans la [page suivante](../../../src/shared/content.ts). Placez les fichiers à la racine de l’archive. Utilisez le format JSON UTF-8, des entrées stockées normales, sans besoin de créer de dossiers de séparation. Le [validateur](../../../src/data/communityPack.ts) accepte jusqu'à 2,000 entrées et 300 Mo décompressés.

| Fichier | Contenus requis |
| --- | --- |
| `manifest.json` | `format` est `lingfern-community-content`, `version` est `1` et `language` est `en`. Fournissez un `id` de 1 à 64 lettres minuscules, chiffres et hyphènes, commençant par une lettre ou un chiffre. Indiquez l'objectif de la leçon `levels` et le total `materialCount` à travers les leçons. Dans `files`, associez chaque autre chemin à son `bytes` décompressé et à son héxadécimal en minuscules `sha256`. |
| `sources.json` | Liste 1–100 sources avec des IDs uniques. Chacun en a besoin de `id`, `title`, `author`, `license` et `attribution`. Utilisez HTTPS pour un `sourceUrl` facultatif. |
| `lessons.json` | Listez jusqu'à 50 leçons avec des IDs uniques et au plus 100 matériels au total. Chaque leçon doit posséder un `sourceId` valide et chaque matériel doit être associé à un `rootId`. Seul un package contenant un corpus de lecture ou de parole validé peut fournir une liste de leçons vide. |
| Entrées facultatives | `dictionary.json` peut contenir jusqu'à 1,000 entrées comprenant un terme, une définition, un exemple et un identifiant de source. Référez-vous à chaque fichier média du contenu et vérifiez son hachage. Utilisez des chemins tels que `media/clip-1.mp3` ou `media/map.png`. |

L'importateur vérifie les références et les médias et marque les leçons importées comme des brouillons. Une importation réussie établit uniquement la compatibilité du fichier. Vérifiez séparément les autorisations de source et l'adaptation pédagogique. Les formats spécifiques de corpus et leurs avis requis sont décrits ci-dessous.

## Télécharger des textes et des enregistrements par thème {#reading-and-listening-topic-downloads}

Conserve les preuves requises par le [guide du corpus](../../../content/corpus/README.md). Avant de reconstruire un paquet de référence modifié, ajoutez toute version précédente encore nécessaire par des clients pris en charge à la [liste de conservation](../../../content/retained-resource-packs.json). Recréez et vérifiez à partir d'entrées revues avec `npm run corpus:rebuild-packs`. Cela élimine les archives obsolètes.

Utilisez une nouvelle URL versionnée chaque fois que les octets ZIP changent. Suivez le [guide de déploiement de version](../../../docs/release-runbook.md) pour déployer les ressources exactes avec leur catalogue.

### Reproduire les fichiers d’entrée du paquet {#reproducing-package-inputs}

Utilisez le [packager de contexte pédagogique](../../../scripts/teaching-source-packs.mjs) avec `private/corpus/teaching-contexts/inputs.json`. Pour [l'extension du sujet](../../../scripts/topic-expansion-packs.mjs), conservez les captures originales, l'audio récupéré, les crédits, l'alignement et les [reçus de revue](../../../docs/history/README.md) séparément des snapshots de projet. Vérifiez les entrées avec `--check` avant de les reconstruire.

Pour un ensemble d'entrée en masse, remplacez son répertoire d'exportation vérifié et le nombre de fragments conservés. Vérifiez les octets obtenus contre les preuves du package disponible.

```sh
CORPUS_BULK_EXPORT=/path/to/verified/export
RETAINED_READING_SHARDS=8
node scripts/topic-expansion-packs.mjs \
  "$CORPUS_BULK_EXPORT/reading-complete" "$CORPUS_BULK_EXPORT/reading-reviewed" \
  "$CORPUS_BULK_EXPORT/listening-recovered" --append-after="$RETAINED_READING_SHARDS" --bulk-reading \
  --listening-review="$CORPUS_BULK_EXPORT/listening-adjudication.json" --check
```

## Structure d’un paquet thématique {#topic-package-structure}

[Enregistrements de lecture](../../../src/core/corpus.ts) · [Enregistrements d'écoute](../../../src/core/spokenCorpus.ts) · [Vérification ZIP](../../../src/data/zip.ts) · [Vérification du package](../../../src/data/communityPack.ts) · [Catalogue](../../../src/shared/resourceCatalogue.ts)

Conserve les citations distinctes et préserve les identités des travaux sous-jacents dans les enregistrements. Les droits d'auteur, la qualité audio et le support à une question sont des décisions indépendantes. Conservez les rapports de revue et les matériels conservés dans leur portée initiale. Conserve les ZIPs d'origine pour une récupération après restauration d'un profil d'apprenant.

## Ressources de référence {#reference-resources}

Le [valideur des ressources publiques](../../../src/data/resourcePack.ts) accepte l’archive actuelle `lingfern-public-resources` pour le groupe et la version indiqués. Les limites sont de 20 MiB pour la compression et de 40 MiB pour l’expansion de l’archive. Vérifiez le catalogue [runtime](../../../public/resources/catalogue.json) pour des ZIP téléchargeables sous `downloads.packs`, des listes de fichiers individuels sous `offline.groups` et des paquets de sujets sous `sources.packs`. Un paquet conservé pour des clients plus anciens n'est pas nécessairement installable à partir du catalogue actuel.

[Téléchargements et imports ZIP](../../../README.md#readme-offline) · [Modèles de syntaxe](../../../README.md#readme-syntax-tree) · [Reconstruction des modèles](../../../scripts/tree-neural/README.md) · [Packager](../../../scripts/resource-packs.mjs)
