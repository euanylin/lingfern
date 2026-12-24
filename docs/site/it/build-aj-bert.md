---
title: "Compilazione di AJ-BERT e verifica dell’inferenza offline"
description: "Riproduci i file compressi, confronta i risultati numerici e prova l’analisi in costituenti dell’inglese senza rete su un dispositivo compatibile."
---

Sui dispositivi compatibili, [selezione automatica](../../../public/tree-parser/README.md#aj-bert) utilizza AJ-BERT quando sia il modello che UDPipe sono pronti. Per un confronto isolato, seleziona esplicitamente il parser nell'editor e verifica l'engine attivo nell'albero generato.

I due kernel personalizzati in WebAssembly, i frammenti con nove parametri, il vocabolario e la descrizione tensoriale formano un modello versionato. Conserva i file [notifica e licenza del modello](../../../public/resources/tree-aj-bert-v1/README.md) insieme a esso. È necessario solamente il [pacchetto UDPipe](../../../public/resources/tree-parser-v1/README.md) per i tag POS. [Charniak](../../../public/resources/tree-constituency-v1/README.md) fornisce un fallback opzionale. Il percorso AJ non utilizza Stanza, vettori esterni o un server.

## Riprodurre il pacchetto {#reproduce-the-pack}

Usa input locali verificati fuori dai alberi pubblici e di rilascio. Imposta `inputs` su un percorso contenente questi due file. Nessun passo di costruzione o test scarica un checkpoint.

| File | Fonte | SHA-256 |
| --- | --- | --- |
| `ptb_bert_graph.pth` | [Checkpoint dell'autore a 2a1f6bc](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) | `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016` |
| `vocab.txt` | [BERT grande senza maiuscole](https://huggingface.co/google-bert/bert-large-uncased) | `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3` |

L'host di riferimento era macOS arm64 con Python 3.13.14, torch 2.13.0, numpy 2.5.1, tokenizers 0.21.4, Apple clang 21.0.0 (clang-2100.5.3.3), Zig 0.14.1 e Node 24.24.0. Utilizza le dipendenze JS installate nel progetto. L'esportatore controlla i digest di ingresso prima di caricarli sul CPU in modalità con pesi solo di PyTorch. Conserva solamente i parametri di inferenza e il vocabolario delle etichette.

Esegui dal root del repository. Usa un directory privata fresca `stage`. Fai clic su `python`, `clang` e `zig` sugli strumenti fissati o passa i percorsi del compilatore usando `--cc` e `--zig`.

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

La costruzione genera 320 frasi di calibrazione sintetiche con seme 1220 in batch di 16. Mantiene le layer 0 fino a 23 e utilizza i secondi momenti, l'ordine di attivazione discendente, 1.5% smorzamento, blocchi di 128 colonne e tre raffinamenti a scala riga. Gli embedding e le sei matrici principali per ogni layer di BERT utilizzano codici a 3 bit. Le tabelle di posizione, le proiezioni di compito e i livelli di grafi utilizzano i codici a 4 bit. Scale, bias e normalizzazione mantengono i valori a punto fluttuante. La ricerca della scala nativa utilizza l'ordine di riduzione veloce basato su matematica. L'implementazione dell'attenzione nel browser disattiva la contrazione e il calcolo veloce.

La dimensione prevista del parametro concatenato è 148,788,404 byte e lo SHA-256 è `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`. Differenze di compilazione o numeriche richiedono un'evaluazione aggiornata. Non sovrascrivere una versione rilasciata. Insieme, il [worker](../../../public/tree-parser/aj-bert-v1.js), il [decoder](../../../public/tree-parser/aj-bert-model-v1.js) e il manifest definiscono la struttura del modello, i kernels, il vocabolario e gli input POS. È necessario un nuovo formato che preveda script separati e versionati, regole di intestazione e percorsi degli asset.

## Controlli numerici e verifica offline {#numerical-checks-and-offline-acceptance}

Il primo comando sopra verifica l'aritmetica del kernel, lo scomposizione dei bit e l'attenzione, poi confronta il riutilizzo del grafo con il ricomputo completo e testa entrambe le vie SIMD su testo sintetico. Utilizza `--kernels` come secondo argomento dopo il percorso del pack per un'analisi rapida del kernel. Per il confronto opzionale di numeri float, utilizza un array privato di record in formato JSON con `id` e `text`. Mantieni tutti gli input a livello di frase e i risultati intermedi nel directory di staging privato.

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

Il controllo del float confronta gli ID di WordPiece e le estensioni delle parole. Una differenza negli azioni grafiche tra float e pesi quantizzati viene contata separatamente. Il grafo completo quantizzato, il grafo memorizzato e l'esecuzione rigorosa SIMD devono essere in accordo. Per l'acquisizione del caso 754, invia un array ordinato con `id`, `text` (o `source`) e opzionalmente `gold` nel formato annidato di Penn utilizzato dal [project scorer](../../../scripts/tree-constituency-evaluation.mjs). Lo script avvia un server in modalità loopback, installa i pacchetti reali, chiude la pagina di installazione e avvia il parser insieme al worker del editor in una pagina Chrome offline. Stampa solamente i risultati aggregati e i digested. Imposta `AJ_BENCH_PYTHON` su un interprete Python con psutil per campionare il massimo RSS di un singolo renderer ogni 25 ms.

L'esempio di misurazione utilizza posizioni a partire da uno 1–124, 430 e 452 nella sequenza 754. La prima richiesta include la lettura del modello memorizzato. Calcola la mediana e il valore P95 più vicino per il resto 125. Ruota i modi AJ, standard e light across tre processi browser freschi per modalità. Reporta la mediana e i risultati peggiori separatamente. L'installazione, la modifica su tutta la pagina e l'annullamento sono coperte dai [test nel browser](../../../tests/browser/tree-aj-bert.spec.ts).

## Creazione del pacchetto e ripristino {#packaging-and-rollback}

Mantenere i quattro file di attribuzione dal directory della versione accanto ai file generati 13. Registrare qualsiasi sostituzione in [risorse offline](../../../scripts/offline-resources.mjs), escluderla da [generazione ZIP](../../../scripts/resource-packs.mjs) e eseguire `npm run offline:manifest`, `npm run resources:catalogue`, `npm run offline:check`, `npm run packs:check` e `npm run resources:check`. Verifica [crediti per i componenti](../../../content/about-credits.json), CSP e il [libretto di rilascio](../../../docs/release-runbook.md) prima della distribuzione. Il pacchetto non include lo checkpoint originale, lo stato dell'ottimizzatore, il testo Penn Treebank o materiali per l'evaluazione.

Per interrompere l'uso di AJ-BERT in modalità locale, scegli un altro parser di constituency installato o le regole integrate. Funziona in modalità offline e conserva gli alberi modificati e le dipendenze installate. Torna alla selezione automatica per ripristinare l'ordine normale. In un rollback di release, smetti di offrire la versione interessata, mantieni intatti le versioni cache compatibili e ripristina gli script e il catalogo dell'ultima verifica. In caso di mancanza o di incompatibilità del pacchetto, si ricorre al parsing locale senza riparazione di rete.
