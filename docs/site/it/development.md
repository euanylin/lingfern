---
title: "Sviluppo locale e controlli di compilazione di Lingfern"
description: "Avvia un’anteprima locale, verifica il sito compilato e individua eventuali problemi di caricamento o conversione dei documenti nell’ambiente di sviluppo."
---

## Anteprima locale {#local-preview}

Segui i comandi di [impostazione](../../../README.md#readme-development) per un'implementazione [Oggi](http://127.0.0.1:8787/today). Usa Node.js da [`.nvmrc`](../../../.nvmrc) e esegui i comandi alla radice del repository. Usa profili sintetici.

Per l'editing in tempo reale, esegui `npm run dev` in un secondo terminale. Vite proxy le richieste API, MCP e OAuth verso il Worker situato a `127.0.0.1:8787`. Ogni porta ha una storage separata nel browser. Per l'editing in parallelo con Playwright, usa `npm run dev -- --port 5197 --strictPort` in modo che il server fixture possa utilizzare 5173.

Nella visualizzazione locale predefinita, una richiesta a `/api/session` restituisce HTTP 503 con `AUTH_NOT_CONFIGURED`. [Verifica del worker](../../../scripts/check-worker.mjs) conferma questa risposta. Profili locali, Oggi e Informazioni funzionano ancora. Usa `npm run test:mcp` per il client isolato e i flussi di pairing.

## Verifiche {#checks}

```sh
npm run check -- --plan
npm run check
npm run check -- --full --browser
```

[Selezione](../../../scripts/local-check.mjs) utilizza percorsi non commessi. Usa `--full` per includere il lavoro commesso, `--browser` per la copertura dell'interazione e `--serial` per limitare Vitest e Playwright a un singolo worker. Il test runner integrato di Node mantiene le proprie impostazioni di concorrenza. L'intero controllo locale esegue il lint, i test portabili, la verifica dell'esportazione della fonte, la compilazione, il controllo degli asset, un'anteprima di deploy e un worker isolato. Non pubblica la compilazione.

| Verifiche separate | Quando usare |
| --- | --- |
| `npm run check:repo` · `npm run check:workflow` | Documentazione prima dell'installazione delle dipendenze o di modifiche al flusso di lavoro stesso |
| `npm run test:source-evidence` | Preparazione della fonte con copie originali conservate esterne al checkout pubblico |
| `npm run test:worker -- --isolated` | Avvia un worker locale temporaneo utilizzando il sito disponibile, verifica le rotte pubbliche e private e controlla i file ZIP delle risorse senza utilizzare il porto di anteprima. |
| `npm run test:worker` · `npm run test:first-screen` | Verifica il preview in esecuzione su 8787 rispetto a `dist` e misura Today in contesti Chrome freschi per tutti i 14 linguaggi. |
| `npm run test:sync` · `npm run test:mcp` | Esegui il worker locale, database temporanei D1 e fornitori simulati. Aggiungi `-- --check-share-expiry` al test MCP per verificare l'expiration. |
| `npm run worker:types -- --check` | Dopo le modifiche alla configurazione del Worker o al Wrangler |
| `npm run test:e2e -- tests/browser/writing` | Scrittura contro la versione attuale. Lascia 5173 libero per i fixture di test |
| `npm run test:offline` · `npm run test:update` | Fixture offline e recupero dell'aggiornamento. Per confrontare una versione precedente utilizzare `node tests/sw-update.mjs --previous-dist=/path/to/previous/dist` |

L'intera suite locale per il browser richiede Chrome e l'engine WebKit di Playwright. Installa l'ultimo con `npx playwright install webkit`. Compila prima di avviare `npm run test:e2e`. La suite può riutilizzare una preview in esecuzione su 8787 e un server **test-fixtures** su 5173. Un normale server Vite su 5173 fornisce dati diversi. Mantieni il build stabile durante i test. Avvia `npm run test:offline` separatamente con il port 8788 libero.

Usa `node tests/sw-update.mjs --assistant-recovery --previous-dist=/path/to/previous/dist` con un costrutto precedente distintivo che includa le impostazioni del modello condiviso e MCP. Questo attiva un aggiornamento reale del service worker in un profilo browser temporaneo, verifica la chiave criptata, le scelte del modello globale e di lettura, l'endpoint MCP in modalità offline, poi testa la chiave recuperata contro una risposta sintetica.

### Bundle di produzione {#production-bundles}

Esegui `npm run build` seguito da `npm run check:dist`. Il controllo [asset check](../../../scripts/check-dist.mjs) verifica il service worker e i file pubblici. Il limite di JavaScript predefinito è di 500,000 byte per file in `dist/assets`, inclusi i module workers. L'organizzazione del diagramma, il parser e i blocchi Graphviz hanno rispettivamente limiti di 600,000, 680,000 e 850,000 byte. [Gruppi di blocchi](../../../scripts/build-chunks.ts) mantengono i dati delle caratteristiche e il codice dell'editor nascosti dietro importi differite. [Splitting dell'engine](../../../scripts/bundle-modules.ts) gestisce le dipendenze ESM preimballate. Dopo aver modificato queste dipendenze, esegui l'editing di Word, l'importazione di PDF e il recupero offline contro il preview costruito.

### Guide e pagina «About» {#guides-and-about}

La [guida in inglese](../../../README.md) e le guide tradotte in lingua 13, presenti sotto il link `docs/README.*.md`, condividono entrambe gli stessi punti di riferimento e le stesse destinazioni pubbliche. Il manuale in cinese semplificato utilizza `zh-CN` nel nome del file e `zh-Hans` nelle [stringhe dell'interfaccia](../../../src/locales/zh-Hans/messages.json). Associa i nomi dei controlli a ciascuna localizzazione. Esegui `npm run check:repo` per verificare i collegamenti, i comandi e le etichette.

[Informazioni](../../../src/app/About.tsx) mostra lo stesso [copiato in inglese](../../../src/app/aboutCopy.ts) in ogni locale. Il collegamento indietro e i [metadati](../../../src/shared/seo.ts) seguono la lingua dell'interfaccia. Verifica il [catalogo dei crediti](../../../content/about-credits.json) e le notifiche di origine insieme. Un cambiamento all'informazione sul prodotto, ai crediti, a un avviso inviato o a un locale `seo.json` influenza il sito generato. Dopo aver costruito, esegui `npx vitest run tests/aboutCredits.test.ts tests/seo.test.ts` e `npm run test:e2e -- tests/browser/about`. Includi le [verifiche offline](../../../tests/offline/about.spec.ts) per i collegamenti alla licenza locale.

L'indice [del pacchetto indiretto](../../../content/about-packages.json) proviene dai mappaggi delle fonti del build del browser e dagli input dei moduli che contribuiscono al service worker e al server. Esegui `node scripts/about-packages.mjs` dopo un build per confrontare l'indice. Quando i dipendenti cambiano, esegui `node scripts/about-packages.mjs --write`, esamina la differenza e riprova il build. Il [script di audit](../../../scripts/about-packages.mjs) conserva informazioni separate per le copie del medesimo pacchetto. È necessario esaminare separatamente i componenti come il WebAssembly, i font, i dati e gli icona.

### Manutenzione del sito di documentazione {#documentation-site}

L’elenco pubblico è in `docs/site/catalogue.json`. Aggiungi i tutorial in Markdown nella cartella `docs/site/<locale>` di ciascuna lingua. Includi `title` e `description` nei metadati iniziali. Mantieni gli stessi identificativi degli articoli e delle sezioni, ad esempio `{#check}`, in tutte le lingue. Usa dati di esempio per le schermate in `public/docs-media`. Escludi dati privati, note di lavoro storiche e fonti con restrizioni di pubblicazione.

Aggiorna insieme il riferimento originale e le traduzioni. Controlla link, codice ed esempi prima di aggiornare il valore SHA-256 `digest` del file sorgente e la data `updated`. Esegui `npm run build` e `npm run test:worker -- --isolated`. In `/docs`, prova la lingua del browser e la selezione manuale. Verifica che gli articoli si aprano senza JavaScript e che i link alle sezioni funzionino dopo aver ricaricato la pagina.

### Richieste dell’assistente {#assistant-requests}

Scrittura, strutture albero, creazione di compagni e valutazione della pratica condividono il [selettore del modello](../../../src/app/api/AssistantModels.tsx). Per i modelli API, le quattro rotte degli assistenti lasciano limiti opzionali al provider. Anthropic Messages richiede `max_tokens`. L'operatore utilizza il valore del catalogo dei modelli, recupera il modello quando necessario e ricade su 8192 solamente se né il catalogo né il modello fornisce un valore. Il client annulla una richiesta dopo cinque minuti senza dati. I flussi attivi non hanno un limite temporale globale. Risposte, eventi e argomenti degli strumenti individuali mantengono ancora dei guardiani di memoria. Un'interruzione del lungo provider richiede un riprova manuale.

Esegui `node tests/assistant-worker.mjs` dalla radice del progetto. Il [test locale del Worker](../../../tests/assistant-worker.mjs) intercetta ogni richiesta upstream. Include le quattro rotte AI, compresa le risposte, più un server di strumenti SDK, elenco esatto dei permessi, JSON e risposte streaming, separazione Unicode, errori dei provider, fallback degli strumenti e richieste concorrenti. Non richiede chiavi né preview in esecuzione. Usa i set di browser per il documento, l'albero, il comportamento di accompagnamento e valutazione.

[Website pairing](../../../worker/agentPairs.ts) e [clienti OAuth](../../../docs/mcp-clients.md#use-a-native-mcp-connector) condividono l'implementazione [della coda delle attività](../../../worker/agents.ts) con tabelle separate e autorizzazione. Un codice univoco stabilisce solamente un destinatario della task. L'accesso dal browser richiede un cookie HttpOnly dello stesso dominio e un gruppo per scheda e profilo. Il Worker hash l'invito, il bearer del client e la prova del browser prima di conservarli. I corpi delle attività in sospeso e le risposte utilizzano AES-GCM con il destinatario, il lavoro e la direzione come dati aggiuntivi. Ogni coda accetta un singolo lavoro non scaduto. Un claim modifica lo stato in modo atomico. Un batch [D1](https://developers.cloudflare.com/d1/worker-api/d1-database/#batch) commette lo stato della coda e le parti criptate insieme. L'acknowledgement elimina i suoi pezzi criptati. [Prerequisiti per l'installazione](../../../worker/identity-setup.md#writing-mcp-connections)

Esegui `npm run test:mcp` con un sito integrato per testare OAuth, la coppia sito-web, la validazione delle opzioni, la consegna delle risposte e il cancello. Il [test nel browser isolato](../../../tests/agent-pairs.mjs) intercetta tutte le richieste all'origine pubblica e esegue il [codice di configurazione fidato](../../../docs/lingfern-agent.en.md) con un agente simulato. L'adattatore [CLI adapter test](../../../tests/browser/agent-pairing.spec.ts) utilizza Python 3 con eseguibili sintetici su un PATH privato. Nessuno di questi dimostra l'accesso a un modello esterno. L'app server [Codex app server](https://developers.openai.com/codex/app-server) fornisce metadati. La generazione utilizza [Codex exec](https://developers.openai.com/codex/cli/reference) o [Claude Code print mode](https://code.claude.com/docs/en/cli-reference) solamente quando l'agente corrispondente esegue l'aiuto opzionale. Non includere dati di compito e immagine negli argomenti del processo.

[Richiesta di proprietà](../../../src/app/api/request.ts) e [validazione](../../../src/app/api/turn.ts) seguono i pattern di annullamento e riparazione nei [chat](https://github.com/vercel/ai/blob/main/packages/ai/src/ui/chat.ts) e nel [parser degli strumenti](https://github.com/vercel/ai/blob/main/packages/ai/src/generate-text/parse-tool-call.ts) di Vercel. Una richiesta annullata o sostituita non può completare un turno successivo. Un errore di validazione può attivare una sola correzione. Un'interruzione del trasporto termina il turno.

Il [decoder condiviso](../../../src/shared/providerStream.ts) controlla la completazione prima di restituire un'azione. Per le modifiche al protocollo upstream, confronta il [gestione delle scelte di OpenAI](https://github.com/openai/openai-node/blob/main/src/lib/ChatCompletionStream.ts), i [blockhi di contenuto di Anthropic](https://github.com/anthropics/anthropic-sdk-typescript/blob/main/src/lib/MessageStream.ts) e il [gestione delle righe di eventsource-parser](https://github.com/rexxars/eventsource-parser/blob/main/src/parse.ts). L'editor controlla ancora il target e la revisione prima del salvataggio.

La scoperta del catalogo segue la paginazione [Claude pagination](https://platform.claude.com/docs/en/api/models/list) e i token di pagina [Gemini page tokens](https://github.com/googleapis/googleapis/blob/master/google/ai/generativelanguage/v1beta/model_service.proto) sull'URL fornito dal provider originale. I gateway personalizzati possono fornire una lista, `data` o `models`. La scoperta non segue mai un URL fornito dal server.

Il [proxy di uscita](../../../worker/externalMcp.ts) implementa un sottoinsieme limitato di [Streamable HTTP](https://modelcontextprotocol.io/specification/latest/basic/transports/streamable-http). Esplora la scoperta moderna separatamente dal [inizializzazione e gestione della sessione legacy](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports). Il browser non utilizza un token di server persistente. L'SDK [ufficiale](https://github.com/modelcontextprotocol/typescript-sdk) gestisce il traffico MCP in ingresso e fornisce il server di test. Il [validatore del browser](https://github.com/cfworker/cfworker/tree/main/packages/json-schema) controlla le input e le uscite strutturate all'interno di un Web Worker con tempo limite. Dialecti sconosciuti e riferimenti non risolti bloccano l'esecuzione o la condivisione dei risultati. `tests/mcp-transport.test.ts` descrive l'adapter e `tests/browser/assistant-runtime.spec.ts` esegue gli esercizi con l'interfaccia utente attraverso un server SDK locale e un modello sintetico.

Il [planner](../../../src/app/api/toolLoop.ts) possiede un registro per turno. Chat Completions, Messaggi, Risposte e i risultati dei tool originali di Gemini sono ripristinabili per chiamata. Piani testuali e ID dei fornitori omessi utilizzano un percorso separato con prova approvata. Per i protocolli di ragionamento che necessitano di uno stato privato, l'adapter effettua un'iterazione aggiornata con le evidenze riviste. L'adapter Responses richiede nessuna archiviazione e legge lo snapshot dell'output completato. I test [planner tests](../../../tests/provider-runtime.test.ts) coprono argomenti separati, destinatari invalidi, chiamate duplicate, cancellazione e letture interrotte. Un'azione di pagina rimane separata dal piano e passa attraverso verifiche e controlli di revisione autonomi.

### Compagno nella pagina Oggi {#todays-companion}

Usa `node scripts/growth-resources.mjs --check` per confrontare il [formato e gli esempi](../../../docs/growth.md) con lo schema in esecuzione e i disegni integrati. Per aggiornarli, esegui `node scripts/growth-resources.mjs --overview`. Questo genera anche i disegni 40 in quattro punti di crescita verso `output/playwright/growth/overview.html` e tre fogli PNG, con due esempi ZIP importabili e un prompt di produzione di esempio. Utilizza Chrome isolato e dati sintetici.

Per verifiche mirate, esegui `npx vitest run tests/growth*.test.ts` e `npm run test:e2e -- tests/browser/growth`. L'insieme offline esegue il recupero dell'arte e delle immagini. Usa un stub di modello locale per test di creazione, annullamento e ripetizione. Analizza separatamente l'archivio del profilo e i round-trip di sincronizzazione rispetto al formato di lavoro portatile.

### Test di aggiornamento ripetibili {#repeatable-update-matrix}

Raccolta degli input reali dei due build, ciascuno derivante da un checkout separato con il proprio file lock. Utilizza il [matrix runner](../../../tests/sw-update-matrix.mjs) del candidato se un checkout più vecchio non lo possiede.

```bash
node tests/sw-update-matrix.mjs --record /absolute/dist COMMIT_SHA NODE_VERSION LOCKFILE_SHA256 'npm run build'
LINGFERN_SW_TEST_DIST=/absolute/candidate/dist node tests/sw-update-matrix.mjs /absolute/previous/dist /absolute/previous-retained/dist
```

Fornire un predecessore con scheda mantenuta soltanto quando la costruzione precedente condivide tutti e quattro i blocchi lazy (Dictionary, TreeDiagram, IpaChart e GrammarLookup) con il candidato. I lavoratori in attesa di costruzione identica non possono dimostrare il recupero interversione.

## Conversione locale di documenti Word {#local-word-conversion}

L'adattatore opzionale per macOS esegue i converter con l'accesso a rete disabilitato da `sandbox-exec`. Metti `pandoc` su `PATH`, più `soffice` per l'input DOC o l'output DOC/PDF e `pdftotext` per l'input PDF. I PDF scansati necessitano di una strata di testo. Usa formati distinti e un destinazione nuova. Input e output devono essere entrambi contenuti in 24 MiB. [Supporto formattazione browser](../../../docs/writing.md#storage-and-exchange)

```sh
node scripts/writing-convert.mjs source.doc converted.html
node scripts/writing-convert.mjs draft.docx exported.doc
node scripts/writing-convert.mjs draft.md exported.docx
node scripts/writing-convert.mjs source.pdf extracted.md
```

Per l'esportazione in formato DOC attraverso LibreOffice, metti `soffice` su `PATH` e interrompi il preview normale. Avvia questi comandi in terminali separati. Utilizza un profilo sintetico durante la verifica dell'adapter.

```sh
npx wrangler dev --env local --local --ip 127.0.0.1 --port 8789
node scripts/writing-doc-preview.mjs
```

## Manutenzione {#maintenance}

Per le nuove dipendenze, aggiorna [Informazioni sulle credenziali](../../../content/about-credits.json), esegui `npm run notices` e verifica `npx vitest run tests/aboutCredits.test.ts`. Controlla i collegamenti alle fonti e le copie offline del licenziamento nel sito compilato. Documenta anche gli asset modificati e i pacchetti installati.

[Detecta il linguaggio](../../../src/shared/tree-language.ts) utilizza il modello ELD di dimensioni ridotte. Verifica `npx vitest run tests/tree-language.test.ts tests/tree-analyzers.test.ts` quando si cambia il rilevamento o la selezione [analizzatore](../../../docs/tree-analyzers.md).

Rigenera il lessico albero con `npm run tree:lexicon`. Verifica un'estrazione modificata con `scripts/build-dictionary.py --clause-frames <source-zip> --check`. Gli attachment ambigui e le categorie non risolte richiedono un'analisi contestuale. [Rigenerazione modello](../../../scripts/tree-neural/README.md) · [Pacchetti risorse](../../../community-content.md#reference-resources)

[Ripristino della fonte](../../../docs/project-backups.md) · [Backup profili](../../../README.md#readme-backup) · [Configurazione dell'identità](../../../worker/identity-setup.md) · [Rilascio e ripristino](../../../docs/release-runbook.md)
