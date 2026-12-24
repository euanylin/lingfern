---
title: "Verifica delle versioni e ripristino di Lingfern"
description: "Guida per chi gestisce i rilasci, dalla verifica delle autorizzazioni e della versione candidata alla registrazione della distribuzione e del ripristino."
---

Utilizza questo procedimento per l'approvazione autorizzata o per il recupero di produzione. Verifica lo stato della sorgente e dell'implementazione. [Impostazione locale e verifiche](../../../docs/development.md)

## Ambito della verifica {#acceptance-boundaries}

Utilizzare la prova accettata soltanto quando la sorgente, la configurazione e il comportamento coperti rimangono identici. L'approvazione routine del sito web include l'accessibilità locale e le regressioni di risposta. È necessario un'analisi separata su dispositivi fisici, operatori o revisione del testo soltanto quando il mantenitore definisce tale ambito.

Verifica l'identità reale e la sincronizzazione multi-dispositivo con un account sintetico autorizzato e un repository. Includi isolamento dell'account, modifiche offline concorrenti, ripetizione e cancellazione. Usare azioni sintetiche a vita breve per verificare l'esplicitazione dell'MCP, la scoperta, il ritorno e il rifiuto del titolare. Osservazioni a vita naturale lunga, recupero in caso di perdita della chiave e prestazioni del network nazionale richiedono prove separate.

L'insegnamento e gli audit dei sorgenti stabiliscono il supporto per le combinazioni di compito e sorgente verificate. Il rapporto sul comportamento osservato durante la pratica viene riportato indipendentemente dalla competenza o dagli esiti di apprendimento. [Matrice di copertura dell'insegnamento](../../../docs/teaching-coverage-matrix.md)

