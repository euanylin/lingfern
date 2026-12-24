---
title: "Compilation d’AJ-BERT et vérification hors ligne"
description: "Reproduisez les fichiers compressés, comparez les résultats numériques et testez l’analyse en constituants de l’anglais sur un appareil compatible hors ligne."
---

Sur les appareils compatibles, [sélection automatique](../../../public/tree-parser/README.md#aj-bert) utilise AJ-BERT lorsque le modèle et UDPipe sont prêts. Pour une comparaison isolée, sélectionnez explicitement le parser dans l'éditeur et vérifiez l'engine actif sur l'arbre généré.

Les deux noyaux WebAssembly personnalisés, les neuf fragments de paramètres, le vocabulaire et la description du tenseur constituent une seule version du modèle. Conservez les fichiers [informations sur le modèle et licence](../../../public/resources/tree-aj-bert-v1/README.md) avec vous. Seul le paquet [UDPipe](../../../public/resources/tree-parser-v1/README.md) est nécessaire pour les étiquettes POS. [Charniak](../../../public/resources/tree-constituency-v1/README.md) offre une solution de récupération optionnelle. Le chemin AJ ne utilise pas Stanza, des vecteurs externes ni un serveur.

## Reproduire le paquet {#reproduce-the-pack}

Utilisez des entrées locales vérifiées en dehors des arbres publics et de publication. Définissez `inputs` sur un répertoire contenant ces deux fichiers. Aucune étape de build ou de test ne télécharge un checkpoint.

| Fichier | Source | SHA-256 |
| --- | --- | --- |
| `ptb_bert_graph.pth` | [Point d'authorisation à 2a1f6bc](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) | `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016` |
| `vocab.txt` | [BERT large non cappé](https://huggingface.co/google-bert/bert-large-uncased) | `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3` |

L'hôte de référence était macOS arm64 avec Python 3.13.14, torch 2.13.0, numpy 2.5.1, tokenizers 0.21.4, Apple clang 21.0.0 (clang-2100.5.3.3), Zig 0.14.1 et Node 24.24.0. Utilisez les dépendances JS installées dans le projet. L'exporteur vérifie les digests d'entrée avant de les charger sur CPU en mode sans poids de PyTorch. Il conserve uniquement les paramètres d'inference et le vocabulaire des étiquettes.

Lancez depuis le répertoire racine. Utilisez un répertoire privé `stage` vierge. Sélectionnez les points `python`, `clang` et `zig` dans les outils verrouillés ou transmettez les chemins du compilateur via `--cc` et `--zig`.

```sh
set -eu
tools=scripts/tree-neural/aj-bert
pack=public/resources/tree-aj-bert-v1
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1
for run in 1 2; do
  python "$tools/export.py" "$inputs" "$stage/model$run" --work "$stage/build$run"
done
for first in "$stage/model1/"*; do
  file=$(basename "$first")
  cmp "$first" "$stage/model2/$file"
  cmp "$first" "$pack/$file"
done
node "$tools/verify.mjs" "$stage/model1"
```

La génération produit 320 phrases de calibration synthétiques avec semence 1220 par lots de 16. Il conserve les couches 0 jusqu'à 23 et utilise les deuxièmes moments, l'ordre de désactivation descendante, 1.5% de damping, des blocs de 128 colonnes et trois affinements de ligne. Les embeddings et les six matrices principales par couche BERT utilisent des codes à 3 bits. Les tables de position, les projections de tâches et les couches de graphes utilisent des codes à 4 bits. Les échelles, les biais et la normalisation conservent les nombres à virgule flottante. La recherche d'échelle native utilise l'ordre de réduction rapide basé sur le calcul mathématique. L'implémentation de l'attention dans le navigateur désactive la contraction et le calcul mathématique rapide.

La taille attendue du paramètre concaténé est de 148,788,404 octets et l'hash SHA-256 est `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`. Des différences de compilation ou numériques nécessitent une évaluation renouvelée. Ne surécrivez pas une version publiée. Ensemble, le [worker](../../../public/tree-parser/aj-bert-v1.js), le [decoder](../../../public/tree-parser/aj-bert-model-v1.js) et le manifest définissent la structure du modèle, les kernels, le vocabulaire et les entrées POS. Un nouveau format nécessite des scripts séparément versionnés, des règles de header compatibles et des chemins d'accès aux assets.

## Vérifications numériques et validation hors ligne {#numerical-checks-and-offline-acceptance}

La commande ci-dessus vérifie l'arithmétique du noyau, le dépackaging des bits et l'attention, puis compare le réutilisation du graphe à un recalcul complet et teste les deux chemins SIMD sur du texte synthétique. Utilisez `--kernels` comme deuxième argument après le répertoire pack pour un contrôle rapide du noyau. Pour la comparaison facultative de flottants, utilisez un tableau privé de types en JSON avec `id` et `text`. Conservez toutes les entrées au niveau de la phrase et les résultats intermédiaires dans le répertoire de staging privé.

```sh
node --input-type=module - "$stage" <<'JS'
import { readFileSync, writeFileSync } from 'node:fs'
import { treebankTokens } from './public/tree-parser/hol-ccg-tokenizer-v1.js'
const dir = process.argv[2]
const data = JSON.parse(readFileSync(dir + '/speed.json', 'utf8'))
const tokens = data.map(({id, text}) => ({ id, leaves: treebankTokens(text) }))
writeFileSync(dir + '/leaves.json', JSON.stringify(tokens), { flag: 'wx' })
JS
python "$tools/reference.py" "$inputs" "$stage/leaves.json" "$stage/float.jsonl"
node "$tools/verify.mjs" "$pack" "$stage/leaves.json" "$stage/float.jsonl"
npm run build
npm run check:dist
for mode in aj standard light solo; do
  node "$tools/benchmark.mjs" "$mode" "$stage/speed.json"
done
```

La vérification du float compare les identifiants WordPiece et les fins de mots. Une différence dans les actions de graphe entre le float et les poids quantisés est comptée séparément. Le graphe complet quantisé, le graphe mis en cache et l'exécution strictement SIMD doivent être en accord. Pour l'acceptation du cas 754, transmettez un tableau ordonné contenant `id`, `text` (ou `source`) et éventuellement `gold` au format Penn imbriqué utilisé par le [scoreur du projet](../../../scripts/tree-constituency-evaluation.mjs). Le script lance un serveur en boucle, installe les packs réels, ferme la page d'installation et exécute le parser ainsi que le worker duéditeur dans une page Chrome en mode hors ligne. Il affiche uniquement les résultats agrégés et les résumés. Définir `AJ_BENCH_PYTHON` sur un interprète Python avec psutil afin de sampler la plus grande valeur de RSS d'un seul rendu every 25 ms.

L'échantillon de temps utilise des positions à indice commencant par 1 1–124, 430 et 452 dans la séquence 754. La première requête inclut la lecture du modèle mis en cache. Calculez la médiane et le percentile P95 par rang le plus proche sur les 125 restants. Rotez les modes AJ, standard et léger sur trois processus de navigateur frais par mode. Rapportez la médiane et les exécutions les plus lentes séparément. L'installation, l'édition en page complète et l'annulation sont couvertes par les [tests du navigateur](../../../tests/browser/tree-aj-bert.spec.ts).

## Création du paquet et retour arrière {#packaging-and-rollback}

Conserve les quatre fichiers d'attribution du répertoire de version aux côtés des fichiers générés 13. Enregistrez toute substitution dans [ressources hors ligne](../../../scripts/offline-resources.mjs), l'excluez de la génération [ZIP](../../../scripts/resource-packs.mjs) et exécutez `npm run offline:manifest`, `npm run resources:catalogue`, `npm run offline:check`, `npm run packs:check` et `npm run resources:check`. Vérifiez les informations relatives aux crédits liés aux composants ([Component Credits](../../../content/about-credits.json)), ainsi que le manuel de distribution ([Release Runbook](../../../docs/release-runbook.md)) avant la distribution. Le pack ne comprend pas le point de contrôle original, l’état de l’optimiseur, le texte de Penn Treebank, ni les matériaux d’évaluation.

Pour cesser d'utiliser AJ-BERT localement, sélectionnez un autre analyseur de constituants installé ou les règles intégrées. Ce fonctionnement est hors ligne et conserve les arbres modifiés ainsi que les dépendances installées. Retournez à un choix automatique pour restaurer l'ordre habituel. Lors d'un retour en arrière d'une version, arrêtez de la proposer, conservez intacts les versions cachées compatibles et restaurez les scripts et le catalogue de la dernière version vérifiée ensemble. En cas de manque ou d'incompatibilité d'un paquet, il rechute sur une analyse locale sans réparation réseau.
