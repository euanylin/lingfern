---
title: "Compatibilité des fichiers Word à l’import et à l’export"
description: "Vérifiez les éléments modifiables d’un DOCX, les mises en forme conservées lors de l’export et les cas où une comparaison avec l’original reste nécessaire."
---

Utilisez **Fichiers → Ouvrir** ou déposez un document Word dans [Rédaction](../../../docs/writing.md). L'éditeur paginé lit directement le package Word. Une copie séparée au format Markdown fournit la recherche, les exports de texte et le contexte de l'Assistant. Ouvrir un fichier ne le modifie pas.

## Modification et exportation {#editing-and-export}

Utilisez **Insérer → Image**, déposez une image sur une page ou collez-la au point de curseur. Le module Rédaction insère des fichiers PNG, JPEG, GIF, WebP, BMP et SVG statiques dans leur format d'origine. Pour un arbre de structure, sélectionnez **SVG** dans le dialogue d'exportation de l'arbre. Les fichiers SVG doivent être auto-contenus et ne doivent pas dépasser 2 Mo. Les scripts, les animations et les ressources externes ne sont pas supportés.

Sélectionnez **DOCX** pour conserver le média d'origine. Utilisez un lecteur qui dispose d'un support natif du format intégré. Certains lecteurs plus anciens ne peuvent pas afficher SVG ou WebP. **Imprimer ou enregistrer en PDF** utilise le rendu d'impression du navigateur.

| Contenu | Comportement |
| --- | --- |
| DOCX inchangé | Enregistrer au format Word télécharge les octets d'origine. |
| Stricte Open XML | Les cartes de rédaction sont mappées vers des espaces nommés stricts vers un format Open XML transitoire dans la copie de travail. Le premier éditeur conserve l'emballage original pour une récupération. |
| Mots 97–2003 DOC | Le navigateur convertit les fichiers binaires pris en charge en DOCX. Il peut conserver du texte formaté, des tableaux, des sections, des en-têtes, des pieds de page et des images intégrées. Conservez le DOC d'origine séparément. Des champs complexes, des objets de dessin, l'historique de révision et le format de page peuvent être modifiés. Fichiers chiffrés ou protégés par écriture peuvent échouer à être importés. |
| DOCX éditable | L'éditeur paginé enregistre le package Word actuel. Il prend en charge le formatage de paragraphes et de caractères, la mise en page de la page, les tableaux, les images et les liens. |
| Photos | Les grandes images peuvent être omises dans le texte Markdown. Les images intégrées restent dans le fichier DOCX. L'ouverture du fichier ne télécharge pas les images liées. |
| Extraction de texte | Si la conversion HTML échoue mais que le moteur Word peut lire le document, la fonction Rédaction utilise le texte principal accepté pour la recherche et l'exportation en Markdown. Ce mode de rejet omet les formattages, les en-têtes, les marges et les notes. Tout dommage dans la source, comme une partie de note de bas de page manquante, peut empêcher une autre application d'ouvrir l'export. Utilisez **Modifier une copie du texte** pour créer un nouveau DOCX à partir du texte récupéré. |
| Éditeur de texte Assistant | La rédaction peut remplir des pages vides, réviser du texte, diviser ou fusionner des paragraphes ordinaires, et insérer des titres, des listes, des liens et des tableaux simples. Elle conserve l'ensemble original pour une récupération ultérieure. Les sections inchangées, les en-têtes, les pieds de page et les médias restent dans le fichier. |
| Assistant de formatage | L'Assistant peut appliquer différents paramètres aux titres, aux paragraphes et aux phrases courtes. Il peut modifier la police, la taille, l'accentuation, la couleur, la mise en surbrillance, l'indice ou l'exposant, l'alignement, la direction, l'espacement, les retraits et les paramètres de pagination. La mise en page nécessite une seule section et n'exige pas de sélection. |
| Texte de mot en dehors du corps | Demandez explicitement les en-têtes, les pieds de page, les notes de bas de page, les notes de fin ou les commentaires pour inclure leur texte brut référencé. L'Assistant peut remplacer une expression unique dans un paragraphe lorsque le format de source est clair. Les champs et l'historique des révisions sont exclus de ces modifications ciblées. |
| Limites de l'assistant | Les documents protégés, les champs, les révisions, les limites de format floues et les modifications dans des objets complexes peuvent empêcher une écriture sécurisée. Le module Rédaction vérifie le package avant de sauvegarder une modification effectuée par un assistant. Si l'écriture sécurisée échoue, le texte original reste en place. Vérifiez le texte proposé ou téléchargez-le au format Markdown. |
| Graphiques | La rédaction permet de créer des types de graphiques avec un tableau de calcul intégré. Reouvre la panneau graphique pour modifier les séries, les titres, la légende ou les couleurs. Les fichiers externes et les graphiques importés complexes bénéficient d'un support limité pour l'édition. |
| Vérification et mise en page | Les fichiers DOCX protégés et les documents dont la fonctionnalité « Track Changes » est activée peuvent être ouverts en lecture avec pagination et zoom, tant que le rendeur les prend en charge. Pour les modifier, modifiez les restrictions dans l'application de création, si vous en avez autorisation. |
| Recovery | Si l'éditeur ne peut ouvrir un package enregistré de manière sécurisée, effectuez une nouvelle tentative ou téléchargez séparément le DOCX et le Markdown. Lorsque **Modifier une copie du texte** est disponible, il crée un document distinct à partir du texte extrait. Les données de mise en page et de révision restent liées au document d'origine. Le JSON portable inclut les packages Word enregistrés. |
| Autres formats | HTML, RTF, ODT, DOC et impression/PDF appliquent des choix de police et de taille supportés. Les polices et les caractères disponibles influencent l'affichage. Markdown et texte brut transmettent du texte sans police ni mise en page. Utilisez DOCX pour préserver des graphiques éditable, vérifier les annotations et des layouts complexes. |

