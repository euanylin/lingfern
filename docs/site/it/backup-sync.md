---
title: "Backup del profilo e sincronizzazione con GitHub"
description: "Esporta il profilo in ZIP e verifica i dati sincronizzati. Prepara separatamente gli alberi senza nome, le versioni dei documenti e le risorse offline."
---

1. Sul vecchio dispositivo apri [Impostazioni](https://lingfern.com/settings) → **Backup**, verifica il profilo e scegli **Scarica backup**. Per recuperare le risposte alternative offline, seleziona **Salva altre risposte e suggerimenti per domanda (importazione non disponibile nelle vecchie versioni)**. Dai allo ZIP un nome chiaro e proteggilo perché non è cifrato.
2. Esporta gli alberi senza nome e quelli importanti in JSON e i documenti Word grandi in DOCX. Per le chiavi usa **Backup cifrato delle chiavi**. Reinstalla i pacchetti e l’audio sul nuovo dispositivo.
3. Importa lo ZIP dall’area di backup del nuovo dispositivo. Verifica il nome del profilo e il numero di elementi. L’anteprima conta una sola volta ogni risposta disponibile, ogni materiale consultato e ogni preferito, anche se lo ZIP contiene sia la copia locale sia quella sincronizzata. Ripristina i dati in un profilo separato e controlla cronologia, preferiti, documenti e revisioni.
4. Nelle impostazioni scegli **Collega GitHub**. Se ti viene chiesto di scegliere un profilo, seleziona **Copia profilo attuale per l’account** per sincronizzare una copia dei dati attuali o appena ripristinati. **Passa al profilo dell’account** apre il profilo dell’account senza unire i dati locali.
5. Se il repository è già collegato, controlla il nome e lo stato della sincronizzazione. Per il primo collegamento crea un repository **privato** dedicato con un file README. Autorizza la GitHub App ad accedere solo a quel repository. Torna nelle impostazioni, scegli **Trova repository autorizzati**, seleziona il repository e scegli **Verifica repository**. Controlla i dettagli prima di selezionare **Conferma collegamento**. La sincronizzazione automatica può iniziare appena scegli il profilo o confermi il collegamento.
6. Se il repository appartiene a un altro profilo, passa a quel profilo o scegli un altro repository. Quando sei online e la sincronizzazione automatica è attiva, scegli **Sincronizza ora** e controlla l’ora in **Ultima sincronizzazione riuscita**.

![Comandi per scaricare o ripristinare un backup sotto il profilo attivo](/docs-media/it/backup-sync.webp)

## Verificare i dati trasferiti {#check}

Confronta sui due dispositivi una risposta inviata, un preferito e un documento. Lo ZIP esclude le chat con l’assistente e le bozze di alberi senza nome. La sincronizzazione automatica tralascia parte della cronologia di scrittura.

Per ritrovare una modifica specifica, [consulta la cronologia del documento](doc:restore) sul dispositivo precedente.

Completa la sincronizzazione sul primo dispositivo prima di passare all’altro. Le modifiche a spazi vuoti, celle, abbinamenti o parti diverse di una risposta scritta si possono unire separatamente. Per le domande di ordinamento si sincronizza l’intera sequenza.

Se due dispositivi modificano lo stesso campo, un numero sottolineato nella **Scheda risposte** indica che è disponibile un’altra risposta. Prima di inviare l’esercizio, apri **Altre risposte sincronizzate** nella domanda e scegli **Usa questa risposta** per sostituire solo quel campo.

- Per impostazione predefinita, la casella del passaggio 1 è deselezionata. Lo ZIP standard conserva la bozza attuale e, se c’è spazio, i suggerimenti aperti per ogni domanda e la scelta di usare la lingua del browser. Dopo il ripristino ripeti la sincronizzazione per recuperare le alternative. Se mancano dati o l’app non è aggiornata, alcune potrebbero non comparire.
- Se selezioni la casella, lo ZIP salva anche le alternative visibili e i suggerimenti aperti per ogni domanda degli esercizi in corso. Entrambi restano disponibili anche se ricomprimi i file. Dopo il ripristino puoi scegliere un’altra risposta offline senza ripetere la sincronizzazione. Questa opzione non cambia i dati caricati.

Se ricomprimi uno ZIP standard, puoi perdere i riferimenti che collegano le bozze alle versioni sincronizzate in precedenza. Selezionando la casella del passaggio 1 ottieni uno ZIP esteso che conserva questi riferimenti anche dopo la ricompressione. Conserva l’originale se in seguito esporti uno ZIP standard. Se non è possibile unire in sicurezza una bozza ripristinata alla copia sincronizzata, la bozza resta su questo dispositivo e la copia rimane invariata. Confrontale prima di inviare le risposte.

Se consegni la stessa esercitazione da due dispositivi, Lingfern esclude dalle statistiche le domande con risposte discordanti. Se manca una risposta originale, alcuni conflitti possono passare inosservati.

Se per una domanda saltata risulta anche una risposta, Lingfern la esclude dalle statistiche fino alla risoluzione del conflitto, purché il riepilogo delle domande saltate sia valido. Nello ZIP standard il riepilogo facoltativo si trova nel commento della voce `syncEvents.json` e può andare perso se ricomprimi i file. Lo ZIP esteso salva il riepilogo, se presente, in `recovery.json` e lo conserva anche dopo la ricompressione.

Se alcuni dati sono stati eliminati e non puoi più consegnare l’esercizio, seleziona il titolo nella [Cronologia](doc:resume) per scaricare le risposte rimaste.

Se elimini un esercizio o un test su un altro dispositivo o scegli **Ricomincia** su quel dispositivo, la sincronizzazione rimuove anche qui il tentativo precedente. Solo la scheda rimasta aperta conserva temporaneamente le risposte che vi hai modificato senza inviarle. Prima di uscire scegli **Scarica risposta attuale**. Il download non ripristina né sincronizza di nuovo il tentativo. Questa opzione non è disponibile nei test vincolati al dispositivo.

Al termine di un test vincolato a un dispositivo, la sincronizzazione può inviare il riepilogo dei risultati, i testi delle domande e le risposte consegnate. Il test completo e i file audio installati restano sul dispositivo originale.

> [!TIP]
> Lo ZIP del profilo contiene le creazioni e le immagini del compagno del giorno. La sincronizzazione può caricarle anche nel repository privato. Il repository privato può ricevere i testi integrali degli esercizi, le domande, le soluzioni, le tue bozze e le risposte inviate, i documenti supportati e le chat salvate. Le lezioni importate di grandi dimensioni potrebbero non essere trasferite per intero. Conserva i vecchi dati e il backup fino al termine delle verifiche.
