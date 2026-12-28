---
title: "Ricostruzione dei pacchetti degli analizzatori neurali"
description: "Confronta le dipendenze di Stanza e Hol-CCG, individua i file di partenza e verifica la riproducibilità dei pacchetti per il browser."
---

L’[editor](../../../docs/structure-tree.md#选择英语离线分析器) seleziona gli analizzatori inglesi installati in base al tipo di albero. I due pacchetti Stanza svolgono funzioni diverse e richiedono entrambi UDPipe, come AJ-BERT. Hol-CCG usa il proprio tokenizzatore. I [dizionari morfologici locali](../../../docs/tree-analyzers.md) sono distribuiti separatamente da questi modelli sintattici.

Sui dispositivi compatibili, la selezione automatica preferisce un parser [AJ-BERT](../../../scripts/tree-neural/aj-bert/README.md) completamente installato per le alberi di constituency in inglese. Il modello a 24 livelli utilizza nuclei in WebAssembly, nove frammenti compressi e un'installazione separata di UDPipe. I passi ONNX riportati qui sotto riguardano gli altri modelli.

## Dati necessari per riprodurre esattamente la compilazione {#inputs-for-an-exact-rebuild}

- Hol-CCG utilizza la versione [source revision 0213ca8](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26) e il punto di controllo [RoBERTa-base a 5d8a7ea](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4). Vengono utilizzate le regole presenti nel “treebank” del modello di origine.
- Stanza constituency utilizza i file dei modelli in inglese [pinned](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models). Il directory del checkpoint è il directory locale del modello `en` contenente `constituency/ptb3-revised_charlm.pt`, `pretrain/conll17.pt`, e sia `forward_charlm/1billion.pt` che `backward_charlm/1billion.pt`.
- Per le dipendenze Stanza usa una [revisione distinta del modello inglese](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models). Metti `pos/ewt_nocharlm.pt`, `depparse/ewt_nocharlm.pt` e `pretrain/conll17.pt` in una cartella `en` separata. [Esportatore](../../../scripts/tree-neural/export_dependency.py) controlla lo SHA-256 di tutti e tre i file prima di caricarli.
- Posiziona le dipendenze Python di Stanza e Hol-CCG in ambienti locali separati. Utilizza solamente i checkpoint fissati verificati quando si carica il file del modello nativo.
- Verifica i termini dei vettori [CoNLL 2017](../../../public/resources/tree-dependency-v1/README.md#word-vectors-and-noncommercial-use) indipendentemente dalla dichiarazione Apache-2.0 del repository del modello. Entrambe le versioni di Stanza utilizzano questi embedding. Verifica l'uso previsto e la distribuzione contro [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) prima di qualsiasi rilascio.
- Il browser utilizza l'edizione pinata di ONNX Runtime Web per CPU basata su WASM e i tokenizzatori di Hugging Face. I moduli integrati sono `dist/ort.wasm.bundle.min.mjs` e `dist/tokenizers.min.mjs`, con i riferimenti ai source-map rimossi. Usa il file `dist/ort-wasm-simd-threaded.wasm` originale della stessa build npm di ONNX Runtime. Durante la creazione dei pacchetti, Node esegue `scripts/portable-wasm.mjs` per verificare l’hash del file e sostituire i percorsi di compilazione nei messaggi diagnostici con percorsi relativi di pari lunghezza. Il codice eseguibile e i pesi del modello restano invariati.

## Preparazione e verifica {#stage-and-verify}

Crea gli ambienti Python separati con le rispettive dipendenze.

```sh
# Hol-CCG
python -m pip install 'torch==2.13.0' 'transformers==5.14.1' 'onnx==1.23.2' 'numpy==2.5.5'
# Stanza constituency
python -m pip install 'stanza==1.15.1' 'torch==2.15.0' 'onnx==1.23.2' 'numpy==2.5.5'
# Stanza dependency (Python 3.13)
python -m pip install 'stanza==1.15.1' 'torch==2.15.0' 'onnx==1.23.0' 'numpy==2.5.5'
```

Usa i file WASM, bundle e tokenizer corrispondenti dai pacchetti browser fissati.

```sh
npm pack onnxruntime-web@1.31.1 @huggingface/tokenizers@0.2.0
```

Esegui ogni exporter in un ambiente Python separato. Da radice del repository, indica gli esempi a input locali verificati e a directory di esportazione e staging fresche e esterne all'applicazione. `$ort_wasm` è il file originale in formato ONNX Runtime WASM. Per Hol-CCG, `$checkpoint` deve anche contenere i file del tokenizer.

```sh
python scripts/tree-neural/export_hol_ccg.py "$checkpoint" "$exported"
python scripts/tree-neural/package_models.py hol-ccg "$exported" "$ort_wasm" "$staged" --checkpoint "$checkpoint"

python scripts/tree-neural/export_stanza.py "$stanza_en" "$stanza_exported"
python scripts/tree-neural/package_models.py stanza "$stanza_exported" "$ort_wasm" "$stanza_staged"

python scripts/tree-neural/export_dependency.py "$dependency_en" "$dependency_exported"
python scripts/tree-neural/package_models.py dependency "$dependency_exported" "$ort_wasm" "$dependency_staged"
```

L'worker di dependency in inglese utilizza l'output di UDPipe originale per i confini delle parole, i lemma e il fallback. I due sessioni ONNX condividono una tabella di vettori quantizzati per righe. Worker espande solo le righe relative a questa frase, mappa gli indici XPOS del tagger nel vocabolario del parser e decodifica un albero a singolo radice mediante massimo spanning tree. Vedere il [notifica pack](../../../public/resources/tree-dependency-v1/README.md) e i [controlli del decoder](../../../tests/tree-dependency-decoder.test.mjs). Mantenere insieme il grafo, i metadati, i pezzi vettoriali e l'esecuzione in tempo reale. Per annullare l'operazione localmente, rimuovi solamente il pacchetto di dipendenze Stanza nel contenuto offline. Il pacchetto UDPipe autonomo continua a funzionare.

Quando si integra un pack verificato, conservare il suo README e le licenze. Rigenerare il manifesto offline e il catalogo di esecuzione con `npm run offline:manifest` e `npm run resources:catalogue`, poi eseguire nuovamente i controlli su riga di testo e editor offline. Stanza e Hol-CCG utilizzano download di librerie verificate separatamente. Vedi i [pacchetti di risorse](../../../community-content.md#reference-resources) e le [regressioni a nove viste](../../../tests/tree-nine-form-audit.test.ts).
