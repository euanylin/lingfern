---
title: "Brani di lettura e citazioni di Wikiquote con Colab CLI"
description: "Elabora separatamente i brani e le citazioni, delimita il campionamento dei dati pubblici e verifica le fonti prima di integrare i risultati."
---

Segui i [vincoli del corpus](../../../content/corpus/README.md#review-scope) per la privacy, l’hardware, il campionamento e l’accettazione. Per la creazione dei pacchetti locali, consulta la [guida ai contenuti della comunità](../../../community-content.md). Conserva i manifesti di acquisizione di Wikiquote, gli hash delle fonti e le decisioni di esclusione in `private/wikiquote/`.

## Definire l’ambito del lavoro sui dati pubblici {#prepare-a-scoped-public-workload}

1. Controlla i diritti e i blocchi prima di scegliere le opere dai [registri delle fonti](../../../content/corpus/README.md#recovery-and-provenance). Mantieni il blocco su PG4710. Carica solo i dati pubblici presenti nell’elenco degli input esplicitamente autorizzati.
2. Verifica gli ingressi e le uscite dello script di controllo. Per Wikiquote usa gli script di creazione del pacchetto e di esecuzione riportati sotto, gli elenchi di edizioni e opere autorizzate e i controlli di corrispondenza testuale esatta.
3. Il primo comando verifica lo ZIP di Wikiquote. Se manca, aggiungi `--inputs private/wikiquote/colab/inputs` al comando. In questa directory separata ripristina da copie verificate il file `content/corpus/gutenberg.json` previsto per i 35 libri, `content/corpus/raw/` e i dati di `private/wikiquote/` (`inventory.py`, `disambiguation-pageids.json`, `expansion/`). Lascia intatto il corpus di lavoro. In locale `--self-test` usa ZIP sintetici per verificare i percorsi, il manifesto, l’integrità dei file e la protezione dalla sovrascrittura dei risultati. Il test del parser delle citazioni viene eseguito nel cloud.

```sh
python3 -E scripts/wikiquote-colab-bundle.py
python3 -E scripts/wikiquote-colab-run.py --self-test
```

Confronta gli hash del pacchetto e del manifesto con i valori fissati nello script di controllo. Tieni separato il controllo locale dalle prove di esecuzione nel cloud.

Per le letture esterne a Wikiquote, i tre script richiedono i file di origine, le licenze e i registri archiviati. Prima di eseguire `reading-expansion-additional-colab.py` o `reading-expansion-scope-colab.py`, copia `reading-expansion-colab.py` senza modificarlo in `/content/reading-expansion-colab-scope-reviewed.py`. Il controllo dell’ambito accetta solo i 2.424 paragrafi prestabiliti e i metadati del registro corrispondente. Verifica separatamente le fonti e i diritti d’uso di ogni nuovo materiale.

## Eseguire nell’ambiente riservato all’attività {#execute-on-a-task-owned-runtime}

Usa la CLI di Colab configurata e il file di stato privato `private/colab-cli/sessions.json`. Consulta la guida della CLI installata, verifica che la sessione appartenga all’attività e controllane lo stato prima di assegnarne l’identificatore a `LINGFERN_COLAB_SESSION`. Mantieni riservate le credenziali e non montare Drive.

```sh
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" upload -s "$LINGFERN_COLAB_SESSION" private/wikiquote/colab/public-corpus-bundle.zip /content/public-corpus-bundle.zip
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" exec -s "$LINGFERN_COLAB_SESSION" -f scripts/wikiquote-colab-run.py --timeout 1800
```

Nell’ambiente cloud effettivo, completa i controlli d’integrità delle fonti, le esclusioni, la preparazione e, se previsto, il vaglio dei contenuti religiosi. Conserva i confini originali, gli identificatori radice di citazioni e opere, le prove esatte della licenza e dell’edizione e l’esito di ogni candidato (ammesso, sospeso o escluso). Verifica separatamente il significato e la provenienza. Il solo controllo strutturale non basta per accettare una citazione.

Se il trasferimento fallisce, conserva le parti verificate e la ricevuta del tentativo fallito. Per grandi quantità di dati pubblici in ingresso o in uscita, usa gli strumenti di trasferimento a blocchi di dimensioni limitate. Mantieni i controlli di integrità e dei percorsi, conserva i risultati generati nel cloud e attendi la fine delle elaborazioni in corso prima di cambiare hardware.

## Recuperare e integrare i risultati e liberare l’ambiente {#retrieve-integrate-and-release}

Recupera dalla riga di comando l’archivio, il manifesto con i dati di ogni file, gli hash del codice, i registri delle esclusioni e della provenienza e i dati su esecuzione, dispositivo e tempi. Verifica ogni parte, l’archivio ricostruito, ciascun file contenuto e tutte le somme di controllo ufficiali disponibili per gli input. Controlla che ogni input abbia un esito documentato. Conserva gli originali per cui l’elaborazione non è riuscita o il cui uso è in sospeso.

Integra nel flusso esistente per argomenti e risorse solo i risultati controllati e con diritti d’uso documentati. Verifica l’esecuzione nel cloud, poi esegui i controlli pertinenti su fonti, pacchetti, generatore, punteggi, funzionamento dopo l’installazione e offline e ripristino. Mantieni il limite di citazioni Wikiquote per sessione durante la generazione ordinaria.

Dopo aver recuperato e verificato i risultati necessari, libera solo l’ambiente riservato all’attività e solo se è inattivo.

```sh
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" stop -s "$LINGFERN_COLAB_SESSION"
```

Registra l’esecuzione effettiva, il recupero dei risultati e il rilascio dell’ambiente nel diario privato datato. Prima di qualsiasi pubblicazione autorizzata, verifica separatamente i diritti e l’accettazione dei contenuti nel prodotto.
