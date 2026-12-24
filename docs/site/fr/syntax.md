---
title: "Construction et lecture d’un arbre syntaxique en anglais"
description: "Analysez « The birds sing. » en constituants et en dépendances. Repérez le groupe nominal et le groupe verbal, puis la relation entre le sujet et le verbe."
---

1. Ouvrez [Arbre de structure](https://lingfern.com/library/trees). Si le titre indique **Arbre morphologique**, sélectionnez-le pour passer à **Arbre syntaxique**. Choisissez un arbre de constituants.
2. Saisissez `The birds sing.` et appuyez sur `Entrée`. Pour aller à la ligne, utilisez `Maj+Entrée`.
3. Lisez les mots au bas de l’arbre, vérifiez leur ordre et le point final. Remontez les branches pour voir le groupe nominal `The birds` et le verbe `sing` dans le groupe verbal.
4. Dans **Analyseur**, consultez **Arbre actuel** pour identifier l’analyseur utilisé. Pour conserver le résultat, choisissez **Enregistrer** et donnez un nom à l’arbre.

![Arbre de constituants de The birds sing. où The et birds sont réunis sous la même branche](/docs-media/fr/syntax.webp)

## Constituants et dépendances {#check}

Les branches de `The` et de `birds` se rejoignent au nœud `NP`. Ce groupe nominal tout entier est le sujet de la phrase. Au même niveau, `VP` désigne le groupe verbal.

Passez à l’arbre de dépendances. L’étiquette `nsubj` indique que `birds` est le sujet du verbe `sing`. L’étiquette `det` indique que `The` est le déterminant de `birds`.

Pour comparer les résultats, [identifiez l’analyseur utilisé](doc:parsers). Pour une publication, [modifiez les nœuds et exportez le code LaTeX](doc:edit-trees).

> [!TIP]
> L’anglais peut être analysé sur l’appareil. Si la langue ou le type d’arbre ne dispose pas d’analyseur local, Entrée peut transmettre votre texte à l’assistant configuré. Vérifiez l’indication avant de valider.
