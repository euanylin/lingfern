---
title: "Preparazione dei materiali di ascolto in inglese con Colab"
description: "Scegli la procedura in base alla fonte, elabora le registrazioni in un ambiente dedicato e controlla l’ambito d’uso di raccolte come FLEURS."
---

Usa la CLI di Colab configurata e un ambiente autorizzato riservato alla singola attività. Rispetta i [vincoli del corpus](../../../content/corpus/README.md#review-scope) su dati pubblici, privacy, hardware e ammissione. Per i pacchetti locali consulta [Contenuti della comunità](../../../community-content.md). Verifica gli hash del manifesto e del codice quando esamini i registri di preparazione.

## Scegliere la procedura adatta alla fonte {#choose-a-source-specific-pipeline}

Leggi i manifesti di ingresso e controlla le fonti in sospeso. Riutilizza i dati acquisiti solo se coincidono sia il contenuto, byte per byte, sia l’ambito di raccolta.

| Fonte | Ordine di elaborazione |
|---|---|
| LibriSpeech test-clean e cinque programmi della NOAA e della NASA con le rispettive registrazioni | `listening-expansion-colab.py` → `listening-asr-colab.py` → `listening-original-text-colab.py` → `listening-agency-colab.py` → `listening-agency-asr-colab.py` → `listening-candidates-colab.mjs`. Esegui i passaggi nella stessa area di lavoro. L’ultimo richiede i risultati di entrambe le fonti. Salva lo script di allineamento in `/content/spoken-align.py` e metti `spoken-listening-clips.mjs` nella stessa cartella di `listening-candidates-colab.mjs`. |
| FLEURS Inglese | `fleurs-listening-allowlist.json` → `python3 -E listening-fleurs-colab.py --stage self-test` → `--stage acquire --workers 4`. Dopo l’acquisizione tutte le registrazioni candidate rimangono in sospeso. |
| LibriSpeech train-clean-360 | `listening-diverse-scope.json` → `python3 -E listening-diverse-colab.py --stage self-test` → `--stage run`. Usa `--partition train-clean-360` per la selezione dei candidati, l’esportazione e la verifica locale. |
| LibriSpeech train-clean-100 | `python3 -E listening-scale-colab.py --stage acquire` → `--stage text` → `--stage asr` → `listening-scale-candidates-colab.py` → `python3 -E listening-scale-export.py --stage export --source-parts` |

Per `train-clean-100` e `train-clean-360`, metti `listening-scale-colab.py`, `listening-original-text-colab.py` e `listening-asr-colab.py` nella stessa cartella degli altri script della partizione corrispondente. Il riconoscimento vocale automatico richiede una GPU compatibile con CUDA per entrambe le partizioni. Lo script principale per `train-clean-360` richiede una GPU A100.

Conserva i file FLAC originali completi, le trascrizioni, i metadati, le informazioni sull’edizione e le prove dei diritti. Decodifica interamente gli originali e mantieni i controlli degli script sull’host ufficiale stabilito, sull’estrazione, sull’identità dei file e sui requisiti della fonte.

Il riconoscimento vocale indipendente (ASR) serve alla diagnosi. Registra la revisione del modello, gli hash dei file, le dipendenze, le impostazioni e il dispositivo. Nell’elaborazione su larga scala mantieni `word_timestamps=True`, il rilevamento dell’attività vocale disattivato e la larghezza del fascio a 1. Eventuali modifiche richiedono una revisione e nuovi dati comparativi. Riutilizza i risultati in cache solo se gli hash di modello, opzioni e fonte coincidono. Scegli l’hardware in base alla velocità di elaborazione misurata.

## Valutare l’idoneità dell’audio preparato {#qualify-prepared-audio}

Mantieni private e in sospeso le registrazioni candidate fino all’ammissione della fonte. Registra l’opera originale e il testo esatto. Verifica separatamente i diritti sul testo e sulla registrazione per ciascuna regione. Documenta l’allineamento continuo della trascrizione con i riscontri, la decodifica completa, i limiti in campioni e tempo, i margini tecnici e il contesto. Tieni in sospeso per intero le opere a forte contenuto religioso e i materiali dal contesto incerto. Controlla separatamente la musica dei programmi degli enti e le voci di terzi. Conserva le trascrizioni originali in maiuscolo e collega il testo visualizzato ai passi esatti dell’originale. Evita giunzioni e riempimenti.

Verifica l’idoneità didattica e per la valutazione, e che i materiali per la stessa attività provengano da opere diverse. Dopo l’installazione prova offline la riproduzione, lo spostamento nell’audio, il salvataggio e il recupero delle risposte. Registra dispositivo e ambiente di prova. La concordanza con l’ASR, la decodifica, la licenza del dataset e la riproduzione attestano ciascuna solo il proprio aspetto. Conserva i metadati di ascolto e le sospensioni delle fonti. L’ammissione richiede controlli su fonti, diritti, allineamento, contenuti multimediali e didattica.

## Ambito dei dati pubblici in inglese di FLEURS {#fleurs-english-public-input-scope}

L’[elenco pubblico delle fonti autorizzate](../../../scripts/fleurs-listening-allowlist.json) regola l’acquisizione. Ogni articolo richiede prove indipendenti dei diritti e della provenienza. Identifica gli originali prima di contare le opere distinte. Mantieni in sospeso tutte le righe da verificare. [Scheda della fonte](https://huggingface.co/datasets/google/fleurs/blob/d7c758a6dceecd54a98cac43404d3d576e721f07/README.md)

Per una nuova attività FLEURS, inserisci l’elenco autorizzato, lo script di acquisizione e `listening-scale-colab.py` in `/content/lingfern-listening-diverse-20261011/processing-code/fleurs/`. Esegui qui i comandi FLEURS e conserva i file senza modificarli. Il riconoscimento vocale richiede anche `listening-asr-colab.py` e una GPU A100. Per esportare serve `listening-scale-export.py`.

Carica nell’ambiente riservato all’attività solo l’elenco pubblico autorizzato e gli script di elaborazione. Usa la CLI di Colab configurata, senza Drive né dati privati degli studenti.

```sh
python3 -E listening-fleurs-colab.py --stage self-test
python3 -E listening-fleurs-colab.py --stage acquire --workers 4
```

Servono tutte e tre le partizioni con byte e hash perfettamente corrispondenti. Conserva gli archivi originali, i metadati, i risultati della decodifica completa, gli hash dei file e dei record, le esclusioni, gli hash del codice e i registri delle attività. Il comando `python3 -E listening-fleurs-asr-colab.py --stage run --workers 4` richiede un’autorizzazione separata. Dopo aver verificato gli originali e i metadati, esegue la diagnosi con la revisione prestabilita del modello. L’opzione `--stage self-test` controlla i limiti locali. Registra il modello, le opzioni, le dipendenze, i collegamenti alle fonti, i campioni di CPU e GPU dopo il riscaldamento, gli errori e i tempi.

Per la diagnosi della GPU verifica che l’ambiente di esecuzione abbia accesso alle librerie CUDA e cuDNN. Esegui e registra una prova di riscaldamento con il modello effettivo. [Requisiti della GPU](https://github.com/SYSTRAN/faster-whisper#gpu)

## Autoverifica e prove di esecuzione nel cloud {#self-check-and-cloud-evidence}

Esegui `python3 -E listening-scale-colab.py --stage self-test` nel cloud con le dipendenze per PyAV e i test su frame completi. Separa acquisizione, testo e fonte, ASR, codifica e decodifica e sospensioni per problemi semantici o multimediali. Registra per ogni fase il percorso e lo SHA del codice effettivo e i tempi. Fissa il codice di ogni fase prima dell’esportazione. Conserva i lavori interrotti e i risultati immutabili di ciascuna fase con le relative esclusioni.

Prima di esportare LibriSpeech, crea `processing-code/phase-code-manifest.json` nella directory dell’attività, `/content/lingfern-listening-scale-20261009` per `train-clean-100` o `/content/lingfern-listening-diverse-20261011/librispeech-360` per `train-clean-360`. Per ogni fase (`acquire`, `text`, `asr`, `candidates`) crea un oggetto JSON. Inserisci in `path` il percorso relativo dello script eseguito, che deve iniziare con `processing-code/`, e in `sha256` il suo hash in minuscolo.

Se necessario usa strumenti con limiti per le attività in background e i trasferimenti, senza mostrare lo stato privato della CLI. Esporta l’archivio originale completo o le parti con i relativi hash insieme a risultati, manifesti, esclusioni, pagine su fonti e diritti e dati diagnostici.

Per FLEURS, esegui `python3 -E listening-fleurs-export.py --stage export` in Colab quando sono disponibili i risultati diagnostici di tutte e tre le partizioni.

## Verifica dei file recuperati in locale {#local-retrieval-verification}

Sostituisci i percorsi di esempio con percorsi privati e scegli nuovi nomi per gli output. Imposta `FLEURS_MANIFEST_SHA256` e `SCALE_MANIFEST_SHA256` con gli hash dei manifest registrati separatamente in Colab per ciascuna esportazione.

Per test-clean usa l’archivio congiunto e il registro corrispondente. Includi una sola voce ASR per ogni candidato non escluso e una scheda per ognuno dei cinque programmi di NOAA e NASA. Tieni gli script di ascolto nella stessa cartella. Python deve supportare `hashlib.file_digest` e `tarfile.data_filter`.

```sh
python3 -E scripts/listening-colab-check.py --self-test
python3 -E scripts/listening-colab-check.py private/test-clean.zip private/test-clean-manifest.json private/test-clean-checked private/test-clean-verification.json
```

Per un’esportazione separata di dati NOAA o NASA confronta il manifesto, ciascun file dell’archivio, le fonti, l’audio e i diritti con i risultati degli script dell’ente. Non usare il verificatore di test-clean per queste esportazioni. L’integrità dell’archivio da sola non basta per ammettere la fonte.

Verifica gli originali completi di FLEURS e la relativa documentazione con questi comandi.

```sh
python3 -E scripts/listening-fleurs-export.py --stage self-test
python3 -E scripts/listening-fleurs-export.py --stage check --parts private/fleurs-parts --destination private/fleurs-checked --manifest-sha256 "$FLEURS_MANIFEST_SHA256"
```

Se la CLI non riesce a trasferire le parti grandi, conserva quelle verificate. Recupera dall’elenco autorizzato gli stessi sei file ufficiali (archivi e TSV). Verifica che dimensioni e hash SHA corrispondano esattamente alle copie nel cloud e passa `--original-sources private/fleurs-originals` al comando di controllo. Recupera originali identici byte per byte senza preelaborare localmente un corpus sostitutivo. Il controllo confronta tutte le prove, ogni originale completo e ogni registrazione originale con i metadati e i dati diagnostici esatti. Conserva i dati delle fonti ancora da verificare e mantieni le sospensioni. Gli originali privati e le prove nel cloud richiedono un recupero separato perché le istantanee del progetto li escludono.

Usa questi comandi per verificare l’esportazione in blocco.

```sh
python3 -E scripts/listening-scale-export.py --stage self-test
python3 -E scripts/listening-scale-export.py --stage check --parts private/scale-parts --destination private/scale-checked --original-archive private/train-clean-100.tar.gz --manifest-sha256 "$SCALE_MANIFEST_SHA256"
```

Durante `--stage check`, `--data-only` consente di proseguire se non viene indicato l’archivio originale e il manifesto non elenca parti esportate dell’originale. Per verificare le parti dell’originale esportate con `--source-parts`, ometti `--original-archive` e il relativo percorso. Se indichi un archivio, lo script salta la verifica di quelle parti. Se `completeSourceArchivePending` è `true` in `scale-local-verification.json`, verifica l’archivio originale e il suo contenuto prima dell’ammissione.

Per train-clean-360 passa `--partition train-clean-360` alla selezione dei candidati, all’esportazione e al controllo locale. Prima di esportare fissa il codice effettivo di acquisizione, testo, ASR e selezione e tutti gli script ausiliari, comprese le fasi riprese. Usa una nuova destinazione e verifica ogni parte, lo ZIP ricostruito, ogni file e l’hash ufficiale dell’originale. Un archivio ufficiale recuperato in locale e identico byte per byte documenta la provenienza. Registra l’esito di ogni originale ed escludi le clip in sospeso dalla preparazione finale e dai gruppi tematici.

Recuperati e verificati i risultati, rilascia solo l’ambiente riservato all’attività quando è inattivo. Registra lo stato effettivo del lavoro e se l’ambiente è stato rilasciato. Pubblica le fonti ammesse solo tramite la procedura approvata di creazione e pubblicazione dei pacchetti.

## Ripresa dei download e verifica della provenienza di FLORES {#download-recovery-and-flores-provenance-continuation}

Conserva i download parziali con hash errato e gli originali esistenti. Confronta gli hash dello script di controllo e del decodificatore con quelli del manifesto di esecuzione.

`python3 -E listening-fleurs-provenance-colab.py --stage inspect` recupera l’archivio ufficiale di FLORES e la documentazione dei diritti al commit stabilito, verifica tutte le voci del tar e conserva l’archivio. Controlla l’intestazione dei metadati prima di `--stage map`. Questo passaggio unisce le righe in base al valore esatto di `rawTranscription` e conserva quelle senza corrispondenza o con più corrispondenze.

## Verifica dei libri originali e del trasferimento {#original-book-and-transfer-checks}

Esegui `python3 -E scripts/listening-original-text-colab.py --self-test` prima di riprendere la preparazione interrotta di un libro. Mantieni in sospeso le fonti per cui l’elaborazione non è riuscita. Per il recupero parziale fornisci una somma di controllo verificata e per i controlli locali lo SHA del manifesto registrato indipendentemente.
