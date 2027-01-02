---
title: "Autenticazione, sincronizzazione con GitHub e MCP"
description: "Verifica l’accesso con GitHub, la sincronizzazione di un repository privato e le connessioni MCP in un ambiente isolato. Controlla i parametri di produzione."
---

Per `https://lingfern.com`, riutilizza la GitHub App e i binding del Worker in produzione. [`wrangler.jsonc`](../../../wrangler.jsonc) elenca i binding e gli identificativi pubblici dell’app. La guida a [pubblicazione e ripristino](../../../docs/release-runbook.md) specifica le autorizzazioni e le [verifiche con i fornitori reali](../../../docs/release-runbook.md#acceptance-boundaries). Registra separatamente l’esito di ogni distribuzione.

## Sviluppo locale {#local-development}

L'apprendimento locale non richiede credenziali remote.

Per un’anteprima che utilizza lo stato di identità locale, applica le migrazioni attuali al database emulato:

```sh
npx wrangler d1 migrations apply lingfern-identity-local --env local --local
```

Avvia [l’anteprima locale o i server di sviluppo](../../../docs/development.md#local-preview). Prova le API con un profilo temporaneo del browser. Per verificare i dati salvati, mantieni invariati protocollo, host e porta dell’interfaccia.

Per accedere in locale tramite GitHub serve una GitHub App di sviluppo autorizzata separatamente. Imposta `http://127.0.0.1:8787/api/auth/callback` come URL di callback e `/api/auth/setup` come percorso di ritorno dopo l’installazione. Per una verifica autorizzata con il servizio reale usa un repository privato dedicato. Concedi solo la lettura di Metadata e la lettura e scrittura di Contents. Attiva la scadenza dei token. Non concedere permessi per email, amministrazione, flussi di lavoro, creazione o eliminazione di repository.

Salva i valori di sviluppo autorizzati in `.dev.vars.local`, che Git ignora. Non inserire le credenziali del server in Git, chat, variabili `VITE_*`, schermate o backup.

| Variabile/associazione | Scopo |
|---|---|
| `GITHUB_CLIENT_ID` | ID client pubblico della GitHub App |
| `GITHUB_CLIENT_SECRET` | Scambio dei codici di autorizzazione e gestione dei token sul server |
| `GITHUB_WEBHOOK_SECRET` | Verifica della firma del webhook sul corpo originale della richiesta |
| `TOKEN_ENCRYPTION_KEY` | Chiave stabile per i token GitHub. Codifica 32 byte casuali in Base64 standard |
| `SHARE_ENCRYPTION_KEY` | Chiave stabile distinta per condivisioni temporanee, richieste e risposte degli agenti. Codifica altri 32 byte casuali in Base64 standard |
| `GITHUB_APP_SLUG` | Slug pubblico verificato dell’app, facoltativo. In sua assenza si usano le impostazioni di installazione |
| `SYNC_ENABLED` | La sincronizzazione richiede `true` e tutte le associazioni e i segreti necessari all’autenticazione |

## Manutenzione in produzione {#production-maintenance}

Ottieni l’autorizzazione esplicita prima di modificare risorse, domini, credenziali o migrazioni. Controlla la configurazione interessata e conserva gli ID di produzione. Mantieni i segreti sul Worker, fuori dalle esportazioni del codice e dalle risorse dell’interfaccia. I comandi che impostano i segreti possono caricare o distribuire il Worker. Segui la procedura approvata per la produzione.

Mantieni le due chiavi distinte e stabili. Se perdi la chiave dei token, i token GitHub salvati diventano illeggibili. Sostituendo la chiave di condivisione, diventano illeggibili le istantanee esistenti e i dati delle attività in sospeso. Revoca le autorizzazioni interessate o lasciale scadere secondo il piano di ripristino verificato. Il server gestisce la cifratura e può decifrare i dati. Non c’è quindi cifratura end-to-end. Ripristinare il codice non recupera le chiavi né i dati D1.

| Endpoint | Scopo |
|---|---|
| `/api/auth/callback` | Callback di autorizzazione GitHub |
| `GET /api/auth/setup` | Verifica l’account e le autorizzazioni della GitHub App installata, poi torna alle impostazioni |
| `POST /api/sync/inspect` | Verifica che il repository selezionato sia privato e controlla i permessi di accesso, il contenuto e l’eventuale marcatore del profilo |
| `POST /api/sync/bind` | Dopo la conferma, verifica di nuovo il repository, crea `profile.json` se manca e salva il collegamento |
| `/api/auth/webhook` | Webhook firmato da GitHub |
| `/mcp` | MCP tramite Streamable HTTP per istantanee condivise, strumenti del catalogo e attività degli agenti |
| `GET /api/ai/agents?discover=1` | Verifica la disponibilità dell’abbinamento e i client attivi per il browser e il gruppo di schede. Dopo l’accesso sono visibili anche i client OAuth autorizzati |
| `POST /api/ai/agents/pair` | Emetti un codice monouso, riscattalo dal client previsto o scollega il client abbinato |
| `POST /api/ai/agents/pair/{connectionId}` | Usa il cookie del browser e il gruppo di schede per inviare, controllare, confermare o annullare un’attività abbinata |
| `POST /api/ai/agents/{connectionId}` | Gestisci un’attività del client OAuth con la sessione del sito e il token CSRF |
| `/oauth/authorize`, `/oauth/resume`, `/oauth/token`, `/oauth/register` | Autorizzazione del provider, ripresa, token e registrazione del client |
| `/.well-known/oauth-authorization-server`, `/.well-known/oauth-protected-resource`, `/.well-known/oauth-protected-resource/mcp` | Scoperta OAuth |

Usa un indirizzo HTTPS autorizzato e raggiungibile da GitHub. Mantieni attiva la verifica SSL. Seleziona l’evento `repository`. GitHub invia anche `github_app_authorization`, `installation` e `installation_repositories`. GitHub non può inviare webhook direttamente a localhost. Non aggiungere un tunnel di accesso.

## Connessioni MCP nell’editor {#writing-mcp-connections}

Puoi usare la stessa connessione per la scrittura, gli alberi, la creazione di compagni e la valutazione degli esercizi di lettura o ascolto. L’abbinamento al sito, l’accesso OAuth agli esercizi condivisi e le chiamate agli strumenti esterni hanno autorizzazioni distinte. Consulta la [guida per i client](../../../docs/mcp-clients.md).

Prima di abilitare i [modelli degli agenti esterni](../../../docs/mcp-clients.md#answer-website-tasks), applica al database `AUTH_DB` configurato le migrazioni autorizzate per l’[agente OAuth](../../../worker/migrations/0009_mcp_agents.sql) e l’[abbinamento al sito](../../../worker/migrations/0010_agent_pairs.sql). Imposta la chiave stabile `SHARE_ENCRYPTION_KEY` descritta sopra. Instrada `/api/*` e `/mcp` tramite il Worker senza usare la cache. Conserva cookie e intestazioni della stessa origine. Il sito e l’agente si collegano all’origine pubblicata. Lo studente non ha bisogno di un servizio locale di inoltro. Un hosting esclusivamente statico non può eseguire questi endpoint.

Il sito emette inviti monouso tramite `/api/ai/agents/pair`. I client si collegano a `/mcp`. Il token di abbinamento consente solo `agent_next` e `agent_reply`. Il Worker verifica il prefisso riservato, il digest salvato e il periodo di validità senza ricorrere ai permessi dell’account. OAuth usa la risorsa protetta e gli ambiti `mcp:read` e `contexts:read`. Nessuno dei due metodi richiede una voce nell’elenco degli strumenti esterni autorizzati. L’anteprima locale può creare tabelle di abbinamento isolate e una chiave temporanea. Avvia una nuova sessione dopo il riavvio dell’anteprima. Non attivare mai `LOCAL_AUTH` in una distribuzione pubblica.

Inserisci in `WRITING_MCP_ENDPOINTS` gli URL HTTPS attendibili per scrittura, alberi, illustrazioni di crescita e valutazione degli esercizi, separati da virgole. L’URL completo di percorso deve coincidere con quello inserito in **Server MCP → Strumenti esterni** o nell’estensione di scrittura. Ometti parametri di query, frammenti, credenziali e porte esplicite. Un elenco vuoto disattiva le connessioni agli strumenti esterni. Se serve, ogni utente inserisce il token Bearer nelle proprie impostazioni di connessione. [Impostazioni utente](../../../docs/writing.md#imported-extensions)

Per una prova locale, sostituisci l’URL di esempio in `npm run preview -- --var WRITING_MCP_ENDPOINTS:https://tools.example/mcp` con l’URL pubblico del servizio attendibile. Non passare credenziali dalla riga di comando. Il proxy richiede una corrispondenza esatta dell’URL e rifiuta i reindirizzamenti. Limita le richieste alle destinazioni pubbliche e mantieni la CSP per la stessa origine. Il proxy non può raggiungere l’indirizzo di loopback dello studente né avviare programmi locali. Un servizio stdio richiede un bridge Streamable HTTP autenticato e gestito separatamente. Non esporre una shell generica, il file system o un proxy aperto.

Le richieste ai modelli e agli strumenti usano percorsi distinti della stessa origine. Il Worker autentica le richieste al modello con la chiave del fornitore scelto. Invia il token di breve durata di uno strumento solo al relativo server autorizzato. Escludi il corpo delle richieste e le intestazioni di autorizzazione da log, cache e analisi. Le attività abbinate usano il cookie del browser e il gruppo di schede. Le attività OAuth richiedono una sessione autenticata sul sito, la protezione CSRF e un’autorizzazione separata per il client. Le credenziali restano distinte. I dati rimangono cifrati fino all’annullamento, alla conferma di ricezione o alla pulizia dopo la scadenza.

## Verifiche dopo le modifiche a questi percorsi {#verification-when-these-paths-change}

Esegui `npm run test:sync` e `npm run test:mcp` con identità di prova isolate. Registra separatamente le verifiche autorizzate con i servizi reali. Consulta i [limiti della verifica](../../../docs/release-runbook.md#acceptance-boundaries).

Il test facoltativo `npm run test:mcp -- --check-share-expiry` riduce a cinque minuti la durata di una condivisione simulata. Prevedi altro tempo per la preparazione e per le restanti [verifiche di MCP e del ciclo di vita delle condivisioni](../../../tests/mcp-worker.mjs).
