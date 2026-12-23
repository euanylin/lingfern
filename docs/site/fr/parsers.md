---
title: "Choisir une théorie et un analyseur local"
description: "Distinguez les hypothèses qui déterminent la présentation d’un arbre de l’outil qui analyse la phrase."
---

1. Entrez une courte phrase anglaise dans la vue syntaxique de [Arbre de structure](https://lingfern.com/library/trees). Choisissez un type d’arbre et comparez les préréglages de **Théorie**.
2. Pour ajouter un modèle, ouvrez [Bibliothèque](https://lingfern.com/library) → **Contenu hors ligne**. Sous **Références**, dépliez **Arbre syntaxique**. Sélectionnez le modèle et lancez le téléchargement. Les dépendances requises sont sélectionnées automatiquement.
3. De retour dans l’éditeur, ouvrez **Analyseur**. Gardez la sélection automatique ou choisissez un modèle installé. Utilisez **Règles intégrées** pour ignorer les modèles.
4. Sur un arbre généré encore intact, choisissez **Relancer l’analyse** et vérifiez **Arbre actuel**. L’installation ou le changement de modèle conserve l’arbre jusqu’à la prochaine analyse.

## Pourquoi un autre analyseur a-t-il été utilisé ? {#check}

Sur un appareil compatible, l’analyse automatique en constituants anglais essaie les modèles prêts dans l’ordre AJ-BERT, Stanza, Charniak. Pour les dépendances, elle essaie Stanza puis UDPipe. CCG utilise Hol-CCG. Les règles prennent le relais si les ressources manquent ou si un contrôle échoue.

> [!TIP]
> AJ-BERT et les deux packs Stanza nécessitent UDPipe. Les choix sont locaux, par profil et type d’arbre. Conservez vos modifications manuelles dans une copie avant de comparer.
