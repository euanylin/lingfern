---
title: "Compilation d’AJ-BERT et vérification hors ligne"
description: "Reproduisez les fichiers compressés, comparez les résultats numériques et testez l’analyse en constituants de l’anglais sur un appareil compatible hors ligne."
---

Sur les appareils compatibles, la [sélection automatique](../../../public/tree-parser/README.md#aj-bert) utilise AJ-BERT lorsque le modèle et UDPipe sont prêts. Pour une comparaison isolée, sélectionnez explicitement l’analyseur dans l’éditeur et vérifiez le moteur actif sur l’arbre généré.

Les deux noyaux WebAssembly spécifiques, les neuf fichiers de paramètres, le vocabulaire et la description des tenseurs forment un modèle versionné. Conservez les [mentions et fichiers de licence du modèle](../../../public/resources/tree-aj-bert-v1/README.md) avec celui-ci. Seul le paquet distinct [UDPipe](../../../public/resources/tree-parser-v1/README.md) est requis pour les étiquettes grammaticales. [Charniak](../../../public/resources/tree-constituency-v1/README.md) peut servir de solution de repli. AJ n’utilise ni Stanza, ni vecteurs externes, ni serveur.

## Reproduire le paquet {#reproduce-the-pack}

Utilisez des entrées locales vérifiées en dehors des répertoires publics et de ceux destinés à la publication. Définissez `inputs` sur un répertoire contenant ces deux fichiers. Aucune étape de build ou de test ne télécharge un checkpoint.

| Fichier | Source | SHA-256 |
| --- | --- | --- |
| `ptb_bert_graph.pth` | [Point de contrôle des auteurs à la révision 2a1f6bc](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) | `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016` |
| `vocab.txt` | [BERT large uncased](https://huggingface.co/google-bert/bert-large-uncased) | `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3` |

Utilisez la [chaîne d’outils de référence](../../../scripts/tree-neural/aj-bert/toolchain.json) et les dépendances JavaScript installées dans le projet. L’exportateur vérifie les empreintes des fichiers, charge les poids sur le processeur en mode « weights only » de PyTorch et ne garde que les paramètres d’inférence et les étiquettes.

Exécutez les commandes à la racine du dépôt avec un nouveau répertoire privé pour `stage`. Vérifiez que `python`, `clang` et `zig` désignent les outils indiqués. Vous pouvez aussi préciser les chemins des compilateurs avec `--cc` et `--zig`.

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

La compilation génère 320 phrases synthétiques d’étalonnage par lots de 16 avec la graine aléatoire 1220. Elle conserve les couches 0 à 23 et utilise les moments d’ordre deux, un ordre décroissant d’activation, un amortissement de 1,5 % et des blocs de 128 colonnes. Le facteur d’échelle de chaque ligne est affiné trois fois. Les plongements lexicaux et les six matrices principales de chaque couche BERT utilisent des codes sur 3 bits. Les tables de position, les projections propres à la tâche et les couches du graphe utilisent des codes sur 4 bits. Les facteurs d’échelle, les biais et les paramètres de normalisation restent en virgule flottante. La recherche native des facteurs d’échelle conserve l’ordre de réduction d’origine de fast-math. Dans le navigateur, l’implémentation du mécanisme d’attention désactive la contraction des opérations en virgule flottante et fast-math.

Les fichiers de paramètres concaténés doivent occuper 148 788 404 octets et avoir pour empreinte SHA-256 `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`. Une différence de compilateur ou de résultats numériques impose une nouvelle évaluation. N’écrasez jamais une version publiée. Le [Web Worker](../../../public/tree-parser/aj-bert-v1.js), le [décodeur](../../../public/tree-parser/aj-bert-model-v1.js) et le manifeste déterminent ensemble la structure du modèle, les noyaux, le vocabulaire et les entrées d’étiquetage grammatical. Un nouveau format exige des scripts, des règles d’en-tête et des chemins de ressources compatibles et versionnés séparément.

## Vérifications numériques et validation hors ligne {#numerical-checks-and-offline-acceptance}

La dernière commande du bloc précédent exécute `verify.mjs`. Le script teste l’arithmétique des noyaux, l’extraction des bits et le mécanisme d’attention. Il compare ensuite la réutilisation du graphe à un recalcul complet et teste les deux chemins SIMD sur du texte synthétique. Pour une vérification rapide des noyaux, passez `--kernels` en deuxième argument, après le répertoire du paquet. Pour la comparaison facultative en virgule flottante, enregistrez dans `$stage/speed.json` un tableau JSON privé d’enregistrements contenant `id` et `text`. Conservez toutes les entrées par phrase et les résultats intermédiaires dans le répertoire privé de préparation.

```sh
node --input-type=module - "$stage" <<'JS'
import { readFileSync, writeFileSync } from 'node:fs'
import { treebankTokens } from './public/tree-parser/hol-ccg-tokenizer-v1.js'
const dir = process.argv[2]
const data = JSON.parse(readFileSync(dir + '/speed.json', 'utf8'))
const tokens = data.map(({id, text, source}) => ({ id, leaves: treebankTokens(text ?? source) }))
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

Le script `verify.mjs` vérifie les identifiants WordPiece et les positions de fin de mot. `matchingFloatActions` indique le nombre d’exemples pour lesquels les modèles à poids en virgule flottante et à poids quantifiés produisent exactement la même séquence d’actions pour construire l’arbre. Avec les poids quantifiés, le recalcul complet du graphe, sa réutilisation en cache et l’exécution en mode SIMD strict doivent produire des arbres identiques.

Pour évaluer les 754 exemples, transmettez à `benchmark.mjs` un tableau ordonné d’enregistrements contenant `id` et `text` (ou `source`). Le score F1 n’est calculé que si chaque enregistrement contient aussi `gold` au format Penn imbriqué utilisé par le [script d’évaluation du projet](../../../scripts/tree-constituency-evaluation.mjs). Le script lance un serveur sur l’adresse de bouclage locale, installe les packs réels, ferme la page d'installation et exécute l’analyseur ainsi que le worker compilé de l’éditeur dans une page Chrome en mode hors ligne. Il affiche uniquement les résultats agrégés et les empreintes de hachage. Pour relever toutes les 25 ms la mémoire résidente (RSS) du processus de rendu qui en utilise le plus, faites pointer `AJ_BENCH_PYTHON` vers un interpréteur Python doté de psutil.

Pour mesurer les temps d’exécution, prélevez un échantillon distinct dans le jeu complet de 754 exemples.

```sh
node --input-type=module - "$stage" <<'JS'
import { readFileSync, writeFileSync } from 'node:fs'
const dir = process.argv[2]
const data = JSON.parse(readFileSync(dir + '/speed.json', 'utf8'))
if (!Array.isArray(data) || data.length !== 754) throw Error('Expected 754 cases')
const sample = [...data.slice(0, 124), data[429], data[451]]
writeFileSync(dir + '/timing.json', JSON.stringify(sample), { flag: 'wx' })
JS
for mode in aj standard light  standard light aj  light aj standard; do
  node "$tools/benchmark.mjs" "$mode" "$stage/timing.json"
done
```

Conservez le même ordre des phrases pour chaque comparaison. Numérotez les 754 exemples à partir de 1 et sélectionnez les positions 1 à 124, 430 et 452 pour le chronométrage. La première requête inclut la lecture du modèle en cache. Sur les 125 mesures restantes, calculez la médiane et le 95ᵉ centile par la méthode du rang le plus proche. Alternez l’ordre des modes AJ, standard et léger sur trois séries en lançant à chaque fois un nouveau processus de navigateur par mode. Présentez séparément la médiane et l’exécution la plus lente. Les [tests dans le navigateur](../../../tests/browser/tree-aj-bert.spec.ts) couvrent l’installation, la modification en pleine page et l’annulation.

## Création du paquet et retour arrière {#packaging-and-rollback}

Conservez les quatre fichiers d’attribution du répertoire de la version avec les 13 fichiers générés. Enregistrez chaque version de remplacement dans les [ressources hors ligne](../../../scripts/offline-resources.mjs), excluez-la de la [génération des ZIP](../../../scripts/resource-packs.mjs) et exécutez `npm run offline:manifest`, `npm run resources:catalogue`, `npm run offline:check`, `npm run packs:check` et `npm run resources:check`. Vérifiez les [crédits des composants](../../../content/about-credits.json), la CSP et le [guide de publication](../../../docs/release-runbook.md) avant la distribution. Le paquet ne comprend ni le point de contrôle d’origine, ni l’état de l’optimiseur, ni des textes de la Penn Treebank ou du matériel d’évaluation.

Pour cesser d'utiliser AJ-BERT localement, sélectionnez un autre analyseur de constituants installé ou les règles intégrées. Ce fonctionnement est hors ligne et conserve les arbres modifiés ainsi que les dépendances installées. Retournez à un choix automatique pour restaurer l'ordre habituel. Lors d'un retour en arrière d'une version, arrêtez de la proposer, conservez intactes les versions compatibles en cache et restaurez les scripts et le catalogue de la dernière version vérifiée ensemble. Si le paquet manque ou est incompatible, l’éditeur recourt à une autre analyse locale sans tenter de réparation par le réseau.
