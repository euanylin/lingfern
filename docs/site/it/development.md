---
title: "Sviluppo locale e controlli di compilazione di Lingfern"
description: "Avvia un’anteprima locale, verifica il sito compilato e individua eventuali problemi di caricamento o conversione dei documenti nell’ambiente di sviluppo."
---

## Anteprima locale {#local-preview}

Segui i [comandi di configurazione](../../../README.md#readme-development) per compilare il sito e aprire la pagina [Oggi](http://127.0.0.1:8787/today) in locale. Usa la versione di Node.js indicata in [`.nvmrc`](../../../.nvmrc) ed esegui i comandi dalla radice del repository. Usa profili con dati di prova.

Per vedere le modifiche in tempo reale, esegui `npm run dev` in un secondo terminale. Vite inoltra le richieste API, MCP e OAuth al Worker su `127.0.0.1:8787`. Ogni porta ha profili locali separati. Se hai configurato l’accesso tramite GitHub, al termine tornerai alla porta 8787.

Per inviare richieste all’IA o abbinare un agente, apri l’app su `127.0.0.1` alla porta 8787 o 5173. Quando esegui Playwright, riserva la porta 5173 al server di test e usa `npm run dev -- --port 5197 --strictPort` solo per visualizzare l’anteprima dell’interfaccia.

Nella visualizzazione locale predefinita, una richiesta a `/api/session` restituisce HTTP 503 con `AUTH_NOT_CONFIGURED`. [Verifica del worker](../../../scripts/check-worker.mjs) conferma questa risposta. Profili locali, Oggi e Informazioni funzionano ancora. Usa `npm run test:mcp` per il client isolato e i flussi di pairing.

## Verifiche {#checks}

```sh
npm run check -- --plan
npm run check
npm run check -- --full --browser
```

La [selezione dei test](../../../scripts/local-check.mjs) si basa sui percorsi con modifiche non ancora incluse in un commit. Usa `--full` per includere anche le modifiche già registrate in Git, `--browser` per testare le interazioni e `--serial` per limitare Vitest e Playwright a un worker ciascuno. Il test runner integrato di Node mantiene le proprie impostazioni di concorrenza. La verifica locale completa comprende lint, test portabili, convalida dell’esportazione del codice sorgente, build, verifica delle risorse, simulazione della distribuzione e test con un Worker isolato. Non pubblica la build.

I test di preparazione dei materiali usano la libreria standard di Python. Se `python3` non è disponibile, i controlli che richiedono Python vengono saltati. Esegui gli script di verifica con `python3 -E`, senza `-O` né `-OO`, per mantenere attive le asserzioni anche quando è impostata la variabile `PYTHONOPTIMIZE`.

| Verifiche separate | Quando usare |
| --- | --- |
| `npm run check:repo` | Verifica i link, i comandi e le etichette nella documentazione. Puoi farlo prima di eseguire `npm ci`. |
| `npm run check:workflow` | Installa le dipendenze con `npm ci`, poi prova le modifiche alle procedure di backup, verifica e pubblicazione. |
| `npm run test:source-evidence` | Verifica della preparazione dei materiali con gli originali conservati fuori dalla copia di lavoro pubblica |
| `npm run test:worker -- --isolated` | Avvia un Worker locale temporaneo con il sito compilato e verifica i percorsi pubblici e riservati e gli archivi ZIP delle risorse senza occupare la porta di anteprima. |
| `npm run test:worker` · `npm run test:first-screen` | Confronta l’anteprima sulla porta 8787 con `dist` e misura il caricamento di «Oggi» in un nuovo contesto di Chrome per ciascuna delle 14 lingue. |
| `npm run test:sync` · `npm run test:mcp` | Prova la sincronizzazione e MCP con un Worker locale, database D1 temporanei e fornitori simulati. Aggiungi `-- --check-share-expiry` al test MCP per verificare la scadenza della condivisione. |
| `npm run worker:types -- --check` | Dopo le modifiche alla configurazione del Worker o al Wrangler |
| `npm run test:e2e -- tests/browser/writing` | Prova le funzioni di scrittura con l’anteprima del sito compilato sulla porta 8787 e il server dei dati di test sulla porta 5173. |
| `npm run test:offline` · `npm run test:update` | Fixture offline e recupero dell'aggiornamento. Per confrontare una versione precedente utilizzare `node tests/sw-update.mjs --previous-dist=/path/to/previous/dist` |

L'intera suite locale per il browser richiede Chrome e l'engine WebKit di Playwright. Installa WebKit con `npx playwright install webkit`. Compila prima di avviare `npm run test:e2e`. La suite può riutilizzare una preview in esecuzione su 8787 e un server **test-fixtures** su 5173. Un normale server Vite su 5173 fornisce dati diversi. Mantieni il build stabile durante i test. Avvia `npm run test:offline` separatamente lasciando libera la porta 8788. Ogni copia locale del progetto conserva i dati dei test nel browser e offline nella propria cartella `output/test-fixtures`.

Usa `node tests/sw-update.mjs --assistant-recovery --previous-dist=/path/to/previous/dist` con una build precedente diversa da quella in prova, che includa le impostazioni condivise dei modelli e di MCP. Questo attiva un aggiornamento reale del service worker in un profilo browser temporaneo, verifica la chiave criptata, le scelte del modello globale e di lettura, l'endpoint MCP in modalità offline, poi testa la chiave recuperata contro una risposta sintetica.

### Bundle di produzione {#production-bundles}

Esegui `npm run build` e poi `npm run check:dist`. La [verifica delle risorse](../../../scripts/check-dist.mjs) controlla il service worker e i file pubblici. Ogni file JavaScript in `dist/assets` può occupare al massimo 500.000 byte, inclusi i worker di tipo modulo e i file dedicati ai diagrammi. Il [raggruppamento dei moduli](../../../scripts/build-chunks.ts) consente di caricare i dati delle funzioni e il codice degli editor su richiesta. La [suddivisione dei motori](../../../scripts/bundle-modules.ts) gestisce le dipendenze ESM già raggruppate. Se le modifichi, prova nell’anteprima compilata la modifica dei file Word, l’importazione dei PDF e il ripristino offline.

Se l’aggiornamento dei pacchetti scaricabili si interrompe, conserva `content/resource-packs.json.retiring.tmp` ed esegui di nuovo `npm run packs:build` con gli stessi file di input. Se un archivio ZIP assente dal catalogo blocca l’aggiornamento, verificane la provenienza prima di spostarlo.

### Guide e pagina «About» {#guides-and-about}

La [guida in inglese](../../../README.md) e le 13 traduzioni in `docs/README.*.md` condividono le stesse ancore e le stesse destinazioni pubbliche. La guida in cinese semplificato usa `zh-CN` nel nome del file e `zh-Hans` nelle [stringhe dell’interfaccia](../../../src/locales/zh-Hans/messages.json). Usa i nomi dei controlli di ciascuna lingua. Esegui `npm run check:repo` per verificare i collegamenti, i comandi e le etichette.

[Informazioni](../../../src/app/About.tsx) mostra lo stesso [testo in inglese](../../../src/app/aboutCopy.ts) in tutte le lingue. Il collegamento indietro e i [metadati](../../../src/shared/seo.ts) seguono la lingua dell'interfaccia. Verifica il [catalogo dei crediti](../../../content/about-credits.json) insieme agli avvisi delle fonti. Le modifiche alla pagina Informazioni, ai crediti, a un avviso di licenza pubblicato sul sito o al file `seo.json` di qualsiasi lingua incidono sulla build del sito. Dopo la build, esegui `npx vitest run tests/aboutCredits.test.ts tests/seo.test.ts` e `npm run test:e2e -- tests/browser/about`. Includi le [verifiche offline](../../../tests/offline/about.spec.ts) per i collegamenti alla licenza locale.

L’[indice delle dipendenze indirette](../../../content/about-packages.json) si basa sulle source map della build per il browser e sui moduli che forniscono codice al service worker e al server. Esegui `node scripts/about-packages.mjs` dopo un build per confrontare l'indice. Quando cambiano le dipendenze, esegui `node scripts/about-packages.mjs --write`, esamina le modifiche e ricompila il sito. Lo [script di audit](../../../scripts/about-packages.mjs) conserva avvisi separati per le copie incluse dello stesso pacchetto. Controlla separatamente WebAssembly, font, dati e icone incorporati consultando gli avvisi dei rispettivi componenti.

### Manutenzione del sito di documentazione {#documentation-site}

L’elenco pubblico è in `docs/site/catalogue.json`. Aggiungi i tutorial in Markdown nella cartella `docs/site/<locale>` di ciascuna lingua. Includi `title` e `description` nei metadati iniziali. Mantieni gli stessi identificativi degli articoli e delle sezioni, ad esempio `{#check}`, in tutte le lingue. Usa dati di esempio per le schermate in `public/docs-media`. Escludi dati privati, note di lavoro storiche e fonti con restrizioni di pubblicazione.

Aggiorna insieme il riferimento originale e le traduzioni. Controlla link, codice ed esempi prima di aggiornare il valore SHA-256 `digest` del file sorgente e la data `updated`. Esegui `npm run build` e `npm run test:worker -- --isolated`. In `/docs`, prova la lingua del browser e la selezione manuale. Verifica che gli articoli si aprano senza JavaScript e che i link alle sezioni funzionino dopo aver ricaricato la pagina.

Per i pacchetti di modelli, mantieni l’avviso allegato come `source` e ometti `original`. Ogni lingua, inglese compreso, ha un’edizione di lettura separata. Modificare l’avviso cambierebbe l’impronta del pacchetto.

### Richieste dell’assistente {#assistant-requests}

Scrittura, strutture albero, creazione di compagni e valutazione della pratica condividono il [selettore del modello](../../../src/app/api/AssistantModels.tsx). Per i modelli API, le quattro rotte degli assistenti lasciano al provider la scelta dei limiti di output facoltativi. Anthropic Messages richiede `max_tokens`. Il Worker utilizza il valore del catalogo dei modelli, recupera il modello quando necessario e ricade su 8192 solamente se né il catalogo né la richiesta dei dati del modello forniscono un valore. Il client annulla una richiesta dopo cinque minuti senza dati. I flussi attivi non hanno un limite temporale globale. Restano limiti di memoria per le singole risposte memorizzate nel buffer, gli eventi e gli argomenti degli strumenti. Se il provider interrompe la generazione al limite di lunghezza, ripeti la richiesta manualmente.

Esegui `node tests/assistant-worker.mjs` dalla radice del progetto. Il [test locale del Worker](../../../tests/assistant-worker.mjs) intercetta ogni richiesta upstream. Verifica i quattro percorsi dell’IA, incluso Responses, un server di strumenti SDK, la corrispondenza esatta con l’elenco degli indirizzi consentiti, JSON e risposte streaming, caratteri Unicode suddivisi tra più blocchi, errori dei provider, fallback degli strumenti e richieste concorrenti. Non richiede chiavi né preview in esecuzione. Usa i test nel browser per verificare il comportamento dei documenti, degli alberi, dei compagni e della valutazione.

L’[abbinamento dal sito](../../../worker/agentPairs.ts) e i [client OAuth](../../../docs/mcp-clients.md#use-a-native-mcp-connector) condividono l’[implementazione della coda](../../../worker/agents.ts), con tabelle e autorizzazioni separate. Il codice monouso identifica solo un destinatario delle attività. Dal browser servono il cookie HttpOnly della stessa origine e il gruppo associato alla scheda e al profilo. Il Worker salva gli hash dell’invito, del token bearer del client e della prova del browser. Il contenuto delle attività e le risposte in attesa sono cifrati con AES-GCM, usando destinatario, attività e direzione come dati aggiuntivi. Ogni coda accetta una sola attività non scaduta. La presa in carico ne cambia lo stato in modo atomico. Un’[operazione batch D1](https://developers.cloudflare.com/d1/worker-api/d1-database/#batch) salva insieme lo stato della coda e le parti cifrate. La conferma di ricezione elimina le parti cifrate. [Prerequisiti per la distribuzione](../../../worker/identity-setup.md#writing-mcp-connections)

Esegui `npm run test:mcp` dopo la build del sito per verificare OAuth, l’abbinamento dal sito, la convalida delle opzioni, la consegna delle risposte e l’annullamento. Il [test nel browser isolato](../../../tests/agent-pairs.mjs) intercetta tutte le richieste all’origine pubblica ed esegue il [codice di configurazione](../../../docs/lingfern-agent.en.md) attendibile con un agente simulato. Il [test dell’adattatore CLI](../../../tests/browser/agent-pairing.spec.ts) usa `python3` con eseguibili di prova in un PATH privato. Nessuno dei due test dimostra l’accesso a un modello esterno. Il [server dell’app Codex](https://developers.openai.com/codex/app-server) fornisce i metadati. La generazione usa [Codex exec](https://developers.openai.com/codex/cli/reference) o la [modalità di stampa di Claude Code](https://code.claude.com/docs/en/cli-reference) solo se l’agente corrispondente esegue l’utilità facoltativa. Tieni i dati delle attività e le immagini fuori dagli argomenti dei processi.

La [gestione delle richieste](../../../src/app/api/request.ts) e la [convalida](../../../src/app/api/turn.ts) seguono i criteri di annullamento e correzione della [chat di Vercel](https://github.com/vercel/ai/blob/main/packages/ai/src/ui/chat.ts) e del [parser delle chiamate agli strumenti](https://github.com/vercel/ai/blob/main/packages/ai/src/generate-text/parse-tool-call.ts). Una richiesta annullata o sostituita non può completare un turno successivo. Una convalida fallita può richiedere una sola correzione. Un’interruzione del trasporto conclude il turno.

Il [decoder condiviso](../../../src/shared/providerStream.ts) verifica che la risposta sia completa prima di restituire un’azione. Se cambia il protocollo del fornitore, confronta la [gestione delle opzioni di risposta di OpenAI](https://github.com/openai/openai-node/blob/main/src/lib/ChatCompletionStream.ts), i [blocchi di contenuto di Anthropic](https://github.com/anthropics/anthropic-sdk-typescript/blob/main/src/lib/MessageStream.ts) e la [gestione delle righe di eventsource-parser](https://github.com/rexxars/eventsource-parser/blob/main/src/parse.ts). L’editor verifica comunque la destinazione e la revisione prima di salvare.

Per ottenere il catalogo si usano la [paginazione di Claude](https://platform.claude.com/docs/en/api/models/list) e i [token di pagina di Gemini](https://github.com/googleapis/googleapis/blob/master/google/ai/generativelanguage/v1beta/model_service.proto) sull’URL originale del fornitore. I gateway personalizzati possono restituire un elenco, `data` o `models`. La procedura non segue mai un URL indicato dal server.

Il [proxy in uscita](../../../worker/externalMcp.ts) implementa un sottoinsieme limitato di [Streamable HTTP](https://modelcontextprotocol.io/specification/latest/basic/transports/streamable-http). Verifica il rilevamento moderno separatamente dalle [procedure precedenti di inizializzazione e gestione delle sessioni](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports). Il browser non usa un token permanente per il server. L’[SDK ufficiale](https://github.com/modelcontextprotocol/typescript-sdk) gestisce il traffico MCP in ingresso e fornisce il server di test. Il [validatore nel browser](https://github.com/cfworker/cfworker/tree/main/packages/json-schema) controlla gli input e gli output strutturati in un Web Worker con un limite di tempo. I dialetti sconosciuti o i riferimenti non risolti bloccano l’esecuzione o la condivisione dei risultati. `tests/mcp-transport.test.ts` verifica l’adattatore e `tests/browser/assistant-runtime.spec.ts` prova l’interfaccia compilata con un server locale dell’SDK e un modello simulato.

Il [pianificatore](../../../src/app/api/toolLoop.ts) tiene un registro per ogni turno. Chat Completions, Messages, Responses e Gemini reinviano i risultati ammessi degli strumenti nativi associandoli all’ID della chiamata. I piani testuali e le chiamate senza ID del fornitore richiedono un passaggio separato con i dati approvati. Se il protocollo di ragionamento richiede uno stato privato, l’adattatore avvia una nuova richiesta con i dati verificati. L’adattatore Responses chiede di disattivare l’archiviazione e legge l’output finale completo. I [test del pianificatore](../../../tests/provider-runtime.test.ts) coprono argomenti frammentati, destinatari non validi, chiamate duplicate, annullamenti e letture interrotte. Le azioni sulla pagina restano separate dalla pianificazione e hanno controlli di validità e di revisione propri.

### Compagno nella pagina Oggi {#todays-companion}

Usa `node scripts/growth-resources.mjs --check` per confrontare il [formato e gli esempi](../../../docs/growth.md) con lo schema in esecuzione e i disegni integrati. Per aggiornarli, esegui `node scripts/growth-resources.mjs --overview`. Lo script mostra anche 40 disegni in quattro fasi di crescita in `output/playwright/growth/overview.html` e su tre tavole PNG, con due esempi ZIP importabili e un prompt di produzione di esempio. Utilizza Chrome isolato e dati sintetici.

Per verifiche mirate, esegui `npx vitest run tests/growth*.test.ts` e `npm run test:e2e -- tests/browser/growth`. I test offline verificano il recupero delle creazioni e delle immagini. Usa uno stub di modello locale per test di creazione, annullamento e ripetizione. Analizza separatamente l'archivio del profilo e i round-trip di sincronizzazione rispetto al formato di lavoro portatile.

### Test di aggiornamento ripetibili {#repeatable-update-matrix}

Registra gli input effettivi delle due build. Usa due copie di lavoro separate, ciascuna con il proprio file di blocco. Se nella copia precedente manca lo [script per la matrice di test](../../../tests/sw-update-matrix.mjs), usa quello della candidata.

```bash
node tests/sw-update-matrix.mjs --record /absolute/dist COMMIT_SHA NODE_VERSION LOCKFILE_SHA256 'npm run build'
LINGFERN_SW_TEST_DIST=/absolute/candidate/dist node tests/sw-update-matrix.mjs /absolute/previous/dist /absolute/previous-retained/dist
```

Se i quattro moduli caricati su richiesta (Dictionary, TreeDiagram, IpaChart e GrammarLookup) hanno gli stessi hash nella build precedente e in quella candidata, registra un’altra build precedente in cui almeno un hash sia diverso. Passa il suo percorso come secondo argomento per provare la scheda rimasta aperta. Altrimenti basta il primo percorso. Un service worker in attesa della stessa build non dimostra il ripristino tra build diverse.

## Conversione locale di documenti Word {#local-word-conversion}

L'adattatore opzionale per macOS esegue i converter con l'accesso a rete disabilitato da `sandbox-exec`. Metti `pandoc` su `PATH`, più `soffice` per l'input DOC o l'output DOC/PDF e `pdftotext` per l'input PDF. I PDF acquisiti con lo scanner richiedono un livello di testo. Usa formati distinti e un nuovo percorso di destinazione. Il file di ingresso e quello di uscita non devono superare i 24 MiB ciascuno. [Formati supportati nel browser](../../../docs/writing.md#storage-and-exchange)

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

Apri `http://127.0.0.1:8787` per provare l’esportazione in DOC. Se il file DOCX generato supera i 4.000.000 di byte, Lingfern usa il convertitore integrato.

## Manutenzione {#maintenance}

Per le nuove dipendenze, aggiorna [i crediti della pagina Informazioni](../../../content/about-credits.json), esegui `npm run notices` e poi `npx vitest run tests/aboutCredits.test.ts`. Controlla i collegamenti alle fonti e le copie offline delle licenze nel sito compilato. Documenta anche gli asset modificati e i pacchetti installati.

Il [rilevamento della lingua nell’editor di alberi](../../../src/shared/tree-language.ts) usa in locale il modello ELD di dimensioni extra-small. Esegui `npx vitest run tests/tree-language.test.ts tests/tree-analyzers.test.ts` quando modifichi il rilevamento o la [selezione dell’analizzatore](../../../docs/tree-analyzers.md).

`npm run dictionary:index` genera i suggerimenti del dizionario, la tabella delle forme flesse e gli indici delle parti del discorso. `npm run dictionary:check` li verifica senza scrivere file.

Rigenera il lessico dell’analizzatore sintattico con `npm run tree:lexicon`. Verifica un'estrazione modificata con `python3 scripts/build-dictionary.py --clause-frames release.zip --check`. Gli attachment ambigui e le categorie non risolte richiedono un'analisi contestuale. [Rigenerazione modello](../../../scripts/tree-neural/README.md) · [Pacchetti risorse](../../../community-content.md#reference-resources)

[Ripristino del codice sorgente](../../../docs/project-backups.md) · [Backup profili](../../../README.md#readme-backup) · [Configurazione dell'identità](../../../worker/identity-setup.md) · [Rilascio e ripristino](../../../docs/release-runbook.md)
