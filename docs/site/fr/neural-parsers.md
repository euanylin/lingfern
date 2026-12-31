---
title: "Reconstruction des paquets d’analyseurs neuronaux"
description: "Comparez les dépendances de Stanza et de Hol-CCG, réunissez les fichiers sources et vérifiez la reproductibilité des paquets destinés au navigateur."
---

L’[éditeur](../../../docs/structure-tree.md#选择英语离线分析器) choisit parmi les analyseurs d’anglais installés selon le type d’arbre. Les deux packs Stanza ont des fonctions différentes. Tous deux nécessitent le pack UDPipe, tout comme AJ-BERT. Hol-CCG utilise son propre outil de segmentation. Les [dictionnaires de morphologie locaux](../../../docs/tree-analyzers.md) sont fournis séparément des modèles syntaxiques.

Sur les appareils compatibles, le choix automatique privilégie un parseur [AJ-BERT](../../../scripts/tree-neural/aj-bert/README.md) complètement installé pour les arbres de constituants en anglais. Son modèle à 24 couches utilise des noyaux en WebAssembly, neuf fragments regroupés et une installation séparée de UDPipe. Les étapes ONNX ci-dessous concernent les autres modèles.

## Fichiers requis pour reproduire la compilation à l’identique {#inputs-for-an-exact-rebuild}

- Hol-CCG utilise le [code source de référence](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26), le [point de contrôle RoBERTa-base](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4) et les règles du corpus arboré du modèle d’origine.
- Pour l’analyse en constituants, Stanza utilise les [fichiers du modèle anglais retenu](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models). Indiquez comme répertoire du point de contrôle le dossier local du modèle `en` qui contient `constituency/ptb3-revised_charlm.pt`, `pretrain/conll17.pt`, `forward_charlm/1billion.pt` et `backward_charlm/1billion.pt`.
- Pour l’analyse en dépendances, Stanza utilise [un autre jeu de fichiers du modèle anglais](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models). Placez `pos/ewt_nocharlm.pt`, `depparse/ewt_nocharlm.pt` et `pretrain/conll17.pt` dans un dossier `en` distinct. [L’exporteur](../../../scripts/tree-neural/export_dependency.py) vérifie l’empreinte SHA-256 de chacun des trois fichiers avant de les charger.
- Mettez les dépendances Python Stanza et Hol-CCG dans des environnements locaux séparés. Utilisez uniquement les points de contrôle vérifiés et verrouillés lors du chargement des fichiers de modèles natifs.
- Les deux packs Stanza utilisent les vecteurs de mots de CoNLL 2017. Examinez [leurs conditions d’utilisation](../../../public/resources/tree-dependency-v1/README.md#word-vectors-and-noncommercial-use) séparément de la mention Apache-2.0 du dépôt du modèle. Avant toute publication, vérifiez que l’usage et la diffusion prévus respectent [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).
- Le navigateur utilise la version spécifiée d’ONNX Runtime Web pour CPU basée sur WASM et les tokenizers de Hugging Face. Les modules intégrés sont `dist/ort.wasm.bundle.min.mjs` et `dist/tokenizers.min.mjs`, avec les références aux fichiers source-map supprimées. Utilisez le fichier `dist/ort-wasm-simd-threaded.wasm` d’origine de la même version npm d’ONNX Runtime. Lors de la création des paquets, Node exécute `scripts/portable-wasm.mjs` pour vérifier l’empreinte du fichier et remplacer les chemins de compilation des diagnostics par des chemins relatifs de même longueur. Le code exécutable et les poids du modèle restent inchangés.

## Préparation et vérification {#stage-and-verify}

Créer des environnements Python séparés avec leurs contraintes correspondantes.

```sh
# Hol-CCG
python -m pip install -r scripts/tree-neural/requirements/hol-ccg.txt
# Stanza constituency
python -m pip install -r scripts/tree-neural/requirements/stanza-constituency.txt
# Stanza dependency
python -m pip install -r scripts/tree-neural/requirements/stanza-dependency.txt
```

Utilisez les fichiers WASM, bundle et tokenizer correspondants des packages de navigateur verrouillés.

```sh
packages=$(mktemp -d)
xargs npm pack --pack-destination "$packages" < scripts/tree-neural/requirements/browser.txt
printf '%s\n' "$packages"
```

Exécutez chaque exporteur dans son propre environnement Python. Depuis la racine du dépôt, indiquez dans les exemples des fichiers locaux vérifiés et de nouveaux répertoires d’exportation et de préparation hors de l’application. `$ort_wasm` désigne le fichier WASM d’origine d’ONNX Runtime. Pour Hol-CCG, `$checkpoint` doit aussi contenir les fichiers du tokeniseur.

Activez l’environnement virtuel de Hol-CCG. Donnez à `PYTHONPATH` le chemin absolu du répertoire qui contient le paquet `holccg` dans la copie locale de la révision indiquée. Le même interpréteur Python vérifie l’importation et l’emplacement du paquet avant l’exportation.

```sh
(
  set -e
  export PYTHONPATH="/absolute/path/to/holccg-parent"
  python - <<'PY'
import os
from pathlib import Path
import holccg
from holccg import InferenceOptions, Parser

if not Path(holccg.__file__).resolve().is_relative_to(Path(os.environ["PYTHONPATH"]).resolve()):
    raise SystemExit("Unexpected holccg source")
PY
  python scripts/tree-neural/export_hol_ccg.py "$checkpoint" "$exported"
  python scripts/tree-neural/package_models.py hol-ccg "$exported" "$ort_wasm" "$staged" --checkpoint "$checkpoint"
)
```

```sh
python scripts/tree-neural/export_stanza.py "$stanza_en" "$stanza_exported"
python scripts/tree-neural/package_models.py stanza "$stanza_exported" "$ort_wasm" "$stanza_staged"

python scripts/tree-neural/export_dependency.py "$dependency_en" "$dependency_exported"
python scripts/tree-neural/package_models.py dependency "$dependency_exported" "$ort_wasm" "$dependency_staged"
```

Le Worker d’analyse en dépendances de l’anglais utilise le résultat initial d’UDPipe pour délimiter les mots, identifier les lemmes et fournir une analyse de secours. Les deux sessions ONNX partagent une table de vecteurs quantifiés par ligne. Le Worker ne reconstitue que les lignes nécessaires à la phrase, convertit les indices XPOS de l’étiqueteur dans le vocabulaire de l’analyseur et décode un arbre couvrant de poids maximal à racine unique. Consultez la [notice du pack](../../../public/resources/tree-dependency-v1/README.md) et les [tests du décodeur](../../../tests/tree-dependency-decoder.test.mjs). Conservez ensemble le graphe, les métadonnées, les blocs de vecteurs et l’environnement d’exécution. Pour revenir en arrière localement, retirez uniquement le pack Stanza d’analyse en dépendances dans Contenu hors ligne. Le pack UDPipe indépendant continue de fonctionner.

Lors de l’intégration d’un pack vérifié, conservez son fichier README d’attribution et ses licences. Régénérez le manifeste hors ligne et le catalogue des ressources d’exécution avec `npm run offline:manifest` et `npm run resources:catalogue`, puis relancez les tests sur les phrases brutes et dans l’éditeur hors ligne. Les téléchargements de Stanza et de Hol-CCG dans la Bibliothèque sont vérifiés individuellement. Consultez les [packs de ressources](../../../community-content.md#reference-resources) et les [tests de régression des neuf vues](../../../tests/tree-nine-form-audit.test.ts).
