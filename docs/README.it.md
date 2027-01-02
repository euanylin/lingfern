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

- **[Oggi](https://lingfern.com/today)** · Imposta separatamente i livelli di lettura e ascolto. Esercitati su una singola abilità o su entrambe, rivedi le risposte o riprendi una sessione.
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

1. Apri [Lingfern](https://lingfern.com) e segui l’introduzione. Scegli la lingua, l’obiettivo e gli interessi. Imposta separatamente i livelli di partenza per la lettura e l’ascolto. Puoi saltare le scelte facoltative. Per finire, seleziona **Salva e vai a Oggi**.
2. In [Oggi](https://lingfern.com/today) scegli **Lettura**, **Ascolto** o **Allenamento combinato**. Nell’anteprima seleziona **Pratica** o **Test**. L’allenamento combinato inizia con la lettura e prosegue con l’ascolto. Le due sessioni vengono salvate e collegate.
3. La [Biblioteca](https://lingfern.com/library) offre consultazioni e download; le [Impostazioni](https://lingfern.com/settings), preferenze, profili e connessioni facoltative.

L’opzione predefinita della [documentazione](https://lingfern.com/docs) è **Usa la lingua del browser**. Se cambi lingua dal menu, resti nella stessa sezione dell’articolo.

Scegli **Salva questa lingua offline** per consultare articoli e immagini e fare ricerche senza connessione. Prima di disconnetterti, attendi che compaia **Disponibile offline**. Se il comando **Aggiorna copia offline** non riesce, puoi ancora leggere la copia precedente. Scarica i materiali per gli esercizi separatamente dalla Biblioteca.

<a id="readme-practice"></a>

## Pratica e test

In Oggi, scegli separatamente argomenti, materiali e tipi di domanda per lettura e ascolto, oppure mantieni **Automatico**. Per modificare il livello iniziale di ciascuna abilità, apri Impostazioni → [Cambia punti di partenza e interessi](https://lingfern.com/start). Le scelte sono salvate per profilo. Secondo il materiale: scelta multipla, completamento, selezione di prove nel testo, abbinamenti, tabelle, sequenze e risposte aperte.

Puoi scegliere più argomenti e tipi di domanda. Se selezioni un solo materiale, aggiungine un altro tratto da un’opera diversa o lascia che sia Lingfern a scegliere i materiali.

Per una lezione importata seleziona tutti i materiali, fino a 32. Se la lezione include risposte brevi, lascia **Tipo di domanda** su **Automatico**. Negli altri casi puoi anche selezionare tutti i tipi della lezione originale. Se superi il limite o non riesci a salvare la selezione, usa **Cerca attività** in Oggi per cercare il titolo. Dall’elenco puoi iniziare o riprendere la pratica senza l’opzione **Test**.

L’anteprima può spiegare la scelta automatica. **Rivedi** indica errori consecutivi sulla stessa abilità. **Ripeti la pratica** può apparire se sbagli, usi un suggerimento, consulti il dizionario o chiedi di riprodurre più volte la stessa registrazione. Riprendere dopo una pausa o riprovare dopo un errore di riproduzione conta come una nuova richiesta. **Ripassa** indica che è il momento di ripassare.

- **Pratica** · Esempi, tre suggerimenti (obiettivo, indizio, lingua), dizionario e autovalutazione quando disponibili.
- **Test** · Lo stesso esercizio senza aiuti né IA; feedback dopo il completamento. Restano ripetizione e navigazione nell’audio.

Le domande oggettive ricevono un punteggio e una spiegazione. Per le risposte aperte puoi consultare i commenti integrati o fare un’autovalutazione. Dopo aver inviato l’esercizio, puoi anche richiedere la **Correzione con IA** online. Per le domande aperte, **Salta domanda** conserva la bozza. Scegli **Riprendi la risposta** per completarla prima dell’invio.

<a id="readme-workspace"></a>

## Controlli di lettura e audio

- Seleziona il testo per consultare il dizionario o evidenziare e salva note sul materiale.
- La scheda delle risposte porta alla domanda senza attivare l’inserimento. Su mobile il pannello delle risposte si espande e ridimensiona; su desktop il testo scorre con la pagina e il pannello delle risposte separatamente.
- In Ascolto, tutti i gruppi e le domande della registrazione corrente compaiono in ordine. Puoi mettere in pausa l’audio, riascoltarlo o passare a un altro punto. Se cambi domanda all’interno della stessa registrazione, la riproduzione continua e le bozze restano salvate.
- Le bozze si salvano mentre rispondi. Invia le risposte dopo l’ultima domanda. Puoi riprendere una sessione incompleta o confermare **Ricomincia** per sostituirla. Se il salvataggio non riesce, prima di uscire usa l’opzione visualizzata per riprovare, recuperare la bozza o esportarla.
- Svolgi la stessa attività in una sola scheda. Se in un’altra scheda è stata salvata una risposta diversa, copia il testo che non hai ancora salvato prima di scegliere **Riprova** per caricare le risposte salvate.

<a id="readme-history"></a>

## Cronologia e progressi

Da Oggi apri [Cronologia](https://lingfern.com/progress) per rivedere sessioni e risposte o riprendere un’attività. Dopo aver confermato, puoi eliminare una sessione o un risultato sincronizzato autonomo. L’eliminazione di una sessione combinata include entrambe le parti collegate. Conferma l’ora di completamento se compare la correzione dell’orario.

Se elimini un esercizio, resta traccia dei materiali che hai letto o ascoltato. Dopo la sincronizzazione, anche gli altri dispositivi ne tengono conto per limitare le ripetizioni. **Ricomincia** cancella questa traccia solo per l’esercizio in questione.

Nella cronologia, usa la freccia accanto al titolo per vedere le risposte salvate. Il titolo di una voce completa apre le domande originali, i commenti e il punteggio. Il titolo di un riepilogo sincronizzato può avviare subito un altro tentativo.

Per riprovare, espandi la voce e scegli **Pratica** se disponibile. Viene ripresa la bozza disponibile per le stesse domande al di fuori dell’allenamento combinato, altrimenti inizia un nuovo tentativo. Il risultato originale resta invariato. Se ripeti un test consegnato con tutte le domande originali, valgono ancora le regole del test.

Espandi anche gli altri riepiloghi dello stesso esercizio. Prima di passare alla modalità offline, segui le indicazioni per scaricare il materiale mancante. Se restano solo i riepiloghi sincronizzati, ripetendo l’esercizio potresti trovare opzioni di risposta o passaggi da ordinare diversi. Senza il testo originale della domanda può cambiare anche la parola da inserire.

In **Impostazioni → [Compagno del giorno](https://lingfern.com/settings/growth)** puoi personalizzare uno dei 40 modelli o importare una tua creazione. Le risposte inviate negli esercizi e le ricerche salvate aiutano il tuo compagno a crescere. Toccando il compagno si avvia un’animazione senza farlo crescere. [Guida ed esempi in cinese](growth.md)

Ogni citazione del giorno rimanda alla fonte. Puoi espandere i testi lunghi e ricaricare la pagina per leggere un’altra citazione.

<a id="readme-library"></a>

## Biblioteca

Nella [Biblioteca](https://lingfern.com/library), apri **Riferimento** per accedere a questi strumenti.

- **[Dizionario](https://lingfern.com/library/dictionary)** · Digita una parola e premi Invio o scegli un suggerimento per vedere le definizioni in inglese. Negli esercizi di lettura puoi consultare il significato delle parole selezionate. Salva le singole accezioni nella pagina del dizionario.
- **[Dizionario d’uso inglese](https://lingfern.com/library/grammar)** · Ricerca per parola chiave, consultazione alfabetica e spiegazioni espandibili.
- **[Tabella dei suoni IPA](https://lingfern.com/library/ipa)** · Scegli una delle 13 lingue nella vista semplice. Nella vista dettagliata puoi evidenziare i suoni di una lingua o confrontarne due. Deseleziona tutto per ascoltare i suoni sulla tabella IPA senza aprire il pannello dei dettagli.
- **[Albero strutturale](https://lingfern.com/library/trees)** · Analizza sul dispositivo la sintassi inglese con sette tipi di albero e la formazione delle parole in 26 lingue.

Il dizionario d’uso mostra le spiegazioni nella lingua dell’interfaccia e usa l’inglese quando manca una traduzione. Esempi, schemi e confronti sono in inglese.

Scegli Cambridge, Oxford Learner’s Dictionaries, Wiktionary o Merriam-Webster per ricerche esterne. I link aprono il sito del fornitore; quelli sull’uso rimandano a Cambridge Grammar.

Apri i [Preferiti](https://lingfern.com/library/saved) dal dizionario. Usa ★/☆ accanto a una definizione per salvarla o rimuoverla. Usa la [Cronologia](https://lingfern.com/library/history) in cima alla biblioteca per riaprire le consultazioni del dizionario, dell’uso e dell’IPA e gli alberi strutturali salvati con un nome. Se su dispositivi diversi sono stati salvati alberi diversi con lo stesso nome, espandi la voce per scaricare le altre copie in formato JSON.

<a id="readme-syntax-tree"></a>

### Albero strutturale

**Albero sintattico** · Inserisci una frase, un albero tra parentesi, una struttura indentata o una notazione di dipendenza. Premi **Invio** per disegnare o **Maiusc+Invio** per andare a capo. Puoi incollare una derivazione CCGbank AUTO per conservarne categorie e rami. Gli alberi tra parentesi e gli schemi con rientri vengono analizzati sul dispositivo.

Il riconoscimento della lingua avviene sul dispositivo. Se manca un analizzatore locale per la lingua e il tipo di albero, premendo **Invio** mandi il testo all’assistente configurato. La digitazione e il cambio di vista non inviano nulla. **Verifica dopo la generazione** è disattivata per impostazione predefinita. Attivala per inviare all’IA l’albero generato da verificare.

Se l’opzione **Movimento** è disponibile, attivala e trascina il costituente sul nuovo nodo padre. Ogni spostamento dello stesso costituente lascia una nuova traccia con lo stesso indice. In un albero delle dipendenze cambia la testa e si conserva l’ordine delle parole. Premi Escape per uscire. Un clic destro o una pressione prolungata apre il menu del nodo. Quando entrambi i nodi sono visibili, attiva **Stile → Frecce di movimento** per seguire il movimento dalla traccia o dalla copia alla posizione successiva. Se necessario, la freccia passa sotto l’ultima riga.

**Albero morfologico** · Inserisci una parola in una delle 26 lingue disponibili, come `ragazze` o `学生们`, una segmentazione o passaggi come `happy → happiness`. Premi **Invio**, scegli una lettura e modifica l’etichetta del nodo. Il fumetto apre l’assistente con competenze specifiche per ogni modalità. Per l’analisi locale non occorre una chiave API.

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

I modelli per l’inglese si trovano in **Contenuti offline → Riferimenti → Albero sintattico**. Per gli alberi a costituenti, la selezione automatica cerca fra i modelli installati e compatibili in ordine di preferenza, da **AJ-BERT · Alta precisione** (su smartphone, tablet e computer compatibili) a Stanza e Charniak. Se la selezione automatica sceglie AJ-BERT e l’analisi non riesce, per quella frase salta Stanza e prova Charniak, se disponibile. Per le dipendenze preferisce Stanza a UDPipe. AJ-BERT ed entrambi i pacchetti Stanza richiedono UDPipe. Per CCG si usa Hol-CCG. Se i modelli non sono disponibili o l’analisi non riesce, l’editor può ricorrere alle regole integrate anche offline. Verifica il risultato.

La scelta manuale in **Analizzatore** viene salvata per tipo di albero e profilo su questo dispositivo finché non riattivi la selezione automatica. **Regole integrate** esclude i modelli. Installare o cambiare un modello lascia l’albero intatto. Usa **Analizza di nuovo** se non hai ancora modificato l’albero generato. **Albero attuale** indica quale analizzatore ha prodotto il risultato.

Per installare uno ZIP compatibile, usa **Importazione risorse → Importa ZIP**. Conserva il file per reinstallarlo o usarlo su un altro dispositivo. AJ-BERT, entrambi i pacchetti Stanza e Hol-CCG sono disponibili solo tramite download diretto. Se l’importazione di più file ZIP si interrompe, riprova solo con quelli mancanti.

Se il browser lo consente, installa Lingfern o aggiungilo alla schermata iniziale come app web.

<a id="readme-backup"></a>

## Profili e backup

Cambia profilo in **Impostazioni → Backup**. Quando esporti il file ZIP, usa il nome proposto `lingfern-YYYY-MM-DD` o scegline un altro. Il nome salvato all’interno dello ZIP diventa quello del profilo ripristinato. Rinominare il file scaricato non modifica il nome interno. Se più profili hanno lo stesso nome, controlla la data e l’ora di creazione o il numero prima di cambiare profilo o eliminarne uno.

Lo ZIP standard conserva la bozza attuale e, se c’è spazio, i suggerimenti aperti per ogni domanda e la scelta di usare la lingua del browser. Conserva l’originale. Se ricomprimi i file, puoi perdere i riferimenti alle bozze sincronizzate e il riepilogo delle domande saltate. Per recuperare offline le alternative visibili e i suggerimenti aperti negli esercizi in corso, seleziona **Salva altre risposte e suggerimenti per domanda (importazione non disponibile nelle vecchie versioni)** durante l’esportazione. Lo ZIP esteso conserva questi dati anche dopo la ricompressione.

Controlla il nome e il numero di record prima dell’importazione. Alla conferma, il profilo importato diventa attivo e resta distinto dagli altri. La rimozione di un profilo locale richiede conferma. Gli altri profili e le copie nel repository remoto si conservano. Se elimini l’ultimo profilo, viene creato un nuovo profilo locale. Se un documento salvato cambia mentre la finestra di conferma è aperta, anche nel cestino, rileggi l’avviso e conferma di nuovo l’eliminazione.

Il file ZIP del profilo **non è cifrato**. Include sessioni, risposte e bozze, preferiti, cronologia delle ricerche, feedback, preferenze, creazioni e immagini del compagno del giorno e documenti di scrittura, compresi il cestino e le versioni salvate. Conservalo al sicuro. Reinstalla a parte i pacchetti e gli audio. Le chiavi API si esportano in un file cifrato separato.

Il backup JSON dello spazio di scrittura ripristina copie dei documenti e delle estensioni trasferibili. Entrambi i backup escludono le chat e le bozze di alberi senza nome. Conserva la passphrase separatamente dal file di chiavi cifrato.

Prima di cambiare dispositivo, esporta gli alberi importanti separatamente in JSON. Esporta anche i documenti grandi in DOCX. Le conversazioni salvate si possono sincronizzare. Per trasferire tutta la cronologia delle versioni usa un backup.

<a id="readme-sync"></a>

## Sincronizzazione GitHub automatica

1. Nelle impostazioni scegli **Collega GitHub**. Se ti viene chiesto di scegliere un profilo, seleziona **Copia profilo attuale per l’account** per sincronizzare una copia dei dati attuali o appena ripristinati. **Passa al profilo dell’account** apre il profilo dell’account senza unire i dati locali.
2. Se il repository è già collegato, controlla il nome e lo stato della sincronizzazione. Per il primo collegamento crea un repository **privato** dedicato con un file README. Autorizza la GitHub App ad accedere solo a quel repository. Torna nelle impostazioni, scegli **Trova repository autorizzati**, seleziona il repository e scegli **Verifica repository**. Controlla i dettagli prima di selezionare **Conferma collegamento**. La sincronizzazione automatica può iniziare appena scegli il profilo o confermi il collegamento.
3. La sincronizzazione trasferisce riepiloghi di apprendimento, preferiti, cronologia delle ricerche, preferenze, creazioni e immagini del compagno del giorno ed eliminazioni supportate. Quando è attiva carica anche le [versioni dei documenti](writing.md#github-sync) entro il limite di dimensione, comprese immagini incorporate e file Word. Le modifiche offline vengono inviate alla riconnessione.

Per gli esercizi in corso o completati che si possono sincronizzare, il testo integrale dei materiali, le domande e le eventuali soluzioni possono essere caricati con le tue bozze e le risposte inviate. Sono inclusi i dati precedenti ancora presenti sul dispositivo. La lezione e il registro delle risposte hanno ciascuno un limite di sincronizzazione di 4.096.000 unità di codice UTF-16 in formato JSON. Se uno dei due lo supera, trasferisci l’intero esercizio con lo ZIP del profilo.

Le chat IA salvate in Scrittura, negli alberi con nome e nei progetti dei compagni si sincronizzano con la cronologia di apprendimento. Il documento collegato può essere caricato insieme alla chat. Sincronizza gli esercizi in corso e le bozze sul primo dispositivo, poi riprendi da Oggi o dalla cronologia sull’altro dispositivo. Git può conservare copie eliminate.

Le modifiche a spazi diversi della stessa domanda possono essere unite separatamente. Se due dispositivi hanno modificato lo stesso spazio ed entrambe le modifiche sono verificabili, apri **Altre risposte sincronizzate** e scegli la risposta da conservare.

Se non è possibile unire in sicurezza una bozza ripristinata alla copia sincronizzata, la bozza resta su questo dispositivo e la copia rimane invariata. Confrontale prima di inviare le risposte.

Una conversazione resta solo sul dispositivo se richiede più di 6000 frammenti di messaggio o se il documento collegato o l’istantanea dell’albero sono troppo grandi per la prima sincronizzazione. Anche una revisione che supera i 220.000 byte in UTF-8 resta sul dispositivo. Esporta i documenti grandi separatamente. Se una modifica salvata non entra nella coda di sincronizzazione, scegli **Riprova** in Scrittura.

Al termine di un test vincolato a un dispositivo, la sincronizzazione può inviare il riepilogo dei risultati, i testi delle domande e le risposte consegnate. Il test completo e i file audio installati restano sul dispositivo originale. Usa lo ZIP del profilo per trasferire il resoconto completo.

La scheda mostra lo stato attuale e la data e l’ora dell’ultima sincronizzazione riuscita. Nelle impostazioni puoi scegliere **Sincronizza ora / Riprova**, sospendere la sincronizzazione automatica o scollegare il repository. Se compare la sezione **Conflitti di sincronizzazione**, scegli **Esporta diagnosi conflitti** per scaricare un riepilogo privo delle risposte e dei commenti originali.

**Scollega identità GitHub** termina le sessioni su tutti i dispositivi, disattiva i collegamenti di sincronizzazione, elimina le condivisioni attive e revoca le autorizzazioni OAuth dei client MCP di questo account. Scollega separatamente gli agenti abbinati nel browser. Dati locali e file del repository rimangono. Segui le istruzioni se la revoca su GitHub non è confermata. Puoi anche revocare singole condivisioni o connessioni MCP senza scollegare l’identità.

<a id="readme-ai"></a>

## Scrittura, IA e MCP

In [Scrittura](https://lingfern.com/writing) puoi modificare ed esportare i documenti locali. Nell’assistente usa `+` per sfogliare le competenze e i pacchetti, `/` per scegliere una competenza e `@` per selezionare un pacchetto.

Apri i file DOCX e Markdown nello stesso editor impaginato. Recupera le bozze precedenti dalla cronologia delle versioni. Nell’elenco dei documenti e nel cestino puoi incollare nel campo di ricerca testo o formule su più righe.

Quando importi un PDF o lo alleghi all’assistente, Lingfern legge il livello di testo pagina per pagina. Non ci sono limiti fissi per le dimensioni del file, il numero di pagine o la quantità totale di testo estratto. Esegui prima l’OCR sulle pagine scansionate. Per i PDF di grandi dimensioni servono memoria e spazio di archiviazione locale sufficienti. Se il testo supera le dimensioni massime della richiesta o la finestra di contesto del modello, apri il PDF nell’editor e seleziona il brano da inviare.

Descrivi la modifica con parole tue. Le modifiche chiare si possono applicare direttamente e annullare. Per confrontare più opzioni, chiedi delle alternative e scegline una nella conversazione.

Controlla le modifiche prima di accettarle e conserva il file originale per le [impaginazioni complesse di Word](writing-docx.md).

<a id="readme-keys"></a>

### Chiavi API e modelli

In **[Impostazioni → Assistente IA](https://lingfern.com/settings/assistant)** aggiungi una chiave API oppure scegli **Server MCP → Agente esterno**.

La scheda **Assistente IA** mostra il modello della barra laterale, la connessione dell’agente e le eventuali scelte diverse per le correzioni. Aprila per vedere i modelli assegnati e gestire le chiavi API e gli strumenti esterni. Copia le istruzioni dal sito che intendi usare. L’indirizzo MCP è quello della scheda. L’anteprima locale funziona solo se il client può raggiungerla.

Per OpenAI e servizi compatibili, scegli Chat Completions o Responses in **API**. Anthropic e Gemini usano i rispettivi protocolli.

Per un [fornitore personalizzato](writing.md#choose-a-model-source), inserisci l’URL di base HTTPS pubblico con il percorso richiesto. Ometti i parametri di query e i suffissi `/models`, `/chat/completions` e `/responses`. Scegli Bearer, `api-key` o `x-api-key` secondo le indicazioni del fornitore. Controlla l’indirizzo prima di riutilizzare una chiave.

L’elenco dei modelli conferma solo l’accesso al catalogo. Usa **Prova generazione** per verificare una risposta breve, gli argomenti di una chiamata a uno strumento o una valutazione di esempio. Le prove usano dati fittizi e possono consumare parte della quota. Non eseguono strumenti esterni e non salvano voti.

Per sospendere una chiave mantenendo i modelli assegnati, apri **Modifica chiave**, deseleziona **Attiva** e salva. Seleziona di nuovo la casella per riattivarla.

In **Backup cifrato delle chiavi**, inserisci una passphrase, seleziona **Backup su GitHub** e conferma il repository privato collegato al profilo. La sincronizzazione automatica esclude le chiavi. Per ripristinarle, scarica `lingfern-api-keys.json` dalla radice del repository. Inserisci la passphrase originale, scegli **Importa chiavi cifrate** e seleziona il file. L’importazione sostituisce le chiavi con lo stesso ID e si annulla senza modifiche se i nuovi ID portano il totale del profilo oltre 100 chiavi.

<a id="readme-agents"></a>

### Agenti esterni e valutazione

Sul sito scegli **Copia il prompt di configurazione** e invia in privato le istruzioni copiate all’agente entro cinque minuti. Non servono installazioni locali o chiavi API. L’agente deve poter inviare richieste HTTP dal server e continuare ad accettare attività. Dopo l’abbinamento, Lingfern seleziona automaticamente l’agente collegato e un modello disponibile. Prima dell’invio, verifica il codice di connessione nella scheda originale. Se l’invito scade, copia di nuovo le istruzioni. Per leggere gli esercizi condivisi serve un’autorizzazione OAuth separata.

Se avvii l’abbinamento nella barra laterale dell’assistente, torni alla bozza quando il client registra i modelli. Decidi tu quando inviarla. Se il destinatario non è chiaro, scegli l’agente in base al codice di connessione.

Il [modello di istruzioni](lingfern-agent.en.md) non contiene un invito. Se le istruzioni copiate non includono un ticket, usa un client con supporto nativo per MCP e OAuth. Con OAuth l’agente non riceve un codice di abbinamento. Prima di inviare una richiesta, verifica il client autorizzato e il modello in Lingfern.

Una sola connessione copre la barra laterale e la correzione di lettura e ascolto. Lingfern mantiene il modello scelto se è disponibile. Altrimenti usa il modello predefinito dell’agente o, se manca, il primo in elenco. Per sostituire le singole scelte, seleziona **Usa nella barra laterale e per correggere lettura e ascolto**. Dopo la consegna, **Correzione con IA** assegna un punteggio alle risposte aperte. **Chiedi all’IA** invia solo i contenuti selezionati nell’anteprima. Puoi salvare i commenti come nota senza modificare il punteggio.

Gli assistenti dell’albero e del compagno del giorno usano il modello di scrittura. Per lettura e ascolto puoi scegliere modelli diversi. I modelli API e gli agenti esterni condividono lo stesso selettore di modelli. Il cursore **Intensità di ragionamento** e il pulsante con il fulmine per la **Modalità veloce** appaiono solo se il modello supporta la rispettiva funzione. La modalità veloce può comportare costi aggiuntivi. [Guida alla scrittura e all’IA in inglese](writing.md)

<a id="readme-tools"></a>

### Strumenti MCP e condivisione

- Inserisci l’indirizzo HTTPS autorizzato di uno [strumento MCP](writing.md#imported-extensions) in **Server MCP → Strumenti esterni**. Avvialo manualmente o scegli **Proponi per la prossima richiesta**. Verifica separatamente ogni chiamata e il relativo risultato. In base ai risultati che approvi, il modello può richiedere altre chiamate.
- Per risposte salvate compatibili, scegli obiettivo, materiale/estratto, domanda, risposta e feedback. Visualizza l’anteprima, copia, esporta Markdown/JSON o usa la condivisione di sistema disponibile. Incolla/importa il feedback ricevuto, rivedilo e salvalo separatamente; risposte e punteggi originali restano invariati.
- Collega un client **Streamable HTTP + OAuth** a `https://lingfern.com/mcp`, poi condividi esplicitamente un’istantanea con quella connessione. La condivisione scade dopo **24 ore** o prima se scade la connessione. Nelle impostazioni puoi gestire e revocare le condivisioni e gli accessi dei client. I client autorizzati possono cercare e leggere le istantanee condivise con loro. Per cercare i riepiloghi dei materiali pubblici occorre un permesso distinto. Il permesso di leggere i contenuti condivisi consente al client anche di ricevere le attività che gli invii e di rispondere. [Configurazione e strumenti (inglese)](mcp-clients.md).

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

Al codice sviluppato da Lingfern si applica la licenza [Apache-2.0](../LICENSE). La documentazione e gli altri contenuti originali di Lingfern che non sono codice sono soggetti alla licenza [CC BY 4.0](../LICENSES/CC-BY-4.0.txt). Conserva le attribuzioni richieste e il link al progetto. I materiali di terzi mantengono le proprie condizioni e al logo si applicano [regole specifiche per il marchio](../BRAND.md).

- [Licenze](../LICENSING.md)
- [Crediti di contenuti e dipendenze di esecuzione](../public/THIRD_PARTY_NOTICES.md)
- [Avvisi delle dipendenze di sviluppo](../Dependency_Notices.md)

[Torna all’inizio](#readme-top)
