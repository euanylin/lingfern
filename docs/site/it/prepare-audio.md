---
title: "Preparazione dei materiali di ascolto in inglese con Colab"
description: "Scegli la procedura in base alla fonte, elabora le registrazioni in un ambiente dedicato e controlla l’ambito d’uso di raccolte come FLEURS."
---

Usa il CLI di Colab configurato e un runtime proprietario della task. Segui i [limiti del corpus](../../../content/corpus/README.md#review-scope) per gli input pubblici, privacy, hardware e accettazione. Il [contenuto della comunità](../../../community-content.md) possiede il packaging locale. Verifica i hash del manifesto e del codice durante l'interpretazione dei record di preparazione.

## Scegliere la procedura adatta alla fonte {#choose-a-source-specific-pipeline}

Leggi i manifesti di input e i contenuti dei repository. Ripropri le acquisizioni che corrispondono ai byte e al range richiesti.

| Ambito | Stadi esistenti, in ordine di dipendenza |
|---|---|
| LibriSpeech test-clean | `listening-expansion-colab.py` → `listening-asr-colab.py` → `listening-original-text-colab.py` → `listening-candidates-colab.mjs` |
| Corretti i paia programma/audit ufficiali dell'agenzia | `listening-agency-colab.py` → `listening-agency-asr-colab.py` → `listening-candidates-colab.mjs` |
| FLEURS Inglese | `fleurs-listening-allowlist.json` → `listening-fleurs-colab.py --stage self-test` → `--stage acquire --workers 4`. L'acquisizione lascia tutti i candidati mantenuti |
| LibriSpeech train-clean-360 | `listening-diverse-scope.json` → `listening-diverse-colab.py --stage self-test` → `--stage run`. Usare `--partition train-clean-360` per le fasi di scala pertinenti |
| LibriSpeech train-clean-100 | `listening-scale-colab.py --stage acquire` → `--stage text` → `--stage asr` → `listening-scale-candidates-colab.py` → `listening-scale-export.py --stage export --source-parts` |

Mantieni integra la versione originale FLAC, trascrizione, metadati, edizione e prova dei diritti. Decodifica completamente gli originali e conserva i guardrail di host ufficiale, estrazione, identità e prerequisiti di origine.

L'ASR indipendente è diagnostico. Registrare la revisione del modello e i hash dei file, le dipendenze, le impostazioni e il dispositivo. Conservare `word_timestamps=True`, VAD disabilitato e dimensione del beam 1 nel modello esistente a meno che una modifica approvata non presenti nuovi elementi di confronto. Utilizzare i diagnosi memorizzati solo quando i hash del modello, delle opzioni e della fonte coincidono. Scegliere l'hardware in base al throughput misurato.

## Valutare l’idoneità dell’audio preparato {#qualify-prepared-audio}

Mantieni i candidati privati e in attesa attraverso l'adesione alla fonte. Registrati il lavoro originale e il testo esatto, separa il testo regionale e i diritti di registrazione, allinea il transcript continuo/evidenza, decodifica completa, campione e limiti temporali, margini tecnici e contesto della fonte. Mantieni opere fortemente religiose e contesti non risolti come acquisiti. Verifica separatamente musica e voci di terze parti. Conserva i transcript in maiuscolo e associa il testo visualizzato ai tratti originali esatti. Evita di incollare o completare.

Verifica le lezioni e la valutazione ammissibili, radici originali distinte per la stessa operazione, e l'installazione del riproduzione offline, ricerca e salvataggio/recupero delle risposte. Registrare il dispositivo effettivo e l'ambiente di test. L'accordo ASR, il decodificatore, il licenziamento del dataset e il riproduzione riguardano ciascuno il proprio ambito. Conservare i metadati dell'ascolto e i rilasci originali. L'accesso utilizza la fonte, i diritti, l'allineamento, i media e i controlli didattici elencati qui.

## Ambito dei dati pubblici in inglese di FLEURS {#fleurs-english-public-input-scope}

L’[elenco di permessi pubblici](../../../scripts/fleurs-listening-allowlist.json) regola il processo di acquisizione. Ogni articolo coinvolto deve avere dei diritti esclusivi e delle prove riguardo alla sua origine. È necessario distinguere i vari lavori, dopo aver identificato le loro origini. Tutte le voci ancora in sospeso devono essere mantenute in sospeso. [Carta della fonte](https://huggingface.co/datasets/google/fleurs/blob/d7c758a6dceecd54a98cac43404d3d576e721f07/README.md)

Carica solamente l'elenco pubblico dei permessi fissi e i script di elaborazione nel runtime proprietario della task; esegui tramite il CLI di Colab configurato, senza utilizzare Drive o input privati dei learner:

```sh
python3 listening-fleurs-colab.py --stage self-test
python3 listening-fleurs-colab.py --stage acquire --workers 4
```

Richiedi tutte e tre le partizioni e la conservazione esatta dei byte e degli hash. Conserva gli archivi originali, i metadati, i risultati completi di decriptazione, gli hash dei file e dei record, le esclusioni, gli hash del codice e i log dei job. L'istanza autorizzata separatamente `listening-fleurs-asr-colab.py --stage run --workers 4` utilizza diagnosi a revisione fissa dopo aver verificato i file originali e i metadati. Il suo `--stage self-test` controlla i confini locali. Mantenere modello, opzioni, dipendenze, binding di origine, campioni CPU/GPU riscaldati, errori e tempi con il record di esecuzione.

Per la diagnosi del GPU, verificare le librerie CUDA e cuDNN visibili al runtime e eseguire un warm-up utilizzando il modello esatto. [Requisiti GPU pubblicati](https://github.com/SYSTRAN/faster-whisper#gpu)

## Autoverifica e prove di esecuzione nel cloud {#self-check-and-cloud-evidence}

Esegui `listening-scale-colab.py --stage self-test` in nuvola dove sono disponibili le dipendenze reali di PyAV/full-frame. Mantenere le fasi di acquisizione, testo/fonte, riconoscimento vocale, codifica/decodifica e semantica/holding multimediale separate, ciascuna con percorsi di codice di elaborazione reali e hash/timming. Congela il codice della fase di freezing prima dell'esportazione. Mantieni i lavori interrotti e le uscite di fase immutabili con le esclusioni applicate a ciascuna.

Usa gli helper di background/trasferimento limitati quando necessario, senza stampare lo stato privato della CLI. Esporta l'intero archivio originale o le parti basate su hash insieme ai risultati elaborati, ai manifesti, alle esclusioni, alle pagine sorgente/ diritti e alle prove diagnostica. `--data-only` è un recupero incompleto delle fonti originali, non un'acquisizione completa.

## Verifica dei file recuperati in locale {#local-retrieval-verification}

Per l'archivio test-clean fisso, usa Python 3.12+ e il ledger test-clean corrispondente:

```sh
python3 scripts/listening-colab-check.py --self-test
python3 scripts/listening-colab-check.py <downloaded-zip> <manifest-json> <new-private-destination> <verification-json>
```

I export degli enti richiedono una verifica esatta del proprio manifesto/membro/fonte/audio/diritti rispetto alle uscite del driver dell'ente; non eseguire il verificatore standardizzato e pulito su di essi né considerare l'integrità dell'archivio come accettazione della fonte.

Per FLEURS completa originali e prove:

```sh
python3 scripts/listening-fleurs-export.py --stage self-test
python3 scripts/listening-fleurs-export.py --stage export
python3 scripts/listening-fleurs-export.py --stage check --parts <downloaded-parts> --destination <new-private-directory> --manifest-sha256 <independently-recorded-cloud-manifest-sha>
```

Se il trasporto in parte grande del CLI fallisce, conserva le parti verificate. Recupera i sei byte dell'archivio/TSV ufficiali dallo elenco consentito fisso, verifica le dimensioni esatte in cloud/ufficiali e SHA, e passa `--original-sources <verified-original-directory>` al controllo. Questo è un recupero esatto per byte, non un preprocesso di sostituzione locale del corpus. L'analisi verifica tutti i membri di prova, ogni file originale completo e ogni membro audio originale, contro i metadati/diagnostiche letterali, preservando le radici non risolte e i blocchi in attesa. Originali privati e prove cloud richiedono un recupero separato; i momenti di snapshot del progetto li escludono.

Per l'esportazione della scala:

```sh
python3 scripts/listening-scale-export.py --stage self-test
python3 scripts/listening-scale-export.py --stage check --parts <downloaded-directory> --destination <new-private-directory> --original-archive <complete-original-tar> --manifest-sha256 <independently-recorded-cloud-manifest-sha>
```

Per train-clean-360, passa `--partition train-clean-360` ai candidati, esporta e verifica locale. Congela l'acquisizione effettiva, il testo, il riconoscimento vocale e il codice candidato insieme a tutti gli helper prima dell'esportazione, inclusa ogni fase ripresa. Usa un nuovo destinazione e verifica ogni parte, il ZIP ricostruito, ogni membro e il digest ufficiale originale. Un archivio ufficiale identico per byte recuperato localmente fornisce prova d'origine. Registrare l'output di ogni clip originale e tenere quelle in sospeso fuori dai gruppi finali e tematici.

Dopo aver recuperato e verificato gli output richiesti, rilascia solamente l'istanza in esecuzione inattiva di proprietà del task. Registrare lo stato effettivo del lavoro e rilasciare lo stato. Diffondere solamente le fonti ammesse attraverso il procedimento di imballaggio e rilascio approvato.

## Ripresa dei download e verifica della provenienza di FLORES {#download-recovery-and-flores-provenance-continuation}

Mantieni i parziali con hash errato e gli originali esistenti. Verifica gli hash del driver e del decoder contro il loro manifesto di esecuzione.

`listening-fleurs-provenance-colab.py --stage inspect` recupera l'archivio ufficiale di FLORES e la documentazione sui diritti di commit corretti, verifica tutti i membri del tar e conserva l'archivio. Controlla l'intestazione dei metadati prima di `--stage map`, che unisce il valore letterale `rawTranscription` e mantiene le righe non corrispondenti e ambigue.

## Verifica dei libri originali e del trasferimento {#original-book-and-transfer-checks}

Esegui `python3 scripts/listening-original-text-colab.py --self-test` prima di riprendere la preparazione del libro interrotto. Mantieni i fonti fallite in sospeso. Fornisci un checksum verificato per il recupero parziale e un SHA registrato indipendentemente per verifiche locali. `--data-only` lascia la verifica degli elementi originali in sospeso.
