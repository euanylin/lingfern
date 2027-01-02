---
title: "Verifica delle versioni e ripristino di Lingfern"
description: "Guida per chi gestisce i rilasci, dalla verifica delle autorizzazioni e della versione candidata alla registrazione della distribuzione e del ripristino."
---

Usa questa procedura per una pubblicazione autorizzata o per il ripristino del sito in produzione. Verifica il codice in uso e lo stato della distribuzione. [Configurazione locale e verifiche](../../../docs/development.md)

## Ambito della verifica {#acceptance-boundaries}

Riutilizza i risultati già convalidati solo se il codice sorgente, la configurazione e il comportamento verificati non sono cambiati. La verifica ordinaria del sito include test locali di regressione per l’accessibilità e il layout responsive. È necessaria un’analisi separata su dispositivi fisici, operatori o revisione del testo soltanto quando il mantenitore definisce tale ambito.

Verifica l’autenticazione effettiva e la sincronizzazione tra dispositivi con un account e un repository di prova autorizzati. Controlla l’isolamento degli account, le modifiche offline simultanee, i nuovi tentativi e l’eliminazione. Usa condivisioni di prova di breve durata per verificare il rilevamento, la scadenza e la revoca tramite MCP e il rifiuto dei token Bearer non validi. L’osservazione prolungata fino alla scadenza naturale, il recupero in caso di perdita della chiave e le prestazioni della rete a livello nazionale richiedono prove distinte.

Le verifiche didattiche e quelle sulle fonti confermano la copertura solo per le combinazioni di attività e fonti esaminate. Riporta separatamente il rendimento osservato durante la pratica, il livello di competenza e i risultati di apprendimento. [Matrice di copertura didattica](../../../docs/teaching-coverage-matrix.md)