Sélectionnez **Enregistrer sous → Word (.docx) → Enregistrer** et conservez le fichier source. Ouvrez à nouveau l'export dans l'application de réception. Comparez les ruptures de page, les en-têtes et les pieds de page, l'orientation des sections, les champs, les modifications tracées et les légendes des graphiques avec le fichier source. Vérifiez l'arrangement de impression avec les polices prévues.

## Stockage local et vérification {#local-storage-and-validation}

**Enregistrer** enregistre le brouillon actuel dans ce navigateur. **Enregistrer sous** crée un fichier séparé. Pour déplacer un document Word éditable, exportez-le au format DOCX. Pour conserver le document enregistré avec son package d'origine, utilisez un JSON unique-document. Pour garder les points de contrôle locaux, utilisez une [sauvegarde de rédaction ou de profil](../../../docs/writing.md#storage-and-exchange).

La [limite de synchronisation](../../../docs/writing.md#github-sync) porte sur la révision encodée, y compris les fichiers Word et les images intégrées. Le document peut s’ouvrir et se sauvegarder en local même si la révision dépasse 220,000 octets en UTF-8. Si l’éditeur signale une révision uniquement locale, exportez-en une copie.

Les fichiers Word doivent être inférieurs à 24,000,000 octets. Un package DOCX peut contenir jusqu'à 350 entrées et s'agrandir à 32,000,000 octets. Les points de contrôle et les sauvegardes de rédaction ou de profils peuvent inclure à la fois le package original et le package édité. Utilisez des exports en JSON ou DOCX unique-document lorsque l'espace de sauvegarde d'un espace de travail est atteint.

Rédaction compare [les arbres OOXML d’EigenPal](https://github.com/eigenpal/docx-editor) avant le traitement. Les listes de noms d'espace et l'ordre des propriétés de parcours peuvent varier d'application à l'autre. L'éditeur vérifie le texte, la mise en forme et la structure, puis copie les parties du package non modifiées depuis la source. L'importation binaire de fichiers DOC utilise [documents.js](https://github.com/ExaDev/documents.js).

Ouverture et édition d'un fichier fonctionnent localement. Avec le synchronisation automatique activé, les révisions éligibles peuvent être envoyées après enregistrement. Vérifiez le texte sélectionné, les pièces jointes et la destination avant d'envoyer une requête à un assistant ou à un outil externe.
