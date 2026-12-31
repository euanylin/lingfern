---
title: "Ricostruzione dei pacchetti degli analizzatori neurali"
description: "Confronta le dipendenze di Stanza e Hol-CCG, individua i file di partenza e verifica la riproducibilità dei pacchetti per il browser."
---

L’[editor degli alberi](../../../docs/structure-tree.md#选择英语离线分析器) sceglie tra i parser inglesi installati in base al tipo di albero. I due pacchetti Stanza svolgono compiti diversi. Entrambi richiedono UDPipe, come AJ-BERT. Hol-CCG usa il proprio tokenizzatore. I [dizionari morfologici locali](../../../docs/tree-analyzers.md) sono distribuiti separatamente dai modelli sintattici.

Sui dispositivi compatibili, la selezione automatica preferisce un parser [AJ-BERT](../../../scripts/tree-neural/aj-bert/README.md) completamente installato per gli alberi di costituenti in inglese. Il modello a 24 livelli utilizza nuclei in WebAssembly, nove blocchi di parametri compressi e un'installazione separata di UDPipe. I passi ONNX riportati qui sotto riguardano gli altri modelli.

## Dati necessari per riprodurre esattamente la compilazione {#inputs-for-an-exact-rebuild}

- Hol-CCG usa il [codice sorgente di riferimento](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26), il [checkpoint di RoBERTa-base](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4) e le regole della treebank del modello originale.
- Per l’analisi in costituenti, Stanza usa i [file del modello inglese di riferimento](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models). La cartella locale `en` del modello deve contenere `constituency/ptb3-revised_charlm.pt`, `pretrain/conll17.pt`, `forward_charlm/1billion.pt` e `backward_charlm/1billion.pt`.
- Per le dipendenze Stanza usa una [revisione distinta del modello inglese](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models). Metti `pos/ewt_nocharlm.pt`, `depparse/ewt_nocharlm.pt` e `pretrain/conll17.pt` in una cartella `en` separata. [Esportatore](../../../scripts/tree-neural/export_dependency.py) controlla lo SHA-256 di tutti e tre i file prima di caricarli.
- Posiziona le dipendenze Python di Stanza e Hol-CCG in ambienti locali separati. Utilizza solamente i checkpoint fissati verificati quando si carica il file del modello nativo.
- Entrambi i pacchetti Stanza usano i vettori di parole di CoNLL 2017. Esamina [le loro condizioni d’uso](../../../public/resources/tree-dependency-v1/README.md#word-vectors-and-noncommercial-use) separatamente dalla dichiarazione Apache-2.0 nel repository del modello. Prima della pubblicazione verifica che l’uso e la distribuzione previsti rispettino [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).
- Il browser utilizza la versione specificata di ONNX Runtime Web per CPU basata su WASM e i tokenizzatori di Hugging Face. I moduli integrati sono `dist/ort.wasm.bundle.min.mjs` e `dist/tokenizers.min.mjs`, con i riferimenti ai source-map rimossi. Usa il file `dist/ort-wasm-simd-threaded.wasm` originale della stessa build npm di ONNX Runtime. Durante la creazione dei pacchetti, Node esegue `scripts/portable-wasm.mjs` per verificare l’hash del file e sostituire i percorsi di compilazione nei messaggi diagnostici con percorsi relativi di pari lunghezza. Il codice eseguibile e i pesi del modello restano invariati.

## Preparazione e verifica {#stage-and-verify}

Crea gli ambienti Python separati con le rispettive dipendenze.

```sh
# Hol-CCG
python -m pip install -r scripts/tree-neural/requirements/hol-ccg.txt
# Stanza constituency
python -m pip install -r scripts/tree-neural/requirements/stanza-constituency.txt
# Stanza dependency
python -m pip install -r scripts/tree-neural/requirements/stanza-dependency.txt
```

Usa i file WASM, bundle e tokenizer corrispondenti dai pacchetti browser fissati.

```sh
packages=$(mktemp -d)
xargs npm pack --pack-destination "$packages" < scripts/tree-neural/requirements/browser.txt
printf '%s\n' "$packages"
```

Esegui ogni esportatore nel proprio ambiente Python. Dalla radice del repository, indica negli esempi i file locali verificati e nuove cartelle di esportazione e preparazione esterne all’applicazione. `$ort_wasm` è il file WASM originale di ONNX Runtime. Per Hol-CCG, `$checkpoint` deve contenere anche i file del tokenizzatore.

Attiva l’ambiente virtuale di Hol-CCG. Imposta `PYTHONPATH` sul percorso assoluto della directory che contiene il pacchetto `holccg` nella copia locale della revisione indicata. Lo stesso interprete Python verifica l’importazione e la posizione del pacchetto prima dell’esportazione.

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

Il Worker per l’analisi delle dipendenze dell’inglese usa il risultato originale di UDPipe per i confini delle parole, i lemmi e l’analisi di riserva. Le due sessioni ONNX condividono una tabella di vettori quantizzati per riga. Il Worker espande solo le righe necessarie alla frase, converte gli indici XPOS dell’etichettatore nel vocabolario del parser e decodifica un albero ricoprente di peso massimo con un’unica radice. Consulta la [nota sul pacchetto](../../../public/resources/tree-dependency-v1/README.md) e i [controlli del decodificatore](../../../tests/tree-dependency-decoder.test.mjs). Mantieni insieme il grafo, i metadati, i blocchi di vettori e l’ambiente di esecuzione. Per tornare indietro in locale, rimuovi solo il pacchetto Stanza per le dipendenze in Contenuti offline. Il pacchetto indipendente UDPipe continua a funzionare.

Quando integri un pacchetto verificato, conserva il README con i riconoscimenti e le licenze. Rigenera il manifesto offline e il catalogo delle risorse di esecuzione con `npm run offline:manifest` e `npm run resources:catalogue`, poi ripeti i controlli sulle frasi non elaborate e sull’editor offline. I download di Stanza e Hol-CCG nella Biblioteca sono verificati singolarmente. Consulta i [pacchetti di risorse](../../../community-content.md#reference-resources) e i [test di regressione delle nove viste](../../../tests/tree-nine-form-audit.test.ts).
