---
title: "Création et diffusion de cours communautaires en ZIP"
description: "Vérifiez les sources, les licences et les crédits, préparez un cours importable et contrôlez les textes et les enregistrements hors ligne pour chaque thème."
---

## Installer un fichier ZIP {#installing-a-zip}

Dans la [Bibliothèque](https://lingfern.com/library), choisissez **Importer des ressources → Importer un ZIP**. Sélectionnez jusqu’à 100 archives de 100 Mio chacune au maximum. Lingfern contrôle le nombre et la taille des fichiers, puis les vérifie et les installe un par un. En cas d’erreur ou d’annulation, les installations terminées restent disponibles. Consultez le nombre de fichiers installés et relancez uniquement les imports manquants.

| Ce que vous avez | Où l'utiliser ? |
| --- | --- |
| Un ZIP de thème ou de leçon communautaire | Importez le fichier d'origine dans le profil qui utilisera les leçons. Conservez le ZIP pour la récupération. |
| ZIP du catalogue public de téléchargements en vigueur | Importez-le sans le recompresser. Le navigateur compare le ZIP au catalogue et vérifie chaque fichier. Les profils du même navigateur partagent les ressources publiques installées. |
| Ressource portant la mention **Téléchargement direct uniquement, sans ZIP** | Sélectionnez-la dans **Contenu hors ligne**, puis choisissez **Télécharger**. Cela concerne AJ-BERT, les deux paquets Stanza et Hol-CCG. |
| Archive de profil, de rédaction ou de compagnon | Selon son contenu, restaurez-la dans [Sauvegarde](../../../README.md#readme-backup), [Rédaction](../../../docs/writing.md#storage-and-exchange) ou [l’éditeur du compagnon](../../../docs/growth.md). |

## Créer un ZIP de leçon communautaire {#building-a-community-lesson-zip}

Consultez [l’exemple testé](../../../tests/communityPack.test.ts) et le [schéma des leçons](../../../src/shared/content.ts). Placez les fichiers JSON encodés en UTF-8 à la racine du ZIP. Utilisez Store ou Deflate. Ajoutez chaque fichier multimédia avec son chemin, sans dossier parent ni entrée de répertoire distincte. Le [validateur](../../../src/data/communityPack.ts) accepte jusqu’à 2 000 entrées et 300 Mio de données décompressées.

| Fichier | Contenus requis |
| --- | --- |
| `manifest.json` (≤ 64 KiB) | Attribuez à `format` la valeur `lingfern-community-content`, à `version` la valeur `1` et à `language` la valeur `en`. L’`id` doit comporter de 1 à 64 caractères (a–z, 0–9 et traits d’union) et commencer par une lettre ou un chiffre. Indiquez les niveaux visés dans `levels` et le nombre total de documents de toutes les leçons dans `materialCount`. Dans `files`, associez à chaque autre chemin la taille du fichier décompressé en `bytes` et son empreinte `sha256` en hexadécimal avec des lettres minuscules. |
| `sources.json` (≤ 1 MiB) | Répertoriez de 1 à 100 sources avec des identifiants distincts. Chaque source doit comporter les champs `id`, `title`, `author`, `license` et `attribution`. Si vous indiquez une `sourceUrl`, utilisez HTTPS. |
| `lessons.json` | Au maximum 5 MiB, 50 leçons aux identifiants distincts et 100 documents au total. Chaque leçon exige un `sourceId` valide, les champs `teaching` et `workedExample` et au moins deux documents ayant chacun un `rootId`. Pour chaque question du premier document, fournissez exactement trois indices dans `hints`. Les champs multilingues exigent les trois clés `en`, `zh-Hans` et `zh-Hant`. La liste ne peut être vide que si le paquet contient un corpus de lecture ou d’écoute validé. |
| Entrées facultatives | `dictionary.json` (≤ 1 MiB) peut contenir jusqu'à 1 000 entrées comprenant un terme, une définition, un exemple et un identifiant de source. Incluez dans le contenu une référence à chaque fichier multimédia. Son empreinte doit correspondre à celle du manifeste. Utilisez des chemins tels que `media/clip-1.mp3` (≤ 20 MiB) ou `media/map.png` (≤ 2 MiB). |

Dans chaque leçon, les identifiants de document, les valeurs de `rootId` et les identifiants de question sont uniques au sein de chaque catégorie. Les limites en unités de code UTF-16 sont de 160 pour les identifiants de document, de 85 pour `rootId` avant importation et de 80 pour les identifiants de question et `variantGroup`.

Les choix de réponse, les extraits justificatifs, les étapes à ordonner et les intitulés de ligne doivent être distincts dans chaque catégorie. Ajouter des espaces ne suffit pas. Pour chaque blanc, indiquez la position exacte du mot ou du groupe de mots dans le texte. Chaque réponse admise doit respecter la limite de mots fixée pour ce blanc.

Pour les phrases à compléter, les textes à trous et les tableaux, la réponse saisie telle qu’elle s’affiche doit être acceptée. Chaque entrée de `accepted` doit contenir des caractères visibles. Si un mot copié contient un trait d’union conditionnel ou un caractère de coupure de largeur nulle, ajoutez aussi la graphie sans ces caractères dans `accepted`. Conservez le texte source pour préserver la position des extraits.

Pour `completion`, reprenez le nombre en entier, signe compris, tel qu’il figure dans l’extrait cité. Les formes `-US$5` et `US$-5` comptent pour une seule réponse. N’en indiquez qu’une dans `accepted`. Le nombre mixte `2½` peut aussi s’écrire `2 1/2`. La fraction `21/2` se lit « vingt et un demis ».

Plusieurs leçons peuvent partager un même `rootId`. Le support apparaît une seule fois dans la liste, avec les noms des leçons correspondantes. Une sélection peut contenir jusqu’à 32 identifiants. Le JSON des réglages, thèmes et types de questions compris, est limité à 6 000 unités de code UTF-16. Les leçons qui dépassent ces limites restent accessibles depuis la liste des tâches.

Si la sélection automatique ne couvre pas tous les documents d’une leçon rédigée manuellement et que toutes les questions respectent le filtre, l’exercice peut reprendre les questions d’origine. Au-delà de 10 000 questions, il en retient une part proportionnelle par document, dont la première et la dernière. Les sous-questions restent groupées. La leçon importée reste intacte.

L'importateur vérifie les références et les médias et marque les leçons importées comme des brouillons. Une importation réussie établit uniquement la compatibilité du fichier. Vérifiez séparément les autorisations d’utilisation des sources et la pertinence pédagogique. Les formats spécifiques de corpus et leurs avis requis sont décrits ci-dessous.

## Télécharger des textes et des enregistrements par thème {#reading-and-listening-topic-downloads}

Conservez les justificatifs exigés par le [guide du corpus](../../../content/corpus/README.md). Avant de recréer un paquet de référence modifié, ajoutez à la [liste de conservation](../../../content/retained-resource-packs.json) toute version antérieure encore nécessaire aux clients pris en charge. Recréez et vérifiez les paquets à partir des données contrôlées avec la commande `npm run corpus:rebuild-packs`. Cette commande supprime les archives obsolètes.

À chaque changement du contenu d’un ZIP, attribuez-lui une nouvelle URL. Suivez le [guide de publication](../../../docs/release-runbook.md) pour placer ensemble les fichiers et le catalogue correspondant en préproduction.

### Reproduire les fichiers d’entrée du paquet {#reproducing-package-inputs}

Utilisez l’[outil de création des paquets de contextes pédagogiques](../../../scripts/teaching-source-packs.mjs) avec `private/corpus/teaching-contexts/inputs.json`. Pour [étendre les thèmes](../../../scripts/topic-expansion-packs.mjs), conservez les captures originales, l’audio récupéré, les crédits, les données d’alignement et les [attestations de vérification](../../../docs/history/README.md) séparément des instantanés du projet. Vérifiez les données d’entrée avec `--check` avant de recréer les paquets.

Pour un traitement par lots, indiquez le répertoire d’exportation vérifié du lot et le nombre de fragments conservés. Comparez les octets obtenus aux justificatifs disponibles pour le paquet.

```sh
CORPUS_BULK_EXPORT=private/corpus/verified-export
RETAINED_READING_SHARDS=8
node scripts/topic-expansion-packs.mjs \
  "$CORPUS_BULK_EXPORT/reading-complete" "$CORPUS_BULK_EXPORT/reading-reviewed" \
  "$CORPUS_BULK_EXPORT/listening-recovered" --append-after="$RETAINED_READING_SHARDS" --bulk-reading \
  --listening-review="$CORPUS_BULK_EXPORT/listening-adjudication.json" --check
```

## Structure d’un paquet thématique {#topic-package-structure}

[Données des textes de lecture](../../../src/core/corpus.ts) · [Données des enregistrements audio](../../../src/core/spokenCorpus.ts) · [Vérification ZIP](../../../src/data/zip.ts) · [Vérification du package](../../../src/data/communityPack.ts) · [Catalogue](../../../src/shared/resourceCatalogue.ts)

Conservez chaque citation séparément. Si plusieurs enregistrements reprennent la même œuvre, gardez le même identifiant d’œuvre. Vérifiez séparément les droits, la qualité du son et les éléments de la source qui justifient chaque question. Conservez les rapports de vérification et les restrictions avec les documents concernés. Gardez les ZIP d’origine pour réinstaller les paquets après la restauration du profil.

## Ressources de référence {#reference-resources}

Le [validateur des ressources publiques](../../../src/data/resourcePack.ts) accepte l’archive `lingfern-public-resources` actuelle pour un groupe et une version du catalogue. Chaque archive ZIP de ressources de référence est limitée à 2 000 entrées, à 20 MiB après compression et à 40 MiB après décompression. Comptez `manifest.json` comme une entrée et incluez sa taille en octets dans le total décompressé. Ces limites ne s’appliquent pas aux groupes disponibles uniquement en téléchargement direct. Dans le [catalogue utilisé par l’application](../../../public/resources/catalogue.json), `downloads.packs` répertorie les ZIP téléchargeables, `offline.groups` les fichiers de chaque groupe et `sources.packs` les paquets thématiques. Un paquet conservé pour d’anciens clients peut ne plus être installable depuis le catalogue actuel.

[Téléchargements et import de ZIP](../../../README.md#readme-offline) · [Modèles syntaxiques](../../../README.md#readme-syntax-tree) · [Reconstruction des modèles](../../../scripts/tree-neural/README.md) · [Outil de création de paquets](../../../scripts/resource-packs.mjs)
