---
title: "Segmentation et annotation linguistique du corpus local"
description: "Identifiez les modèles puis contrôlez en contexte les limites de phrases, les catégories grammaticales et les dépendances avant d’intégrer les passages retenus."
---

Vérifiez en contexte les limites des phrases, les catégories grammaticales et les dépendances. Une étiquette seule ne suffit ni à juger de la pertinence d’un distracteur ni à déterminer le niveau d’un apprenant.

La [fiche du modèle](https://github.com/explosion/spacy-models/releases/tag/en_core_web_sm-3.8.0) précise les versions de spaCy prises en charge dans ses [métadonnées de compatibilité](https://raw.githubusercontent.com/explosion/spacy-models/master/meta/en_core_web_sm-3.8.0.json). Conservez avec ce fichier les notices distinctes sur la bibliothèque, le modèle et les sources des données d’entraînement.

Utilisez un environnement isolé avec la version de spaCy indiquée et le fichier wheel officiel du modèle. La liste des paquets installés figure dans private/corpus/spoken/nlp-environment.txt. Exécutez la commande à la racine du projet.

```sh
private/nlp-env/bin/python scripts/annotate-corpus.py private/corpus/spoken/processed.json private/corpus/spoken/nlp-annotations.jsonl --self-check
```

Choisissez un nouveau chemin de sortie. Gardez le modèle et les fichiers annexes privés. Conservez à l’identique le texte normalisé affiché qui a servi à calculer les positions des caractères.

## Intégration finale des passages {#final-passage-integration}

Après toute modification du texte, annotez de nouveau chaque extrait définitif. Vérifiez les positions, les droits sur les sources et l’usage éditorial prévu avant d’intégrer les métadonnées. Conservez les identifiants et les crédits des enregistrements, ainsi que les restrictions d’utilisation liées à leur qualité. [Tests des plages de texte](../../../tests/reading-annotations.test.ts)