Seleziona [verifiche locali](../../../docs/development.md#checks) per il comportamento interessato. Copri i fallimenti di transazione e importazione, i conflitti, la cancellazione e il ripristino, l'isolamento conto, scadenza e revoca, e il ripristino dopo aggiornamento offline quando applicabile. Registrare separatamente i risultati sintetici e quelli forniti da provider reali.

## Autorizzazione e ordine delle operazioni {#authorization-and-order}

Una richiesta di pubblicazione su sito autorizza questa sequenza. Esegui i controlli locali pertinenti, verifica l'implementazione diretta su Cloudflare, poi sincronizza la stessa fonte su GitHub senza CI di GitHub. Usa l'eccezione principale dei controlli limitati solamente quando necessario. La preparazione e la verifica locali utilizzano la anteprima locale.

Per lavori di documentazione esterni al build e agli asset erogati dal sito, utilizzare i [test del repository](../../../tests/repository.test.mjs). Una pubblicazione di origine autonoma richiede un proprio ambito autorizzato. L'eccezione main-check riportata di seguito è limitata alla sequenza di rilascio verificata del sito.

Le impostazioni generano [istruzioni di connessione](../../../src/app/api/agentPrompt.ts) in base ai metodi disponibili. La build estrae il connettore HTTP dei client ospitati dalla [guida dell’agente](../../../docs/lingfern-agent.en.md). [Informazioni sull'app, i crediti e le descrizioni delle pagine tradotte](../../../docs/development.md#guides-and-about) sono disponibili sul sito insieme ai messaggi presenti in `public/`.

Mantieni "Checks and Deploy" disabilitati su GitHub. Conserva i loro [guardie di verifica](../../../tests/ci-verification.test.mjs) e usa segreti a basso livello di privilegio. L'attivazione, l'esecuzione o il ripristino di un workflow richiedono autorizzazione esplicita da parte di un mantenitore. Usa `[skip ci]` come guardia aggiuntiva sul commit.

Modifiche al risorsa/account/dominio, nuove migrazioni incompatibili, rotazione dei segreti, ripristino dei dati in produzione, azioni distruttive o bypass di protezioni più ampie richiedono un proprio ambito esplicito. La pubblicazione routine preserva l'account esistente, il worker, il dominio, i binding e i segreti stabili. Non richiedere mai i valori dei segreti in chat.

## 1. Preparare il codice sorgente esatto {#1-prepare-the-exact-source}

1. Verifica lo stato del checkout, l'apice remoto attuale, le protezioni del ramo e lo stato di Cloudflare. Conserva il lavoro non commesso e la storia di Git. Non utilizzare reset, clean o force-push. Seguire il [procedimento di backup del progetto](../../../docs/project-backups.md) prima delle modifiche e prima della consegna, a meno che il mantenitore non escluda esplicitamente i backup.
2. Completare le verifiche locali appropriate ([local checks](../../../docs/development.md#checks)), utilizzando fonti stabili.
3. Verifica il limite di esportazione attuale in `scripts/release-files.mjs`. `npm run release:files -- --check` controlla la sorgente consentita senza creare una copia. Se la pubblicazione richiede un'esportazione, passa una nuova destinazione assoluta. Usa l'inventario risolto dallo script dalla sorgente esaminata.
4. Raccolta dei hash delle fonti, delle versioni di Node/lockfile, delle configurazioni e dei hash delle migrazioni, del catalogo delle risorse, dei flag di compilazione e delle dimensioni/SHA di ogni file rilasciato. Escludi originali privati/evidenze, credenziali, profili reali, dati del browser, backup, dipendenze e output di diagnosi. Mantieni le notifiche relative a terze parti e le autorizzazioni originali precise; le fonti inalterate non richiedono un audit dei diritti generale.
5. Per un rilascio di sito web, compila una volta sulla versione revisionata. Esegui `npm run check:dist`, `npm run deploy:check` e `npm run test:worker -- --isolated` sull'output ottenuto. Ripropri questi risultati da [verifiche locali](../../../docs/development.md#checks) quando le input e l'output rimangono invariati. L'esecuzione in modalità "dry run" verifica l'aggregazione. Le verifiche di accettazione per staging e produzione seguono di seguito.

## 2. Conservare la configurazione di produzione {#2-preserve-production-configuration}

Verifica la configurazione [Worker](../../../wrangler.jsonc) rispetto al [release guard](../../../scripts/release-config.mjs) e ai test di [isolamento locale](../../../tests/repository.test.mjs). La configurazione [Identity](../../../worker/identity-setup.md) include callback, autorizzazioni e gestione delle chiavi.

Non eseguire nuovamente migrazioni esistenti né esportare dati privati di produzione per una release ordinaria. Verificare i requisiti di migrazione e recupero quando questi percorsi cambiano realmente; il rollback del codice non annulla le modifiche a D1 o ai dati chiave.

## 3. Distribuire e verificare {#3-deploy-and-verify}

Usa il login locale Cloudflare con le [funzioni di rilascio protette](../../../scripts/deploy-verified.mjs). L'entry del CLI e `npm run deploy` richiedono un contesto protetto di GitHub Actions. Per un rilascio locale usa le funzioni condivise con operazioni autenticate di Wrangler. [Test di staging, promozione e rollback](../../../tests/deployment.test.mjs)

1. Registrare l'attuale deploy, la configurazione e i hash dell'entry e del Service Worker.
2. Verifica sia il sito candidato sia quello messo in produzione rispetto alla stessa build sigillata. Prima di accettare il risultato, controlla di nuovo se ci sono state modifiche concorrenti.
3. Verifica i controlli produttivi interessati e le configurazioni installate, aggiornamento, preservazione dati in profili sintetici isolati. Preserva le risorse immutabili necessarie per i snapshot installati supportati. Non eseguire analisi o sovrascrivere registri di apprendenti reali.

Cloudflare seleziona il Worker e l'insieme degli asset per richiesta. Una verifica ordinaria riuscita copre le posizioni che hanno gestito i probe. Richieste correlate potrebbero utilizzare brevemente versioni diverse durante i cambiamenti del traffico. [Sfasamento di versione di Cloudflare e asset statici](https://developers.cloudflare.com/workers/versions-and-deployments/version-skew/)

In caso di errore, il pipeline condiviso può ripristinare solamente la versione stagionata/promozionata marcata univocamente da esso e deve verificare l'originale entry/SW. Mai sovrascrivere un'altra operazione. Dopo timeout o risultato sconosciuto, esamina l'operazione esistente prima di riprovare l'upload, il cambio del traffico o il push. Interruppi le mutazioni in caso di sospensione, credenziali inefficaci o rifiuto di permessi; rispetta le indicazioni relative al retry o reset fornite dal provider, senza passare a account o token diversi.

## 4. Sincronizzare GitHub senza avviare la CI {#4-synchronize-github-without-ci}

Dopo l'acquisizione in produzione, sincronizza la versione revisionata identica in un commit avanti contrassegnato `[skip ci]`. Utilizza un'unica trasmissione batched e un'analisi completa del tree remoto. Verifica eventuali cambiamenti imprevisti nello stato del workflow prima di procedere.

Se i blocchi di contesto richiesti `checks` vengono mantenuti e il main viene interrotto, l'approvazione generica copre solamente questa eccezione limitata:

1. Cattura esattamente la testa principale attuale e la risposta completa sulla protezione del ramo.
2. Registrare il cambiamento e ridurre soltanto il contesto `checks` per il merge rapido verificato. Mantenere l'azione dell'amministratore e tutte le impostazioni di protezione, inclusi i divieti su force-push, eliminazione e bypass da parte dell'amministratore.
3. Avanza velocemente senza forza; ferma su testa modificata/conflicto o regole di protezione.
4. Ripristina immediatamente il requisito originale in `finally` in ogni risultato e confronta la risposta completa di protezione prima/dopo. Un fallimento nel ripristino rappresenta un lavoro incompiuto che richiede una risoluzione immediata.

Non creare un PR redundante o uno stato di successo sintetico. Verifica zero esecuzioni di Azioni per lo SHA di origine con una lettura limitata. Pulisci soltanto branch completati proprietari di task autorizzati con verifiche sullo SHA previsto. Un errore di sincronizzazione con GitHub dopo un'acquisizione sana da Cloudflare è un'attività di sincronizzazione delle fonti, e non giustifica un ripristino o un rilancio del sito.

Registrare la prova esatta di origine/build, la versione Cloudflare e la distribuzione, l'acquisizione degli asset e delle rotte, il commit GitHub, il numero di esecuzioni del workflow, il ripristino della protezione e qualsiasi recupero. Usare la regola [previsualizzazione locale di consegna](../../../AGENTS.md) per la risposta finale.

## Limiti del ripristino {#recovery-boundaries}

| Fallimento | Ambito di recupero | Prova richiesta |
|---|---|---|
| Frontend/Worker cattivo | Pipeline protetto ripristina l'attempt fallito; per un rollback manuale è necessario un ambito esplicito | Correggi la versione precedente, entry/SW/resources e mantieni le revocazioni |
| Schema incompatibile | Ferma le scritture influenzate; revisionata la correzione in avanti o approvata separatamente la ripristinazione isolata | Sessioni e revocazioni autoritative preservate; il rollback del codice non annulla D1 |
| Risorsa immutabile mancante | Restituisci byte approvati immutabili bytes/catalogue | Hash esatti e snapshot installati supportati si aprono in modo sicuro |
| Chiave persa/ruotata | Piano separato per token/chiave di condivisione | Nessuna riattivazione di autorizzazioni scadute o revocate; i momenti di snapshot del progetto non contengono chiavi |
| Fallimento del browser/profilo | Esporta i dati trattenuti; valida e importa in un nuovo profilo | Profilo originale invariato; risposte/istantanee e vincoli rigidi per dispositivo conservati |
| Interruzione remota/quota | Mantenere gli ID dei batch in sospeso e lo stato di riprova limitato | Installa apprendimento, salvataggio locale e esportazione continuano |

Usa il [guida alla copia di sicurezza del progetto](../../../docs/project-backups.md) per il ripristino della fonte locale, le esclusioni e la conservazione.
