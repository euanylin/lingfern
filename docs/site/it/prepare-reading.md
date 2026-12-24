---
title: "Brani di lettura e citazioni di Wikiquote con Colab CLI"
description: "Elabora separatamente i brani e le citazioni, delimita il campionamento dei dati pubblici e verifica le fonti prima di integrare i risultati."
---

Segui i [restrizioni sul corpus](../../../content/corpus/README.md#review-scope) in materia di privacy, hardware, campionamento e accettazione. Il [contenuto della comunità](../../../community-content.md) possiede il packaging locale. Mantieni i manifesti di acquisizione di Wikiquote, i hash delle fonti e le decisioni di esclusione in `private/wikiquote/`.

## Definire l’ambito del lavoro sui dati pubblici {#prepare-a-scoped-public-workload}

1. Scegli il lavoro tra i [record di origine](../../../content/corpus/README.md#recovery-and-provenance), dopo aver verificato i diritti e le restrizioni legate a esso. Mantieni “PG4710” come opzione disponibile. Carica soltanto quei dati pubblici che sono esplicitamente consentiti per l’upload.
2. Verifica le input e output del driver. Wikiquote utilizza il bundle e i script run riportati qui, le elenchi di edizioni e di attività autorizzate, e i matcher di corrispondenza esatta. Usa `reading-expansion-colab.py`, `reading-expansion-additional-colab.py` e `reading-expansion-scope-colab.py` per nuovi contenuti non di Wikiquote dove i loro elenchi di autorizzazione sono compatibili.
3. Crea il bundle pubblico di Wikiquote e avvia il suo parser locale/path/manifest self-check:

```sh
python3 scripts/wikiquote-colab-bundle.py
python3 scripts/wikiquote-colab-run.py --self-test
```

Confronta i hash del bundle e del manifest generati con i pin del driver. Mantenere il controllo locale autonomo separato dalle prove eseguite in cloud.

## Eseguire nell’ambiente riservato all’attività {#execute-on-a-task-owned-runtime}

Usa il CLI di Colab configurato e il file di stato privato `private/colab-cli/sessions.json`. Verifica l'aiuto disponibile per il CLI installato e controlla l'ownership e lo stato prima di impostare `LINGFERN_COLAB_SESSION` come identificatore di sessione del task. Mantieni le credenziali private e lascia il Drive non montato.

```sh
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" upload -s "$LINGFERN_COLAB_SESSION" private/wikiquote/colab/public-corpus-bundle.zip /content/public-corpus-bundle.zip
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" exec -s "$LINGFERN_COLAB_SESSION" -f scripts/wikiquote-colab-run.py --timeout 1800
```

Esegui l'integrità della fonte, il controllo di esclusione e la preparazione completa, insieme al controllo relativo ai materiali religiosi, nello spazio cloud attuale. Conserva i confini originali, le radici delle quote e le origini dei lavori, la prova esatta della licenza/edizione e tutti i risultati accettati, detenuti o esclusi dei candidati. Analizza separatamente i risultati semantici e di origine; le candidature strutturali non sono accettate come citazioni.

Per un errore di trasferimento, conserva le parti verificate e il ricevimento dell'errore. Utilizza gli ausili per trasferimenti limitati per input e output pubblici grandi. Mantieni i controlli di integrità e percorsi, conserva l'output generato in cloud e lascia che il processo attivo si completi prima di modificare l'hardware.

## Recuperare e integrare i risultati e liberare l’ambiente {#retrieve-integrate-and-release}

Recupera l'archivio, il manifesto per file, i hash dei codici, i log di esclusione e provenienza, e le evidenze di esecuzione, dispositivo e tempo tramite interfaccia riga di comando. Verifica ogni componente, l'archivio ricostruito, ogni membro e ogni checksum d'input ufficiale. Conferma la conservazione input/output e conserva gli originali falliti e sospesi.

Usa output controllati e autorizzati nell'esistente pipeline di tema e risorsa. Verifica l'esecuzione in cloud, poi esegui i controlli appropriati sorgente, pacchetto, generatore, valutazione, installati/offline e recupero. Conserva il limite del Wikiquote a livello di sessione durante la generazione ordinaria.

Dopo che sono stati recuperati/verificati gli output richiesti e il runtime posseduto è in stato di inattività, rilascia solamente quel runtime:

```sh
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" stop -s "$LINGFERN_COLAB_SESSION"
```

Registrare l'esecuzione effettiva, il recupero e la liberazione in tempo reale nel diario privato datato. Applicare diritti separati e l'accettazione del prodotto prima di qualsiasi pubblicazione autorizzata.
