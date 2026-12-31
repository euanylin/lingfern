---
title: "Modification, enregistrement et export des arbres"
description: "Déplacez les nœuds et conservez une copie modifiable en JSON. Exportez le schéma en SVG, PNG ou PDF, ou insérez le code LaTeX dans un article."
---

1. Ouvrez un arbre dans [Arbre de structure](https://lingfern.com/library/trees) et conservez une copie de l’analyse initiale. Double-cliquez sur un nœud pour modifier son étiquette. Pour ajouter ou supprimer des nœuds, ouvrez le menu par un clic droit, un appui long ou `Shift+F10`.
2. Si l’option **Déplacement** est disponible, activez-la. Faites glisser un constituant sur son nouveau parent et appuyez sur `Échap` pour quitter ce mode. Vérifiez la position et l’ordre des mots. Au besoin, choisissez **Annuler**.
3. Choisissez **Enregistrer** et donnez un nom facile à retrouver. Ouvrez **Historique** en haut de la page [Bibliothèque](https://lingfern.com/library). Si des appareils ont enregistré des arbres différents sous ce nom, dépliez **Arbres enregistrés sous ce nom sur d’autres appareils** et téléchargez les copies à conserver au format JSON.
4. Choisissez **Exporter**. Prenez le JSON pour retravailler l’arbre, le SVG, le PNG ou le PDF pour des diapositives et LaTeX pour un article. Si le nom de fichier proposé est trop long, Lingfern le raccourcit et ajoute un identifiant court. Vous pouvez le modifier avant l’enregistrement sans changer l’arbre.

Dans **Exporter**, cliquez sur l’extension à côté du nom de fichier et choisissez **LaTeX**.

- **Insérer l’arbre dans un article** — Choisissez **Copier le préambule** et collez le contenu avant `\begin{document}`. Choisissez ensuite **Copier le code de l’arbre** et collez le code à l’endroit voulu dans le texte.
- **Compiler l’arbre seul** — Choisissez **Copier le document entier** et collez le contenu dans un fichier `.tex` vide. Le bouton **Télécharger** fournit le même code source. Compilez le fichier avec XeLaTeX.

## Vérifier les déplacements et les dépendances {#check}

Dans un arbre de constituants, activez **Flèches de déplacement** dans **Style** pour examiner la trace et le point d’arrivée. L’option n’apparaît que si la vue actuelle permet d’afficher une relation de déplacement ou un lien entre deux feuilles. Dans un arbre de dépendances, déplacer un mot change sa tête et conserve l’ordre des mots.

Les opérations possibles varient selon [les règles d’édition de chaque type d’arbre](doc:structure-tree).

> [!TIP]
> Un brouillon sans nom reste sur cet appareil. Nommez-le ou exportez et vérifiez son JSON avant de changer d’appareil. Une image ne conserve pas toutes les données d’édition.
