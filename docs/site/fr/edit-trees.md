---
title: "Modification, enregistrement et export des arbres"
description: "Déplacez les nœuds et conservez une copie modifiable en JSON. Exportez le schéma en SVG, PNG ou PDF, ou insérez le code LaTeX dans un article."
---

1. Ouvrez un arbre dans [Arbre de structure](https://lingfern.com/library/trees). Conservez une copie de l’analyse initiale. Un clic droit ou un appui long sur un nœud permet de changer son étiquette, d’ajouter ou de supprimer des nœuds.
2. Activez **Déplacement**, faites glisser un constituant sur son nouveau parent et quittez avec `Échap`. Vérifiez la position et l’ordre des mots. Au besoin, choisissez **Annuler**.
3. Choisissez **Enregistrer** et donnez un nom facile à retrouver. Vérifiez l’historique en haut de [Bibliothèque](https://lingfern.com/library).
4. Choisissez **Exporter**. Prenez le JSON pour retravailler l’arbre, le SVG, le PNG ou le PDF pour des diapositives et LaTeX pour un article. Si le nom de fichier proposé est trop long, Lingfern le raccourcit et ajoute un identifiant court. Vous pouvez le modifier avant l’enregistrement sans changer l’arbre.

Dans **Exporter**, cliquez sur l’extension à côté du nom de fichier et choisissez **LaTeX**.

- **Insérer l’arbre dans un article** — Choisissez **Copier le préambule** et collez le contenu avant `\begin{document}`. Choisissez ensuite **Copier le code de l’arbre** et collez le code à l’endroit voulu dans le texte.
- **Compiler l’arbre seul** — Choisissez **Copier le document entier** et collez le contenu dans un fichier `.tex` vide. Le bouton **Télécharger** fournit le même code source. Compilez le fichier avec XeLaTeX.

## Vérifier les déplacements et les dépendances {#check}

Dans un arbre de constituants, activez **Flèches de déplacement** dans **Style** pour examiner la trace et le point d’arrivée. Dans un arbre de dépendances, déplacer un mot change sa tête et conserve l’ordre des mots.

Les opérations possibles varient selon [les règles d’édition de chaque type d’arbre](doc:structure-tree).

> [!TIP]
> Un brouillon sans nom reste sur cet appareil. Nommez-le ou exportez et vérifiez son JSON avant de changer d’appareil. Une image ne conserve pas toutes les données d’édition.