Scegli le [verifiche locali](../../../docs/development.md#checks) adatte alle funzioni interessate. Se pertinente, verifica gli errori di transazione e importazione, i conflitti, l’eliminazione e la ripetizione degli eventi, l’isolamento degli account, la scadenza e la revoca delle autorizzazioni e il ripristino dopo un aggiornamento offline. Registra separatamente i risultati delle simulazioni e quelli delle prove con il fornitore reale.

## Autorizzazione e ordine delle operazioni {#authorization-and-order}

Una richiesta di pubblicazione del sito autorizza questa sequenza. Esegui i controlli locali pertinenti, pubblica direttamente su Cloudflare e verifica il risultato, poi sincronizza lo stesso codice su GitHub senza avviare la CI. Usa la deroga limitata al controllo del ramo main solo se necessario. Per la preparazione e le verifiche in locale, usa l’anteprima locale.

Se le modifiche riguardano solo la documentazione esclusa dalla compilazione e dalle risorse distribuite dal sito, usa i [test del repository](../../../tests/repository.test.mjs). La pubblicazione del solo codice sorgente richiede un’autorizzazione separata. La deroga al controllo su main si applica soltanto alla procedura verificata di pubblicazione del sito.

Le impostazioni generano [istruzioni di connessione](../../../src/app/api/agentPrompt.ts) in base ai metodi disponibili. La build estrae il connettore HTTP dei client ospitati dalla [guida dell’agente](../../../docs/lingfern-agent.en.md). [Informazioni sull'app, i crediti e le descrizioni delle pagine tradotte](../../../docs/development.md#guides-and-about) sono disponibili sul sito insieme agli avvisi presenti in `public/`.

Mantieni disattivati i flussi Checks e Deploy su GitHub. Conserva i [controlli di verifica](../../../tests/ci-verification.test.mjs) e limita i permessi delle credenziali allo stretto necessario. Per attivare, avviare o rieseguire un flusso serve l’autorizzazione esplicita del responsabile del progetto. Aggiungi `[skip ci]` al messaggio di commit come ulteriore precauzione.

Richiedi un’autorizzazione esplicita separata per modificare risorse, account o dominio, eseguire migrazioni incompatibili, ruotare i segreti, ripristinare dati di produzione, compiere operazioni distruttive o ampliare le deroghe alle protezioni. Per la pubblicazione ordinaria conserva account, Worker, dominio, associazioni e segreti esistenti. Non chiedere mai i valori dei segreti in chat.

## 1. Preparare il codice sorgente esatto {#1-prepare-the-exact-source}

1. Verifica la copia di lavoro, l’ultimo commit del ramo remoto, le protezioni del ramo e lo stato di Cloudflare. Conserva le modifiche non ancora registrate e la cronologia Git. Non usare reset, clean o force-push. Segui la [procedura di backup del progetto](../../../docs/project-backups.md) prima delle modifiche e prima della consegna, salvo esplicita esenzione del responsabile.
2. Completa le [verifiche locali](../../../docs/development.md#checks) necessarie sul codice sorgente stabilizzato.
3. Verifica quali file si possono esportare in `scripts/release-files.mjs`. Il comando `npm run release:files -- --check` controlla il codice ammesso senza copiarlo. Se la pubblicazione richiede un’esportazione, indica un nuovo percorso assoluto. Usa l’inventario generato dallo script a partire dal codice esaminato.
4. Registra gli hash del codice sorgente, della configurazione e delle migrazioni, le versioni di Node e del lockfile, il catalogo delle risorse, le opzioni di build, la dimensione e lo SHA di ogni file pubblicato. Escludi originali e prove riservati, credenziali, profili reali, dati del browser, backup, dipendenze e risultati diagnostici. Mantieni gli avvisi di terze parti e rispetta le restrizioni di pubblicazione di ciascuna fonte. Le fonti invariate non richiedono una nuova verifica generale dei diritti.
5. Per pubblicare il sito, compila una sola volta il codice esaminato. Sul risultato esegui `npm run check:dist`, `npm run deploy:check` e `npm run test:worker -- --isolated`. Se i file di ingresso e di uscita non sono cambiati, riutilizza i risultati delle [verifiche locali](../../../docs/development.md#checks). La simulazione della distribuzione verifica la creazione dei bundle. Di seguito trovi le verifiche di preproduzione e produzione.

## 2. Conservare la configurazione di produzione {#2-preserve-production-configuration}

Confronta la [configurazione del Worker](../../../wrangler.jsonc) con i [controlli di pubblicazione](../../../scripts/release-config.mjs) e i [test di isolamento locale](../../../tests/repository.test.mjs). La [configurazione dell’identità](../../../worker/identity-setup.md) descrive callback, autorizzazioni e gestione delle chiavi.

Durante una pubblicazione ordinaria non ripetere migrazioni già applicate e non esportare dati privati di produzione. Se le funzioni interessate cambiano, verifica i requisiti di migrazione e ripristino. Il rollback del codice non annulla le modifiche a D1 o alle chiavi.

## 3. Distribuire e verificare {#3-deploy-and-verify}

Per pubblicare dal computer locale, usa la sessione Cloudflare esistente e richiama le [funzioni di pubblicazione protette](../../../scripts/deploy-verified.mjs) con operazioni Wrangler autenticate. Il punto di ingresso della CLI e `npm run deploy` richiedono un ambiente GitHub Actions protetto. [Test di staging, passaggio in produzione e rollback](../../../tests/deployment.test.mjs)

1. Registra la distribuzione e la configurazione attuali. Passa l’ID della versione attiva del Worker a `capturePublicEntry`. Per `/today`, `X-Lingfern-Version` deve corrispondere a questo ID. Le risposte di `/today` e `/sw.js` devono avere un corpo non vuoto. Salva le dimensioni in byte e gli hash per verificarli al ripristino.
2. Verifica sia il sito candidato sia quello messo in produzione rispetto alla stessa build sigillata. Prima di accettare il risultato, controlla di nuovo se ci sono state modifiche concorrenti.
3. Verifica i comandi interessati in produzione con profili isolati e dati sintetici. Controlla, se pertinente, l’aggiornamento dell’app installata, l’uso offline e la conservazione dei dati. Mantieni le risorse immutabili necessarie alle istantanee installate supportate. Non consultare né sovrascrivere i dati di studenti reali.

Cloudflare seleziona il Worker e l'insieme degli asset per richiesta. Una verifica ordinaria riuscita copre le sedi che hanno gestito le richieste di prova. Richieste correlate potrebbero utilizzare brevemente versioni diverse durante i cambiamenti del traffico. [Sfasamento di versione di Cloudflare e asset statici](https://developers.cloudflare.com/workers/versions-and-deployments/version-skew/)

In caso di errore, la procedura condivisa può annullare solo il proprio rilascio in staging o in produzione identificato da un contrassegno univoco. Verifica l’ID originale del Worker su `/today` e confronta le dimensioni in byte e gli hash di entrambe le risposte con i valori salvati. Non sovrascrivere il rilascio di un altro operatore. In caso di timeout o esito incerto, controlla l’operazione in corso prima di ripetere un caricamento, uno spostamento del traffico o un push. In caso di sospensione, credenziali non valide o accesso negato, interrompi le modifiche. Segui le indicazioni del fornitore su nuovi tentativi e ripristino senza cambiare account o token.

## 4. Sincronizzare GitHub senza avviare la CI {#4-synchronize-github-without-ci}

Dopo la verifica in produzione, sincronizza lo stesso codice esaminato con un solo nuovo commit contrassegnato da `[skip ci]`. Trasferisci i file in un unico blocco e confronta una volta l’intero albero remoto. Prima di procedere, verifica i cambiamenti di stato imprevisti dei flussi di lavoro.

Se il controllo obbligatorio `checks` impedisce l’aggiornamento di main, l’autorizzazione vigente copre solo questa eccezione.

1. Salva lo SHA completo dell’ultimo commit di main e l’intera risposta sulle protezioni del ramo.
2. Registra la modifica e allenta temporaneamente il solo requisito `checks` per lo specifico fast-forward verificato. Mantieni tutte le altre protezioni, la loro applicazione agli amministratori e i divieti di force-push, eliminazione del ramo e aggiramento delle regole da parte degli amministratori.
3. Usa solo fast-forward senza forzare il push. Fermati se l’ultimo commit o le protezioni cambiano o presentano conflitti.
4. Indipendentemente dall’esito, ripristina subito il requisito originale in `finally` e confronta le risposte complete sulle protezioni prima e dopo l’operazione. Se il ripristino fallisce, il lavoro è incompleto e va risolto immediatamente.

Non creare PR superflue o stati di successo fittizi. Con una sola interrogazione mirata verifica che non ci siano esecuzioni di Actions per lo SHA del codice. Elimina solo i rami completati di questa attività per cui hai un’autorizzazione esplicita, dopo aver controllato lo SHA previsto. Se GitHub non si sincronizza dopo la verifica riuscita di Cloudflare, risolvi la sincronizzazione senza ripubblicare il sito né eseguire un rollback.

Registra le prove che identificano esattamente il codice e la build, la versione e la distribuzione su Cloudflare, i risultati della verifica delle risorse e dei percorsi, il commit di GitHub, il numero di esecuzioni dei flussi di lavoro, il ripristino delle protezioni e le eventuali operazioni di recupero. Nella risposta finale segui la [regola di consegna dell’anteprima locale](../../../AGENTS.md).

## Limiti del ripristino {#recovery-boundaries}

| Fallimento | Ambito di recupero | Prova richiesta |
|---|---|---|
| Errore del frontend o del Worker | La procedura protetta annulla solo il proprio rilascio fallito. Per un rollback manuale serve un ambito autorizzato esplicitamente | Verificati il rilascio precedente corretto, il file di ingresso, il Service Worker e le risorse. Revoche conservate |
| Schema incompatibile | Interrompi le scritture interessate. Applica una correzione verificata o esegui un ripristino isolato autorizzato separatamente | Sessioni e revoche ufficiali conservate. Il rollback del codice non annulla le modifiche a D1 |
| Risorsa immutabile mancante | Ripristina i byte originali e il catalogo autorizzati | Hash identici e riapertura sicura delle istantanee installate supportate |
| Perdita o rotazione della chiave | Applica piani distinti per la chiave dei token e quella delle condivisioni | Nessuna riattivazione di autorizzazioni scadute o revocate. Le istantanee del progetto non contengono chiavi |
| Errore del browser o del profilo | Esporta i dati rimasti, verificali e importali in un nuovo profilo | Profilo originale invariato. Risposte, istantanee e restrizioni rigorose del dispositivo conservate |
| Servizio remoto non disponibile o quota esaurita | Conserva gli ID dei lotti in sospeso e lo stato dei tentativi limitati | Uso del materiale installato, salvataggio locale ed esportazione ancora disponibili |

Consulta la [guida al backup del progetto](../../../docs/project-backups.md) per ripristinare il codice sorgente locale e verificare le esclusioni e i criteri di conservazione.
