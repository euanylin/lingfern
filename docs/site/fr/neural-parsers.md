---
title: "Reconstruction des paquets d’analyseurs neuronaux"
description: "Comparez les dépendances de Stanza et de Hol-CCG, réunissez les fichiers sources et vérifiez la reproductibilité des paquets destinés au navigateur."
---

L’[éditeur](../../../docs/structure-tree.md#选择英语离线分析器) sélectionne les parseurs en anglais installés, en fonction du type de texte. Les deux paquets Stanza ont des fonctions différentes. Tous deux nécessitent le paquet UDPipe, tout comme AJ-BERT. Hol-CCG utilise son propre tokenizer. Les [dictionnaires de morphologie locaux](../../../docs/tree-analyzers.md) sont fournis séparément par rapport à ces modèles syntaxiques.

Sur les appareils compatibles, le choix automatique privilégie un parseur [AJ-BERT](../../../scripts/tree-neural/aj-bert/README.md) complètement installé pour les arbres de constituants en anglais. Son modèle à 24 couches utilise des noyaux en WebAssembly, neuf fragments regroupés et une installation séparée de UDPipe. Les étapes ONNX ci-dessous concernent les autres modèles.

## Fichiers requis pour reproduire la compilation à l’identique {#inputs-for-an-exact-rebuild}

- Hol-CCG utilise la version de la source [0213ca8](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26) ainsi que le point de contrôle de la base RoBERTa, situé à l’adresse [5d8a7ea](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4). Les règles liées au modèle source sont également utilisées.
- Le système de scrutin utilise les fichiers anglais [pinned model files](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models). Répertoire de point de contrôle : le répertoire local du modèle `en` contenant `constituency/ptb3-revised_charlm.pt`, `pretrain/conll17.pt`, et les deux composants `forward_charlm/1billion.pt` et `backward_charlm/1billion.pt`.
- Stanza utilise un modèle anglais [révision séparée](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models). Mettez `pos/ewt_nocharlm.pt`, `depparse/ewt_nocharlm.pt` et `pretrain/conll17.pt` dans un répertoire distinct `en`. [L'exporteur](../../../scripts/tree-neural/export_dependency.py) vérifie le SHA-256 de tous les trois fichiers avant de les charger.
- Mettez les dépendances Python Stanza et Hol-CCG dans des environnements locaux séparés. Utilisez uniquement les points de contrôle verifiés et verrouillés lors du chargement des fichiers de modèles natifs.
- Vérifiez les termes de vecteurs [CoNLL 2017](../../../public/resources/tree-dependency-v1/README.md#word-vectors-and-noncommercial-use) indépendamment de la déclaration Apache-2.0 du dépôt de modèle. Les deux packs Stanza utilisent ces embeddings. Vérifiez l'utilisation prévue et la distribution selon [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) avant toute publication.
- Le navigateur utilise la version pinée de ONNX Runtime Web pour CPU basée sur WASM et les tokenizers de Hugging Face. Les modules intégrés sont `dist/ort.wasm.bundle.min.mjs` et `dist/tokenizers.min.mjs`, avec les références aux fichiers source-map supprimées. Utilisez le fichier `dist/ort-wasm-simd-threaded.wasm` d’origine de la même version npm d’ONNX Runtime. Lors de la création des paquets, Node exécute `scripts/portable-wasm.mjs` pour vérifier l’empreinte du fichier et remplacer les chemins de compilation des diagnostics par des chemins relatifs de même longueur. Le code exécutable et les poids du modèle restent inchangés.

## Préparation et vérification {#stage-and-verify}

Créer des environnements Python séparés avec leurs contraintes correspondantes.

```sh
# Hol-CCG
python -m pip install 'torch==2.13.0' 'transformers==5.14.1' 'onnx==1.23.2' 'numpy==2.5.5'
# Stanza constituency
python -m pip install 'stanza==1.15.1' 'torch==2.15.0' 'onnx==1.23.2' 'numpy==2.5.5'
# Stanza dependency (Python 3.13)
python -m pip install 'stanza==1.15.1' 'torch==2.15.0' 'onnx==1.23.0' 'numpy==2.5.5'
```

Utilisez les fichiers WASM, bundle et tokenizer correspondants des packages de navigateur verrouillés.

```sh
npm pack onnxruntime-web@1.31.1 @huggingface/tokenizers@0.2.0
```

Exécutez chaque exporteur dans son propre environnement Python. À partir du répertoire racine, pointez les exemples vers des entrées locales vérifiées et vers des répertoires d'exportation et de staging frais situés en dehors de l'application. `$ort_wasm` est le fichier original ONNX Runtime WASM. Pour Hol-CCG, `$checkpoint` doit également contenir les fichiers du tokeniseur.

```sh
python scripts/tree-neural/export_hol_ccg.py "$checkpoint" "$exported"
python scripts/tree-neural/package_models.py hol-ccg "$exported" "$ort_wasm" "$staged" --checkpoint "$checkpoint"

python scripts/tree-neural/export_stanza.py "$stanza_en" "$stanza_exported"
python scripts/tree-neural/package_models.py stanza "$stanza_exported" "$ort_wasm" "$stanza_staged"

python scripts/tree-neural/export_dependency.py "$dependency_en" "$dependency_exported"
python scripts/tree-neural/package_models.py dependency "$dependency_exported" "$ort_wasm" "$dependency_staged"
```

Le worker de dépendance en anglais utilise les bornes de mots, les lemmes et les valeurs par défaut provenant de l'output UDPipe. Deux sessions ONNX partagent un tableau de vecteurs quantifiés par lignes. Worker étend uniquement les lignes correspondant à cette phrase, traduit les indices XPOS du taggeur dans le vocabulaire du parser, et décode un arbre à racine unique par spanning tree maximal. Voir la [notification de paquet](../../../public/resources/tree-dependency-v1/README.md) et les [vérifications du décodeur](../../../tests/tree-dependency-decoder.test.mjs). Garder le graphe, les métadonnées, les chunks de vecteurs et l'exécution ensemble. Pour revenir en arrière localement, supprimez simplement le package de dépendance Stanza dans le contenu en mode hors ligne. Le package UDPipe autonome continue de fonctionner.

Lors de l'intégration d'un pack vérifié, conservez son attribution README et ses licences. Générez à nouveau le manifeste hors ligne et le catalogue de fonctionnement avec `npm run offline:manifest` et `npm run resources:catalogue`, puis exécutez à nouveau les vérifications raw-sentence et éditeur hors ligne. Stanza et Hol-CCG utilisent des téléchargements de bibliothèques vérifiés individuellement. Voir les [paquets de ressources](../../../community-content.md#reference-resources) et les [régressions à neuf vues](../../../tests/tree-nine-form-audit.test.ts).
