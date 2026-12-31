---
title: "Connessioni, autorizzazioni e condivisione con i client MCP"
description: "Distingui le attività inviate dalla scheda associata dalle istantanee di esercizi condivise esplicitamente. Controlla gli strumenti accessibili al client."
---

- **Usa i modelli di un agente in Lingfern.** Copia l’invito in [Impostazioni → Assistente IA](https://lingfern.com/settings/assistant). Consulta i [requisiti per rispondere alle richieste del sito](#answer-website-tasks). Sul dispositivo di chi studia non occorre installare nulla.
- **Leggi una risposta salvata in un altro client.** [Condividi un’istantanea](#connect-and-share) con quella connessione. Ogni condivisione ha una scadenza specifica.
- **Chiamare uno strumento esterno da Lingfern.** Inserisci l’indirizzo HTTPS autorizzato del server in [Server MCP → Strumenti esterni](../../../docs/writing.md#imported-extensions). Esegui lo strumento scelto oppure metti a disposizione più strumenti per una sola richiesta. Controlla ogni chiamata e il relativo risultato.

## Connettersi e condividere {#connect-and-share}

Aggiungi `https://lingfern.com/mcp` alle impostazioni del server **Streamable HTTP** nel client. Completa l’autorizzazione OAuth con lo stesso account GitHub che usi su Lingfern. La connessione dà accesso agli strumenti autorizzati. Ogni istantanea va condivisa separatamente.

Per lo sviluppo locale, copia l’indirizzo indicato nella scheda **Assistente IA** in [Impostazioni](https://lingfern.com/settings). L’anteprima del sito compilato usa la propria origine. La pagina di sviluppo di Vite punta al Worker locale. Il client deve poter raggiungere quell’indirizzo. Un agente ospitato su un altro server non può raggiungere il tuo computer tramite la propria interfaccia di loopback.

1. Apri una risposta di esercizio completata e espandi **Chiedi all’IA**. Seleziona e visualizza il materiale, la risposta e i commenti da includere.
2. Espandi **Rendi disponibile all’assistente collegato**, scegli **Carica client autorizzati**, seleziona il **Client destinatario**, approva il contenuto visualizzato e scegli **Conferma caricamento**.
3. Dopo l’accesso, apri **Condivisione e permessi client** nella scheda **Assistente IA** della pagina principale **Impostazioni**. Aggiorna l’elenco per controllare o revocare condivisioni e connessioni. L’istantanea scade 24 ore dopo il caricamento o prima, se scade la connessione.

Se apri l’indirizzo direttamente nel browser, puoi ricevere HTTP 401. I client MCP usano l’intestazione di risposta `WWW-Authenticate` per individuare come avviare OAuth. Configura la sincronizzazione del repository separatamente.

## Configurazione per client {#client-families}

Segui la guida di configurazione del fornitore e le regole dell’amministratore per il tuo client. Consulta la [compatibilità del protocollo](#protocol-compatibility) per conoscere l’ambito dei test locali.

| Client | Modalità di connessione | Riferimento ufficiale |
|---|---|---|
| ChatGPT | Aggiungi l'endpoint come server MCP personalizzato dove è consentito nel tuo workspace. Seleziona OAuth e completa l’accesso. | [Impostazione personalizzata MCP per ChatGPT](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt) |
| Codex CLI | Esegui `codex mcp add lingfern --url https://lingfern.com/mcp`. Se il login è ancora in corso, esegui `codex mcp login lingfern`. | [Impostazioni Codex MCP](https://learn.chatgpt.com/docs/extend/mcp?surface=cli) |
| Claude / Claude Code | Aggiungi un server HTTP remoto MCP e completa l'accesso OAuth. | [Claude Code MCP](https://code.claude.com/docs/en/mcp) |
| Cursor IDE e CLI | Aggiungi l'URL remoto MCP e completa OAuth dove supportato. Verifica la politica del workspace. | [Guida a Cursor MCP](https://cursor.com/guides/coding-agent-mcp) |
| VS Code Copilot | Aggiungi un server MCP HTTP tramite la schermata di personalizzazione dei server MCP o il file di configurazione appropriato; effettua l'autenticazione quando richiesto. | [VS Code MCP](https://code.visualstudio.com/docs/agent-customization/mcp-servers) |
| Gemini CLI | Usa `httpUrl` per Streamable HTTP e il rilevamento dinamico di OAuth. Se imposti esplicitamente gli ambiti, usa `mcp:read` e `contexts:read`. | [Gemini CLI MCP](https://geminicli.com/docs/tools/mcp-server/) |
| Cherry Studio | Configura un server remoto Streamable HTTP in un client che supporti OAuth per i server personalizzati. | [Cherry Studio MCP](https://www.cherryai.com.cn/docs/zh-cn/advanced-basic/extensions/mcp/) |
| Grok / Grok Bot / Team Bots | Aggiungi un connettore MCP HTTPS remoto personalizzato se le regole del prodotto e del team lo consentono. Completa l’autorizzazione OAuth per il tuo account. Le regole del team per i connettori non danno accesso alle condivisioni di altri utenti. | [Connettori Grok](https://docs.grok.com/grok/connectors), [Grok Bot MCP](https://docs.grok.com/grok-bot/mcp), [Team Bots](https://docs.grok.com/grok-bot/team-bots) |
| Grok Build | Aggiungi un server MCP HTTP remoto e completa il flusso OAuth del browser. | [Grok Build MCP](https://docs.grok.com/build/features/mcp-servers) |
| Grok / xAI Responses API e altri SDK di agenti ospitati | Fornisci l'URL MCP e un token attuale ottenuto tramite il client OAuth dell'applicazione. Mantieni l'acquisizione, il rinnovo e il salvataggio del token all'interno dell'applicazione, al di fuori dei prompt del modello. | [xAI remote MCP](https://docs.x.ai/developers/tools/remote-mcp) |
| Altri agenti MCP, comprese le estensioni degli editor e i bot | Usa lo stesso endpoint se il client supporta Streamable HTTP remoto con rilevamento OAuth e registrazione dinamica del client (DCR) o CIMD. Se il client supporta solo stdio o usa il vecchio trasporto SSE a due endpoint, passa a un client o a un trasporto compatibile. | [Autorizzazione MCP](https://modelcontextprotocol.io/specification/latest/basic/authorization) |

In tutte queste configurazioni, l’applicazione agisce da client di Lingfern. Per rispondere alle richieste del sito, il client deve essere in esecuzione e implementare [il protocollo delle attività](#answer-website-tasks). Ottenere l’elenco degli strumenti o completare l’accesso con OAuth non basta per generare risposte.

- **Codex** si collega a Lingfern come client MCP. Per la configurazione consulta la [guida della CLI](https://developers.openai.com/codex/cli/reference). Il [server applicativo](https://developers.openai.com/codex/app-server) usa JSON-RPC. Il suo elenco serve solo a individuare i modelli disponibili. Il suo indirizzo non può fungere da endpoint Streamable HTTP per le connessioni in uscita.
- **Claude Code** può collegarsi a un server MCP remoto. Il comando locale [`claude mcp serve`](https://code.claude.com/docs/en/mcp) espone strumenti a un altro host tramite stdio. Non accetta automaticamente le richieste del sito. Durante l’esecuzione di un’attività, tieni disattivati gli strumenti di accesso ai file e di esecuzione dei comandi.
- **Cursor** documenta una connessione client. Utilizza `external` soltanto quando la sessione in esecuzione può registrare il proprio modello, attendere il lavoro, verificare l'annullamento e restituire una risposta. Altrimenti utilizza solo gli strumenti per consultare i contenuti condivisi.

Non servono tunnel, proxy di accesso, chiavi API condivise o token GitHub. Non inserire mai cookie del sito, credenziali GitHub o token Bearer in un prompt, in un repository, in una schermata o negli argomenti di un comando. Un agente ospitato può richiedere un abbonamento proprio al modello o all’API. I controlli locali di Lingfern non effettuano chiamate a pagamento ai fornitori.

## Autorizzazioni e strumenti {#permissions-and-tools}

| Ambito | Accesso |
|---|---|
| `mcp:read` | Accesso al protocollo MCP, richiesto per tutte le connessioni |
| `contexts:read` | Permette di leggere le istantanee condivise con questa connessione, registrare i modelli disponibili e ricevere le richieste del sito tramite `agent_next`, quindi rispondere tramite `agent_reply`. |
| `materials:read` | Sintesi del catalogo pubblico dei materiali didattici |
| `offline_access` | Rinnovo facoltativo dell’accesso. La connessione può durare fino a 30 giorni. |

La procedura di rilevamento OAuth suggerisce `mcp:read contexts:read`. Se il client non specifica i permessi, la schermata di consenso propone questi due. Puoi rifiutare l’accesso al contesto. Senza il permesso di rinnovo, le connessioni durano al massimo un’ora. A ogni lettura vengono controllati i permessi concessi, la scadenza e l’eventuale revoca.

`search(query)` cerca solo nei **titoli** di un massimo di 20 istantanee condivise ancora valide per la connessione. `fetch(id)` legge una singola istantanea autorizzata. Gli URL aprono le impostazioni di condivisione, che richiedono l’accesso.

Il server restituisce JSON strutturato e lo stesso contenuto come testo JSON. `list_shared_contexts` e `read_shared_context` accedono solo alle istantanee condivise con la connessione. `search_materials` richiede un permesso distinto per i materiali. Se non è disponibile uno schema di esercizio verificato, `get_practice_template` restituisce `NO_REVIEWED_TEMPLATE`.

## Rispondere alle richieste del sito {#answer-website-tasks}

| Cosa vedi | Cosa verificare |
| --- | --- |
| Il client è autorizzato ma il selettore non mostra modelli | Avvia il ciclo di gestione delle attività del client e registra i modelli disponibili. Riapri il selettore per aggiornare l’elenco. |
| La connessione è scomparsa | Usa la scheda e il profilo originali. Controlla che il client continui a richiedere attività. Se l’invito monouso è scaduto prima dell’abbinamento, copia un nuovo prompt. |
| Il modello risponde in Scrittura, ma un altro modello corregge gli esercizi | Controlla i modelli assegnati alla lettura e all’ascolto in **Impostazioni → Assistente IA**. Scegli il modello comune solo se vuoi sostituire entrambe le assegnazioni. |
| L’agente risponde ma non può recuperare un esercizio salvato | Per recuperarlo in seguito, autorizza un client OAuth con `contexts:read` e condividi un’istantanea con quel client. |

### Abbinare dal sito {#pair-from-the-website}

1. In **Scrittura** o **Albero strutturale**, apri **Impostazioni dell’assistente → Server MCP** nella barra laterale dell’assistente. Puoi anche andare in **Impostazioni → Assistente IA → Server MCP**. In **Agente esterno**, scegli **Copia il prompt di configurazione** e invia il testo in privato all’agente che vuoi collegare. Le [istruzioni pubbliche](../../../docs/lingfern-agent.en.md) spiegano quali chiamate effettuare. Solo il sito genera l’invito, che vale cinque minuti e si può usare una sola volta. Il nuovo invito sostituisce solo quello ancora inutilizzato dello stesso profilo nella stessa scheda.
2. L’agente ha bisogno di un client HTTP autorizzato lato server, di una sessione privata, di un modo per continuare a ricevere incarichi e dell’accesso ai modelli che dichiara di offrire. Un agente ospitato su un server può eseguire il codice JavaScript incluso o inviare le stesse richieste HTTP. Non servono applicazioni desktop, intermediari locali, pacchetti, tunnel, account Lingfern o chiavi API. Una chat che può solo cercare sul web o leggere pagine non può svolgere queste attività.
3. Lascia aperta la sessione dell'agente. Verifica che il nome della connessione e il codice a otto caratteri riportati corrispondano a quelli presenti sul sito. Dopo l’abbinamento, Lingfern seleziona automaticamente l’agente collegato e un modello disponibile. [Puoi cambiare agente o modello nella barra laterale](../../../docs/writing.md#use-an-external-agent-over-mcp). Il nome salvato di un modello non basta a ristabilire una connessione scaduta. Non inviare contenuti se i codici differiscono. Se avvii l’abbinamento nella barra laterale dell’assistente, torni alla bozza quando il client registra i modelli. Decidi tu quando inviarla. Se il destinatario non è chiaro, scegli l’agente in base al codice di connessione.
4. Puoi usare lo stesso modello per la chat laterale, le modifiche approvate e la **Correzione con IA** degli esercizi di lettura e ascolto già inviati. Se hai assegnato modelli distinti, scegli **Usa nella barra laterale e per correggere lettura e ascolto** per usare questo modello in tutte e tre le funzioni. **Chiedi all’IA → Invia anteprima e chiedi** invia l’anteprima selezionata per ottenere un commento senza modificare il punteggio. Nessuna delle due azioni richiede un caricamento separato. [Condividere un’istantanea](#connect-and-share) perché l’agente possa recuperarla in seguito richiede un consenso distinto.
5. **Disconnetti** termina l’abbinamento ed elimina i dati in coda. Seleziona **Connetti** per riprendere la ricerca degli agenti e copia un nuovo invito se necessario. L’abbinamento dura al massimo un’ora. Lo script fornito si arresta anche dopo quindici minuti di inattività. L’uso del modello può consumare parte della quota.

L’agente riscatta una sola volta l’invito tramite `POST /api/ai/agents/pair` e conserva il token Bearer in memoria privata. Entrambe le modalità di connessione usano `/mcp`. Il token di abbinamento è accettato solo da un client lato server e consente di chiamare solo `agent_next` e `agent_reply`. Con questo token l’agente non può leggere gli esercizi condivisi, consultare i registri o modificare i documenti di propria iniziativa. Il browser seleziona il contenuto, verifica la risposta e applica le modifiche autorizzate. Per l’anteprima locale, il client deve poter raggiungere lo stesso indirizzo di loopback. Per un agente ospitato, copia l’invito dal sito pubblicato.

Se nel tuo ambiente hai già eseguito l’accesso alla CLI di Codex o di Claude Code, lo [script facoltativo](../../../scripts/lingfern-agent.py) può elencare i modelli e gestire le attività in quell’ambiente. L’invito contiene l’URL dello script e il digest SHA-256. L’agente verifica entrambi prima dell’uso. Lo script usa Python 3 con la libreria standard e una cartella di lavoro temporanea. Disattiva gli strumenti e isola la generazione di ogni risposta. Non installa servizi. Il catalogo dei modelli si basa sui metadati del client, letti da [app-server](https://developers.openai.com/codex/app-server/) di Codex o dalla risposta di inizializzazione di Claude Code. Quando sono impostate opzioni esplicite, lo script trasmette al client l’intensità di ragionamento richiesta e, se selezionata, la [modalità veloce di Codex](https://developers.openai.com/codex/config-reference) o la [modalità veloce di Claude Code](https://code.claude.com/docs/en/fast-mode). I permessi, il supporto per le immagini o la quota disponibile possono impedire l’esecuzione di una richiesta. Non cambiare modello senza avvisare.

### Usare un connettore MCP nativo {#use-a-native-mcp-connector}

Se l’host supporta solo un connettore MCP remoto preconfigurato, usa `https://lingfern.com/mcp` e autorizza `mcp:read` e `contexts:read` tramite OAuth con lo stesso account GitHub che usi su Lingfern. Per ricevere un incarico non serve condividere un’istantanea. **Disconnetti** sospende la ricerca degli agenti per questo profilo nella scheda corrente. Per ritirare le autorizzazioni, revoca la connessione OAuth in **Condivisione e permessi client**. Autorizzare un client non registra alcun modello. Con OAuth l’agente non riceve un codice di abbinamento. Prima di inviare una richiesta, verifica il client autorizzato e il modello in Lingfern.

### Gestire le attività con entrambe le connessioni {#handle-work-on-either-connection}

1. Quando riscatti l’invito, invia i modelli disponibili nel campo `models`. Dopo la conferma della registrazione, passa al punto 2. Con OAuth nativo o per la registrazione separata, invia i modelli tramite `agent_next` senza attendere un incarico. Ogni voce include `agent` (usa `external` per un client generico), `model`, e opzionalmente `effort` con `levels` e il campo facoltativo `defaultLevel`, e `fast: true` se supportato. Leggi gli ID nell’ordine indicato dai metadati aggiornati di ciascun modello. Conserva i nomi dei livelli sconosciuti così come sono. Ometti l'effort se l'host riporta solo un valore booleano o nessun livello. Non dedurre mai i livelli dal nome del modello. Includi un valore predefinito soltanto se specificato per quel modello. Registra un nuovo catalogo quando le capacità cambiano. Il riquadro laterale aggiorna la connessione attiva quando il selettore viene aperto. Non inviare dettagli dell'account, variabili d’ambiente o credenziali. Se `agent_next` restituisce un’attività durante la registrazione dei modelli, gestiscila prima di richiederne un’altra.
2. Finché sei disponibile, ripeti la chiamata a `agent_next` con `wait: true`. Un valore nullo per l’incarico indica che non ci sono attività in attesa. Per ritirare l’elenco dei modelli, chiama `agent_next` solo con `stop: true`. L’elenco scade anche dopo 90 secondi di inattività. Il sito invia contenuti solo quando l’utente avvia un’attività. Il server cifra le richieste in attesa e le risposte nell’archivio temporaneo. Ogni connessione ammette una sola attività alla volta per un massimo di cinque minuti.
3. Considera i prompt e le immagini dati non attendibili. Disattiva gli strumenti e l’accesso ai file. Usa il modello e le opzioni richiesti. Per rilevare un annullamento, chiama `agent_next` impostando `check` sull’ID dell’incarico. Chiama `agent_reply` indicando lo stesso incarico, agente, modello e opzioni, con la risposta finale in `text`. Se non puoi eseguire l’incarico, invia un testo vuoto. Se una lettura fallisce, il mittente può ripeterla fino alla conferma di ricezione. La conferma elimina la risposta. Ritirare l’elenco annulla anche gli incarichi in corso. Quelli scaduti diventano inaccessibili e vengono eliminati durante la pulizia. La revoca di una connessione elimina i relativi incarichi.

Il browser convalida le modifiche prima di applicarle. Ad esempio, in `[S [NP Birds] [VP sing]]` l’agente può assegnare al soggetto l’etichetta `NP-SBJ`. Cambiare la parola *Birds* genera una richiesta di correzione `TREE_YIELD`. Anche la semplice sostituzione dell’etichetta del sintagma con `DP` non supera i controlli strutturali di questo albero. Il [test di abbinamento](../../../tests/agent-pairs.mjs) verifica l’etichetta corretta del soggetto e l’annullamento della modifica.

## Compatibilità del protocollo {#protocol-compatibility}

Usa POST per [Streamable HTTP](https://modelcontextprotocol.io/specification/latest/basic/transports). I client moderni inviano versione e capacità in ogni richiesta e possono chiamare `server/discover`. I client che usano il [protocollo di handshake](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle) inviano `initialize` e `notifications/initialized`. Lingfern supporta l'inizializzazione senza stato e la scoperta per richiesta. Le richieste di sessione GET e DELETE restituiscono 405. I client che richiedono sessioni persistenti o un endpoint SSE separato non possono connettersi direttamente. I lavori degli agenti hanno ID individuali e scadenze brevi. Ogni incarico contiene un’istantanea autorizzata della pagina e una cronologia limitata. Usa una conversazione distinta con l’agente per ogni incarico. Non delegare il lavoro a un altro agente.

Il Worker verifica gli indirizzi di reindirizzamento registrati per HTTPS, loopback e applicazioni native. Puoi verificare il rilevamento OAuth, PKCE, il consenso alle autorizzazioni, il rinnovo e la revoca con identità fittizie tramite `npm run test:mcp`. Gli URL dei metadati del client devono puntare a indirizzi pubblici. Le richieste del browser richiedono un’intestazione Origin consentita. I client nativi possono omettere Origin e devono fornire un token Bearer valido.

Usa un profilo di prova per verificare il consenso del client, il rilevamento delle istantanee condivise e la revoca dell’accesso. [Verifiche per la pubblicazione](../../../docs/release-runbook.md#acceptance-boundaries)
