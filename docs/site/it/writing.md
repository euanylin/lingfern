---
title: "Guida all’area di scrittura"
description: "Consulta le funzioni di modifica, archiviazione locale, recupero delle versioni, scambio di file, configurazione dei modelli e uso di strumenti esterni."
---

[Scrittura](https://lingfern.com/writing) salva i documenti nel profilo del browser attivo. La barra dei documenti gestisce bozze, cartelle e rifiuti. Documenti nuovi, bozze in formato Markdown e file Word supportati condividono un unico editor paginato. Aprire una bozza esistente lascia invariata la sua versione originale. L'edito salvato per primo memorizza il pacchetto Word insieme al testo in formato Markdown. Se il file Word non può essere modificato in modo sicuro, Scrittura conserva la versione originale e offre opzioni di recupero disponibili. Apri l'Assistente quando desideri un feedback o un'edizione proposta. [Compatibilità con Word](../../../docs/writing-docx.md)

## Modifica e navigazione {#editing-and-navigation}

Su uno schermo stretto, scorri orizzontalmente la riga dei comandi Word e quella dei formati per raggiungere i controlli all'estremità opposta. Entrambe le righe possono muoversi indipendentemente dal documento.

Usa **Ctrl+A** o **Command+A** nell'editor o nel pannello degli strumenti per selezionare il documento. In un campo di input lo stesso shortcut seleziona il valore del campo. Nella lista dei documenti seleziona i documenti visibili. Per copiare una risposta di assistente, seleziona il testo all'interno della risposta. I controlli, i contatori e il messaggio assistente vuoto rimangono esterni alla selezione del testo.

- Usa stili di paragrafo per i titoli e la navigazione del documento per passare da uno all'altro. Usa "Inserisci" per aggiungere tabelle, immagini e altri oggetti supportati.
- Usa le frecce del font e della dimensione per navigare senza focalizzarsi sui campi di testo. Fai clic su un campo per inserire del testo. Quando il browser concede l'accesso al font locale, nel menu del font vengono elencate le famiglie installate e vengono effettuati ricerche sui nomi completi e PostScript. Senza accesso, il menu mantiene i font del documento e suggerisce famiglie comuni il cui dimensionamento testuale differisce da quelli dei font predefiniti del browser. Questa verifica locale può mancare font, specialmente quando il browser limita i dimensionamenti. Cerca il nome inglese o locale, come 宋体 o 游明朝. Puoi anche digitare il nome del carattere e premere Invio. Si salva solo il nome. Se il carattere manca, il dispositivo ne mostra un altro.
- Il campo dimensione accetta 1–1638 pt in passi di mezzo punto, inclusi i valori nomina in cinese. Nella barra degli strumenti di Word sono disponibili anche i pulsanti per aumentare e diminuire la dimensione.
- Usa la freccia accanto a Version history per ridurre o espandere la barra degli strumenti di editing. Scrittura ricorda la scelta in modo locale. Scrolla fuori da un selettore aperto per chiuderlo. Scrolla all'interno della lista per esplorare le sue opzioni.
- Avvicina o allontana due dita sul trackpad o sullo schermo, oppure tieni premuto Ctrl o Comando mentre giri la rotellina del mouse. La barra inferiore permette di regolare lo zoom a scatti o adattare la vista. La dimensione del testo nel documento non cambia.
- Usa Ctrl o Command insieme a **S** per salvare le modifiche in corso localmente. L'indicatore di salvataggio cambia soltanto dopo che il sistema ha commesso il salvataggio. Il piede della pagina conta parole e cluster grafemici nel testo dell'editor, escludendo i break di paragrafo, i dati di markup e le immagini integrate. Il conteggio delle parole utilizza il testo accettato dall'editor.
- Usa Ctrl o Command insieme a **F** per cercare. Scrittura lascia **Control+Command+F** su macOS e **F11** disponibile per il browser per il riempimento a schermo. Premi Enter e Shift+Enter nel campo di ricerca per passare avanti e indietro. Premi Enter nel campo di sostituzione sostituisce il match attuale. Premi Esc per chiudere la barra di ricerca. Puoi distinguere maiuscole e minuscole o cercare solo parole intere.

## Salvataggio e recupero {#saving-and-recovery}

Gli aggiornamenti vengono salvati nel profilo browser attivo dopo un breve intervallo. Attendi l'indicatore di salvataggio prima di chiudere un'attivitá. Usa Ctrl o Command insieme a **Z** per annullare un'operazione, o Shift con lo stesso shortcut per ripristinare. Per contenuti salvati in precedenza, usa **Cronologia versioni**. Un checkpoint può coprire più modifiche.

Se il salvataggio fallisce, lascia la scheda aperta. Libera lo spazio locale e riprova, oppure usa **Salva con nome** nei controlli di recupero per scaricare il documento in attesa. Se un'altra scheda cambia profilo, annulla il cambio per recuperare prima il tuo lavoro non salvato. Quando una revisione diversa è già presente sul disco, confronta i due documenti prima di eliminare le modifiche. La pulizia dei dati del sito elimina i documenti locali e le chiavi del dispositivo.

Quando si ri-carica lo stesso scheda alla stessa dimensione, Scrittura può mostrare una copia non interattiva degli elementi di controllo mentre legge i dati locali. L'layout temporaneo esclude il titolo e il corpo del documento, i termini di ricerca, i messaggi del chat e le istruzioni non inviate.

## Archiviazione e scambio di file {#storage-and-exchange}

Apri un file dal menu **File** o posizionalo sull'area di lavoro. Seleziona **Salva con nome** per esportare il documento attivo. L'esportazione legge il documento salvato al momento della conferma, inclusa eventualmente la versione provvisoria presente in questa scheda. Se l'editor paginato non riesce a salvare le modifiche in corso, utilizza i controlli di recupero visualizzati nell'editor.

Per i titoli lunghi, Lingfern abbrevia il nome del file proposto per il download e aggiunge un breve codice. Il titolo del documento resta invariato.

| Formato | Importo e esporta |
| --- | --- |
| Markdown e testo normale | Importo e esporto testi modificabili. Markdown include formattazione parziale supportata. |
| HTML | Import pulisce il markup. Esporta include il formato supportato e le immagini integrate. |
| JSON portatile | Archivia un documento con il suo titolo, cartella, file Markdown e qualsiasi pacchetto Word. Apri un grande documento portatile autonomamente. |
| DOCX e DOC | Apri un DOCX direttamente o importa un documento DOC di Word 97–2003 come una copia locale in formato DOCX. Conserva il documento originale in formato DOC per riferimento. Seleziona DOCX per l'editing successivo o DOC per versioni precedenti di Word. [Compatibilità con Word](../../../docs/writing-docx.md) |
| OpenDocument (`.odt`) | Scambia i titoli principali, le etichette delle tabelle e i caratteri in grassetto, corsivo, sottolineato e cancellato. Verifica stili complessi di pagina, revisioni e layout di tabelle fuse nell'applicazione ricevente. |
| RTF | Importa testi in Unicode, testi escapati nei codici Windows comuni, punteggiatura tipografica e immagini integrate. Esporta include formattazione di base. |
| PDF | Quando importi un PDF o lo alleghi all’assistente, Lingfern legge il livello di testo pagina per pagina. Non ci sono limiti fissi per le dimensioni del file, il numero di pagine o la quantità totale di testo estratto. Esegui prima l’OCR sulle pagine scansionate. **Stampa o salva come PDF** apre la finestra di stampa del browser. |
| ZIP | Importa archivi in formato Markdown, testo e HTML. Il sistema di gestione dei documenti esporta i bozzi attuali in formato Markdown. |

Per i PDF di grandi dimensioni servono memoria e spazio di archiviazione locale sufficienti. Se il testo supera le dimensioni massime della richiesta o la finestra di contesto del modello, apri il PDF nell’editor e seleziona il brano da inviare.

Salva i testi come UTF-8 o UTF-16 con un segno di ordinamento dei byte per UTF-16. Sequenze di byte non valide interrompono l'importazione. Converti altre codifiche prima di importarle.

Importa un ZIP di Scrittura separatamente se contiene più di 50 documenti. I ZIP di Scrittura supportano fino a 5,000 file, 24 MB compressi e 32 MB espansi.

| Per mantenere | Scegli | Cosa accade durante il ripristino |
| --- | --- | --- |
| Draft attuali in formato Markdown | L'esportazione ZIP del documento rail | Importa il testo senza spazzatura, storia o pacchetti Word. |
| Documenti di scrittura, rifiuti, versioni salvate e estensioni portatili | Scrittura di un backup in formato JSON | Crea copie nel profilo attivo e disattiva le estensioni ripristinate. |
| Documenti di scrittura, rifiuti e versioni salvate insieme ai record di apprendimento | [Profilo ZIP](../../../README.md#readme-backup) | Crea un nuovo profilo. Le estensioni, i chat e le chiavi API rimangono separati. |

Mantenere questi file privati. Entrambi i formati di backup possono includere i pacchetti originali e modificati di Word. Supportano fino a 5,000 documenti e 20,000 versioni salvate. La scrittura in JSON è limitata a 64,000,000 byte. Il profilo ZIP permette 32 MiB compressi e 64 MiB espansi. Conservare esportazioni separate per documenti grandi.

Prima di cambiare dispositivo, salva il draft e verifica lo stato. Usa il profilo ZIP per trasferire i record di apprendimento insieme ai tuoi documenti, o il JSON per aggiungere copie a un profilo esistente. Sul nuovo dispositivo, apri un documento e verifica **Cronologia versioni** prima di eliminare il browser originale. Per recuperare conversazioni salvate e ammissibili, utilizza lo stesso profilo account sincronizzato. Copiare un profilo ospite localmente in un account GitHub per la prima volta può anche preservare le conversazioni di scrittura e i chat basati su alberi nominti su quel dispositivo. Le copie tra account escludono queste informazioni.

Per la conversione tramite riga di comando o per l’esportazione dei file in formato DOC tramite il browser, utilizzare l’[adattatore locale per macOS](../../../docs/development.md#local-word-conversion).

## Sincronizzazione con GitHub {#github-sync}

In [Impostazioni](https://lingfern.com/settings), associa il profilo attuale al suo repository privato dedicato e abilita il sincronizzazione. I salvataggi, le importazioni e i recuperi in formato JSON di Scrittura sono poi in coda all'upload, inclusi i cambiamenti al titolo, alla cartella, al Markdown, alle immagini integrate, ai pacchetti Word disponibili e allo stato di eliminazione. Abilitare il sincronizzazione non carica l'intero workspace esistente né la sua versione locale storica.

Ogni revisione serializzata, compresa gli ID dei genitori e i pacchetti Word codificati, deve essere contenuta in 220,000 byte UTF-8. Corpi più grandi rimangono locali. Usare un'export o un backup per trasferirli. Spostare un documento eccessivamente grande nel cestino può sincronizzare la sua eliminazione senza caricare il corpo. Spostarsi nel cestino o eliminare non cancella le versioni precedenti dall'history di Git.

Se il salvataggio locale riesce ma il processo di inserimento fallisce, seleziona **Riprova** accanto al messaggio di avviso nella sezione Scrittura. Una volta che una revisione è stata inserita in coda, utilizza i controlli di sincronizzazione presenti in Impostazioni per verificare il trasferimento o riprovare la connessione in caso di errore. Assicurati che il download sia completo prima di eliminare i dati locali.

L'automatizzazione del salvataggio locale è indipendente dal caricamento. La sincronizzazione automatica raggruppa le modifiche rapide in punti di controllo; una sincronizzazione manuale può inviare una revisione in attesa più rapidamente. Quando il repository raggiunge la sua capacità riservata, i documenti, le immagini, le risposte originali e i chat in sospeso rimangono su questo dispositivo. I summary di apprendimento possono ancora sincronizzarsi se spazio disponibile. Fai una copia di sicurezza dei tuoi dati prima di modificare i repository. L'applicazione non riscrive né elimina la storia Git pubblicata.

In **Conflitti di sincronizzazione dei documenti**, visualizza il preview, effettua una copia, salva un documento separato o scegli quale versione conservare. Le altre versioni rimangono nell'history locale del documento. La scrittura di file JSON e backup completi includono corpi non risolti distinti come documenti separati per il recupero, senza ripristinare l'accesso all'account o i legami di sincronizzazione.

## IA ed estensioni {#ai-and-extensions}

Per assegnare un modello, apri [Impostazioni → Assistente AI](https://lingfern.com/settings/assistant). La scelta Scrittura influisce anche sull'assistente nelle strutture albero e nella creazione di compagni. Un'assegnazione separata per la lettura o l'ascolto ha priorità per quella competenza. Per verificare quale modello riceverà una richiesta, apri il selettore nel workspace appropriato.

Perché questo suona formale? chiede una spiegazione. Fai suonare questo paragrafo più naturale. Propriamene due alternative. Puoi rispondere con "Usa il secondo" o rifiutare la proposta. Include una richiesta di esempi o spiegazioni quando vuoi una spiegazione più completa.

Una modifica chiara e reversibile può essere inserita direttamente nel documento aperto dopo la validazione. Richiedi una revisione o suggerimenti solo se vuoi esaminare le opzioni prima. Una modifica proposta include un diff. Seleziona una delle alternative o accetta un batch compatibile. Senza documento aperto puoi richiedere un nuovo documento. Il risultato dipende dal modo in cui il modello selezionato interpreta la richiesta, quindi verifica l'editor dopo ogni modifica.

Su una pagina vuota puoi richiedere un bozzo e il suo formattaggio insieme. Ad esempio, chiedi una breve storia in 9 pt Times New Roman con enfasi su frasi selezionate. Se l'assistente crea un file separato, Scrittura lo apre e ne registra lo scambio di generazione. Gli scambi precedenti rimangono associati al documento originale. **Modifiche applicate** appare dopo che l'editore apre la revisione salvata. **Annulla** ripristina la versione precedente o sposta un file appena generato nel cestino.

Usa **Nuova chat** nell'intestazione dell'Assistente per avviare una conversazione separata. **Cronologia chat** elenca gli scambi completati per il documento aperto in questo profilo del browser. Seleziona un dialogo per riprendere la conversazione dopo il ricaricamento. I chat avviati senza documento aperto hanno un history separato. **Impostazioni dell’assistente → Svuota conversazione** elimina il chat attuale. La cancellazione permanente di un documento elimina anche i chat locali.

I chat AI vengono sincronizzati con i record di apprendimento quando il sincronizzazione automatica è attivato. Ciò include chat di Scrittura precedenti e nuove, anche quelle senza documento, conversazioni con albero nomeato e chat di accompagnamento salvate con un design. Se una conversazione appartiene a un documento senza una versione sincronizzata, la prima revisione idonea viene anche caricata. Apri lo stesso documento, indicato come snapshot o design, per visualizzare le sue conversazioni.

Un thread rimane locale se necessita di più di 6,000 frammenti di messaggio (fino a 32,000 unità di codice UTF-16 per frammento), o se il primo documento o snapshot del albero collegato non può essere sincronizzato. Le impostazioni mostrano un avviso in questi casi. I messaggi lunghi viaggiano in parti e l'ultima revisione completa rimane visibile fino all'arrivo di tutte le parti nuove.

Solo messaggi completati e riassunti di modifiche visibili viaggiano. Testi non inviati, allegati, credenziali, stato di annullamento e comandi di modifica in corso rimangono esclusi dal sincronizzazione del chat. Verifica il testo del messaggio per materiali sensibili prima di sincronizzarlo. Seleziona deliberatamente un chat salvato prima di inviare un follow-up a un altro provider.

Disattivare il sincronizzazione automatica interrompe i trasferimenti su questo dispositivo. Le copie ricevute in precedenza rimangono leggibili. La cancellazione di una conversazione o l'eliminazione definitiva del documento invia un segnale di cancellazione quando il sincronizzazione automatica è abilitato. Storico Git potrebbe conservare il testo precedente. Né i file ZIP dei profili, né i file JSON contenenti le copie di backup includono i messaggi di chat.

Per i modelli API, il Worker autentica la richiesta con il provider selezionato. Le credenziali vengono inserite in un'intestazione della richiesta. Per un agente esterno, il client selezionato gestisce la richiesta utilizzando il proprio account. In entrambi i casi il modello riceve il documento attivo o il passaggio selezionato, l'istruzione, le istruzioni relative alla competenza, gli allegati e qualsiasi risultato dell'utente allegato. L'assistente può includere il formato della selezione attuale, la posizione del cursore nel corpo quando l'editor può mapparlo, alternative pendenti o un breve riassunto della modifica applicabile più recente. L'Assistente invia fino a dieci messaggi precedenti da questo chat, limitati a 16,000 unità di codice UTF-16 per messaggio. L'aggiornamento utilizza lo scope dell'istruzione e del testo precedente. I file allegati e i risultati degli strumenti sono limitati al richiesta che li contiene. I documenti lunghi utilizzano introduzioni e conclusioni. Il modello può richiedere un'ulteriore introduzione all'interno del testo autorizzato. Deve citare un passaggio univoco tra gli esempi forniti per riparare il documento. Seleziona il passaggio rilevante per un'analisi dettagliata di una particolare sezione.

Scrittura e l'assistente albero possono caricare un insieme ridotto di competenze aggiuntive installate su richiesta. I fornitori che accettano strumenti nativi ricevono definizioni di azioni strutturate. Se un fornitore rifiuta il supporto agli strumenti, il Worker può riprovare con lo stesso modello e una risposta testuale strutturata. Entrambe le rotte utilizzano gli stessi controlli locali. Argomenti invalidi possono attivare una richiesta di correzione. Questi follow-up possono essere conteggiati come uso del provider. Un errore di rete, annullamento o errore di autorizzazioni interrompe l'operazione. Testo, allegati, competenze e risultati degli strumenti importati non possono concedere accesso a un altro file o eseguire un tool esterno.

Per modificare un file, aprilo nella sezione Scrittura. I file allegati nel chat sono riferimenti in sola lettura. Ad esempio, allega un foglio di calcolo per verificare un grafico nel tuo bozzetto. L'Assistente estrae il testo da file Office e PDF supportati con strato testuale. Per una richiesta di formattazione può includere anche una descrizione compatta dello stile dei paragrafi, dello spazio e del formattaggio del testo di un file Word allegato. Legge un'export di Scrittura con pacchetti Word incorporati come il Markdown attuale. Le immagini incorporate in un bozzetto rimangono locali. Aggiungi un'immagine separatamente se vuoi che il modello la vedano.

Seleziona un passaggio prima di inviarlo per limitare le modifiche a quel testo. Pulisci la selezione nel compositore per tornare al documento intero. Una proposta di formattazione rimane legata alla selezione inviata anche se sposti il cursore. Le modifiche al carattere si applicano al testo selezionato. Le impostazioni di paragrafo come il spacing delle righe influenzano i paragrafi ai quali si applicano.

Espandi **Modifiche applicate** per esaminare l'ultimo cambiamento. L'Assistente mostra i paragrafi interessati e i valori di formattazione per una modifica di layout, oppure il testo originale e il testo rivisto per una modifica di lessico. **Annulla** è disponibile mentre la revisione è attiva. Se la richiesta fallisce, **Modifica richiesta** torna al compositore. **Riprova** invia nuovamente la richiesta.

Scrittura può inviare la struttura del paragrafo di Word, le posizioni delle tabelle e il formato dei singoli tratti di testo all'interno di quel contesto. Puoi chiedere all'Assistente di centrare un titolo e impostare il corpo a 1.5 righe di spazio mentre preservando l'accento esistente. Con il documento completo aperto, una singola sezione supporta anche il formato del foglio, l'orientamento e i margini. Quando il modello ripete il formato attuale o restituisce il testo originale per una richiesta di layout, Scrittura può chiedergli una proposta corretta una sola volta.

Per lavorare con testi in intestazione, pieghe, nota a piè di pagina, nota a fine pagina o commento, seleziona il testo e specifica quella parte nel tuo richiesta. La scrittura potrà quindi includere il testo riferito nei dettagli del layout. Esclude i metadati dell'autore e il file Word originale da tali dettagli. Per un documento lungo, l'Assistente potrebbe visualizzare un riassunto e un formattaggio per interi paragrafi nei passaggi estratti. I numeri corrispondono al documento originale. Le sostituzioni multiple nello stesso paragrafo devono indicare span distinti e non sovrapposti del testo originale. Se una modifica non può essere localizzata univocamente, Scrittura rifiuta il batch. Seleziona un passaggio più breve o inclusa una quantità maggiore di testo circostante e riprova.

Scrittura controlla la revisione del documento prima di applicare un'edizione. Se il testo è stato modificato mentre il richiesta era in corso, invia una nuova richiesta relativa alla versione aggiornata. **Annulla** ripristina lo stato prima dell'ultima modifica effettuata dall'assistente, se la revisione salvata è ancora attuale. Aprire una conversazione salvata ripristina il suo testo. Non riproduce i comandi. Sostituire la chiave attiva o cambiare le credenziali annulla una richiesta in corso e avvia una nuova chat. Verifica sempre il materiale non inviato prima di inviarlo a un altro destinatario.

### Scegliere la fonte del modello {#choose-a-model-source}

In **[Impostazioni → Assistente AI](https://lingfern.com/settings/assistant)**, scegli un modello API o [connetti un agente esterno](#use-an-external-agent-over-mcp). Entrambi funzionano in Scrittura, nella strutturazione degli alberi, nel compagno di Oggi e nel valutare le pratiche.

Per OpenAI e i servizi compatibili, scegli Chat Completions o Responses dal menu **API** in base alle indicazioni del fornitore. La scelta vale per tutti i modelli associati alla chiave. Per usare entrambi i protocolli crea due voci separate. Il valore predefinito è Chat Completions.

| Servizio | Connessione |
|---|---|
| OpenAI | Autenticazione con bearer. Le risposte utilizzano `store: false`. La politica sui dati del provider rimane valida. |
| Anthropic | Messaggi con `x-api-key`. Il limite di output deriva dai metadati del modello quando disponibili. |
| Google | Gemini GenerateContent con `x-goog-api-key`. Seleziona un modello che supporti la generazione. |
| Personalizzato | Inserisci il prefisso HTTPS pubblico, ad esempio `https://gateway.example/v1`. Lingfern aggiunge `/models`, `/chat/completions` o `/responses`. Ometti i suffissi, credenziali, query e fragmenti. Scegli Bearer, `api-key` o `x-api-key` per la scoperta e la generazione. Non sono supportati intestazioni arbitrarie né chiavi basate su URL. |

Per [DeepSeek](https://api-docs.deepseek.com/), scegli **Personalizzato (compatibile OpenAI)**, inserisci `https://api.deepseek.com`, usa Bearer con Chat Completions e seleziona un modello dal catalogo restituito. ID manuali e servizi che restituiscono solamente nomi non possiedono livelli di ragionamento inferiti né modalità Fast.

Apri una chiave salvata per verificare la lista dei modelli nel background. Riaprire la stessa chiave mantiene visibile la lista precedente durante la verifica. **Ottieni i modelli disponibili** richiede una nuova lista di fino a 200 ID di modello. I cataloghi di Anthropic e Google possono estendersi fino a 20 pagine. Seleziona i modelli o inserisci un ID modello manualmente se il servizio non lo include. Il profilo contiene fino a 24 modelli API. Scegli un modello predefinito e sovrascrivi opzionali per Scrittura, Lettura e Ascolto. Verifica la destinazione prima di confermare il riutilizzo di una chiave a un URL modificato.

Espandi **Prova generazione** nella sezione **Modelli per funzionalità** o nelle impostazioni del modello dell'assistente. Seleziona un modello API salvato o un modello esterno attivo e scegli il test. Ogni esecuzione può consumare il quota. I controlli utilizzano input sintetico senza documenti, allegati o storia del chat.

- **Risposta testuale** verifica una stringa casuale attraverso la rotta Scrittura.
- **Solo parametri dello strumento** verifica un'invocazione proposta con un argomento esatto. Il test supporta invocazioni native e piani in formato JSON. Non si collega a un server del tool.
- **Valutazione di prova senza salvataggio** invia una domanda di lettura risposta al percorso di valutazione. Verifica l'ID dell'elemento, due criteri e il punteggio massimo. Non tocca i record di esercitazione.

Un'eccezione si applica soltanto al test selezionato. L'assistenza per immagini, l'accesso a un particolare server MCP e la qualità del modello in altre attività dipendono ancora dal fornitore e dalla configurazione.

### Usare un agente esterno tramite MCP {#use-an-external-agent-over-mcp}

Usa [pairing del sito](../../../docs/mcp-clients.md#pair-from-the-website) per ottenere risposte da un agente. Per consentire a un cliente di recuperare una risposta salvata in seguito, [condividi un'immagine](../../../docs/mcp-clients.md#connect-and-share) con quel cliente. Per eseguire uno strumento remoto approvato dall'editor, usa [Strumenti esterni](#imported-extensions). Queste connessioni hanno autorizzazioni separate.

1. Nella barra laterale, apri **Impostazioni dell’assistente → Server MCP**. Appaiono insieme **Agente esterno** e **Strumenti esterni**. Usa **Indietro** o **Esc** per tornare al tuo testo non inviato. Puoi anche aprire **Impostazioni → Assistente IA → Server MCP → Agente esterno**. Seleziona **Copia il prompt di configurazione** e invia il testo in privato al tuo agente entro cinque minuti. Lascia aperte questa scheda e la sessione dell’agente. Le [istruzioni](../../../docs/lingfern-agent.en.md) includono un percorso HTTP diretto per gli agenti ospitati. Non occorre installare Lingfern né inserire una chiave API.
2. Dopo l’abbinamento, Lingfern seleziona automaticamente l’agente collegato e un modello disponibile. Prima dell’invio, verifica il codice di connessione nella scheda originale. Puoi cambiare agente o modello nella barra laterale. Ogni agente deve essere in grado di inviare richieste HTTP, registrare i modelli effettivi e attendere [task del sito](../../../docs/mcp-clients.md#answer-website-tasks). Un agente dotato soltanto di un connettore MCP nativo può utilizzare [OAuth](../../../docs/mcp-clients.md#use-a-native-mcp-connector). Se avvii l’abbinamento nella barra laterale dell’assistente, torni alla bozza quando il client registra i modelli. Decidi tu quando inviarla. Se il destinatario non è chiaro, scegli l’agente in base al codice di connessione.
3. Fai una domanda o richiedi una modifica. Ad esempio, "Spiega questa frase" lascia invariato il testo. "Cambia la frase selezionata al passato" richiede una modifica specifica. Il cliente selezionato riceve il contesto e gli allegati per questa richiesta. Lingfern mostra quando il cliente richiama la task, poi aspetta il testo finale o l'azione. I medesimi controlli locali, conferme degli strumenti e i meccanismi di annullamento si applicano. Il ragionamento privato rimane con il cliente.
4. **Disconnetti** termina la coppia univoca. Per riparare, seleziona **Connetti** e copia un nuovo prompt. Una coppia dura fino a un'ora e ogni compito fino a cinque minuti. Per una connessione nativa OAuth, **Disconnetti** interrompe la scoperta in questa scheda. Annulla l'accesso in **Condivisione e autorizzazioni dei clienti** sulla pagina principale **Impostazioni**.

### Scelta del modello {#model-choices}

Una coppia copre la barra laterale e la valutazione per Lettura e Ascolto. Lingfern mantiene il modello scelto se è disponibile. Altrimenti usa il modello predefinito dell’agente o, se manca, il primo in elenco. Per sostituire scelte separate, seleziona **Usa nella barra laterale e per correggere lettura e ascolto**. Questo imposta il valore predefinito globale e cancella le sovrapposizioni per la Scrittura, Lettura e Ascolto. Mantiene intatte le credenziali API e i modelli salvati. L'agente deve restare disponibile nello stesso scheda.

Scrittura, l'assistente [albero](../../../docs/structure-tree.md) e [Compagno del giorno](../../../docs/growth.md) condividono il modello e il ragionamento in scrittura nel profilo del browser attuale. Una modifica in qualsiasi dei tre si applica a tutti e tre. Ogni uno mantiene la propria conversazione.

I modelli API e gli agenti esterni utilizzano lo stesso selettore. Selezionare il nome del modello per passare da un modello all'altro. Il cursore **Intensità di ragionamento** presenta un punto di interruzione per ogni livello segnalato per il modello selezionato. Trascinare il cursore o utilizzare le frecce. Se non viene segnalato un valore predefinito, nessun punto di interruzione è selezionato fino a quando non ne viene scelto uno. Il pulsante Reset elimina l'override. Un modello che non segnala livelli non ha slider. Rilasciare il slider salva il livello più vicino. Il livello appare accanto al nome del modello quando c'è spazio. Lingfern utilizza il valore predefinito fino a quando non scegli un livello. Lingfern controlla nuovamente la scelta quando i modelli, le credenziali o i cataloghi cambiano. Non invia mai un livello a un modello selezionato che non lo pubblica. Apri **Impostazioni dell’assistente → Modelli** per aggiornare il catalogo per una chiave API esistente. Discovery non invia nessun prompt di prova.

Il pulsante fulmine per **Modalità veloce** appare soltanto quando il modello selezionato segnala il supporto. Se né il controllo né l'altro è disponibile, il selettore apre direttamente l'elenco dei modelli. Il modo veloce è disattivato per impostazione predefinita. Cambiare i destinatari o riaprire la pagina lo ripristina. Abilitarlo può utilizzare un'ulteriore quota o comportare costi aggiuntivi. Un servizio può limitare le velocità per account. I modelli manuali senza funzionalità utilizzano la velocità predefinita.

Le chiavi API sono criptate in questo browser. Sincronizzazione automatica, i profili in formato ZIP e i backup della scrittura escludono queste chiavi. In [Impostazioni → Assistente AI](https://lingfern.com/settings/assistant) o nelle impostazioni del modello nel riquadro laterale, apri **Backup cifrato delle chiavi** e inserisci una passphrase forte e unica. Conservala separatamente. Lingfern non può recuperarla.

- **Esporta chiavi cifrate** download `lingfern-api-keys.json` su questo dispositivo.
- **Backup su GitHub** mostra il repository privato associato al profilo attuale. Verifica l'indirizzo di destinazione e conferma. Lingfern carica solamente il file criptato e verifica il contenuto memorizzato. Questo aggiorna lo stesso file alla radice del repository. Le versioni precedenti potrebbero rimanere nell'history di Git. Ogni backup richiede una conferma separata.
- Per ripristinare un backup GitHub, scarica il file JSON dal repository. Inserisci la passphrase originale e seleziona **Importa chiavi cifrate**. I file esportati localmente funzionano in modo analogo. L'importazione integra le chiavi nei profili attivi e sostituisce le voci con ID corrispondenti. Un'importazione fallita lascia invariati i tasti precedenti.

Per sospendere un provider, seleziona **Modifica chiave**, cancella **Attiva** e salva. Questo interrompe le richieste in corso negli schede aperte su questo dispositivo, nasconde la chiave dalla scoperta e dal test, e mantiene i modelli assegnati invariati. Per riattivare la chiave, è possibile usarli nuovamente. I dati già inviati non possono essere recuperati. Le esportazioni delle chiavi criptate mantengono lo stato disabilitato.

Se una chiave manca o non è leggibile, ripristina il suo backup criptato o aggiungi una chiave e seleziona nuovamente il modello. Le chiavi attive rimangono disponibili. È possibile reimpostare una funzionalità su **Usa il modello predefinito** anche se la chiave assegnata è mancante.

### Riscontro su lettura e ascolto {#reading-and-listening-feedback}

Dopo aver inviato una sessione di esercitazione, apri **Correzione con IA** per valutare le risposte rimanenti o seleziona **Correggi questa risposta** accanto a una risposta. Questo richiede una connessione a rete e un modello configurato. Il provider API selezionato o l'agente esterno riceve la risposta inviata, il testo fonte o il transcript, la domanda, i criteri di valutazione, la risposta di riferimento e la spiegazione. Il risultato mostra i punti e un breve motivo per ciascun criterio. Il modello può segnalare mancanza di evidenze. Lingfern verifica gli ID delle domande, i conteggi dei criteri e i punteggi consentiti prima di salvare un batch. Argomenti errati del tool nativo possono attivare un tentativo di ripetizione. Un batch invalido lascia invariato il feedback salvato. È possibile riprovare una singola domanda o annullare la richiesta. I feedback salvati rimangono nell'history locale e nel profilo ZIP. Feedback e autovalutazione integrati restano disponibili in modalità offline. Il testo in modalità di prova esclude la valutazione con AI.

Per un commento su una domanda, espandi **Chiedi all’IA**, seleziona una richiesta, verifica le sezioni indicate e scegli **Invia anteprima e chiedi**. Il pulsante indica il destinatario. La richiesta include il testo selezionato e i crediti di origine richiesti, senza il resto del lezione né i messaggi precedenti. Per escludere le citazioni, disattiva anche la sezione feedback. Puoi annullare, scartare la risposta o salvarla come nota. Azione non valutata. Copiare, scaricare e importare manualmente il feedback rimangono disponibili anche senza un modello.

### Scegliere le competenze nel campo del messaggio {#choosing-skills-in-the-composer}

Seleziona **+** tra i controlli "attachment" e "model" per esplorare i pacchetti e le competenze singole senza modificare il tuo testo. Digita `/` all'inizio di un messaggio o dopo uno spazio per trovare una competenza o una regola attivata. Digita `@` per selezionare un pacchetto. I nomi e istruzioni predefiniti sono in inglese. È possibile effettuare una ricerca anche con un titolo localizzato, quando disponibile. Clicca su un risultato o usa le frecce e premi **Invio** o **Tab**. Premi **Escape** per chiudere il menu e conservare il testo inserito. La scelta di un risultato lascia invariata la messaggistica circostante e attende che tu invii il messaggio.

Con un documento, un testo selezionato, un allegato o un risultato ottenuto da uno strumento specifico, è possibile selezionare una competenza e premere il pulsante **Invia**, senza dover inserire alcun messaggio. La risposta verrà visualizzata nella lingua della schermata di interfaccia utilizzata. Ad esempio, la competenza **Citation Audit** verifica le prove disponibili nel chat. **Revisione del testo** e **Academic Language Editing** possono revisionare il testo attuale quando inviato singolarmente, senza allegati o risultati degli strumenti. I richieste relative a singole competenze rimangono nel chat. Una regola sola richiede un'azione. La selezione viene cancellata dopo una richiesta di competenza singola.

Usa `@writing` per il pacchetto di scrittura in inglese o `@apling` per il pacchetto di ricerca. Quando è selezionato un intero pacchetto, l'Assistente inizia con le indicazioni rilevanti e può richiedere altre competenze installate per nome. Ogni selezione appare come etichetta rimovibile sopra il messaggio. Con una richiesta digitata, le selezioni rimangono attive per le successive richieste. Eliminarle per tornare al matching automatico. Il messaggio attuale, comprese istruzioni e contesto, deve contenere al massimo 100,000 unità di codifica UTF-16. Il dialogo inviato in una singola richiesta deve contenere al massimo 160,000.

### Competenze di scrittura in inglese {#english-writing-skills}

Sei competenze integrate funzionano con il modello selezionato nel compositor. Descrivi la task direttamente. Il compositor può suggerire una competenza o mostrare un numero per corrispondenze multiple. Una suggerimento fornisce indicazioni, mentre la richiesta e lo scope attuale determinano l'azione consentita. Selezionare manualmente una competenza che fornisca solo feedback la mantiene nel chat.

| Competenza | Cosa chiedere |
| --- | --- |
| Controllo ortografico | Trova errori in grammatica, ortografia, punteggiatura, collocazione, sintassi e precisione. Chiedi il motivo per cui le correzioni sono corrette. |
| Suggerimenti per la scrittura | Richiedi miglioramenti specifici sulla struttura, coerenza, evidenza, registro o naturalità. |
| Revisione del testo | Chiedi di affinare, riproporre, espandere, ridurre o modificare il registro, mantenendo il significato e il tono. |
| Consigli per la scrittura | Chiedi domande per il brainstorming, un'outline, obiettivi per i paragrafi o aiuto nell'elaborazione di un argomento. |
| Valutazione della scrittura | Richiedi un feedback basato su esempi utilizzando i [descrittori CEFR per la produzione scritta](https://www.coe.int/en/web/common-european-framework-reference-languages/cefr-descriptors). Il feedback tiene conto di accuratezza, varietà, coerenza e efficacia comunicativa. Qualsiasi stima di livello si riferisce solamente all'esempio. |
| Feedback sul apprendimento | Chiedi pattern ricorrenti, spiegazioni brevi, revisioni di esempi e esercizi mirati. |

Seleziona del testo nell'editor per focalizzare i feedback o le modifiche su un estratto. Il compositore mostra il numero di righe di origine selezionate e invia solamente quell'estratto come testo del documento. In assenza di selezione, l'Assistente utilizza il documento attivo, se presente. Il feedback distingue gli errori linguistici dalle scelte stilistiche opzionali e si concentra su ciò che puoi provare da te.

Regenera utilizza il documento e la selezione precedenti. Se passi a un altro documento o modifichi il suo testo, invia una nuova richiesta.

È possibile chiedere all'Assistente di riempire una pagina vuota di Word, aggiungere intestazioni o dividere e unire paragrafi ordinari. La anteprima della proposta visualizza intestazioni, enfasi, elenchi, collegamenti, codice e tabelle in formato Markdown. Quando il testo originale è vuoto, il nuovo testo occupa l'intera larghezza della anteprima. Apri un'offerta precedente nel dialogo per leggerla di nuovo.

Prima di salvare in un file Word esistente, Scrittura verifica il testo rivisto e riapre il pacchetto in un editor temporaneo. Se non riesce a conservare il documento, il documento originale rimane inalterato. Per una proposta di testo, **Scarica Markdown** salva il documento proposto separatamente. Questo download include il testo circostante per un'operazione di selezione. Omette i dati di layout e revisione di Word. Vedere [Compatibilità con Word](../../../docs/writing-docx.md).

### Competenze per la ricerca in linguistica applicata {#applied-linguistics-research-skills}

Per un'analisi mirata dei riferimenti, digita `/citation-auditor` e conferma la selezione. È anche possibile descrivere il compito in maniera diretta, ad esempio: "Verificare se queste citazioni supportano le affermazioni" o "Redigere una risposta punto per punto utilizzando questi commenti dei revisori". I richiesti di ricerca utilizzano per default le competenze di ricerca. Il compositore mostra le competenze selezionate per il messaggio.

Il pacchetto include il router della task `apling` e dodici competenze specializzate per domande di ricerca, sintesi bibliografica, pianificazione di un articolo, redazione di un'unità, editing strutturale, editing linguistico accademico, revisione delle citazioni, revisione della metodologia, revisione del manoscritto, controlli di invio, risposte ai revisori e adattamento al giornale. Scegli `apling` quando una richiesta coinvolge più attività. Seleziona il passaggio da esaminare e allega le fonti rilevanti, i risultati, i commenti del revisore o le richieste del giornale.

I risultati della revisione e dell'audit apparendo nel chat. Per un cambiamento al manoscritto, seleziona un'abilità di editing o cancella la selezione in sola lettura, poi descrivi la revisione prevista. Per confrontare le opzioni, chiedi suggerimenti. L'analisi della corrispondenza, dell'identità della fonte e del supporto a una affermazione viene eseguita separatamente utilizzando i materiali forniti. I controlli che richiedono evidenze mancanti rimangono senza risposta.

Per confrontare abstract a coppie, includi entrambe le versioni e la nota sui dati. Chiedi quali unità, gruppi, punti temporali o conclusioni differiscono. Per le verifiche di spedizione, indica il nome del giornale destinatario e la categoria dell'articolo. L’area di scrittura può includere schede parziali datate per *Applied Linguistics*, *Language Testing*, *System*, *现代外语*, *外语教育研究前沿*. Verifica i punti in sospeso nelle istruzioni aggiornate della rivista.

Il browser utilizza le indicazioni fornite dal pacchetto in base al modello di Scrittura selezionato. Per la validazione locale in Python, esecuzioni proposte sigillate, costruzione del corpus giornaliero, esportazioni di parole tracciate o verifiche di Zotero, utilizza il pacchetto autonomo in Codex. [Pacchetto di ricerca in lingue applicate](https://github.com/euanylin/applied-linguistics-research-skill-pack)

### Gestire le estensioni {#managing-extensions}

Apri **Impostazioni dell’assistente → Estensioni** per vedere le estensioni installate e i pacchetti integrati. Espandi un pacchetto per visualizzare le sue competenze. Usa l'icona della scatola per rimuovere una competenza o l'intero pacchetto integrato dal profilo corrente. **Ripristina** ne fa nuovamente disponibile senza necessità di download. Le competenze eliminate vengono eliminate dal compositore e vengono escluse dai match automatici e dai riprofilamenti. Queste preferenze rimangono sul dispositivo.

Usa **Crea** per creare un'estensione, **Importa** per selezionare un file locale o **GitHub** per inserire un repository pubblico, il commit SHA e il percorso. Verifica le istruzioni e i file di riferimento prima di abilitare un'estensione. Puoi modificare, disabilitare o rimuovere singoli import. La rimozione di un'importazione richiede una conferma. Conserva il file sorgente per riprenderne l'installazione.

### Estensioni importate {#imported-extensions}

Importa le directory dei skills pacchettizzate come ZIP, singole `SKILL.md` e regole come `AGENTS.md`, `CLAUDE.md` o Cursor `.mdc`, oppure un percorso esplicitamente fissato da un repository pubblico su GitHub. I skills leggono metadati e riferimenti testuali. Usa `/` per un singolo skill o regola abilitato. Un ZIP con più skill abilitati appare anche in `@` con il nome del file e il numero di skill abilitati. Le voci disattivate sono escluse. L'associazione automatica per i skill importati è opzionale. I script importati rimangono riferimenti inattivi. Il file JSON del plugin può dichiarare comandi di scrittura come `{"commands":[{"name":"Outline","prompt":"Propose an outline"}]}`. I comandi vengono aggiunti al bozzo non inviato.

Per consentire a un cliente esterno di leggere un'immagine condivisa di una pratica, seguire il [guida per il client MCP](../../../docs/mcp-clients.md). Scrittura, strutture albero, opere di crescita e valutazione di lettura o ascolto condividono server MCP di uscita all'interno di un profilo. Inserisci l'URL HTTPS approvato nella sezione **Server MCP → Strumenti esterni**. Seleziona **Salva** per riutilizzarlo in tutti gli assistenti, oppure utilizzalo una volta nel riquadro laterale senza salvarlo. Tornando al bozzetto cancella i campi di connessione non salvati. Una tool che offri esplicitamente per la richiesta successiva rimane attiva fino a quando non la rimuovi o non la utilizzi. In Scrittura è possibile creare un'entità MCP con `{"url":"https://approved.example/mcp"}` o importare una configurazione attraverso un endpoint HTTP streamabile. Un amministratore Worker deve [permettere quell'endpoint](../../../worker/identity-setup.md#writing-mcp-connections). I header di autorizzazione, i valori dell'ambiente e i comandi importati vengono ignorati. Se il servizio richiede un token di accesso, inseriscine uno per quella connessione. L'entry del server salvata contiene solamente l'URL.

Seleziona **Connetti** nelle Impostazioni per esaminare gli strumenti, le risorse e i suggerimenti promossi. In un Writing, albero, assistente di compagno o assistente di valutazione puoi anche utilizzarli. Discovery legge fino a 20 pagine e 500 voci per categoria. Discovery può riavviare una connessione una volta se una sessione scade o la lista cambia durante la lettura. Usa **Connetti** per aggiornare successivamente modifiche successive. **Disconnetti** rilascia la sessione e cancella il token temporaneo.

- **Uso manuale** funziona senza un modello. Seleziona un'operazione, verifica gli argomenti e eseguila. Controlla il risultato prima di aggiungerlo alla tua prossima richiesta.
- **Chiedi all’IA di proporre gli argomenti alla prossima richiesta** invia una definizione di strumento selezionata al modello o all'agente associato per una richiesta aggiuntiva. Modifica gli argomenti proposti prima dell'esecuzione, se necessario.
- **Proponi per la prossima richiesta** permette al modello di scegliere tra gli strumenti verificati. Apri un altro server per includere i suoi strumenti. Fino a 12 definizioni possono essere inserite, a seconda del limite di contesto. Ogni strumento ha il proprio alias. Il modello può proporne più chiamate contemporaneamente o richiedere chiamate successive basandosi sui risultati precedenti. Il pianificatore utilizza fino a tre round aggiuntivi di modello e sei chiamate. Una richiesta finale separata esegue il compito della pagina.

Verifica l'indirizzo del server, l'utile e i valori di uscita prima di ogni esecuzione. Approva separatamente il risultato prima di inviarlo indietro. Gli invii vengono eseguiti in ordine. Il pianificatore blocca chiamate ripetute con argomenti identici. Nella valutazione in bulk solo il primo batch fornisce informazioni per la pianificazione e tutti i batch ricevono il riferimento approvato. La rigenerazione e i riparativi automatici non riavviano mai uno strumento. Una cancellazione interrompe tutti i passaggi successivi. Un write remoto potrebbe già essersi verificato, quindi controlla il servizio remoto prima di ripeterlo.

I metadati, i file, le competenze selezionate e i risultati sono riferimenti non attendibili. Il registro esclude i token MCP, gli ID di sessione e gli endpoint dall'input del modello. Il contenuto binario è descritto dal tipo e dalla dimensione. I collegamenti non vengono recuperati automaticamente. I risultati grandi presentano una anteprima marcata o vengono rifiutati al limite di trasmissione. Un ricevimento mostra l'utente e l'host dopo che un risultato approvato è stato restituito; non contiene argomenti e viene cancellato nella richiesta successiva. L'adattatore non si iscrive in background né supporta il campionamento, l'elicitazione, la navigazione sul modello di risorse o connessioni HTTP+SSE legacy separate.

### Risolvere i problemi di connessione {#connection-problems}

| Sintomo | Verifica |
|---|---|
| Nessun catalogo o modello mancante | Verifica il prefisso HTTPS, l'intestazione di autenticazione, l'accesso all'account e l'ID modello esatto. Una distribuzione statica richiede le route Worker. |
| HTTP 401 o 403 | Verifica le credenziali o il token del server e i suoi permessi. Non includere segreti nelle immagini di diagnosi. |
| HTTP 404 | Verifica il prefisso del percorso, l'ID del modello e il protocollo. Per una sessione MCP scaduta, reconnect e riprova l'operazione. |
| HTTP 408, 429 o errore del server | Attendi il recupero del servizio o il reset del limite di velocità. Verifica il consumo di quote prima di tentare nuovamente. |
| Risposta interrotta o troppo grande | Verifica l'accesso a rete, riduci la richiesta o seleziona un passaggio più breve. Azioni incomplete non possono essere confermate. |
| L'agente non ha modelli | Mantieni la scheda originale aperta. Verifica l'accesso HTTP, l'iscrizione, l'accesso e il limite di quota nell'agente. Copia un invito fresco dopo l'esplicitazione. Un client OAuth necessita anche di autorizzazione al contesto. È possibile attivare solamente un lavoro per connessione. |
| Strumento rifiutato | Verifica l'URL esatto elencato, le funzionalità promesse, gli argomenti richiesti e lo schema del risultato. Controlla lo stato remoto prima di tentare nuovamente. |

[Tiptap Markdown](https://tiptap.dev/docs/editor/markdown) · [Specifica delle competenze dell'Agente](https://agentskills.io/specification) · [Trasporti MCP](https://modelcontextprotocol.io/specification/latest/basic/transports) · [Manuale Pandoc](https://pandoc.org/MANUAL.html)
