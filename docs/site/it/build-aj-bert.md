---
title: "Compilazione di AJ-BERT e verifica dell’inferenza offline"
description: "Riproduci i file compressi, confronta i risultati numerici e prova l’analisi in costituenti dell’inglese senza rete su un dispositivo compatibile."
---

Sui dispositivi compatibili, la [selezione automatica](../../../public/tree-parser/README.md#aj-bert) utilizza AJ-BERT quando sia il modello che UDPipe sono pronti. Per un confronto isolato, seleziona esplicitamente il parser nell'editor e verifica il motore attivo nell’albero generato.

I due kernel personalizzati in WebAssembly, i nove file di parametri, il vocabolario e la descrizione tensoriale formano un modello versionato. Conserva gli [avvisi e i file di licenza del modello](../../../public/resources/tree-aj-bert-v1/README.md) insieme a esso. È necessario solamente il [pacchetto UDPipe](../../../public/resources/tree-parser-v1/README.md) per i tag POS. [Charniak](../../../public/resources/tree-constituency-v1/README.md) fornisce un fallback opzionale. Il percorso AJ non utilizza Stanza, vettori esterni o un server.

## Riprodurre il pacchetto {#reproduce-the-pack}

Usa input locali verificati al di fuori delle cartelle pubbliche e di quelle destinate al rilascio. Imposta `inputs` su un percorso contenente questi due file. Nessun passo di costruzione o test scarica un checkpoint.

| File | Fonte | SHA-256 |
| --- | --- | --- |
| `ptb_bert_graph.pth` | [Checkpoint dell'autore a 2a1f6bc](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) | `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016` |
| `vocab.txt` | [BERT large uncased](https://huggingface.co/google-bert/bert-large-uncased) | `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3` |

Usa la [configurazione degli strumenti](../../../scripts/tree-neural/aj-bert/toolchain.json) e le dipendenze JavaScript installate nel progetto. L’esportatore verifica gli hash dei file di input e carica i pesi sulla CPU con la modalità «weights only» di PyTorch. Conserva solo i parametri di inferenza e le etichette.

Esegui i comandi dalla radice del repository con una nuova directory privata per `stage`. Verifica che `python`, `clang` e `zig` puntino agli strumenti indicati. Puoi anche specificare i percorsi dei compilatori con `--cc` e `--zig`.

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

La build genera 320 frasi sintetiche di calibrazione in lotti di 16 con seme 1220. Mantiene gli strati da 0 a 23 e usa momenti del secondo ordine, ordine decrescente di attivazione, smorzamento dell’1,5 % e blocchi di 128 colonne. Affina tre volte il fattore di scala di ogni riga. Gli embedding lessicali e le sei matrici principali di ogni strato di BERT usano codici a 3 bit. Le tabelle di posizione, le proiezioni specifiche del compito e gli strati del grafo usano codici a 4 bit. I fattori di scala, i bias e i parametri di normalizzazione restano in virgola mobile. La ricerca nativa dei fattori di scala mantiene l’ordine di riduzione originale di fast-math. L’implementazione del meccanismo di attenzione nel browser disattiva la contrazione delle operazioni in virgola mobile e fast-math.

I file di parametri concatenati devono occupare 148.788.404 byte e avere hash SHA-256 `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`. Se cambia il compilatore o i risultati numerici differiscono, ripeti la valutazione. Non sovrascrivere una versione pubblicata. Il [Web Worker](../../../public/tree-parser/aj-bert-v1.js), il [decodificatore](../../../public/tree-parser/aj-bert-model-v1.js) e il manifest determinano insieme la struttura del modello, i kernel, il vocabolario e gli input per le parti del discorso. Un nuovo formato richiede script, regole di intestazione e percorsi delle risorse compatibili e versionati separatamente.

## Controlli numerici e verifica offline {#numerical-checks-and-offline-acceptance}

L’ultimo comando del blocco precedente esegue `verify.mjs`. Lo script controlla l’aritmetica dei kernel, l’estrazione dei bit e il meccanismo di attenzione, poi confronta il riutilizzo del grafo con il ricomputo completo e testa entrambe le vie SIMD su testo sintetico. Utilizza `--kernels` come secondo argomento dopo il percorso del pack per un'analisi rapida del kernel. Per il confronto facoltativo in virgola mobile, salva in `$stage/speed.json` un array JSON privato di record con `id` e `text`. Mantieni tutti gli input a livello di frase e i risultati intermedi nella cartella privata di staging.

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

Lo script `verify.mjs` verifica gli ID di WordPiece e le posizioni finali delle parole. `matchingFloatActions` indica il numero di esempi in cui il modello con pesi in virgola mobile e quello con pesi quantizzati producono la stessa sequenza completa di azioni per costruire l’albero. Con i pesi quantizzati, il ricalcolo completo del grafo, il riutilizzo del grafo in cache e l’esecuzione in modalità SIMD stretta devono produrre alberi identici.

Per verificare i 754 esempi, passa a `benchmark.mjs` un array ordinato di record con `id` e `text` (o `source`). Il punteggio F1 viene calcolato solo se ogni record include anche `gold` nel formato Penn annidato usato dal [valutatore del progetto](../../../scripts/tree-constituency-evaluation.mjs). Lo script avvia un server in modalità loopback, installa i pacchetti reali, chiude la pagina di installazione e avvia il parser insieme al worker compilato dell’editor in una pagina Chrome offline. Stampa solamente i risultati aggregati e le impronte hash. Imposta `AJ_BENCH_PYTHON` su un interprete Python con psutil per campionare il massimo RSS di un singolo renderer ogni 25 ms.

Per misurare i tempi, estrai un campione separato dall’insieme completo di 754 esempi.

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

Mantieni lo stesso ordine delle frasi per ogni confronto. Numera i 754 casi a partire da 1 e seleziona le posizioni 1–124, 430 e 452 per misurare i tempi. La prima richiesta include la lettura del modello dalla cache. Calcola la mediana e il 95º percentile con il metodo del rango più vicino sulle 125 misure rimanenti. Alterna l’ordine delle modalità AJ, standard e leggera in tre cicli, avviando a ogni ciclo un nuovo processo del browser per ciascuna modalità. Riporta separatamente la mediana e l’esecuzione peggiore. I [test nel browser](../../../tests/browser/tree-aj-bert.spec.ts) coprono l’installazione, la modifica a pagina intera e l’annullamento.

## Creazione del pacchetto e ripristino {#packaging-and-rollback}

Conserva i quattro file di attribuzione della cartella della versione insieme ai 13 file generati. Registra ogni versione sostitutiva nelle [risorse offline](../../../scripts/offline-resources.mjs), escludila dalla [generazione degli ZIP](../../../scripts/resource-packs.mjs) ed esegui `npm run offline:manifest`, `npm run resources:catalogue`, `npm run offline:check`, `npm run packs:check` e `npm run resources:check`. Prima della distribuzione verifica i [crediti dei componenti](../../../content/about-credits.json), la CSP e la [guida al rilascio](../../../docs/release-runbook.md). Il pacchetto non include il checkpoint originale, lo stato dell’ottimizzatore, i testi della Penn Treebank o i materiali di valutazione.

Per interrompere l'uso di AJ-BERT in modalità locale, scegli un altro analizzatore a costituenti installato o le regole integrate. Funziona in modalità offline e conserva gli alberi modificati e le dipendenze installate. Torna alla selezione automatica per ripristinare l'ordine normale. In un rollback di release, smetti di offrire la versione interessata, conserva intatte le versioni compatibili in cache e ripristina insieme gli ultimi script e il catalogo verificati. Se il pacchetto manca o non è compatibile, l’editor usa un altro metodo di analisi locale senza tentare una riparazione tramite la rete.
