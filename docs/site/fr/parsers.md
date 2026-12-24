---
title: "Choix du type d’arbre, de la théorie et de l’analyseur"
description: "Sélectionnez un cadre théorique et un modèle local. Relancez l’analyse et consultez l’arbre actuel pour savoir quel analyseur a produit le résultat."
---

1. Entrez une courte phrase anglaise dans la vue syntaxique de [Arbre de structure](https://lingfern.com/library/trees). Choisissez un type d’arbre et comparez les préréglages de **Théorie**.
2. Pour ajouter un modèle, ouvrez [Bibliothèque](https://lingfern.com/library) → **Contenu hors ligne**. Sous **Références**, dépliez **Arbre syntaxique**. Sélectionnez le modèle et lancez le téléchargement. Les dépendances requises sont sélectionnées automatiquement.
3. De retour dans l’éditeur, ouvrez **Analyseur**. Gardez la sélection automatique ou choisissez un modèle installé. Utilisez **Règles intégrées** pour ignorer les modèles.
4. Sur un arbre généré encore intact, choisissez **Relancer l’analyse** et vérifiez **Arbre actuel**. L’installation ou le changement de modèle conserve l’arbre jusqu’à la prochaine analyse.

## Sélection automatique et solutions de repli {#check}

Sur un appareil compatible, l’analyse automatique en constituants anglais essaie les modèles prêts dans l’ordre AJ-BERT, Stanza, Charniak. Pour les dépendances, elle essaie Stanza puis UDPipe. CCG utilise Hol-CCG. Les règles prennent le relais si les ressources manquent ou si un contrôle échoue.

Le [comparatif des analyseurs anglais](doc:tree-engines) détaille les fichiers nécessaires à chaque modèle.

> [!TIP]
> AJ-BERT et les deux packs Stanza nécessitent UDPipe. Les choix sont locaux, par profil et type d’arbre. Conservez vos modifications manuelles dans une copie avant de comparer.
