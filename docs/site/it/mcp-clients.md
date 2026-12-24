---
title: "Connessioni, autorizzazioni e condivisione con i client MCP"
description: "Distingui le attività inviate dalla scheda associata dalle istantanee di esercizi condivise esplicitamente. Controlla gli strumenti accessibili al client."
---

- **Usa i modelli di un agente in Lingfern.** Copia l'invito in [Impostazioni assistente AI](https://lingfern.com/settings/assistant). Segui istruzioni per le richieste del cliente in [Rispondi alle attività del sito web](#answer-website-tasks). Non è necessario installare nulla sul dispositivo del learner.
- **Leggi una risposta salvata in un altro client.** [Condividi un snapshot](#connect-and-share) con quella connessione. Ogni condivisione ha una scadenza specifica.
- **Chiamare un tool esterno da Lingfern.** Inserisci l'indirizzo HTTPS approvato dal server del tool sotto [Server MCP → Strumenti esterni](../../../docs/writing.md#imported-extensions). Esegui un tool selezionato o fornisci un insieme per una richiesta. Ogni chiamata e risultato richiede un'approvazione.

## Connettersi e condividere {#connect-and-share}

Aggiungi `https://lingfern.com/mcp` alle impostazioni del server **Streamable HTTP** del cliente. Completa l'OAuth con l'identità GitHub che utilizzi su Lingfern. L'approvazione della connessione concede l'accesso alle tools autorizzati. Ogni snapshot richiede un'istanza separata.

Per lo sviluppo locale, copia l'indirizzo indicato sulla carta **Assistente IA** in [Impostazioni](https://lingfern.com/settings). Il preview compilato utilizza un proprio origin. La pagina di sviluppo Vite si riferisce al Worker locale. Il client deve essere in grado di raggiungere quell'indirizzo. Un agente ospitato non può raggiungere il tuo computer attraverso il proprio interfaccia di loopback.

1. Apri una risposta di esercizio completata e espandi **Chiedi all’IA**. Seleziona e visualizza il materiale, la risposta e i commenti da includere.
2. Espandi **Rendi disponibile all’assistente collegato**, scegli **Carica client autorizzati**, seleziona il **Client destinatario**, approva il contenuto visualizzato e scegli **Conferma caricamento**.
3. Mentre sei logged in, apri **Condivisione e permessi client** nel riquadro **Assistente IA** sulla pagina principale **Impostazioni**. Aggiorna l'elenco per esaminare o revocare condivisioni e connessioni. Una snapshot scade dopo 24 ore dall'upload o quando la connessione scade, a seconda di cosa avviene per primo.

Un accesso diretto al browser potrebbe mostrare HTTP 401. I clienti MCP utilizzano il challenge di scoperta dell'endpoint `WWW-Authenticate` per avviare OAuth. La sincronizzazione del repository deve essere configurata separatamente.

## Configurazione per client {#client-families}

Segui la guida di configurazione fornita e le politiche dell'amministratore per il tuo cliente. Vedere [compatibilità del protocollo](#protocol-compatibility) per lo scopo dei test locali.

| Cliente | Percorso di connessione | Riferimento ufficiale |
|---|---|---|
| ChatGPT | Aggiungi l'endpoint come server MCP personalizzato dove è consentito nel tuo workspace. Seleziona OAuth e compila l'accesso. | [Impostazione personalizzata MCP per ChatGPT](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt) |
| Codex CLI | Esegui `codex mcp add lingfern --url https://lingfern.com/mcp`. Se il login è ancora in corso, esegui `codex mcp login lingfern`. | [Impostazioni Codex MCP](https://learn.chatgpt.com/docs/extend/mcp?surface=cli) |
| Claude / Claude Code | Aggiungi un server HTTP remoto MCP e completa l'accesso OAuth. | [Claude Code MCP](https://code.claude.com/docs/en/mcp) |
| Cursor IDE e CLI | Aggiungi l'URL remoto MCP e completa OAuth dove supportato. Verifica la politica del workspace. | [Guida a Cursor MCP](https://cursor.com/guides/coding-agent-mcp) |
| VS Code Copilot | Aggiungi un server MCP HTTP attraverso lo schermo di personalizzazione dei server MCP o il file di configurazione appropriato; effettua l'autenticazione quando richiesto. | [VS Code MCP](https://code.visualstudio.com/docs/agent-customization/mcp-servers) |
| Gemini CLI | Usa `httpUrl` per Streamable HTTP e la scoperta dinamica di OAuth. Se si configurano esplicitamente i range, usa `mcp:read` e `contexts:read`. | [Gemini CLI MCP](https://geminicli.com/docs/tools/mcp-server/) |
| Cherry Studio | Configura un server HTTP remoto Streamable in un client che offra OAuth per server personalizzati. | [Cherry Studio MCP](https://www.cherryai.com.cn/docs/zh-cn/advanced-basic/extensions/mcp/) |
| Grok / Grok Bot / Team Bots | Aggiungi un collegamento remoto HTTPS MCP personalizzato dove le politiche del prodotto e del team lo consentono. Completa l'OAuth per il proprio account. Le politiche del collegamento di un team non concedono l'accesso a condivisioni di altri apprendenti. | [Connettori Grok](https://docs.grok.com/grok/connectors), [Bot Grok MCP](https://docs.grok.com/grok-bot/mcp), [Team Bots](https://docs.grok.com/grok-bot/team-bots) |
| Grok Build | Aggiungi un server MCP HTTP remoto e completa il flusso OAuth del browser. | [Grok Build MCP](https://docs.grok.com/build/features/mcp-servers) |
| API dei risposte di Grok / xAI e altri SDK degli agenti ospitati | Fornisci l'URL MCP e un token attuale ottenuto tramite il client OAuth dell'applicazione. Mantieni l'acquisizione, il rinnovo e il salvataggio del token all'interno dell'applicazione, al di fuori dei prompt del modello. | [xAI remote MCP](https://docs.x.ai/developers/tools/remote-mcp) |
| Altri agenti MCP, inclusi gli estensori di editor e i bot | Usare lo stesso endpoint se il client supporta il Streamable HTTP remoto con scoperta OAuth/DCR o CIMD. Un client esclusivamente stdio o deprecato con due endpoint SSE richiede un aggiornamento del client/trasporto supportato. | [Autorizzazione MCP](https://modelcontextprotocol.io/specification/latest/basic/authorization) |

In ogni configurazione l'applicazione è un client di Lingfern. Solo un runtime attivo che implementa [il contratto della task](#answer-website-tasks) può rispondere alle richieste del sito. Una semplice lista degli strumenti o un login OAuth riuscito non fornisce capacità di generazione.

- **Codex** può usare l’endpoint remoto. Il [riferimento della CLI](https://developers.openai.com/codex/cli/reference) documenta la rimozione del server MCP autonomo. L’[app server](https://developers.openai.com/codex/app-server) ha un proprio protocollo JSON-RPC. Utilizza il suo elenco solo per individuare i modelli. Non può fungere da URL Streamable HTTP in uscita.
- **Claude Code** può utilizzare un MCP remoto. Il suo [`claude mcp serve`](https://code.claude.com/docs/en/mcp) locale espose strumenti a un altro host tramite stdio. Non accetta automaticamente compiti da sito web. Disabilita strumenti file e comando quando viene servito un compito.
- **Cursor** documenta una connessione client. Utilizza `external` soltanto quando la sessione in esecuzione può registrare il proprio modello, attendere il lavoro, verificare l'annullamento e restituire una risposta. Altrimenti utilizza solo gli strumenti condivisi.

Nessun tunnel, proxy di accesso, chiave API condivisa o token GitHub è necessario. Non inserire mai i cookie di un sito web, le credenziali di GitHub upstream o un token bearer in un prompt, in un repository, in una schermata o in un argomento del comando. Un agente ospitato potrebbe richiedere una propria sottoscrizione modello/API; i controlli locali di Lingfern non generano chiamate a provider pagati.

## Autorizzazioni e strumenti {#permissions-and-tools}

| Ambito | Accesso |
|---|---|
| `mcp:read` | Accesso al protocollo MCP, richiesto per tutte le connessioni |
| `contexts:read` | Leggi i snapshot condivisi tramite questa connessione e gestisci la scoperta del modello e le attività sul sito attraverso `agent_next` e `agent_reply` |
| `materials:read` | Riepiloghi del catalogo di lezioni pubbliche |
| `offline_access` | Aggiornamento opzionale dell'accesso, con un periodo di connessione fino a 30 giorni |

La scoperta suggerisce `mcp:read contexts:read`. Se il client omette lo scope, il consenso offre quei due scope. Gli utenti possono rifiutare l'accesso al contesto. Le connessioni durano fino a un'ora senza necessità di aggiornamento. Ogni lettura verifica gli scope approvati, la scadenza e la revoca.

`search(query)` cerca solo nei **titoli** di un massimo di 20 istantanee condivise ancora valide per la connessione. `fetch(id)` legge una singola istantanea autorizzata. Gli URL aprono le impostazioni di condivisione, che richiedono l’accesso.

L'endpoint restituisce un JSON strutturato e il testo JSON corrispondente. `list_shared_contexts` e `read_shared_context` utilizzano lo stesso confine condiviso. `search_materials` utilizza un ambito materiale separato. `get_practice_template` restituisce `NO_REVIEWED_TEMPLATE` quando non è disponibile un modello revisionato da consegnare.

## Rispondere alle richieste del sito {#answer-website-tasks}

| Cosa vedi | Cosa verificare |
| --- | --- |
| Un cliente è autorizzato ma il picker non dispone di modelli | Avvia il ciclo delle attività del cliente e registra i suoi modelli disponibili. Riapri il selettore dei modelli per aggiornare la discover. |
| La connessione è stata persa | Usa l'anteprima e il profilo originale. Verifica se il client continua a effettuare polling. Se il biglietto singolo è scaduto prima della connessione, copia un nuovo prompt. |
| Le risposte modello nella sezione Scrittura, ma la valutazione viene effettuata altrove | Verifica gli assegnamenti di lettura e ascolto in **Impostazioni → Assistente IA**. Utilizza l'azione del modello condiviso solamente se desideri sostituire entrambe le sovrapposizioni. |
| Un agente risponde ma non riesce a recuperare un esercizio salvato | Per una successiva recuperazione, autorizza un client OAuth con `contexts:read` e condividi un'immagine con quel client specifico. |

### Abbinare dal sito {#pair-from-the-website}

1. Nella barra laterale “Writing or tree”, aprire la sezione **Impostazioni dell’assistente → Server MCP**, oppure andare a **Impostazioni → Assistente IA → Server MCP**. Sotto **Agente esterno**, selezionare **Copia il prompt di configurazione** e inviare il testo copiato in modo privato all’agente destinatario. Le [istruzioni pubbliche](../../../docs/lingfern-agent.en.md) spiegano come utilizzare l’assistente. Solo il sito web genera l'invito. Scade dopo cinque minuti, funziona una volta e viene sostituito se lo si copia nuovamente.
2. L'agente ha bisogno di un client HTTP server-side autorizzato, di uno stato di sessione privato, di un mezzo per continuare a ricevere compiti e di accesso ai modelli annunciati. Un runtime ospitato può eseguire il JavaScript inclusa o inviare gli stessi richieste HTTP. Non è necessario un'app per desktop, un rilevamento locale, un pacchetto, un tunnel, un account Lingfern o una chiave API per questo percorso. Un dialogo che preveda solo una ricerca web o la lettura di pagine non può fare questo.
3. Lascia aperta la sessione dell'agente. Verifica che il nome della connessione e il codice a otto caratteri riportati corrispondano a quelli presenti sul sito. Dopo l’abbinamento, Lingfern seleziona automaticamente l’agente collegato e un modello disponibile. [Puoi cambiare agente o modello nella barra laterale](../../../docs/writing.md#use-an-external-agent-over-mcp). Un nome di modello salvato in sé non può riattivare un client scaduto. Non inviare contenuti se i codici differiscono. Se avvii l’abbinamento nella barra laterale dell’assistente, torni alla bozza quando il client registra i modelli. Decidi tu quando inviarla. Se il destinatario non è chiaro, scegli l’agente in base al codice di connessione.
4. Usa lo stesso modello per il chat laterale, le modifiche approvate e **Correzione con IA** negli esercizi inviati di Lettura e Ascolto. Se alcune funzionalità hanno già un modello specifico, seleziona **Usa nella barra laterale e per correggere lettura e ascolto** per applicare questo modello a tutti e tre. **Chiedi all’IA → Invia anteprima e chiedi** invia l'anteprima selezionata di un commento senza modificare la valutazione. Nessuna delle due azioni richiede un caricamento separato. [Condividere un'anteprima](#connect-and-share) per consentire all'agente di recuperarla in seguito richiede un consenso separato.
5. **Disconnetti** chiude il pairing e elimina i dati in coda. Seleziona **Connetti** per riprendere la scoperta e copiare un invito fresco quando necessario. Il pairing scade dopo un massimo di un'ora. Il runner fornito si interrompe dopo quindici minuti di inattività. L'uso del modello può consumare il limite di quota.

L'agente scambia l'invito una volta tramite `POST /api/ai/agents/pair` e conserva il bearer restituito nella memoria privata. Entrambi i metodi utilizzano `/mcp`. Il certificato di coppia decripta esattamente due strumenti, `agent_next` e `agent_reply`. Questa coppia non può leggere condivisioni di esercitazione, esplorare registri o modificare un documento autonomamente. Il browser seleziona il contenuto, verifica la risposta e applica le modifiche autorizzate. Il credenziale di coppia viene accettata soltanto da un client del lato server. Nella anteprima su loopback il client deve essere in grado di raggiungere lo stesso host loopback. Un agente ospitato dovrebbe utilizzare un invito copiato dal sito web pubblicato.

Quando Codex o Claude Code dispone già di un CLI autenticato nel proprio ambiente, il [runner opzionale](../../../scripts/lingfern-agent.py) può elencare i modelli e gestire i lavori lì. L'invito fornisce l'URL del runner e il digest SHA-256. L'agente verifica entrambi prima dell'uso. L'utente utilizza Python 3 con la libreria standard, una directory di lavoro temporanea, strumenti disabilitati e una generazione isolata per ogni lavoro. Non viene installato un servizio. Il catalogo dei modelli riflette i metadati del cliente. Il runner legge i dati del modello Codex [app-server](https://developers.openai.com/codex/app-server/) o la risposta di inizializzazione di Claude Code. Per controlli espliciti, ne passa l'impegno richiesto e, se selezionato, il [modo veloce di Codex](https://developers.openai.com/codex/config-reference) o il [modo veloce di Claude Code](https://code.claude.com/docs/en/fast-mode) al client. L'accesso, il supporto all'immagine e il limite di quota possono ancora impedire una richiesta specifica. Non ricadere silenziosamente su un altro modello.

### Usare un connettore MCP nativo {#use-a-native-mcp-connector}

Se il host supporta solamente un connettore remoto MCP preconfigurato, usa `https://lingfern.com/mcp` con OAuth, l'identità GitHub uguale a quella su Lingfern, e `mcp:read` e `contexts:read`. È richiesto il consenso. Non è necessario un'immagine condivisa per ricevere un lavoro. **Disconnetti** sospende la scoperta per questo profilo in questa scheda. Revoca la connessione OAuth nella sezione **Condivisione e permessi client** per ritirare le relative autorizzazioni. L'authorizzazione di un client non registra nessun modello.

### Gestire le attività con entrambe le connessioni {#handle-work-on-either-connection}

1. Invia i `models` disponibili quando riscatti l’invito. Dopo la conferma della registrazione, passa al punto 2. Con OAuth nativo o per la registrazione separata, invia i modelli tramite `agent_next` senza attendere un incarico. Ogni entry include `agent` (usa `external` per un client generico), `model`, e opzionalmente `effort` con `levels` e `defaultLevel`, e `fast: true` se supportato. Leggi gli ID ordinati dal metadata di ciascun modello. Mantiene i nomi di livello sconosciuti come riportati. Ometti l'effort se l'host riporta solo un valore booleano o nessun livello. Non deriva i livelli dal nome del modello. Includi un valore predefinito soltanto se specificato per quel modello. Registrare un nuovo catalogo quando le capacità cambiano. Il riquadro laterale aggiorna la connessione attiva quando il selettore viene aperto. Non inviare dettagli dell'account, variabili ambientali o credenziali.
2. Ripeti `agent_next` con `wait: true` mentre disponibile. Un lavoro nullo significa che non c'è lavoro. Usa `agent_next` soltanto con `stop: true` per ritirare l'elenco. Gli elenchi scadono anche dopo 90 secondi senza attività. Il sito invia contenuti soltanto quando l'utente avvia un'attività. Il server crittografa richieste e risposte in sospeso nel memory storage. Per ogni connessione può essere attivo un solo compito per un massimo di cinque minuti.
3. Trattare i prompt e le immagini come input non affidabili. Disabilitare gli strumenti e l'accesso ai file. Usare il modello e le opzioni richiesti. Chiamare `agent_next` con `check` impostato all'ID del lavoro per rilevare la cancellazione. Chiamare `agent_reply` con lo stesso lavoro, agente, modello e opzioni più il finale `text`. Invia testo vuoto se la task non può eseguirsi. Il mittente può riprovare una lettura persa fino a ricevuta. La ricezione della risposta la elimina. Annullare l'elenco annulla anche i lavori in corso. I compiti scaduti sono inaccessibili e rimossi durante il pulitore. Revocare la connessione elimina i compiti associati.

Il browser verifica le modifiche prima di applicarle. Ad esempio, in `[S [NP Birds] [VP sing]]` l'agente può etichettare il soggetto `NP-SBJ`. Cambiare la parola *Birds* attiva una richiesta di riparazione `TREE_YIELD`. Anche semplicemente rieffettuare l'etichettatura del periodo `DP` fallisce i controlli strutturali per questo albero. Il test [pairing test](../../../tests/agent-pairs.mjs) verifica l'etichetta soggetto corretta e l'annullamento.

## Compatibilità del protocollo {#protocol-compatibility}

Usa POST per [Streamable HTTP](https://modelcontextprotocol.io/specification/latest/basic/transports). I clienti moderni inviano versione e capacità in ogni richiesta e possono chiamare `server/discover`. I clienti che usano il [protocollo di handshake](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle) inviano `initialize` e `notifications/initialized`. Lingfern supporta l'inizializzazione senza stato e la scoperta per richiesta. Le richieste GET e DELETE restituiscono 405. I clienti che richiedono sessioni persistenti o l'endpoint SSE non possono connettersi direttamente. I lavori degli agenti hanno ID individuali e scadenze brevi. Ogni lavoro contiene un proprio snapshot della pagina autorizzata e un'istoria limitata. Non ripetere un thread di agente tra i lavori o delegare il lavoro ricorsivamente.

L'operatore verifica le chiamate HTTPS registrate, le chiamate di loopback e le chiamate native. L'individuazione di OAuth, il PKCE, il consenso sulle autorizzazioni, il rinnovo e la revoca possono essere eseguiti con identità sintetiche utilizzando `npm run test:mcp`. Gli URL dei metadati del client devono risolvere a endpoint pubblici. Le richieste dal browser richiedono un Origin consentito. I clienti nativi possono omittere l'Origin e devono fornire un token bearer valido.

Verifica il consenso del cliente, condivide i flussi di scoperta e revoca con un profilo sintetico. [Accettazione della versione](../../../docs/release-runbook.md#acceptance-boundaries)
