---
title: "Autenticazione, sincronizzazione con GitHub e MCP"
description: "Verifica l’accesso con GitHub, la sincronizzazione di un repository privato e le connessioni MCP in un ambiente isolato. Controlla i parametri di produzione."
---

Utilizza i binding esistenti dell'app e del Worker di produzione per `https://lingfern.com`. [`wrangler.jsonc`](../../../wrangler.jsonc) elenca i binding e gli identificatori pubblici dell'app. [Release e recupero](../../../docs/release-runbook.md) definisce l'autorizzazione e le [verifiche del provider reale](../../../docs/release-runbook.md#acceptance-boundaries). Registrare separatamente il risultato per ciascun deploy.

## Sviluppo locale {#local-development}

L'apprendimento locale non richiede credenziali remote.

Per un anteprima che utilizza lo stato di identità locale, applica le migrazioni attuali al database emulato:

```sh
npx wrangler d1 migrations apply lingfern-identity-local --env local --local
```

Avvia i [server di anteprima o di sviluppo](../../../docs/development.md#local-preview). Utilizza un profilo browser temporaneo per i test API e mantieni lo stesso origin del frontend quando si verificano i dati salvati.

Un accesso locale reale richiede un'applicazione GitHub dedicata autorizzata. Il suo callback è `http://127.0.0.1:8787/api/auth/callback`, con il ritorno dell'installazione `/api/auth/setup`. Per una verifica dell'authenticità del fornitore reale, seleziona un repository privato dedicato con i permessi di lettura dei metadati, lettura/scrittura dei contenuti e scadenza del token. Mantenere email, amministrazione, flusso di lavoro, creazione e eliminazione di repository fuori dall'app.

Metti i valori delle variabili di sviluppo autorizzate in `.dev.vars.local`. Mantieni i valori del server fuori dal Git, dalle chat, da `VITE_*`, dalle schermate e dai backup.

| Variabile/associazione | Scopo |
|---|---|
| `GITHUB_CLIENT_ID` | Identificativo del client dell'app pubblica |
| `GITHUB_CLIENT_SECRET` | Operazioni relative al codice e ai token dal lato server |
| `GITHUB_WEBHOOK_SECRET` | Verifica del webhook con corpo originale firmato |
| `TOKEN_ENCRYPTION_KEY` | Byte casuali stabili 32 in base64 standard per i token di GitHub |
| `SHARE_ENCRYPTION_KEY` | Una chiave Base64 a 32 byte stabile diversa per condivisioni temporanee, richieste e risposte dell'agente |
| `GITHUB_APP_SLUG` | Slug pubblico verificato opzionale; in caso contrario utilizzare le impostazioni di installazione |
| `SYNC_ENABLED` | Deve essere `true` insieme a binding di identità richiesti/segreti per la disponibilità della sincronizzazione |

## Manutenzione in produzione {#production-maintenance}

Le modifiche relative a risorse, dominio, credenziali e migrazione richiedono un approvazione concreta. Verifica la configurazione interessata e conserva gli ID di produzione. Archivia i segreti sul Worker, fuori dai file esportati dalla fonte e dagli asset del frontend. I comandi di inserimento segreti possono caricare o deployare una versione Worker, quindi seguire il procedimento di produzione approvato.

Le chiavi token e quelle di condivisione devono restare distinte e stabili. La perdita della chiave token rende i token upstream illeggibili; la rotazione della chiave di condivisione rende i dati snapshot esistenti e i payload in attesa per gli agenti illeggibili. Revoca/espandi i permessi interessati in base a un piano di rotazione/recupero approvato. L'criptazione gestita dal server non è un'criptazione a fine-a-fine; il rollback del codice non ripristina le chiavi o i dati D1.

| Endpoint | Scopo |
|---|---|
| `/api/auth/callback` | Callback di autorizzazione GitHub |
| `/api/auth/setup` | Account verificato/installazione/configurazione repository |
| `/api/auth/webhook` | Webhook firmato di GitHub |
| `/mcp` | Streamable HTTP MCP per snapshot condivisi, strumenti per il catalogo e compiti degli agenti |
| `GET /api/ai/agents?discover=1` | Disponibilità del pairing e clienti attivi per questo browser e scheda. Una sessione autenticata può anche individuare i clienti OAuth autorizzati. |
| `POST /api/ai/agents/pair` | Emetti un biglietto da un'uso, riscattalo dal cliente previsto o disconnetti il cliente associato |
| `POST /api/ai/agents/pair/{connectionId}` | Invia, verifica, conferma o annulla un lavoro associato con il cookie del browser e il gruppo di schede |
| `POST /api/ai/agents/{connectionId}` | Gestire un lavoro di client OAuth con la sessione del sito e il token CSRF |
| `/oauth/authorize`, `/oauth/resume`, `/oauth/token`, `/oauth/register` | Autorizzazione del provider, ripresa, token e registrazione del client |
| `/.well-known/oauth-authorization-server`, `/.well-known/oauth-protected-resource`, `/.well-known/oauth-protected-resource/mcp` | Scoperta OAuth |

I webhooks richiedono un HTTPS e una verifica SSL raggiungibili. Seleziona l'evento `repository`; GitHub fornisce inoltre `github_app_authorization`, `installation` e `installation_repositories`. Un localhost semplice non può ricevere consegne; non aggiungere un tunnel di accesso.

## Connessioni MCP nell’editor {#writing-mcp-connections}

La stessa connessione può essere utilizzata per la scrittura, la creazione di alberi strutturali, la creazione di compagni e il valutazione di letture o ascolti. Il pairing del sito, l'accesso OAuth a esercizi condivisi e l'accesso a strumenti esterni hanno autorizzazioni separate. Per i percorsi di configurazione corrispondenti, consulta il [guida client](../../../docs/mcp-clients.md).

Per i modelli [agenti esterni](../../../docs/mcp-clients.md#answer-website-tasks), applica le migrazioni [agente OAuth](../../../worker/migrations/0009_mcp_agents.sql) e [pairing del sito](../../../worker/migrations/0010_agent_pairs.sql) sul `AUTH_DB` configurato prima di abilitare il sito. Imposta il `SHARE_ENCRYPTION_KEY` stabile sopra. Mantenere `/api/*` e `/mcp` diretti attraverso il Worker, preservare i cookie e le intestazioni dello stesso dominio, e ignorare i cache. Il sito e l'agente si connettono all'origine deployata. I learner non necessitano di un rilevatore locale. Un host statico non può eseguire gli endpoint.

Il sito web invia inviti da utilizzo singolo tramite `/api/ai/agents/pair`. Viene fornito un'unica URL MCP, `/mcp`. Un bearer di pairing può utilizzare solamente `agent_next` e `agent_reply`. Il Worker verifica il prefisso riservato e il digest e il lease memorizzati, senza ricorrere alle autorizzazioni dell'account. I clienti OAuth utilizzano le risorse protette e i range esistenti, inclusi `mcp:read` e `contexts:read`. Nessuna delle due route necessita di un'entry nell'elenco delle autorizzazioni outbound. La preview locale può creare in modo autonomo tabelle di associazione isolate e una chiave criptografica volatile. Avvia nuovamente la sessione dopo aver riavviato il preview. Non abilitare `LOCAL_AUTH` in un'implementazione pubblica.

Imposta `WRITING_MCP_ENDPOINTS` come lista separata da virgola di URL HTTPS affidabili per connessioni outbound da Writing, struttura albero, artwork di crescita e valutazione delle pratiche. Usa l'URL completo, inclusa la path, esattamente come inserito in **Server MCP → Strumenti esterni** o nell'estensione Writing. Omitti i parametri di query, i fragmenti, le credenziali e gli host espliciti. Un allowlist vuoto disabilita l'adattatore di uscita. Gli utenti inseriscono qualsiasi token bearer nei propri controlli di connessione. [Impostazione utente finale](../../../docs/writing.md#imported-extensions)

Per un test locale, utilizza `npm run preview -- --var WRITING_MCP_ENDPOINTS:https://tools.example/mcp` sostituendo l'URL del servizio pubblico di fiducia. Mai passare credenziali attraverso la riga di comando. Il proxy controlla l'URL esatto e rifiuta i redirect. Mantenere la routing di recupero esclusivamente pubblico e il CSP con origine uguale. Non può raggiungere il loopback del utente o avviare un eseguibile locale. Un servizio stdio richiede un ponte HTTP separato, amministrato e autenticato. Mai esporre una shell generica, il sistema dei file o un proxy di forwarding aperto.

I modelli e le richieste di strumenti utilizzano percorsi separati ma dello stesso origine. Solo le richieste di strumenti approvate possono trasmettere il token di autenticazione a breve termine del proprio server. Il Worker deve vedere la chiave del provider selezionata per costruire l'autenticazione upstream. Mantenere i corpi delle richieste e i header di autorizzazione fuori dai log, dalle cache e dalle analisi. Il percorso dell'agente utilizza la sessione del sito web autenticato, la protezione CSRF e un'autorizzazione OAuth separata. Conserva i payload dei lavori criptati fino alla cancellazione, all'acquisizione o al pulito in base all'espirazione. I due percorsi non scambiano credenziali.

## Verifiche dopo le modifiche a questi percorsi {#verification-when-these-paths-change}

Usa `npm run test:sync` e `npm run test:mcp` con identità sintetiche isolate. Registrare separatamente qualsiasi prova reale fornita da un fornitore autorizzato. [Limiti di accettazione](../../../docs/release-runbook.md#acceptance-boundaries)

Consenti cinque minuti per il test opzionale accelerato di scadenza con `npm run test:mcp -- --check-share-expiry`. [Verifiche ciclo vita MCP e condivisione](../../../tests/mcp-worker.mjs)
