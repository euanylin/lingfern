---
title: "Segmentation et annotation linguistique du corpus local"
description: "Identifiez les modèles puis contrôlez en contexte les limites de phrases, les catégories grammaticales et les dépendances avant d’intégrer les passages retenus."
---

Vérifiez les limites des phrases, les catégories de mots (POS) et les dépendances dans un contexte. Un étiquetage seul ne peut pas établir un distrateur valide ou un niveau de maîtrise du learner.

La [autorisation de modèle](https://github.com/explosion/spacy-models/releases/tag/en_core_web_sm-3.8.0) spécifie la plage de valeurs de spaCy requise dans ses [metadonnées de compatibilité](https://raw.githubusercontent.com/explosion/spacy-models/master/meta/en_core_web_sm-3.8.0.json). Conservez les informations relatives à la bibliothèque, au modèle et à la source de formation, en même temps que ce fichier.

Réproduire dans un environnement isolé, avec la version pinnée de spaCy et le fichier binaire officiel du modèle. La liste des packages installés est private/corpus/spoken/nlp-environment.txt. Lancer à partir du répertoire du projet.

```sh
private/nlp-env/bin/python scripts/annotate-corpus.py private/corpus/spoken/processed.json private/corpus/spoken/nlp-annotations.jsonl --self-check
```

Utilisez un nouveau chemin de sortie. Gardez le modèle et les fichiers complementaires privés. Conservez exactement le texte affiché normalisé utilisé pour calculer les décalages.

## Intégration finale des passages {#final-passage-integration}

Reannoter chaque passage final après les modifications du texte. Vérifier les offsets, les droits d'origine et l'utilisation éditoriale avant d'admettre les métadonnées. Conserver l'identité de l'enregistrement, l'attribution et les droits de qualité. [Tests de plage](../../../tests/reading-annotations.test.ts)
