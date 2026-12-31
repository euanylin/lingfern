---
title: "Backup e ripristino del codice sorgente"
description: "Crea e verifica un’istantanea del progetto, ripristinala in una nuova cartella e controlla la catena dei backup, i limiti di conservazione e lo spazio disponibile."
---

`npm run backup` salva il progetto locale. Controlla i posti disponibili con `npm run backup -- --status` e conserva tutta la catena di copie da cui dipende il salvataggio. I [profili del browser](../../../README.md#readme-backup), i segreti, le prove riservate e i dati di produzione richiedono backup separati.

Esegui il backup prima di modificare i file e di nuovo prima della consegna. Annota ogni volta il nome dell’istantanea. Per trasferire i dati di studio, usa lo [ZIP del profilo](../../../README.md#readme-backup), le [esportazioni di Scrittura](../../../docs/writing.md#storage-and-exchange) e le risorse o il file di chiavi cifrato salvati a parte.

## Ripristino {#restore}

Nella shell, assegna a `SNAPSHOT` solo il nome della cartella con data e ora UTC che compare alla fine del percorso restituito dal comando di backup. Assegna a `DESTINATION` il percorso di una nuova cartella all’interno di una cartella esistente.

```sh
node scripts/backup.mjs --restore "$SNAPSHOT" "$DESTINATION"
```

Indica una cartella di destinazione che non esiste ancora. Prima di crearla, il ripristino confronta i file di origine con gli hash nel manifesto. Verifica anche le copie. Prima di eliminare gli originali, confronta i file ripristinati con hash conservati separatamente. Reinstalla le dipendenze, configura a parte le credenziali e ricompila il sito.

## Conservazione dei backup {#retention}

`npm run backup` conserva fino a 30 istantanee complete. Riutilizza i file invariati solo dopo la verifica. Se una copia ereditata manca o è danneggiata, la nuova istantanea preleva il file dalla cartella di lavoro senza alterare la vecchia copia. Raggiunto il limite, la rotazione verifica prima i file necessari alla seconda istantanea più vecchia. Dopo il nuovo salvataggio, questa diventa una base completa con il suo nome originale. Viene eliminata solo la più vecchia. Lascia spazio per una copia completa. Non eliminare a mano le cartelle da cui dipendono altre istantanee.

Backup, ripristino e consolidamento usano lo stesso blocco. Prima di rimuovere un blocco apparentemente obsoleto, verifica a quale processo appartiene. Se la rotazione si interrompe, ripeti il backup. Controlla separatamente le catene scollegate. La rotazione automatica ignora le istantanee incomplete e le cartelle con nomi diversi.

## Consolidamento dei backup {#consolidation}

Ottieni un’autorizzazione esplicita prima di eseguire `node scripts/backup.mjs --compact`. Se un’altra catena dipende da una di queste istantanee, il comando si interrompe senza apportare modifiche. Il comando verifica l’ultima istantanea completa, salva una copia autonoma ed elimina definitivamente tutte le istantanee della catena originale. Mantiene le catene indipendenti e le cartelle incomplete. Ogni ulteriore eliminazione richiede un’autorizzazione separata. Infine, esegui `npm run backup` per salvare le modifiche in sospeso.

[Test di recupero](../../../tests/backup.test.mjs)
