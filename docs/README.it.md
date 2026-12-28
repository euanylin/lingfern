<a id="readme-top"></a>

# Lingfern

**[Sito web ↗](https://lingfern.com)** · **[Documentazione ↗](https://lingfern.com/docs)**<br>
[Sviluppo](#readme-development) · [Licenze](#readme-license)

<a id="readme-languages"></a>

<details>
<summary>Lingue</summary>

<table>
<tbody>
<tr><td><a href="../README.md">English</a></td><td><a href="README.zh-CN.md">简体中文</a></td></tr>
<tr><td><a href="README.zh-Hant.md">繁體中文</a></td><td><a href="README.ja.md">日本語</a></td></tr>
<tr><td><a href="README.ko.md">한국어</a></td><td><a href="README.fr.md">Français</a></td></tr>
<tr><td><a href="README.es.md">Español</a></td><td><a href="README.de.md">Deutsch</a></td></tr>
<tr><td><a href="README.pt.md">Português</a></td><td><a href="README.it.md">Italiano</a></td></tr>
<tr><td><a href="README.ru.md">Русский</a></td><td><a href="README.ar.md">العربية</a></td></tr>
<tr><td><a href="README.hi.md">हिन्दी</a></td><td><a href="README.id.md">Bahasa Indonesia</a></td></tr>
</tbody>
</table>

</details>

Lingfern è un’app per esercitarsi con l’inglese, analizzare parole e frasi e scrivere nel browser. Per chi ha almeno 16 anni e punta ai livelli A1–C2, genera esercizi di lettura e ascolto sul dispositivo a partire da testi e registrazioni. Scarica i materiali necessari per studiare offline senza account.

- **[Oggi](https://lingfern.com/today)** · Imposta livelli diversi per lettura e ascolto. Esercitati su una singola abilità o su entrambe, rivedi le risposte o riprendi una sessione.
- **[Biblioteca](https://lingfern.com/library)** · Consulta definizioni e usi in inglese. Confronta i suoni di due delle 13 lingue disponibili nella tabella IPA.
- **[Albero strutturale](https://lingfern.com/library/trees)** · Esplora la sintassi inglese in sette viste e la formazione delle parole in 26 lingue. Modifica un albero ed esportalo in JSON, SVG, PDF o LaTeX.
- **[Scrittura](https://lingfern.com/writing)** · Modifica file DOCX e Markdown nello stesso editor con pagine. Ripristina versioni precedenti o importa il testo di un PDF.

Il browser conserva le bozze e i dati di apprendimento. La [sincronizzazione facoltativa con GitHub](#readme-sync) usa un tuo repository privato dedicato. Per ricevere suggerimenti dall’IA, configura un fornitore di API o associa un [agente esterno](#readme-agents) tramite MCP.

<details>
<summary>Albero sintattico e bozza</summary>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../public/docs-media/it/syntax-dark.webp">
  <img src="../public/docs-media/it/syntax.webp" width="760" alt="Albero dei costituenti di The birds sing. con The e birds nello stesso ramo">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../public/docs-media/it/word-dark.webp">
  <img src="../public/docs-media/it/word.webp" width="760" alt="La barra di formattazione sopra la pagina dal titolo A walk by the river">
</picture>

</details>

<details>
<summary>Codice sorgente e verifiche locali</summary>

L’interfaccia [`src/app`](../src/app) usa React e TypeScript. [`src/core`](../src/core) genera gli esercizi, [`src/data`](../src/data) salva i profili in IndexedDB e [`src/sw.ts`](../src/sw.ts) permette l’accesso offline. [`worker`](../worker) gestisce l’accesso all’account, la sincronizzazione e le richieste all’IA.

Controlla i link e i comandi con `npm run check:repo`. Dopo la [compilazione locale](#readme-development), esegui `npm run test:worker -- --isolated` per verificare i percorsi e le risorse in un Worker isolato.

</details>

<a id="readme-contents"></a>

<details>
<summary>Indice</summary>

1. [Per iniziare](#readme-start)
2. [Pratica e test](#readme-practice)
3. [Controlli di lettura e audio](#readme-workspace)
4. [Cronologia e progressi](#readme-history)
5. [Biblioteca](#readme-library)
   - [Albero strutturale](#readme-syntax-tree)
6. [Download offline e importazione di ZIP](#readme-offline)
7. [Profili e backup](#readme-backup)
8. [Sincronizzazione GitHub automatica](#readme-sync)
9. [Scrittura, IA e MCP](#readme-ai)
   - [Chiavi API e modelli](#readme-keys)
   - [Agenti esterni e valutazione](#readme-agents)
   - [Strumenti MCP e condivisione](#readme-tools)
10. [Lingua e aspetto](#readme-preferences)
11. [Dati e privacy](#readme-privacy)
12. [Esecuzione locale e contributi](#readme-development)
13. [Licenze e riconoscimenti](#readme-license)

</details>

<a id="readme-start"></a>

## Per iniziare

1. Apri [Lingfern](https://lingfern.com), leggi la presentazione e scegli livelli iniziali e interessi.
2. In [Oggi](https://lingfern.com/today), scegli **Lettura**, **Ascolto** o **Combinato**, poi **Pratica** o **Test** nell’anteprima. Il combinato conserva due sessioni collegate.
3. La [Biblioteca](https://lingfern.com/library) offre consultazioni e download; le [Impostazioni](https://lingfern.com/settings), preferenze, profili e connessioni facoltative.

L’opzione predefinita della [documentazione](https://lingfern.com/docs) è **Usa la lingua del browser**. Se cambi lingua dal menu, resti nella stessa sezione dell’articolo. La copia offline include articoli e immagini nella lingua scelta. Scarica i materiali per gli esercizi separatamente dalla Biblioteca.

<a id="readme-practice"></a>

## Pratica e test

In Oggi, scegli separatamente argomenti, materiali e tipi di domanda per lettura e ascolto, oppure mantieni **Automatico**. Per modificare il livello iniziale di ciascuna abilità, apri Impostazioni → [Cambia punti di partenza e interessi](https://lingfern.com/start). Le scelte sono salvate per profilo. Secondo il materiale: scelta multipla, completamento, selezione di prove nel testo, abbinamenti, tabelle, sequenze e risposte aperte.

Puoi scegliere più argomenti e tipi di domanda. Se selezioni un solo materiale, aggiungine un altro tratto da un’opera diversa o lascia che sia Lingfern a scegliere i materiali.

- **Pratica** · Esempi, tre suggerimenti (obiettivo, indizio, lingua), dizionario e autovalutazione quando disponibili.
- **Test** · Lo stesso esercizio senza aiuti né IA; feedback dopo il completamento. Restano ripetizione e navigazione nell’audio.

Le domande oggettive ricevono un punteggio e una spiegazione. Per le risposte aperte puoi consultare i commenti integrati o fare un’autovalutazione. Dopo aver inviato l’esercizio, puoi anche richiedere la **Correzione con IA** online. **Salta domanda / Riprendi la risposta** conserva la bozza senza considerare corretta la domanda saltata.

<a id="readme-workspace"></a>

## Controlli di lettura e audio

- Seleziona il testo per consultare il dizionario o evidenziare e salva note sul materiale.
- La scheda delle risposte porta alla domanda senza attivare l’inserimento. Su mobile il pannello delle risposte si espande e ridimensiona; su desktop il testo scorre con la pagina e il pannello delle risposte separatamente.
- Tutti i gruppi e le domande della registrazione attuale compaiono in ordine. Pausa, ripetizione, spostamento audio e cambio di domanda mantengono riproduzione e bozze.
- Le bozze si salvano mentre rispondi. Invia dopo l’ultima domanda, riprendi sessioni incomplete o conferma **Ricomincia** per sostituirle. In caso di errore di salvataggio, usa riprova, recupero o esportazione della bozza prima di uscire.

<a id="readme-history"></a>

## Cronologia e progressi

Da Oggi apri [Cronologia](https://lingfern.com/progress) per rivedere sessioni e risposte o riprendere un’attività. Dopo aver confermato, puoi eliminare una sessione o un risultato sincronizzato autonomo. L’eliminazione di una sessione combinata include entrambe le parti collegate. Conferma l’ora di completamento se compare la correzione dell’orario.

In **Impostazioni → [Compagno del giorno](https://lingfern.com/settings/growth)** puoi personalizzare uno dei 40 modelli o importare una tua creazione. La crescita segue gli esercizi e le ricerche salvati. I backup del profilo e la sincronizzazione con GitHub, se attiva, includono le creazioni e le immagini. Toccando il compagno si avvia un’animazione senza farlo crescere. [Guida ed esempi in cinese](growth.md)

Ogni citazione del giorno rimanda alla fonte. Puoi espandere i testi lunghi e ricaricare la pagina per leggere un’altra citazione.

<a id="readme-library"></a>

## Biblioteca

Nella [Biblioteca](https://lingfern.com/library), apri **Riferimento** per accedere a questi strumenti.

- **[Dizionario](https://lingfern.com/library/dictionary)** · Consultazione di parole con definizioni inglesi, anche dal testo selezionato.
- **[Dizionario d’uso inglese](https://lingfern.com/library/grammar)** · Ricerca per parola chiave, consultazione alfabetica e spiegazioni espandibili.
- **[Tabella dei suoni IPA](https://lingfern.com/library/ipa)** · Scegli una delle 13 lingue nella vista semplice. Nella vista dettagliata puoi evidenziare i suoni di una lingua o confrontarne due. Deseleziona tutto per ascoltare i suoni sulla tabella IPA senza aprire il pannello dei dettagli.
- **[Albero strutturale](https://lingfern.com/library/trees)** · Analizza sul dispositivo la sintassi inglese con sette tipi di albero e la formazione delle parole in 26 lingue.

Il dizionario d’uso mostra le spiegazioni nella lingua dell’interfaccia e usa l’inglese quando manca una traduzione. Esempi, schemi e confronti sono in inglese.

Scegli Cambridge, Oxford Learner’s Dictionaries, Wiktionary o Merriam-Webster per ricerche esterne. I link aprono il sito del fornitore; quelli sull’uso rimandano a Cambridge Grammar.

Apri i [Preferiti](https://lingfern.com/library/saved) dal dizionario. Usa ★/☆ accanto a una definizione per salvarla o rimuoverla. Usa la [Cronologia](https://lingfern.com/library/history) in cima alla biblioteca per riaprire le consultazioni del dizionario, dell’uso e dell’IPA e gli alberi strutturali salvati con un nome.

<a id="readme-syntax-tree"></a>

### Albero strutturale

**Albero sintattico** · Inserisci una frase, un albero tra parentesi, una struttura indentata o una notazione di dipendenza. Premi **Invio** per disegnare o **Maiusc+Invio** per andare a capo. Puoi incollare una derivazione CCGbank AUTO per conservarne categorie e rami. Gli alberi tra parentesi e gli schemi con rientri vengono analizzati sul dispositivo.

Il riconoscimento della lingua avviene sul dispositivo. Se manca un analizzatore locale per la lingua e il tipo di albero, premendo **Invio** mandi il testo all’assistente configurato. La digitazione e il cambio di vista non inviano nulla. **Verifica dopo la generazione** è disattivata per impostazione predefinita. Attivala per inviare all’IA l’albero generato da verificare.

Attiva **Movimento** e trascina il costituente sul nuovo nodo padre. Ogni passaggio lascia una traccia con lo stesso indice. In un albero delle dipendenze cambia la testa e si conserva l’ordine delle parole. Premi Escape per uscire. Un clic destro o una pressione prolungata apre il menu del nodo. Quando entrambi i nodi sono visibili, attiva **Stile → Frecce di movimento** per seguire il movimento dalla traccia o dalla copia alla posizione successiva. Se necessario, la freccia passa sotto l’ultima riga.

**Albero morfologico** · Inserisci una parola in una delle 26 lingue disponibili, come `ragazze` o `学生们`, una segmentazione o passaggi come `happy → happiness`. Premi **Invio**, scegli una lettura e modifica l’etichetta del nodo. Il fumetto apre l’assistente con competenze specifiche per ogni modalità. L’analisi locale funziona senza API.

Per parole brevi o con la stessa grafia in più lingue, imposta **Teoria → Lingua di analisi**. Se dizionario e regole non offrono indizi sufficienti, la parola può restare intera.

Apri **Teoria** per scegliere una configurazione, regolare le singole ipotesi e confrontare i due alberi. I nodi nascosti restano nell’analisi. La sincronizzazione GitHub include anche le preimpostazioni teoriche salvate.

Le bozze senza nome restano sul dispositivo. **Salva** aggiunge una versione con nome alla cronologia. Esporta in JSON per continuare a modificare o in SVG, PNG, WebP, JPEG o PDF per la presentazione. [Guida agli alberi di struttura in cinese](structure-tree.md)

In **Esporta**, fai clic sull’estensione accanto al nome del file e scegli **LaTeX**.

- **Inserire l’albero in un articolo** — Scegli **Copia preambolo** e incolla il contenuto prima di `\begin{document}`. Poi scegli **Copia codice dell’albero** e incolla il codice dove vuoi che appaia l’albero.
- **Compilare solo l’albero** — Scegli **Copia documento intero** e incolla il contenuto in un file `.tex` vuoto oppure scegli **Scarica** per salvare lo stesso codice sorgente. Compila il file con XeLaTeX.

Se il nome del file proposto è lungo, Lingfern lo abbrevia e aggiunge un breve identificativo. Puoi cambiare il nome prima di salvare senza modificare l’albero.

<a id="readme-offline"></a>

## Download offline e importazione di ZIP

In **Contenuti offline**, cerca o sfoglia **Lettura**, **Ascolto** e **Riferimenti**. Seleziona i pacchetti e scegli **Scarica**. Per liberare spazio, seleziona quelli installati e scegli **Rimuovi**. I pacchetti installati sono accessibili offline su questo dispositivo.

Negli esercizi di ascolto generati automaticamente vengono scaricate prima le registrazioni necessarie. Quando compare **Salvato in parte**, puoi iniziare l’esercizio. Per usare l’intero pacchetto offline, attendi lo stato **Installato**. Se il download si interrompe, seleziona il pacchetto e scegli **Scarica** o **Rimuovi**.

I modelli per l’inglese si trovano in **Contenuti offline → Riferimenti → Albero sintattico**. Per gli alberi a costituenti, la selezione automatica cerca fra i modelli installati e compatibili in ordine di preferenza, da **AJ-BERT · Alta precisione** (su smartphone, tablet e computer compatibili) a Stanza e Charniak. Per le dipendenze preferisce Stanza a UDPipe. AJ-BERT ed entrambi i pacchetti Stanza richiedono UDPipe. Per CCG si usa Hol-CCG. Se il modello non è disponibile, restano le regole integrate anche offline. Verifica il risultato.

La scelta manuale in **Analizzatore** viene salvata per tipo di albero e profilo su questo dispositivo finché non riattivi la selezione automatica. **Regole integrate** esclude i modelli. Installare o cambiare un modello lascia l’albero intatto. Usa **Analizza di nuovo** se non hai ancora modificato l’albero generato. **Albero attuale** indica quale analizzatore ha prodotto il risultato.

Per installare uno ZIP compatibile, usa **Importazione risorse → Importa ZIP**. Conserva il file per reinstallarlo o usarlo su un altro dispositivo. AJ-BERT, entrambi i pacchetti Stanza e Hol-CCG sono disponibili solo tramite download diretto. Se l’importazione di più file ZIP si interrompe, riprova solo con quelli mancanti.

Se il browser lo consente, installa Lingfern o aggiungilo alla schermata iniziale come app web.

<a id="readme-backup"></a>

## Profili e backup

Cambia profilo in **Impostazioni → Backup**. Esporta un ZIP con `lingfern-YYYY-MM-DD` o un nome personale: il nome viene anche salvato all’interno per il profilo ripristinato. Rinominare il file ZIP non modifica il nome interno.

Controlla il nome e il numero di record prima dell’importazione. Alla conferma, il profilo importato diventa attivo e resta distinto dagli altri. La rimozione di un profilo locale richiede conferma. Gli altri profili e le copie nel repository remoto si conservano. Se elimini l’ultimo profilo, viene creato un nuovo profilo locale.

Il file ZIP del profilo **non è cifrato**. Include sessioni, risposte e bozze, preferiti, cronologia delle ricerche, feedback, preferenze e documenti di scrittura, compresi il cestino e le versioni salvate. Conservalo al sicuro. Reinstalla a parte i pacchetti e gli audio. Le chiavi API si esportano in un file cifrato separato.

Il backup JSON dello spazio di scrittura ripristina copie dei documenti e delle estensioni trasferibili. Entrambi i backup escludono le chat e le bozze di alberi senza nome. Conserva la passphrase separatamente dal file di chiavi cifrato.

Prima di cambiare dispositivo, salva gli alberi con un nome o esportali in JSON. Esporta anche i documenti grandi in DOCX. Le conversazioni salvate si possono sincronizzare. Per trasferire tutta la cronologia delle versioni usa un backup.

<a id="readme-sync"></a>

## Sincronizzazione GitHub automatica

1. Collega GitHub nelle Impostazioni e scegli un profilo dell’account o copiaci quello locale.
2. Crea un repository dati dedicato **privato** con un file README. Concedi l’accesso alla GitHub App, quindi seleziona e verifica il repository durante la configurazione.
3. La sincronizzazione trasferisce riepiloghi di apprendimento, preferiti, cronologia, preferenze ed eliminazioni supportate. Quando è attiva carica anche le [versioni dei documenti](writing.md#github-sync) entro il limite di dimensione, comprese immagini incorporate e file Word. Le modifiche offline vengono inviate alla riconnessione.

Con la cronologia di apprendimento si sincronizzano titoli dei materiali, domande, risposte inviate e chat IA salvate, anche quelle precedenti ancora presenti sul dispositivo. Sono incluse le chat di Scrittura, degli alberi con nome e dei progetti dei compagni. Il documento collegato può essere caricato insieme alla chat. Sincronizza gli esercizi in corso e le bozze sul primo dispositivo, poi riprendi da Oggi o dalla cronologia sull’altro dispositivo. Git può conservare copie eliminate.

Se una revisione supera 220.000 byte in UTF-8, il testo rimane sul dispositivo. Esporta separatamente i documenti grandi. Se una modifica salvata non entra nella coda di sincronizzazione, riprova da Scrittura.

La scheda mostra sincronizzazione in corso, completata, in attesa offline o errore e l’ultimo successo. Usa **Sincronizza ora / Riprova**, sospendi l’automatismo o scollega il repository nella configurazione. I dati in conflitto sono esportabili quando viene proposta la funzione di recupero. I test vincolati al dispositivo e l’audio installato restano sul dispositivo originale. Usa un backup per tutti i record.

**Scollega identità GitHub** termina le sessioni su tutti i dispositivi, disattiva i collegamenti di sincronizzazione, elimina le condivisioni attive e revoca le connessioni MCP. Dati locali e file del repository rimangono. Segui le istruzioni se la revoca su GitHub non è confermata. Puoi anche revocare singole condivisioni o connessioni MCP senza scollegare l’identità.

<a id="readme-ai"></a>

## Scrittura, IA e MCP

In [Scrittura](https://lingfern.com/writing) puoi modificare ed esportare i documenti locali. Nell’assistente usa `+` per sfogliare le opzioni, `/` per scegliere una competenza e `@` per un pacchetto.

Apri i file DOCX e Markdown nello stesso editor impaginato. Recupera le bozze precedenti dalla cronologia delle versioni.

Quando importi un PDF o lo alleghi all’assistente, Lingfern legge il livello di testo pagina per pagina. Non ci sono limiti fissi per le dimensioni del file, il numero di pagine o la quantità totale di testo estratto. Esegui prima l’OCR sulle pagine scansionate. Per i PDF di grandi dimensioni servono memoria e spazio di archiviazione locale sufficienti. Se il testo supera le dimensioni massime della richiesta o la finestra di contesto del modello, apri il PDF nell’editor e seleziona il brano da inviare.

Descrivi la modifica con parole tue. Le modifiche chiare si possono applicare direttamente e annullare. Per confrontare più opzioni, chiedi delle alternative e scegline una nella conversazione.

Controlla le modifiche prima di accettarle e conserva il file originale per le [impaginazioni complesse di Word](writing-docx.md).

<a id="readme-keys"></a>

### Chiavi API e modelli

In **[Impostazioni → Assistente IA](https://lingfern.com/settings/assistant)** aggiungi una chiave API oppure scegli **Server MCP → Agente esterno**.

La scheda **Assistente IA** mostra il modello della barra laterale, la connessione dell’agente e le eventuali scelte diverse per le correzioni. Aprila per gestire modelli, chiavi e strumenti esterni. La scheda e il messaggio di configurazione usano lo stesso indirizzo MCP. Per un agente cloud, copia il messaggio dal sito pubblico.

Per OpenAI e servizi compatibili, scegli Chat Completions o Responses in **API**. L’elenco conferma solo l’accesso al catalogo. **Prova generazione** invia una breve richiesta senza documenti e può consumare quota.

Per sospendere una chiave mantenendo i modelli assegnati, apri **Modifica chiave**, deseleziona **Attiva** e salva. Seleziona di nuovo la casella per riattivarla.

Inserisci la passphrase, seleziona **Backup su GitHub** e conferma il repository privato collegato al profilo. La sincronizzazione automatica esclude le chiavi. Per ripristinarle, scarica `lingfern-api-keys.json` dalla radice del repository e importalo con la passphrase originale.

<a id="readme-agents"></a>

### Agenti esterni e valutazione

Sul sito scegli **Copia il prompt di configurazione** e invia in privato le istruzioni copiate all’agente entro cinque minuti. Non servono installazioni locali o chiavi API. L’agente deve poter inviare richieste HTTP e restare in ascolto. Dopo l’abbinamento, Lingfern seleziona automaticamente l’agente collegato e un modello disponibile. Prima dell’invio, verifica il codice di connessione nella scheda originale. Se il codice scade, copia di nuovo le istruzioni. Per leggere gli esercizi condivisi serve un’autorizzazione OAuth separata.

Se avvii l’abbinamento nella barra laterale dell’assistente, torni alla bozza quando il client registra i modelli. Decidi tu quando inviarla. Se il destinatario non è chiaro, scegli l’agente in base al codice di connessione.

Il [modello di istruzioni](lingfern-agent.en.md) non contiene un invito. Se le istruzioni copiate non includono un ticket, usa un client con supporto nativo per MCP e OAuth.

Una sola connessione copre la barra laterale e la correzione di lettura e ascolto. Lingfern mantiene il modello scelto se è disponibile. Altrimenti usa il modello predefinito dell’agente o, se manca, il primo in elenco. Per sostituire le singole scelte, seleziona **Usa nella barra laterale e per correggere lettura e ascolto**. Dopo la consegna puoi anche inviare solo i contenuti selezionati e salvare i commenti come nota senza modificare il voto.

Gli assistenti dell’albero e del compagno del giorno usano il modello di scrittura. Per lettura e ascolto puoi scegliere modelli diversi. Le due opzioni usano lo stesso selettore di modelli. Il cursore **Intensità di ragionamento** e il pulsante con il fulmine per la **Modalità veloce** appaiono solo se il modello supporta la rispettiva funzione. La modalità veloce può comportare costi aggiuntivi. [Guida alla scrittura e all’IA in inglese](writing.md)

<a id="readme-tools"></a>

### Strumenti MCP e condivisione

- Per usare uno [strumento MCP](writing.md#imported-extensions), aggiungi l’indirizzo HTTPS autorizzato in **Server MCP → Strumenti esterni**. Controlla i parametri prima di eseguirlo e scegli se allegare il risultato alla prossima richiesta. Con **Proponi per la prossima richiesta** il modello può proporre più chiamate. Conferma separatamente ogni chiamata e ogni risultato.
- Per risposte salvate compatibili, scegli obiettivo, materiale/estratto, domanda, risposta e feedback. Visualizza l’anteprima, copia, esporta Markdown/JSON o usa la condivisione di sistema disponibile. Incolla/importa il feedback ricevuto, rivedilo e salvalo separatamente; risposte e punteggi originali restano invariati.
- Collega un client **Streamable HTTP + OAuth** a `https://lingfern.com/mcp`, poi condividi esplicitamente un’istantanea con quella connessione. Scade dopo **24 ore** o prima se scade la connessione. Gestisci/revoca condivisioni e client nelle Impostazioni. I client autorizzati cercano/leggono le proprie istantanee e, con un permesso distinto, cercano riepiloghi di materiali pubblici. [Configurazione e strumenti (inglese)](mcp-clients.md).

<a id="readme-preferences"></a>

## Lingua e aspetto

Quattordici lingue; tema chiaro/scuro/sistema; navigazione testo, icone o mista separata per desktop/mobile; dizionario online predefinito; livelli iniziali e interessi modificabili; tastiera, tocco e preferenza per movimento ridotto.

Cambia i colori in **Impostazioni** → **Tema colori**. Sono disponibili **33 palette**: **Predefinito** e 32 alternative, tra cui **Felce**, tutte con colori chiari e scuri. La modalità sistema/chiara/scura si salva separatamente. La scelta vale per sito, introduzione e pagine installate offline, inclusi il logo e la felce di Boston predefinita di Oggi.

I materiali inglesi restano in inglese. Le istruzioni A1–A2 revisionate hanno supporto tradotto; B1–C2 e About restano in inglese.

**Cerca aggiornamenti → Aggiorna ora** ricarica mantenendo i progressi salvati.

In [Informazioni](https://lingfern.com/settings/about) trovi le istruzioni per l’uso offline, i dati inviati durante la sincronizzazione o l’uso dell’IA, i link del progetto, i crediti e le licenze. La scheda di ciascun materiale ne riporta le fonti.

<a id="readme-privacy"></a>

## Dati e privacy

I dati rimangono nello spazio del sito di questo browser. Esporta un backup prima di cancellarli o cambiare dispositivo. La sincronizzazione GitHub è facoltativa e non sostituisce un backup completo.

Niente pubblicità né telemetria attiva per impostazione predefinita. Quando usi l’IA, il fornitore API o l’agente esterno selezionato riceve il contesto della richiesta. L’assistente di scrittura può includere fino a dieci messaggi precedenti della stessa conversazione. La revoca non cancella copie già ricevute da altri servizi. I risultati descrivono la prestazione nei compiti, non un livello QCER certificato né un voto d’esame.

<a id="readme-development"></a>

## Esecuzione locale e contributi

Usa la versione Node.js di [`.nvmrc`](../.nvmrc) ed esegui dalla radice del repository:

```sh
npm ci
npm run build
npm run preview
```

Apri l’[anteprima locale](http://127.0.0.1:8787/today). L’apprendimento locale non richiede credenziali GitHub/Cloudflare.

- [Sviluppo e verifiche (inglese)](development.md)
- [Formato ZIP comunitario](../community-content.md)
- [Client MCP (inglese)](mcp-clients.md)
- [Issues](https://github.com/euanylin/lingfern/issues)

Riporta i passaggi per riprodurre il problema, senza allegare dati privati o credenziali.

<a id="readme-license"></a>

## Licenze e riconoscimenti

Codice originale: [Apache-2.0](../LICENSE). Documentazione e contenuti originali non software: [CC BY 4.0](../LICENSES/CC-BY-4.0.txt). Mantieni attribuzioni richieste e link al progetto. I materiali di terzi conservano i propri termini; il logo ha una [politica del marchio](../BRAND.md) separata.

- [Licenze](../LICENSING.md)
- [Crediti di contenuti e dipendenze di esecuzione](../public/THIRD_PARTY_NOTICES.md)
- [Avvisi delle dipendenze di sviluppo](../Dependency_Notices.md)

[Torna all’inizio](#readme-top)
