---
title: "Backup e ripristino del codice sorgente"
description: "Crea e verifica un’istantanea del progetto, ripristinala in una nuova cartella e controlla la catena dei backup, i limiti di conservazione e lo spazio disponibile."
---

`npm run backup` restituisce un punto di recupero. Verifica la capacità con `npm run backup -- --status`. Mantieni l'intera catena genitoriale. [Profili browser](../../../README.md#readme-backup), segreti, prove private e dati di produzione necessitano di piani di recupero separati.

Esegui il comando prima di modificare e nuovamente prima della consegna. Registrare il nome del snapshot restituito. Un albero di lavoro invariato può restituire lo stesso nome due volte. Ripristina il sito dalla fonte recuperata e riinstalla le dipendenze. Per spostare i dati di un apprendente, utilizza [il profilo ZIP](../../../README.md#readme-backup), [le esportazioni di scrittura](../../../docs/writing.md#storage-and-exchange) e eventuali risorse salvate separatamente o il file chiave criptato.

## Ripristino {#restore}

```sh
node scripts/backup.mjs --restore <UTC-snapshot-name> <new-destination>
```

Verifica i file ripristinati contro hash indipendenti prima di dismettere qualsiasi origine. Riinstalla le dipendenze e configura le credenziali separatamente.

## Conservazione dei backup {#retention}

`npm run backup` mantiene le ultime 30 snapshot completi. Un progetto non modificato riutilizza lo snapshot più recente. A capacità massima, un backup modificato verifica i file necessari per trasformare il secondo snapshot in una base completa. Dopo che il nuovo snapshot è salvato, ne pubblica la versione base con il nome originale e annulla solamente il snapshot più vecchio. Riserva spazio per una versione base completa. Mai eliminare manualmente una directory padre.

Backup, ripristino e consolidamento condividono uno stesso lock. Verificare l'ownership prima di rimuovere un lock inesistente. Riavviare il backup dopo una rotazione interrotta. Storiche disconnesse richiedono un'ispezione. Snapshot incompleti e cartelle di backup con nome diverso non sono gestiti dall'automazione della rotazione.

## Consolidamento dei backup {#consolidation}

Ottenere l'approvazione esplicita prima di `node scripts/backup.mjs --compact`. Questa azione annulla in modo permanente tutti i punti di recupero precedenti. È necessario un altro approvazione per il pulitore. Applicare le modifiche pendenti con `npm run backup` successivamente.

[Test di recupero](../../../tests/backup.test.mjs)
