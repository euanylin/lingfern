---
title: "Manuale dell’editor di alberi"
description: "Genera alberi da frasi, espressioni tra parentesi o parole. Confronta analisi sintattiche e morfologiche, modifica i nodi e scegli il formato di esportazione."
---

Nella Biblioteca apri [Albero strutturale](https://lingfern.com/library/trees). Fai clic sul titolo della pagina, «Albero sintattico» o «Albero morfologico», per cambiare modalità. Per **Lingua di analisi** l’impostazione predefinita è **Automatico**. Ogni volta che genera un albero, l’editor riconosce la lingua sul dispositivo usando il sistema di scrittura, [ELD](https://github.com/nitotm/efficient-language-detector-js) e i dizionari locali. Negli alberi tra parentesi si basa sulle parole nei nodi foglia. Cambiare la lingua dell’interfaccia non cambia quella di analisi.

Le parole brevi, i testi multilingui e le lingue affini possono essere difficili da riconoscere. In caso di dubbio, l’editor applica di solito le regole dell’inglese. Se il tipo di albero supporta le preimpostazioni teoriche, apri **Teoria** accanto al titolo della pagina per scegliere una lingua o salvare «Automatico» in una preimpostazione personale.

La sintassi inglese si può analizzare sul dispositivo. L’analisi morfologica locale copre tutte le 26 lingue del menu. I dizionari e le regole variano e una parola sconosciuta può restare intera. Se manca un analizzatore locale per la lingua e il tipo di albero scelti, premendo **Invio** nel campo del testo originale si apre l’assistente IA e si invia la frase o la parola al modello configurato. La richiesta include il testo inserito, le impostazioni e le istruzioni di analisi attive. Esclude l’albero originale e la cronologia della chat. Con **Maiusc+Invio** vai a capo. Gli alberi tra parentesi, gli schemi con rientri, la notazione delle dipendenze, i passaggi di formazione delle parole e i file importati vengono elaborati in locale. Se l’analisi fallisce, appare un errore e il testo non viene inoltrato automaticamente.

Se il modello non è configurato, in modalità offline o in caso di errore di parsing, l'albero originale e l'input vengono mantenuti. Dopo aver configurato il modello o ripristinato la connessione a internet, premere **Invio** per inviare la richiesta. I risultati vengono applicati soltanto dopo che sono stati verificati l'originale, l'ordine delle parole e la struttura. Puoi annullare l’operazione. Qualsiasi modifica all'originale durante il parsing annulla la richiesta.

Cambiare tipo di albero o teoria non invia mai il testo automaticamente. Per le lingue che richiedono l’assistente, l’editor prova prima a convertire localmente tra struttura a costituenti, X′ e struttura sintagmatica nuda. Testo e lingua devono essere invariati e l’albero generato non deve avere modifiche manuali. Se mancano informazioni sulle parti del discorso, un sottoalbero usa una propria teoria o la convalida fallisce, l’originale resta nell’area di disegno. Per richiedere una nuova analisi, scegli una preimpostazione in **Teoria**, seleziona **Usa per la prossima analisi** e premi **Enter** nel campo del testo originale.

Prova con 我读书 («Leggo libri»). Con **DP TP CP** esamina le teste e le proiezioni intermedie di CP, TP e DP. Con **GB NP IP CP** osserva IP e la traccia del soggetto nel predicato. Se l’assistente fornisce dati sufficienti sui costituenti e sulle parti del discorso, l’editor completa le proiezioni localmente secondo la teoria scelta. Se la struttura è incerta, può chiedere una sola correzione allo stesso modello. Se il conflitto persiste, conserva l’albero originale. Anche dopo la convalida possono restare ambiguità sulla categoria grammaticale, sul punto di attacco o sul significato.

## Creare e modificare un albero {#建树与编辑}

**Albero sintattico** offre alberi a costituenti, alberi semplificati o annotati con tratti, strutture X′, strutture sintagmatiche nude, alberi di dipendenza e derivazioni CCG. Inserisci una frase o un sintagma in inglese, un albero tra parentesi o uno schema con rientri. Premi `Enter` per disegnare l’albero o `Shift+Enter` per andare a capo.

- Con il focus su un nodo, `↑` e `↓` portano al nodo visibile precedente o successivo nell’ordine dell’albero. `←` torna al genitore visibile e `→` va al primo figlio visibile. `Home` e `End` portano al primo e all’ultimo nodo. Spostando il focus la selezione resta invariata.
- Premi la barra spaziatrice per selezionare un nodo, poi `Enter` per modificarne l’etichetta. Apri il menu del nodo con un clic destro, una pressione prolungata o `Shift+F10`. Premi `8` per vedere le scorciatoie.
- Se disponibile, attiva **Movimento** e trascina il costituente sul nuovo nodo padre. Da tastiera, premi `5` sul nodo di partenza per attivare la modalità, raggiungi il nuovo padre con le frecce e conferma con `Enter`. Premi `Esc` per uscire. In un albero di dipendenza cambia la testa e si conserva l’ordine delle parole.

I dipendenti diretti di una stessa testa seguono l’ordine delle parole sullo schermo. I lettori di schermo possono indicare il livello, la posizione tra i nodi fratelli, l’etichetta del padre e, se presenti, la relazione di dipendenza e il numero di occorrenza. Per il primo `Kim`, la descrizione `saw · nsubj · 1/2` indica che è il soggetto di `saw` e che ci sono due nodi con l’etichetta `Kim`.

Apri **Stile** accanto al titolo per modificare l’aspetto dell’albero. Il pannello mostra solo le opzioni disponibili per l’albero attuale. Ad esempio, **Frecce di movimento** appare solo se sono visibili relazioni di movimento o collegamenti tra foglie. L’editor salva le preferenze sul dispositivo per ciascun profilo e le riutilizza quando crei o rigeneri un albero sintattico. Aprendo un albero salvato ne rivedi lo stile originale senza modificare le preferenze. Se cambi un’opzione in un vecchio albero, si aggiorna solo la preferenza corrispondente. **Ripristina predefiniti** applica lo stile predefinito all’albero attuale e a quelli che genererai in seguito. L’impostazione delle frecce di movimento si salva separatamente.

L’opzione **Stile → Frecce di movimento** è disattivata per impostazione predefinita. Se la attivi, ogni freccia collega una traccia o una copia inferiore alla successiva posizione di arrivo visibile della stessa catena. In base allo spazio disponibile, la linea raggiunge il nodo di lato o dal basso. Se mancano tracce o copie, controlla le categorie vuote e le copie inferiori in **Teoria → Visualizzazione**. Quando nascondi le frecce, gli indici e le relazioni di movimento si conservano.

La gerarchia dell’albero e gli indici condivisi determinano l’ordine del movimento, indipendentemente dalla direzione della scrittura e dalla posizione orizzontale dei nodi. Se una catena attraversa sottoalberi con teorie diverse, in ogni posizione inferiore compare una traccia o una copia secondo le impostazioni del sottoalbero corrispondente. Dopo un cambio di tipo di albero, vengono collegate solo le posizioni di movimento conservate nella nuova struttura. Le derivazioni CCG rappresentano l’estrazione mediante categorie e regole di combinazione, senza frecce di movimento dei sintagmi.

Con **In alto** i livelli scendono dalla radice. Con **Allinea le foglie** le foglie sono sulla stessa riga. Con **In basso** i livelli salgono dalle foglie. Le frecce di movimento aggirano nodi, rami e altre frecce. Se si allineano le foglie o il bordo inferiore, possono passare sotto l’ultima riga. Un breve spazio segnala gli incroci inevitabili. Nell’albero delle dipendenze gli archi puntano ai dipendenti e il nome della relazione appare sopra l’arco.

In **Stile** attiva **Triangoli per gruppi di parole** per raggruppare automaticamente sintagmi semplici come `the old book` in un solo nodo foglia con un triangolo sopra. **Raggruppa parole consecutive** funziona anche da solo e può raggruppare parole consecutive accanto a un modificatore. Il raggruppamento automatico conserva i confini delle proposizioni, le tracce e gli indici di movimento. Disattiva entrambe le opzioni per ripristinare l’analisi parola per parola. Se hai modificato direttamente il sintagma raggruppato o ritoccato la struttura a mano, usa «Annulla» per tornare all’analisi originale.

Nel pannello dello stile puoi colorare i nodi per tipo, numerare automaticamente i nodi non terminali con la stessa etichetta, nascondere le linee terminali e regolare l’allineamento, il carattere, la dimensione e lo spazio tra i livelli. La numerazione automatica riguarda solo la visualizzazione e salta gli indici numerici già usati nell’albero. Se una catena di movimento usa ₁ e ₂, la numerazione dei nodi con la stessa etichetta parte da ₃. Attiva **Anteprima in tempo reale** per aggiornare l’area di disegno quando inserisci un albero valido tra parentesi. Gli alberi inseriti a mano conservano le loro ramificazioni. Racchiudi tra virgolette doppie il testo dei nodi di più parole o attiva **Raggruppa parole consecutive** prima di digitarlo. Il campo evidenzia l’intervallo tra parentesi che contiene il cursore.

### Scegliere un analizzatore di inglese offline {#选择英语离线分析器}

Apri **Analizzatore** sopra l’albero sintattico o scegli il tipo di albero in **Contenuti offline → Riferimenti → Albero sintattico**. L’opzione **Usa automaticamente il parser installato più preciso** è attiva per impostazione predefinita. Per ogni tipo di albero, l’editor segue l’ordine della tabella e usa il primo modello compatibile con il dispositivo e installato con tutte le dipendenze. Se nessun modello è pronto, usa le regole integrate. La selezione automatica non avvia alcun download.

Scegli un analizzatore dal menu o disattiva la selezione automatica per mantenere quello attuale. La scelta viene salvata sul dispositivo per ogni profilo e tipo di albero. Installare un nuovo modello non modifica la scelta manuale. Se il modello scelto manca, l’editor usa temporaneamente un’alternativa. Reinstalla il modello per usarlo di nuovo oppure riattiva la selezione automatica.

| Tipo di albero | Modelli disponibili | Se il modello scelto non è disponibile o il risultato non supera la convalida |
| --- | --- | --- |
| Albero a costituenti | AJ-BERT, Stanza, Charniak | Se è stato scelto AJ-BERT o Stanza, l’editor prova Charniak se installato. Se necessario, usa le regole integrate |
| Albero di dipendenza | Stanza, UDPipe | Se Stanza non funziona, l’editor prova UDPipe se installato. Se necessario, usa le regole integrate |
| Albero di derivazione CCG | Hol-CCG | Si applicano le regole integrate. Alcune derivazioni possono restare incomplete. |
| X-barra, Struttura sintagmatica nuda, Albero sintagmatico semplificato, Albero annotato con tratti | Stanza, Charniak | Se Stanza non funziona, l’editor prova Charniak se è installato, poi usa le regole integrate se necessario |

Scegli **Regole integrate** per analizzare il testo senza modelli e conservare le risorse installate. Per ogni modello il menu mostra lo stato di installazione o la dimensione totale dei file da scaricare. I due modelli di Stanza e AJ-BERT usano UDPipe. Il download include automaticamente le dipendenze mancanti. Per cercare parole offline puoi selezionare anche **Dizionario inglese**. Verifica le risorse e le loro dimensioni, poi scegli **Scarica e installa**.

Il pulsante **Analizzatore** mostra la tua preferenza. Per gli alberi inglesi generati in questa sessione, sopra il campo di inserimento compare l’analizzatore effettivamente usato. Nel pannello, sotto **Albero attuale**, “Stanza → UDPipe” indica che è stato usato il risultato di UDPipe. Cambiare analizzatore conserva l’albero, il testo non ancora inviato e la cronologia delle modifiche annullabili. Per un albero generato automaticamente e non modificato a mano, premi **Analizza di nuovo**. Il pulsante è nascosto per gli alberi modificati a mano, quelli inseriti tra parentesi e il testo non ancora inviato. Puoi sempre inviare il testo premendo Invio nel campo di inserimento.

#### Usare AJ-BERT su smartphone, tablet e computer {#桌面端使用-aj-bert}

1. Nel pannello **Analizzatore** degli alberi a costituenti in inglese, seleziona il pacchetto AJ-BERT. Lascia attiva la selezione automatica per dargli la precedenza dopo l’installazione. Il primo download di AJ-BERT con UDPipe richiede circa 158.3 MiB, o 142.2 MiB se UDPipe è già installato. Puoi aggiungere Charniak come alternativa con altri 7 MiB circa. Per installare tutti e tre i pacchetti la prima volta, lascia liberi circa 331 MiB. Quando il browser elimina i file temporanei, i pacchetti occupano circa 165.3 MiB. Durante l’uso la pagina può richiedere più di 1 GiB di memoria.
2. Verifica che le risorse necessarie siano selezionate e fai clic su **Scarica e installa**. Una volta completata l’installazione, fai clic su **Analizza di nuovo** o premi Invio nel campo testo originale. AJ-BERT è disponibile solo per gli alberi dei costituenti in inglese e richiede un browser con supporto per WebAssembly SIMD.
3. Se la verifica del file non riesce, connettiti a Internet ed espandi **Scarica di nuovo**, riparando soltanto i pacchetti indicati. In caso di scarsa disponibilità di memoria, è possibile scegliere **Charniak · Leggero**. La scelta manuale di **Stanza · Standard** mantiene attiva la modalità standard. Per ripristinare l'ordine predefinito, attiva di nuovo **Usa automaticamente il parser installato più preciso**.

La selezione automatica tiene conto delle risorse disponibili prima dell’analisi. Se la prima scelta è AJ-BERT ma il modello è in pausa o il risultato non supera la verifica, l’editor salta Stanza per quella frase e prova Charniak se installato. Se necessario, usa le regole integrate. In questo modo evita di caricare due grandi modelli in successione per la stessa frase. AJ-BERT, i due pacchetti Stanza e Hol-CCG si scaricano direttamente dalla Biblioteca. I dizionari morfologici sono inclusi nell’applicazione e funzionano senza questi modelli sintattici.

Nelle frasi lunghe controlla soprattutto il predicato della principale, i confini delle proposizioni e le posizioni vuote. Se sono disponibili più letture, confrontale una alla volta.

### Frasi lunghe e punteggiatura in inglese {#英语长句和标点}

In `Which report did she say that John filed before the train arrived?`, `Which report` e la traccia che segue `filed` hanno lo stesso indice. La temporale introdotta da `before` modifica `filed`. Se il soggetto contiene una relativa, il pronome relativo e la sua traccia hanno un indice distinto. Dopo un verbo che esprime una raccomandazione o una richiesta, la subordinata introdotta da `that` può avere il verbo al congiuntivo. La forma base del verbo riceve l’etichetta `VB`. L’albero X′ indica questa lettura con `T subj`.

Per trovare la traccia, rimetti l’espressione interrogativa nella posizione di origine. `Who did she tell not to leave?` chiede chi abbia ricevuto l’istruzione, perciò la traccia segue `tell`. In `Which book did she tell him not to read?`, `him` occupa già quel posto. La traccia segue `read`. In entrambe le frasi, `not` nega il predicato dell’infinitiva.

Lo stesso metodo vale se il pronome relativo è omesso. In `The book we have is old.`, `we have` modifica `book` e il posto dell’oggetto rimane vuoto dopo il verbo lessicale `have`. In `The book we have bought is old.`, `have` è l’ausiliare del present perfect e la posizione vuota segue `bought`. Il predicato della principale è `is old` in entrambe le frasi.

Verifica la posizione dell’oggetto anche nelle interrogative indirette. In `She asked which book to read.`, `which book` è l’oggetto di `read`. In `What did you use to open the door?`, `open` ha già come oggetto `the door`. Poiché `What` chiede quale strumento sia stato usato, la sua traccia segue `use`.

Verifica quali elementi sono coordinati. In `She knows who he is and where he lives.`, entrambe le interrogative indirette sono complementi di `knows`. In `I knew what it was and told him.` sono coordinati due sintagmi verbali, uno con `knew` e l’altro con `told`.

Una forma in `-ing` può anche modificare un nome. Confronta `I think that washing machines save time.` e `I think that washing machines saves time.`. Nella prima frase sono le lavatrici a far risparmiare tempo. La testa del soggetto plurale è `machines`. Nella seconda è l’azione di lavare le macchine a far risparmiare tempo. Qui `washing machines` è una [proposizione soggettiva](https://universaldependencies.org/en/dep/csubj.html) e `machines` è l’oggetto di `washing`. Se l’accordo non basta a distinguere le letture, considera il contesto.

Se `that` è omesso, verifica quali complementi ammette il verbo precedente. In `I think reading matters.`, `reading` è il soggetto di `matters` e l’intera subordinata completa `think`. In `I remember reading books.`, `reading` completa direttamente `remember` e `books` è l’oggetto di `reading`.

#### Punteggiatura e citazioni {#标点和引语}

Gli alberi dei costituenti seguono la [sezione 3 della guida alla punteggiatura del Penn Treebank](https://languagelog.ldc.upenn.edu/myl/PennTreebank1995.pdf). In `[. ?]`, il punto indica la categoria della punteggiatura finale e il punto interrogativo è il carattere del testo originale. La punteggiatura finale si collega di norma al livello più esterno. Quella di una citazione resta al suo interno. L’albero semplificato omette la punteggiatura. Anche senza punto interrogativo, l’analizzatore può riconoscere le domande dai sintagmi interrogativi e dall’inversione. Il testo originale rimane invariato.

L’albero delle dipendenze segue la [regola punct di Universal Dependencies](https://universaldependencies.org/u/dep/punct.html). La virgola tra elementi coordinati si lega di solito all’elemento successivo. Le coppie di virgolette, parentesi o virgole che racchiudono un inciso si legano, se possibile, alla stessa testa interna. Le dipendenze inserite a mano o importate conservano le annotazioni originali.

In `“Can I go?” asked my sister.`, `sister` è il soggetto di `asked`. Il predicato della citazione, `go`, si collega a `asked` con la relazione [ccomp](https://universaldependencies.org/u/dep/ccomp.html). Il punto interrogativo si collega a `go` e il punto finale a `asked`. Quando una frase incidentale interrompe l’enunciato, come in `They will, I think, arrive early.`, il suo predicato `think` si collega a `arrive` con la relazione [parataxis](https://universaldependencies.org/u/dep/parataxis.html).

In `“Which book,” the teacher asked us, “did you buy?”`, le due parti della citazione formano un’unica domanda. `Which book` corrisponde ancora alla posizione dell’oggetto di `buy`, mentre `asked` è la testa dell’inciso che introduce le parole del parlante. Entrambe le coppie di virgolette, le due virgole e il punto interrogativo restano al loro posto. Se il parlante si interrompe e ricomincia, come in `I — I think it works.`, le regole locali raggruppano il primo `I` e la lineetta in `EDITED`. L’albero delle dipendenze collega il primo `I` al secondo con la relazione [reparandum](https://universaldependencies.org/u/dep/reparandum.html).

La domanda di conferma in coda alla frase ha un soggetto e un predicato propri. In `She will leave, won’t she?`, la virgola appartiene alla domanda di conferma. Il suo ausiliare si collega a `leave` con la relazione [parataxis](https://universaldependencies.org/u/dep/parataxis.html#tag-questions). Il punto interrogativo finale riguarda l’intera frase.

Una virgola può anche introdurre una domanda completa, una richiesta o un segnale discorsivo. In `She is right, do you agree?`, `agree` ha un proprio soggetto `you` e un ausiliare `do`. In `Close the door, please.`, `please` si collega a `Close` con la relazione `discourse`. Due verbi possono condividere il soggetto, come `made` e `washed` in `She made dinner, washed the dishes.`. In questo caso la virgola si collega al secondo verbo.

In `@Mina, I agree.`, `I` è il soggetto. Il nome `@Mina` si collega a `agree` come [vocativo](https://universaldependencies.org/en/dep/vocative.html). La virgola dipende dal vocativo. In `@Mina replied.`, il nome dell’account è il soggetto. Secondo [Tweebank](https://aclanthology.org/N18-1088/), quando si ricondivide un messaggio, l’attribuzione esplicita seguita dai due punti, come `RT @Mina:`, resta al livello del discorso.

L’analisi delle dipendenze distingue le unità ortografiche dalle parole sintattiche secondo le [regole UD per la segmentazione dell’inglese](https://universaldependencies.org/en/index.html#tokenization-and-word-segmentation). L’albero dei costituenti può trattare `well-known` come un’unica unità, mentre quello delle dipendenze separa `well`, il trattino e `known`. Le parole con prefisso come `e-mail` restano intere. In `15%`, il numero modifica il segno di percentuale. L’annotazione di trattini, abbreviazioni e punteggiatura varia da un corpus all’altro.

#### Espressioni di tempo, soggetti ed ellissi {#时间主语和省略}

Osserva quale elemento modifica l’espressione temporale. In `I am leaving at 8am.`, il primo `am` è un verbo ausiliare e il secondo `am` precisa l’ora `8`. In `The 8 pm meeting was short.`, l’intera espressione temporale modifica `meeting`, la testa del sintagma che funge da soggetto. In `Next year we will start.`, il complemento di tempo iniziale `Next year` è riconoscibile anche senza virgola.

Nelle strutture con estraposizione del soggetto, come `It is clear that they left.`, l’albero assegna a `It` l’etichetta [expl](https://universaldependencies.org/u/dep/expl.html). Il predicato della subordinata, `left`, si collega a `clear` con la relazione [csubj](https://universaldependencies.org/en/dep/csubj.html). Il contesto può servire a stabilire da che cosa dipende un sintagma preposizionale, dove termina una relativa o che cosa è stato omesso. In un albero CCG, `?` indica un punto in cui l’analizzatore non è riuscito a combinare le categorie.

Se si omette il verbo all’infinito, come nella risposta `I want to.`, l’albero delle dipendenze segue le [regole UD sull’ellissi](https://universaldependencies.org/v2/ellipsis.html). La particella `to` rimasta rappresenta il complemento e riceve l’etichetta `xcomp`. L’albero non reinserisce il verbo omesso.

Le domande con copula seguono le [linee guida UD per la copula in inglese](https://universaldependencies.org/en/dep/cop.html). In `What is that?`, `What` è il predicativo e la radice dell’albero delle dipendenze. Il soggetto è `that`. In `What is wrong?`, `What` è il soggetto e `wrong` la radice. Il soggetto può essere seguito da una relativa senza pronome relativo espresso. Confronta `What is the book he is reading?` e `What is the teacher you met doing?`. Nella prima domanda, `he is reading` modifica `book`. Nella seconda, `doing` fa parte del predicato della proposizione principale.

### Notazione con parentesi etichettate {#带标签的括号记法}

Quando copi un albero di dipendenza, ogni riga riporta il numero della parola, la sua forma, il numero della testa e la relazione di dipendenza. Per gli altri alberi sintattici, l’editor usa [parentesi quadre con etichette](https://lexicon.hum.uu.nl/zoek.pl?lemma=Labeled+bracketing&lemmacode=577). In ogni coppia inserisci prima la categoria e poi i costituenti figli nell’ordine delle parole, come in `[S [NP [DT The] [NN student]] [VP [VBD left]]]`. Usa le virgolette doppie per inserire più parole in un solo nodo foglia, come in `[NP "the student"]`. Se incolli il testo senza modifiche nell’albero di derivazione CCG attuale, il tipo CCG viene conservato. Per ripristinare il tipo di albero e le impostazioni di analisi su un altro dispositivo o in una nuova area di disegno, usa JSON.

Un sintagma e la sua traccia condividono lo stesso indice. Ad esempio, in `[CP [DP_i [D Which] [N book]] [C′ [C did] [TP [DP Jo] [VP [V read] [DP t_i]]]]]`, `t_i` corrisponde all'intero `DP_i`. È anche possibile scrivere `DP_1` e `t_1`. `V^0` indica la testa con uno zero in apice. Gli indici alfabetici possono essere utilizzati anche per copie di posizione inferiore, come `[DPᵢ Kim]` e `⟨Kim⟩ᵢ`. Durante il successivo spostamento si mantengono gli indici originali. Se ci sono più posizioni inferiori, scegli **Scollega movimento** nella posizione che vuoi ripristinare.

Puoi anche inserire un solo albero tra parentesi tonde nello stile della [Penn Treebank](https://languagelog.ldc.upenn.edu/myl/PennTreebank1995.pdf), ad esempio `((S (NP-SBJ (NNP Kim)) (VP (VBD left)) (. .)))`. Quando lo copi, l’editor usa parentesi quadre e conserva le etichette funzionali. Riconosce la coppia formata da `WHNP-1` e `(-NONE- *T*-1)`. Se passi all’analisi con copie per l’intero albero, la copia e la sua posizione di arrivo hanno lo stesso indice numerico. L’albero originale conserva la notazione Penn.

I **collegamenti tra nodi foglia** sono facoltativi e servono per il disegno. In `[S [NP Kim] [VP [V^0 saw] [NP "the book" ->1]]]`, le tre foglie da sinistra a destra sono `Kim`, `saw` e `the book`. L’istruzione `->1` punta da `the book` a `Kim`. Con `<-1` la direzione si inverte e con `<>1` compaiono frecce a entrambe le estremità. Dopo ogni foglia puoi inserire al massimo un’istruzione di collegamento, separata dall’etichetta da uno spazio. La numerazione parte da 1 e deve indicare un’altra foglia dello stesso albero. I collegamenti manuali hanno la precedenza, ma non dimostrano che ci sia un movimento sintattico. Disattiva le frecce di movimento prima di copiare per omettere le istruzioni. Quando copi l’albero, l’editor ricalcola i numeri basandosi solo sulle foglie visibili.

### Leggere le frecce di movimento {#怎样读移位箭头}

Queste regole spiegano le preimpostazioni didattiche. I collegamenti automatici si basano sulla struttura indicata nell’albero. Da soli non consentono di verificare il significato, i vincoli di isola o i passaggi omessi nella derivazione.

- **Posizione di arrivo.** A ogni indice deve corrispondere un unico costituente superiore. Questo deve [c-comandare](https://gawron.sdsu.edu/syntax/lectures/lec3.htm) la posizione inferiore senza contenerla. L’editor risale dal costituente superiore fino al primo nodo ramificato e cerca la posizione vuota in un altro ramo. Una sequenza di nodi con un solo figlio ciascuno conta come un’unica posizione. Indici ripetuti, numeri di impaginazione o rapporti di coreferenza con `PRO` o `pro` non bastano a generare una freccia. La [lezione 11 di sintassi del MIT](https://ocw.mit.edu/courses/24-902-language-and-its-structure-ii-syntax-fall-2015/652fd9df69a4c84a71863b89118daaca_MIT24_902F15_Class11.pdf) tratta PRO nelle costruzioni a controllo.
- **Sintagmi e teste.** Nell’analisi automatica delle interrogative la posizione di arrivo corrisponde all’[intero sintagma](https://ocw.mit.edu/courses/24-902-language-and-its-structure-ii-syntax-fall-2015/c8a77ae46237e0acaa426a2e1cb5e61a_MIT24_902F15_Class4.pdf#page=20). Anche quando contiene solo `who`, se è presente un nodo `WHNP`, l’indice va su `WHNP`. L’analisi X′ di `What are you doing?` presenta due catene. La traccia dell’oggetto `t₁` punta al sintagma `NP₁` che contiene `What`. L’ausiliare parte da `t₂` sotto `V`, passa per `t₂` sotto `T` e arriva ad `are₂` sotto `C`. La preimpostazione GB usa `I`. Una posizione vuota contrassegnata esplicitamente come testa non può fungere da posizione intermedia per un sintagma nominale.
- **Soggetti interrogativi nelle passive.** Nell’analisi automatica di `Who has been invited?`, il paziente passa dalla posizione dopo `invited` a quella di soggetto (movimento A), poi alla posizione interrogativa iniziale (movimento A′). I due passaggi hanno lo stesso indice. In `Who was talked to?` la posizione di origine segue la preposizione `to`. `Who has sung?` è al present perfect attivo. Il participio passato da solo non dimostra che ci sia una posizione oggetto vuota. Negli alberi inseriti a mano le frecce collegano solo le posizioni segnate. Vedi gli [appunti della SDSU sul movimento interrogativo e sulle passive](https://gawron.sdsu.edu/syntax/course_core/final11/wh_movement.pdf#page=7).
- **Movimento successivo ed estrazione da strutture coordinate.** La catena collega le posizioni secondo la gerarchia dell’albero. Se nascondi un passaggio, la freccia raggiunge la posizione visibile successiva. L’editor non presume un ordine tra posizioni vuote allo stesso livello. Il contenuto pronunciato delle copie inferiori deve corrispondere a quello del costituente superiore. Nell’[estrazione simultanea da tutti i membri coordinati](https://users.metu.edu.tr/home102/martina/wwwhome/NELS_2017_handout_15.10.2017_final_NF.pdf#page=3), come in `What did John buy and Mary sell?`, le posizioni vuote dopo `buy` e `sell` puntano allo stesso sintagma che contiene `What`. Se ogni membro ha un proprio sintagma interrogativo, le catene sono distinte.
- **Catene distinte.** Nell’albero dei costituenti di `The book I read was written by Mary`, la posizione vuota dopo `read` corrisponde a `The book`, l’antecedente modificato dalla relativa. La posizione vuota dopo `written` corrisponde all’intero soggetto `The book I read`. Indici distinti permettono di riconoscere le due relazioni. Questa analisi semplificata collega l’antecedente alla posizione vuota nella relativa senza inserire un operatore nullo. La [lezione 8 di sintassi del MIT](https://ocw.mit.edu/courses/24-902-language-and-its-structure-ii-syntax-fall-2015/f0dfb029367851998eda3baf1ca42127_MIT24_902F15_Class8.pdf#page=10) tratta il movimento A nelle passive.

### Confrontare le interpretazioni {#比较读法}

Durante l’analisi automatica di frasi in inglese, accanto al campo di inserimento può apparire un avviso che invita a controllare la principale, i confini delle subordinate o la portata della coordinazione. Controlla prima la parte indicata, ad esempio se due analizzatori di dipendenze locali non concordano sul predicato della principale o se ci sono più subordinate incassate. L’avviso indica cosa verificare senza fornire una misura dell’accuratezza. Anche in assenza di avvisi possono esserci errori.

Se l’analisi locale individua più strutture, il pulsante **Alternativa** accanto al titolo mostra la lettura attuale. Aprilo per confrontare i punti di attacco, le parti del discorso o i procedimenti di formazione delle parole. Per gli alberi sintattici inglesi generati automaticamente, **Confronta le letture** accanto al campo di inserimento apre lo stesso elenco. Quando più letture sono plausibili, l’editor ne evidenzia prima le differenze. Puoi passare da una lettura all’altra per visualizzare e modificare ciascun albero separatamente. Né il riconoscimento né la selezione richiedono l’IA.

In `I saw the man with a telescope.` il sintagma `with a telescope` può modificare `saw` oppure `man`. Nella struttura X′ scegli `PP←V'` o `PP←N'` per vedere l’albero corrispondente. In `I met the sister of the teacher who lives nearby.` la relativa `who lives nearby` può modificare `sister` o `teacher`. Le alternative dipendono dall’analisi locale e dal dizionario. Ciascuna cambia un solo aspetto dell’analisi. L’elenco mostra al massimo sei letture, compresa quella preferita. Se inserisci direttamente una struttura definita, come un albero tra parentesi, la gerarchia originale viene conservata.

Un nome che segue un verbo di percezione può avere due letture. Analizza `I saw the bus stop.` con le regole locali. In **Alternativa**, `NP` significa «Ho visto la fermata dell’autobus» e `NP + VB` significa «Ho visto l’autobus fermarsi». Nell’albero delle dipendenze l’oggetto della prima lettura è `stop`. Nella seconda l’oggetto è `bus` e `stop` è un [complemento frasale aperto](https://universaldependencies.org/en/dep/xcomp.html).

## Analizzare una parola {#分析单词}

La prima volta che apri **Albero morfologico**, il campo di inserimento e l’albero mostrano `ungrammatically`. Dalla radice alla parola completa la sequenza è `grammar` → `grammatical` → `ungrammatical` → `ungrammatically`. In entrambe le modalità, se svuoti l’albero e non fai altro, l’esempio ricompare quando riapri l’editor. Se avvii una chat sull’albero vuoto, l’editor conserva sia l’albero sia la chat.

Usa **Teoria → Lingua di analisi** per specificare manualmente la lingua, poi inserisci una parola. I seguenti capitoli elencano esempi e aree di analisi per ciascuna lingua.

- [Inglese](#英语形态覆盖) · [Francese](#法语形态覆盖) · [Italiano, spagnolo, portoghese](#意大利语西班牙语葡萄牙语形态覆盖)
- [Tedesco, russo, polacco, ungherese, finlandese](#德语俄语波兰语匈牙利语芬兰语形态覆盖) · [Indonesiano e malese](#印尼语和马来语形态覆盖) · [Turco](#土耳其语形态覆盖)
- [cinese, giapponese, coreano, tagalog, swahili, hindi, tamil, persiano, urdu, arabo, ebraico, vietnamita, thailandese](#其他十三种语言的形态覆盖)

Inserisci un’altra parola e premi Invio per cambiare esempio. In `unlockable`, `un- [lock -able]` significa «che non si può chiudere a chiave» e `[un- lock] -able` significa «che si può sbloccare». Usa **Alternativa** per passare da un’analisi all’altra. Le modifiche restano separate. Gli [appunti di morfologia dell’Università della Pennsylvania](https://babel.ling.upenn.edu/courses/Fall_2005/ling001/morphology.html) spiegano i due ordini di affissazione.

| Informazioni disponibili | Esempio di inserimento | Risultato nell’editor |
| --- | --- | --- |
| Forma della parola | `governmental` | Mostra i passaggi `govern` (V) → `government` (N) → `governmental` (Adj). |
| Confini tra morfemi | `govern + ment + al`, `happy + -ness` | Cerca una sequenza di formazione supportata. Se sono noti solo i confini, affianca le parti per consentirti di verificare la gerarchia. |
| Ordine di formazione | `govern → government → governmental` | Crea i livelli intermedi nell’ordine indicato. Puoi usare anche `->`. Verifica i passaggi che hai indicato. |
| Gerarchia nota o modello personalizzato | `[blackboards [blackboard black board] -s]` | Mantiene l’ordine dei rami. |
| Costruzione manuale | Modifica `X` in un albero vuoto | Aggiungi i nodi figli un livello alla volta dal menu del nodo. Se necessario, salva prima la bozza. **Svuota** apre un albero vuoto separato. Prima di uscire dall’editor, puoi scegliere **Annulla** per recuperare l’albero precedente e la sua chat. |

Trascina un nodo per cambiarne il genitore. Usa i pulsanti di spostamento a sinistra o a destra per riordinare i nodi con lo stesso genitore. Fai doppio clic su un nodo per modificarne l’etichetta. L’editor ripristina automaticamente la bozza attuale. Prima di passare a un’altra parola, scegli **Salva** e assegna un nome all’albero per poterlo riaprire dalla cronologia. Per cambiare categorie, tratti o relazioni particolari, chiedilo all’assistente oppure modifica il JSON esportato e importalo di nuovo.

## Morfologia dell’inglese {#英语形态覆盖}

Inserisci `unpredictability`. Dalla radice alla parola completa la sequenza è `predict` (V) → `predictable` (Adj) → `unpredictable` (Adj) → `unpredictability` (N). Puoi modificare ciascun passaggio separatamente. Anche inserendo `un + predict + able + ity` ottieni lo stesso albero.

L’analizzatore locale risale ai temi di base seguendo a ritroso i collegamenti dei dizionari. Costruisce l’albero in base alle categorie, ai cambiamenti grafici e all’ordine degli affissi. Adatta la ricerca in ampiezza di [Crosstem](https://github.com/droidmaximus/crosstem) e usa MorphyNet, Open English WordNet e i dati di addestramento inglesi di SIGMORPHON. [Fonti, licenze e ricostruzione](../../../public/licenses/english-morphology/README.md)

L’editor mostra fino a 6 analisi per parola. Verifica la categoria grammaticale e la gerarchia in base al contesto. Ad esempio, `teachers'` può essere un plurale seguito da una marca di possesso. Da sola, la sequenza `'s` ammette anche altre interpretazioni. Se sono noti solo il lemma o la categoria grammaticale, l’editor mantiene la parola intera, segnala che mancano dati e non presume che sia una radice libera. Le analisi automatiche dipendono dalle basi e dalle regole disponibili.

| Tipo | Analisi e alternative proposte in locale | Informazioni aggiuntive o rappresentazione manuale necessarie |
| --- | --- | --- |
| Parole semplici e radici | Radici libere come `cat` ed [elementi legati](https://faculty.washington.edu/ogihara/L400/morphology1.pdf#page=11) in `cranberry`. | Una parola sconosciuta può restare in un solo nodo. Senza riscontri, l’editor non deduce l’etimologia o il significato di un elemento legato. |
| Derivazione e ortografia | `governmental` e `unhappiness` illustrano [più livelli di derivazione](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/5-8-how-to-draw-morphological-trees/) e [vincoli di categoria grammaticale](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/5-5-derivational-morphology/). La [grafia di superficie](https://pressbooks.pub/essentialsoflinguistics2cl/chapter/5-2-types-of-morphology-affixes-and-beyond/) di `happy` è `happi-`. La voce `impossible` riporta `in- → im-`. | Per parole nuove, affissi personalizzati o forme ambigue, indica categorie grammaticali, segmentazione, forme di superficie e collegamenti aggiuntivi. |
| Composizione e processi misti | In `blackboards` la composizione precede la marca del plurale. `sunflowerseeds` contiene composti annidati e `truckdrivers` combina derivazione, composizione e flessione. | Usa parentesi quadre e collegamenti per composti non registrati, coordinazione, teste insolite o strutture con più rami. |
| Flessione | `walks` può essere un nome plurale o un verbo alla terza persona singolare del presente. Sono incluse alcune forme di tempo, participio, aspetto, comparativo e superlativo. Alcuni [pronomi personali](https://dictionary.cambridge.org/us/grammar/british-grammar/subject-and-object-pronouns) come `him` possono esprimere insieme persona, numero, genere e caso. | Distingui le interpretazioni di `her` e `walked` in base al contesto. Più tratti possono coesistere. L’editor non presume che tutti i nomi inglesi abbiano un genere grammaticale. |
| Conversione e forme a marca zero | `bottle` può essere un nome o un verbo formato per conversione. Per `two sheep` è disponibile un’analisi con [plurale a marca zero](https://cr.middlebury.edu/public/usoltan/intd0112a-s07-html/content/class9_morphology.pdf#page=3). | Controlla la categoria o il numero. Aggiungi a mano un’operazione unaria o un `∅` esplicito. |
| Reduplicazione | La [reduplicazione contrastiva](https://languagelog.ldc.upenn.edu/myl/llog/SaladSalad.pdf) in `salad-salad` e la [reduplicazione a eco](https://lingphil.mit.edu/papers/steriade/steriade1988Sanskrit.pdf#page=6) in `book-shmook` indicano il materiale copiato, la sua estensione e la sua possibile funzione. | Maiuscole, accento e contesto possono influire sull’interpretazione. Segna altri segmenti a mano con `copies`. |
| Inserzione e possibile circonfissazione | L’[inserzione espressiva](https://alic.sites.unlv.edu/chapter-12-3-word-formation-by-derivation/) in `fan-damn-tastic` mostra il punto di inserzione. Le [analisi con un affisso che circonda la base](https://linguisticapragensia.ff.cuni.cz/wp-content/uploads/sites/12/2018/07/Ales_Klegr_53-70.pdf), come per `embolden`, sono dibattute e vengono proposte per la verifica. | Sono incluse solo alcune forme inglesi. Usa `inside` e `around` per altri segmenti e analisi. L’editor non presuppone una regola generale e produttiva di circonfissazione in inglese. |
| Morfologia irregolare e non concatenativa | I [cambiamenti interni e il suppletivismo](https://cr.middlebury.edu/public/usoltan/intd0112a-s07-html/content/class9_morphology.pdf#page=6), come `sing → sang`, `mouse → mice` e `go → went`, sono rappresentati con operazioni e collegamenti tra forme. Per alcuni [verbi irregolari](https://dictionary.cambridge.org/grammar/british-grammar/irregular-verbs) si distinguono anche il passato semplice e il participio passato, come in `wrote / written`. | Aggiungi a mano operazioni e collegamenti per altri cambiamenti interni, elementi discontinui e corrispondenze tra radici e schemi. Queste regole inglesi non generano forme di altre lingue. |
| Accorciamento e fusione lessicale | Per gli [accorciamenti e le parole macedonia](https://msuweb.montclair.edu/~feldmana/esslli13/HanaFeldmanESSLLI2013-Day1.pdf#page=73) come `lab`, `smog` e `brunch` i frammenti di origine sono registrati separatamente. | Aggiungi le parole di origine mancanti. Le parole di origine non diventano automaticamente nodi figli della parola attuale. |

## Morfologia del francese {#法语形态覆盖}

Inserisci `inutilement` in **Albero morfologico** e premi **Invio**. Aggiungi il prefisso `in-` all’aggettivo `utile`, poi il suffisso `-ment` a `inutile` per formare un avverbio. Le etichette dettagliate mostrano la corrispondenza tra la base e la grafia effettiva. L’analisi avviene sul dispositivo e funziona offline quando la cache dell’app è pronta.

| Input | Risultati verificabili |
| --- | --- |
| `impossibilités` | `possible → impossible → impossibilité → impossibilités`. Il prefisso negativo si scrive `im-`. Davanti a `-ité`, `impossible` assume la forma `impossibil-`. |
| `malheureusement` | Confronta le strutture interne `mal- + heureux` e `malheur + -eux`, poi verifica dove si aggiunge `-ment`. |
| `heureuses`, `mangées` | Verifica le marche del femminile e del plurale su aggettivi e participi passati. Una desinenza verbale può esprimere più tratti. |
| `désengage` | Confronta le cinque letture tra indicativo, congiuntivo e imperativo. `1SG` e `3SG` indicano la prima e la terza persona singolare. I tre modi sono indicati rispettivamente da `Ind`, `Sub` e `Imp`. |
| `chevaux`, `sommes` | Risali rispettivamente a `cheval` ed `être`. Un solo nodo di operazione può rappresentare un cambiamento irregolare. |
| `porte-monnaie`, `portefeuille` | L’editor conserva il verbo e il nome, l’eventuale trattino e i collegamenti tra le forme. Vengono analizzati solo i composti per cui esistono riscontri. |

Senza contesto, per una grafia comune all’inglese e al francese hanno la precedenza le letture inglesi note. In **Teoria → Lingua di analisi** scegli prima **Francese** e poi **Inglese**, inserendo ogni volta `internationalisation`. Confronta i verbi intermedi `internationaliser` e `internationalise`.

Il [lessico francese](../../../public/licenses/french-morphology/README.md) deriva da MorphyNet, UniMorph e SIGMORPHON. Possono mancare forme comuni e alcune derivazioni sono rare o discusse. Se sono noti solo i confini, l’albero resta piatto. In mancanza di una divisione affidabile, la parola resta intera. Per precisare l’analisi inserisci `mal- + heureux + -ment`, `possible → impossible → impossibilité` o un albero tra parentesi quadre.

## Morfologia di italiano, spagnolo e portoghese {#意大利语西班牙语葡萄牙语形态覆盖}

Inserisci una parola in **Albero morfologico** e premi **Enter**. Quando l’app ha completato la memorizzazione nella cache durante la prima visita online, puoi usare tutti e tre i dizionari offline. Scegli una lingua in **Teoria → Lingua di analisi** per limitare le analisi a quella lingua. La lingua dell’interfaccia si imposta separatamente.

| Lingua | Esempi da provare | Punti da verificare |
| --- | --- | --- |
| italiano | `inter- + nazione + -ale` | Da `nazione` si forma prima `nazionale`, poi si aggiunge `inter-`. La base compare nella forma `nazion`. |
| italiano | `sono`, `dimmelo` | Confronta il singolare e il plurale della stessa forma in `Io sono` e `Loro sono`. Nel secondo esempio cerca l’imperativo di `dire` e due pronomi clitici. |
| spagnolo | `increíblemente`, `hablábamos` | Osserva la gerarchia in `creíble → increíble → increíblemente` e la desinenza che riunisce prima persona, plurale e imperfetto. |
| spagnolo | `dámelo`, `lápices` | Osserva l’accento grafico che compare quando si uniscono i pronomi al verbo e il cambiamento ortografico quando `lápiz` diventa plurale. |
| portoghese | `corações`, `pães`, `mãos` | Confronta i plurali dei tre nomi che terminano con `-ão`. |
| portoghese | `falamos`, `falámos`, `falarmos` | Confronta le letture al presente e al passato. Usa `para nós falarmos` e `quando nós falarmos` per distinguere l’infinito personale dal congiuntivo futuro. |

La selezione automatica privilegia le letture chiare in inglese e francese. Per `fui` scegli lo spagnolo o il portoghese e confronta `ser` con `ir`. Sia `Yo fui a Madrid` sia `Eu fui ao Brasil` descrivono uno spostamento e usano forme di `ir`. Una parola isolata non sempre consente di identificare la lingua. Le forme irregolari, le varianti regionali, i composti e i clitici sono coperti solo in parte. Se necessario, specifica i passaggi di formazione della parola o modifica i nodi. [Fonti e ricostruzione dei dizionari](../../../public/licenses/romance-morphology/README.md)

## Morfologia di tedesco, russo, polacco, ungherese e finlandese {#德语俄语波兰语匈牙利语芬兰语形态覆盖}

Seleziona una lingua in **Teoria → Lingua di analisi** e inserisci una parola nel campo del testo di partenza. Espandi un nodo per verificare la grafia e i tratti grammaticali della base a quel livello. Se sono disponibili più analisi, scegli quella adatta al contesto in **Alternativa**.

| Lingua | È possibile inserire | Punti di osservazione |
| --- | --- | --- |
| tedesco | `Häusern`, `Arbeitszimmer`, `aufgestanden` | Osserva il cambiamento vocalico e la desinenza del dativo plurale in `Haus → Häuser → Häusern`. Il composto mostra separatamente l’elemento di raccordo `-s-`. Le due parti della marca del participio `ge-…-en` si legano allo stesso verbo. |
| russo | `читательницами`, `книги`, `учусь`, `водопровод` | Segui la derivazione che precede la desinenza dello strumentale plurale. Per `книги` confronta il genitivo singolare e il nominativo plurale. Il suffisso riflessivo `-ся` può apparire come `-сь`. In `водопровод` la vocale di raccordo `-о-` unisce due temi. |
| polacco | `książkami`, `czytającymi`, `napisałbym`, `najpiękniejszy` | Confronta lo strumentale plurale di nomi e participi. Esamina il tema del passato con la marca del condizionale e il prefisso del superlativo aggiunto al comparativo. |
| ungherese | `barátságtalanságban`, `házainkban`, `könyvekkel` | Esamina i livelli di derivazione, le desinenze di caso dopo le marche possessive e l’assimilazione consonantica di `-vel`. |
| finlandese | `taloissammekin`, `kädessäni` | Dall’interno verso l’esterno individua le marche di plurale, caso e possesso e il clitico. Confronta la grafia di `käsi` con `käde-`. |

Le forme isolate `Kinder`, `domami` e `on` compaiono anche in dizionari inglesi o italiani. Il rilevamento automatico conserva quelle letture. Scegli rispettivamente tedesco, polacco e finlandese. Le parole sconosciute, i composti rari e gli omografi possono restare interi o ammettere più divisioni. Specifica i confini con `Haus + -er + -n`, `talo + -i + -ssa + -mme + -kin` o i passaggi di formazione. [Fonti e ricostruzione dei dizionari](../../../public/licenses/paradigm-morphology/README.md)

## Morfologia dell’indonesiano e del malese {#印尼语和马来语形态覆盖}

Scegli indonesiano o malese in **Teoria → Lingua di analisi**. Le due lingue condividono molte forme. Una parola isolata come `membaca` non basta a distinguerle, quindi il rilevamento usa il contesto fornito. La scelta manuale ha la precedenza. Senza riscontri lessicali sufficienti, la parola resta intera.

| Input | Visualizza l'albero morfologico |
| --- | --- |
| `menulis`, `menyapu` | Le basi sono `tulis` e `sapu`. Espandi il nodo e confronta la grafia effettiva di `meN-` con la variazione del suono iniziale della base. Puoi inserire `meN- + sapu` o `meny- + sapu`. |
| `membacakan`, `dibacakan` | Prima crea `bacakan`, poi confronta i prefissi attivi e passivi. Puoi anche inserire `baca → bacakan → membacakan`. |
| `kebaikan`, `pembacaan` | Le due parti del circonfisso si uniscono alla stessa base. Prova `ke- + baik + -an` o `peN- + baca + -an`. |
| `buku-buku`, `lelaki`, `tetamu` | Confronta la reduplicazione totale e quella parziale. Verifica a quale base rimanda la parte copiata. Per l’ultimo esempio seleziona il malese. |
| `buku-bukunya`, `mereka` | Passa da un’analisi all’altra per confrontare gli usi di `-nya` come possessivo e come determinante nella prima parola e le strutture pronominale e verbale della seconda. |
| Indonesiano `bersepeda`, `kesehatan`, malese `berbasikal`, `kesihatan` | Controlla la base e la grafia in ciascuna lingua. L’assenza dal dizionario non esclude l’uso della parola in quella lingua. |

I lessici locali privilegiano la grafia latina standard. Possono mancare forme colloquiali, dialettali o irregolari ed espressioni con spazi. [Fonti, generazione e limiti](../../../public/licenses/malindo-morphology/README.md)

## Morfologia del turco {#土耳其语形态覆盖}

Scegli turco in **Teoria → Lingua di analisi**. Il rilevamento automatico conserva le corrispondenze nelle altre lingue. La scelta manuale è utile per le parole brevi e gli omografi. Scrivi la parola intera e premi **Enter**. Cambia lettura e apri le note morfologiche per confrontare la base con la sua grafia al livello successivo.

| Prova tu | Strutture osservabili |
| --- | --- |
| `işlevlerimizden` | `işlev + ler + imiz + den`. Alla marca del plurale seguono il possessivo di prima persona plurale e la desinenza dell’ablativo. |
| `kitabım`, `kitap + -ım` | La radice resta `kitap`. Davanti a una vocale il tema compare nella forma `kitab`. |
| `evleri` | Confronta l’accusativo plurale con le letture possessive. Inserisci `Onların evleri güzel.` come contesto per orientare la graduatoria. |
| `gidiyorduk`, `geleceğim` | Osserva l’ordine delle marche di aspetto progressivo, passato e persona e la grafia del suffisso del futuro prima della marca di persona. |
| `gelemeyebilirsiniz` | `gel + eme + yebil + ir + siniz`. Confronta i due livelli di modalità, «non poter venire» e «è possibile che non possiate venire». |
| `İstanbul’da`, `Türkiye'nin` | Mantieni maiuscole, minuscole e apostrofo. Per analizzare una forma con apostrofo, il nome proprio deve figurare nel dizionario. |

Puoi integrare l’analisi a mano specificando i confini tra morfemi, i passaggi di formazione della parola o un albero tra parentesi quadre. L’input ordinario viene trattato come una sola parola. Le particelle interrogative scritte separatamente, le frasi intere, le radici non registrate e alcune forme irregolari possono richiedere un intervento manuale. Se non c’è una corrispondenza completa, la parola resta intera.

## Morfologia di altre 13 lingue {#其他十三种语言的形态覆盖}

Seleziona una lingua in **Teoria → Lingua di analisi**, inserisci una parola e premi **Enter**. Le forme brevi possono ricorrere in più lingue. Specifica la lingua, la categoria grammaticale e un contesto contenente la parola, poi confronta fino a sei analisi alla volta.

| Lingua | Puoi provare a inserire | Controlla i punti principali |
| --- | --- | --- |
| tagalog | `lumiliban` | Individua la base `liban`, la copia della sillaba iniziale e la posizione dell’infisso `um`. |
| swahili | `amefua`, `nitakuona`, `vitabu` | Osserva soggetto e aspetto nel primo verbo, futuro e oggetto nel secondo. Il nome ha etichette distinte per classe e numero. |
| cinese | `对接点`, `買賣`, `学生们`, `人人` | Confronta in ordine composizione, coordinazione, plurale e reduplicazione. Alcuni prestiti restano interi. |
| giapponese | `会わない`, `食べさせられました` | Confronta forma di dizionario, alternanze del tema, causativo, passivo, cortesia e tempo. Se il testo contiene solo kanji, scegli giapponese. |
| coreano | `무너졌다`, `읽으셨다` | Osserva forma di dizionario, contrazioni, onorifici, passato e terminazioni di frase. |
| hindi | `किताबों`, `चलती` | Una sola desinenza nominale indica plurale e caso obliquo. Il verbo mostra aspetto abituale e accordo al femminile. Sono previsti anche l’accordo degli aggettivi e alcune forme del futuro. |
| tamil | `மரங்களில்` | Il plurale precede la marca di caso. Il tema e i segni vocalici si ricavano dalla grafia. |
| persiano | `کتاب‌ها`, `نمی‌رفتم`, `کتاب‌هایم` | La grafia originale conserva il carattere di non congiunzione a larghezza zero. Confronta plurale, negazione al passato e possesso. Si distinguono i temi del presente e del passato. |
| urdu | `کتابوں`, `کتابیں` | Confronta obliquo e diretto al plurale e controlla il genere. Scegli urdu se la grafia è ambigua. |
| arabo | `كتب`, `كَتَبَ`, `كُتِبَ`, `كُتُب` | Confronta radici e schemi dell’arabo standard moderno. Le vocali brevi scritte possono escludere alcune letture. |
| ebraico | `אבדה`, `אָבְדָה`, `אֲבֵדָה` | Confronta le letture senza punti vocalici con il verbo e il nome vocalizzati. |
| vietnamita | `máy bay`, `vui vẻ` | Nelle voci registrate si conserva un solo spazio tra le sillabe. La reduplicazione usa dati lessicali e alcuni schemi tonali. |
| thailandese | `โรงเรียน`, `เด็กๆ` | Esamina il composto e l’intera sequenza a cui si riferisce il segno di ripetizione. |

L’analisi locale tratta una sola unità lessicale alla volta. Verifica separatamente gli spazi interni alle parole vietnamite, lo spazio prima del segno di ripetizione thailandese e i caratteri di non congiunzione a larghezza zero del persiano. L’editor non divide in parole una frase incollata. Per effetto di schemi morfologici, contrazioni o mutamenti fonetici, la forma a un dato livello può differire da quella del dizionario. Le note del nodo mostrano le due forme e la loro corrispondenza. Se mancano riscontri, lascia intatta la parola o inserisci i confini tra morfemi, i passaggi di formazione o un albero tra parentesi quadre. [Fonti e licenze dei dizionari](../../../public/licenses/multilingual-morphology/README.md)

## Scegliere una teoria e confrontare le strutture {#选择理论与对比结构}

Scegli prima il tipo di albero sintattico. Le opzioni Costituenti, X-barra e Struttura sintagmatica nuda hanno ciascuna un elenco di preimpostazioni. Per gli altri quattro tipi, il pulsante **Teoria** accanto al titolo prende il nome di **Competenze**.

Seleziona **X-barra** e inserisci `The girl loves sushi.`. Apri **Teoria**, scegli **DP TP CP** ed espandi **Confronta**. Nell’albero di confronto, `The` occupa la posizione D e `girl` si trova nel sintagma nominale NP che funge da complemento di D. Il soggetto si combina con una proiezione la cui testa è T per formare TP. La radice dell’albero è CP.

Le due anteprime si adattano allo spazio disponibile. Sugli schermi stretti l'albero originale compare sopra quello proposto. Usa l'icona di copia accanto a uno dei due testi tra parentesi quadre per copiare l'intera struttura senza applicarla. Se l'albero ha più di 240 nodi, compare solo il testo tra parentesi quadre, che puoi copiare.

Seleziona l'icona **Ripristina predefiniti** accanto a **Preimpostazione** per ripristinare la teoria predefinita per il tipo di albero. Costituenti usa PSG, X-barra usa NP TP (CP), Struttura sintagmatica nuda usa BPS e gli alberi morfologici usano Morpheme-based. La lingua di analisi, le opzioni di visualizzazione e le preimpostazioni salvate restano invariate.

Dopo la verifica, premi **Applica all’albero**. Puoi annullare e ripristinare la modifica. Chiudendo il pannello si perdono le modifiche alla struttura dell’albero non ancora applicate.

Scegli **Personalizza**, regola le impostazioni e inserisci un nome. Premi Invio o seleziona **Salva** per aggiungere la voce a **Le mie preimpostazioni**. Puoi usare lo stesso nome per tipi di albero diversi.

Scegli una voce in **Le mie preimpostazioni** e modifica la teoria, la lingua di analisi o le opzioni di visualizzazione. Per mantenere lo stesso nome, scegli **Aggiorna preimpostazione** in **Avanzate**. Per conservare l'originale, inserisci un altro nome e scegli **Salva con nome** o premi Invio. Se la preimpostazione è stata aggiornata su un altro dispositivo, salva le modifiche separatamente o seleziona di nuovo la voce per caricare le impostazioni più recenti.

Nel menu scegli la matita per cambiare il nome. Premi Invio per salvare o Esc per annullare. Per eliminare la preimpostazione, seleziona il cestino e poi il cestino rosso sulla stessa riga. Seleziona la croce per annullare. Gli alberi a cui hai applicato la preimpostazione restano invariati.

Se attivi la sincronizzazione con GitHub, le preimpostazioni sintattiche e morfologiche si sincronizzano insieme ai dati di apprendimento del profilo. Sono inclusi nomi, lingue di analisi, teorie, opzioni di visualizzazione, cambi di nome ed eliminazioni. Rinominare una preimpostazione offline su un altro dispositivo non può ripristinare una voce eliminata. La cronologia del repository GitHub può conservare copie precedenti. Le scelte di attivazione delle competenze e le istruzioni personalizzate restano sul dispositivo.

### Analisi sintattica {#句法分析}

| Albero | Preimpostazione | Analisi adottata |
| --- | --- | --- |
| Costituenti | NP S | La grammatica a struttura sintagmatica (PSG) ammette ramificazioni multiple e conserva i confini delle proposizioni. |
| Costituenti | NP S (CP) | Introduce CP in base al tipo di proposizione, per esempio nelle subordinate e nelle interrogative. |
| X-barra | NP TP (CP) | Distingue teste, proiezioni intermedie e proiezioni massime. Usa NP per i sintagmi nominali e TP per le proposizioni. |
| X-barra | DP TP (CP) | D è la testa dell’espressione nominale e può essere privo di realizzazione fonetica. |
| X-barra | DP TP CP | Aggiunge CP all’analisi precedente anche nelle proposizioni principali che soddisfano le condizioni. |
| X-barra | GB NP IP CP | La teoria della reggenza e del legamento (GB) usa IP, CP, soggetti interni al VP e tracce. |
| Struttura sintagmatica nuda | BPS | I nodi ottenuti tramite Merge prendono l’etichetta della loro testa. I livelli X′ e le proiezioni unarie sono omessi. |
| Struttura sintagmatica nuda | MP DP vP TP CP | In questa analisi del Programma minimalista (MP) le proiezioni ricevono etichette di categoria. Se necessario, vengono aggiunti vP e copie inferiori. |

In una preimpostazione, `(CP)` indica che l'editor sceglie in base al tipo di proposizione. BPS usa le etichette delle teste. Se modifichi le opzioni sintattiche avanzate, le etichette di categoria seguono le nuove impostazioni.

In **Avanzate** puoi regolare separatamente DP, D nullo, tipo di proposizione, portata di CP, soggetto interno al VP, vP e ramificazione. Imposta la direzione della testa per l'intero albero o per categoria sintagmatica. La direzione influisce sull'analisi dei complementi e sulla posizione delle teste silenti, lasciando invariato l'ordine superficiale delle parole. Le strutture X′ complete e le proiezioni nude hanno una ramificazione binaria. Per lo spostamento del soggetto interno al VP serve una posizione di arrivo in IP o TP. In caso di conflitto, controlla prima le opzioni segnalate nel pannello.

L'editor aggiunge una proiezione solo quando riconosce la struttura corrispondente. Per esempio, `not` in `John did not leave.` può comparire in NegP e il complemento predicativo in `He is happy.` può essere rappresentato con PredP. Anche la presenza di VoiceP, AspP, ModP, AgrP, NumP, DegP e PossP dipende dall'analisi. Verifica il significato, la valenza e il controllo nel contesto. Confronta chi controlla PRO in `John persuaded Mary to leave.` e in `John promised Mary to leave.`.

In **Movimento** scegli tra tracce e copie. La copia inferiore appare tra parentesi angolari con lo stesso indice del costituente superiore. In **Visualizzazione** puoi regolare indici, frecce, copie inferiori, categorie vuote, proiezioni unarie e intermedie, X⁰ e la notazione degli apici. I dati nascosti restano disponibili. Seleziona di nuovo l'opzione per mostrarli. Ogni preimpostazione illustra un'analisi a scopo didattico. Puoi chiedere all'assistente di confrontare altre ipotesi. Le regole locali verificano solo i vincoli calcolabili. Non possono dimostrare la validità di un'intera derivazione, di un'interpretazione semantica o di un sistema di tratti.

### Analisi morfologica {#形态分析}

**Morpheme-based** conserva i livelli successivi di formazione della parola. **Distributed Morphology** distingue le radici per le quali ci sono indizi di categoria dagli elementi che assegnano la categoria. In **Avanzate** puoi scegliere tra sei modelli.

| Modello di analisi | Cosa puoi verificare nella struttura |
| --- | --- |
| Morpheme-based | Radici, basi, affissi e gerarchia, compresi gli ordini di affissazione alternativi per la stessa parola. |
| Lexeme-based | Relazioni di formazione tra lessemi, categorie grammaticali iniziali e finali e forme flesse. |
| Item and Arrangement | Le unità con confini documentati sono disposte in ordine. I cambiamenti interni e la reduplicazione conservano la propria struttura. |
| Item and Process | Un’operazione su una base e il suo risultato, come in `mouse → mice`. |
| Word and Paradigm | La forma completa della parola, il lessema e la relativa casella del paradigma. Per esempio, `went` associa `GO` al passato. Il simbolo `?` indica un tratto non determinato. Per le altre caselle occorrono riscontri specifici. |
| Distributed Morphology | Radici, categorizzatori, teste funzionali e realizzazioni di superficie. L’albero di `teachers` può mostrare √TEACH, v, n e Num. L’inserzione del vocabolario e la scelta degli allomorfi richiedono dati della lingua. |

Scegli prima **Lingua di analisi** e inserisci i passaggi che conosci della formazione della parola. Prova con il turco `ev → evler → evlerim`, l'indonesiano `buku → buku-buku`, il tagalog `sulat → sumulat` o l'arabo `k-t-b → kataba`. In base alle forme indicate, l'editor registra affissazione, copia, inserzione o intreccio degli elementi. Questi passaggi forniscono indizi per l'analisi. Se inserisci una sola parola senza segmentarla e premi Invio, l'analisi avviene sul dispositivo per tutte le 26 lingue del menu. Se il caricamento del dizionario non riesce, la parola non viene inviata all'IA.

## Usare l’assistente IA nell’editor di alberi {#在树内使用-ai-助手}

Apri l’assistente IA dall’icona a forma di fumetto in fondo alla barra degli strumenti, in alto a destra nell’area di disegno. L’icona scompare mentre è aperto il pannello laterale. Chiudilo con **×** o Esc per farla riapparire. Sul computer trascina il bordo del pannello per regolarne la larghezza. La chat e il testo non inviato si conservano quando entri o esci dalla modalità a schermo intero. A schermo intero premi Esc una volta per chiudere l’assistente e una seconda volta per uscire dalla modalità.

Seleziona la matita **Nuova chat** per iniziare senza contesto precedente e conservare la vecchia chat. L’orologio apre **Cronologia chat**, da cui puoi riprendere una conversazione di questo albero. **Impostazioni dell’assistente → Svuota conversazione** elimina solo la chat corrente. Aprire la cronologia o cambiare chat lascia l’albero invariato e non invia richieste al modello.

L’editor di alberi, Scrittura e il compagno di Oggi condividono il modello e l’intensità di ragionamento impostati per Scrittura nel profilo attivo. Se a Scrittura non è assegnato alcun modello, si usa quello predefinito globale. Scegli la fonte del modello in [Impostazioni → Assistente IA](https://lingfern.com/settings/assistant).

- **API** Salva la chiave. Aggiungi un modello dall’elenco oppure inserisci il suo ID e conferma. Assegna poi il modello alla scrittura.
- **Server MCP → Agente esterno** Scegli **Copia il prompt di configurazione**. Entro 5 minuti invia le [istruzioni](../../../docs/lingfern-agent.en.md) in privato a un agente che possa effettuare richieste HTTP lato server e restare in ascolto di nuove attività. Lascia aperta la sessione. Dopo l’abbinamento Lingfern seleziona automaticamente l’agente e un modello disponibile. Prima di inviare una richiesta, controlla il codice di connessione nella scheda originale. L’abbinamento dal sito non richiede installazioni locali. I client che supportano solo MCP nativo possono usare una [connessione autorizzata separatamente](../../../docs/mcp-clients.md#use-a-native-mcp-connector). Con OAuth l’agente non riceve un codice di abbinamento. Prima di inviare una richiesta, verifica il client autorizzato e il modello in Lingfern.

Entrambe le fonti usano lo stesso selettore di modello. Se puoi regolare l’intensità di ragionamento, compare un cursore. Se il modello supporta la **Modalità veloce**, compare un pulsante a forma di fulmine. Questa modalità è disattivata per impostazione predefinita e può aumentare il consumo o i costi. Per consultare fonti esterne, apri **Server MCP** nel menu dell’assistente. Esegui gli strumenti manualmente o rendili disponibili per la prossima richiesta. Controlla ogni volta gli argomenti e i risultati. I risultati servono da riferimento e non possono modificare direttamente i nodi né cambiare il quadro di analisi.

- Descrivi il compito con parole tue. Chiedi «Perché è un NP?» per ottenere una spiegazione o «Cosa cambierebbe con un’analisi in DP?» per un confronto. Per modificare l’albero, chiedi «Questa volta usa un’analisi in DP» o «Controlla e correggi gli errori». Per un albero indipendente, invia la frase o la forma della parola con le tue istruzioni. Verifica il risultato perché il modello può fraintendere una richiesta implicita.
- In `[S [NP Birds] [VP sing]]` puoi indicare la funzione di soggetto cambiando `NP` in `NP-SBJ`. Per passare all’analisi DP devi modificare anche la struttura delle proiezioni. Se ti limiti a rinominare `NP` in `DP`, la verifica blocca la modifica e conserva l’albero originale.
- Per impostazione predefinita può elaborare alberi interi. Dopo aver selezionato un nodo, l'area di input limita la portata delle operazioni attraverso **Sottoalbero selezionato**. Le proiezioni locali permettono di modificare separatamente un costituente sintattico. Espandendo **Modifiche applicate** o **Modifiche** nella risposta è possibile visualizzare le variazioni dei nodi. Puoi annullare la modifica direttamente dalla risposta corrispondente se è ancora l’ultima modifica effettuata. L'editor fornisce inoltre **Annulla** e **Ripristina**.
- Un’istruzione occasionale vale solo per l’analisi di quel turno. Puoi chiedere «Usa X-bar per tutta questa chat» o «D’ora in poi usa IP per questo albero». La preferenza della chat vale sulla pagina attuale. L’impostazione dell’albero resta associata alla sua bozza.
- **Verifica con IA** presenta solo osservazioni e suggerimenti. Seleziona un nodo per individuarlo. Accetta i suggerimenti singolarmente o combina quelli compatibili. Se compare un elenco di alternative, puoi dire «la seconda» o «nessuna». Applicando un’altra analisi mantieni l’albero originale e le altre alternative valide. Seleziona **Correggi con IA** e invia la richiesta per correggere gli errori evidenti. Un passaggio non valido interrompe l’intero gruppo di modifiche.
- In tutte le lingue l’assistente controlla, corregge e modifica l’albero secondo il tipo di albero e la teoria applicati nell’area di lavoro. Le impostazioni di analisi in sospeso valgono solo per un nuovo albero. Se un sottoalbero ha una teoria propria, la mantiene al suo interno. Il controllo comprende anche la struttura interna dei sintagmi racchiusi in un triangolo.
- Per esempio, un albero GB mantiene IP anche se in un’altra analisi si usa TP. Quando cambi la categoria della testa in un albero X′, devi aggiornare anche la proiezione intermedia e il sintagma corrispondenti. Se una modifica proposta è in conflitto con le impostazioni correnti, la revisione conserva la spiegazione e disattiva la modifica. Valuta separatamente le proposte che entrano in conflitto se combinate.
- Le competenze di sintassi e morfologia consentono di analizzare, verificare, modificare e spiegare le strutture ed esaminarne le ambiguità. La sintassi offre anche test di costituenza e la morfologia l’analisi della formazione delle parole. In **Teoria → Competenze** puoi attivare o disattivare le attività e aggiungere istruzioni. Per questa richiesta usa `/` per scegliere una competenza, `@` per un pacchetto o **＋** per vedere entrambi. I nomi e le istruzioni delle competenze integrate sono in inglese. Puoi cercare nella lingua dell’interfaccia. Le estensioni importate in Scrittura sono separate dalle istruzioni dell’editor di alberi.
- Se hai un albero o il testo originale, digita /Ambiguità (nell’interfaccia in cinese semplificato, `/歧义分析`). Scegli **Structural Ambiguity** per la sintassi o **Morphological Ambiguity** per la morfologia. La sola selezione non invia richieste. Premi quindi Invio per inviare la richiesta. L’assistente spiega le interpretazioni nella lingua dell’interfaccia e lascia intatto l’albero. Invia la sola competenza di modifica per correggere gli errori evidenti. Se hai solo il testo, usa la competenza di analisi per costruire l’albero. Puoi aggiungere istruzioni per precisare la domanda o scegliere la lingua di risposta.
- **Impostazioni dell’assistente → Verifica dopo la generazione** è disattivata per impostazione predefinita e vale solo per la pagina aperta. Quando invii manualmente una parola, una frase o un sintagma e la generazione riesce, parte una sola verifica in lettura. La digitazione, il trascinamento, il cambio di modalità e l’importazione non la avviano. Sia la verifica automatica sia quella manuale conservano l’albero originale. Le osservazioni appaiono nella chat. Il pulsante per applicare una modifica compare solo se la proposta supera i controlli.
- Quando invii una richiesta nella chat, il fornitore API o l’agente esterno scelto riceve il testo originale, l’albero attuale, la selezione, le impostazioni di analisi, le istruzioni, le scelte in sospeso e i messaggi recenti. La selezione limita l’area modificabile. L’analisi può riguardare l’intero albero. Per gli alberi grandi hanno la precedenza il nodo selezionato, i suoi antenati e i nodi vicini. Se necessario, l’assistente può richiedere una sola volta altro contesto locale. La richiesta esclude la bozza precedente a una conversione. Non inserire credenziali nel testo, nell’albero o nelle istruzioni personalizzate.
- L’assistente controlla i collegamenti dell’albero, la forma o l’ordine delle parole, i riferimenti, i vincoli obbligatori della teoria selezionata e lo stato della bozza al momento della richiesta. Dati non validi e conflitti certi bloccano le modifiche. Contesto, analisi alternative e differenze di notazione restano da valutare. Richieste interrotte o non riuscite, risposte obsolete e azioni fuori dall’ambito consentito non sovrascrivono il tuo lavoro. In caso di argomenti dello strumento non validi, l’assistente può richiedere una sola correzione automatica. Una verifica in sola lettura può ricorrere a una risposta testuale dello stesso modello. Se cade la connessione o scade il tempo, controlla il tuo lavoro prima di scegliere **Riprova**.

## Salvare, trasferire ed esportare {#保存迁移和导出}

- Ogni profilo locale conserva separatamente per ciascun albero la bozza, il nodo selezionato, le chat e la cronologia delle modifiche. Dopo aver ricaricato la pagina puoi annullare fino a 10 azioni e ripristinarne 10, in base allo spazio disponibile. Se ricarichi la pagina o riapri l’editor, non puoi più annullare lo svuotamento. Le bozze senza nome e le relative chat restano sul dispositivo. I backup del profilo escludono le chat.
- Se un’altra finestra modifica la bozza, il salvataggio automatico si interrompe. Prima di ricaricare, esporta l’albero come JSON e copia il testo che non hai ancora trasformato in un albero. Confermando il ricaricamento apri l’ultima bozza salvata sul dispositivo.
- Scegli **Salva** e assegna un nome diverso a ogni analisi per riaprirla dalla cronologia della biblioteca. La cronologia mostra le 100 voci distinte più recenti tra dizionario, uso dell’inglese, tabella IPA e alberi. I nomi `Lesson` e `Lesson.pdf` corrispondono a due voci distinte.
- Nella **Cronologia ricerche** della biblioteca, seleziona il nome per aprire l’albero predefinito. Se gli alberi sono diversi, espandi **Alberi salvati con questo nome su altri dispositivi** e scegli la copia in base a data e ora per scaricare il file JSON. Per ogni dispositivo può comparire solo l’ultima copia verificabile e non eliminata, anche se si tratta di una vecchia bozza. Eliminando la voce si rimuovono anche le copie già sincronizzate con quel nome. Scarica prima quelle che vuoi conservare.
- Lo ZIP del profilo include le istantanee con nome. Se attivi la sincronizzazione, queste vengono trasferite insieme alla cronologia delle ricerche. Ogni pacchetto di sincronizzazione può occupare fino a 250 KiB, metadati inclusi. Se un pacchetto con un solo albero supera il limite, l’istantanea resta su questo dispositivo. Esporta gli alberi importanti anche in JSON.
- Le conversazioni salvate che soddisfano i requisiti si sincronizzano con i dati di apprendimento. Sull’altro dispositivo apri la stessa istantanea e scegli la conversazione in **Cronologia chat**. Si conservano solo il testo e i riepiloghi delle modifiche. Le operazioni di modifica originali non si possono rieseguire. Se un albero precedente non ha campi di analisi, l’editor rileva automaticamente la lingua dal testo dei nodi terminali e conserva la struttura e i nodi originali.
- **Copia testo** copia solamente il testo dell'albero. Gli alberi di dipendenza usano testo riga per riga, gli altri alberi usano parentesi quadre etichettate. La numerazione automatica dei nodi con lo stesso nome serve solo per la visualizzazione e non compare nel testo. Quando vengono mostrate le frecce di movimento, gli indici condivisi necessari per il movimento di un sintagma vengono conservati, anche se sono nascosti sul canvas. Incolla un solo albero senza righe di commento. Usa JSON per conservare la struttura dell’albero, la teoria e le impostazioni di visualizzazione.
- I nomi di file predefiniti troppo lunghi vengono abbreviati e completati con un breve codice. Puoi cambiare il nome prima di salvare senza modificare l’albero.
- In **Esporta**, fai clic sull’estensione accanto al nome del file e scegli **LaTeX**.
- **Inserire l’albero in un articolo** — Scegli **Copia preambolo** e incolla il contenuto prima di `\begin{document}`. Poi scegli **Copia codice dell’albero** e incolla il codice dove vuoi che appaia l’albero.
- **Compilare solo l’albero** — Scegli **Copia documento intero** e incolla il contenuto in un file `.tex` vuoto oppure scegli **Scarica** per salvare lo stesso codice sorgente. Compila il file con XeLaTeX.
- Con un’installazione completa di TeX Live puoi compilare alberi in tutte le 26 lingue di analisi. Consigliamo XeLaTeX o LuaLaTeX. Per pdfLaTeX il browser include nel preambolo alcuni glifi e il testo per la ricerca. Dopo aver modificato le etichette, scarica di nuovo il file o ricopia entrambe le parti. Se il browser blocca la lettura del canvas, usa XeLaTeX o LuaLaTeX.

  | Ambiente copiato | Preambolo del documento |
  | --- | --- |
  | `\begin{forest}` | `\usepackage{forest}` `\useforestlibrary*{linguistics}` |
  | `\begin{dependency}` | `\usepackage{tikz-dependency}` |
  | `\begin{tikzpicture}` | `\usepackage{tikz}` |

- LaTeX conserva le impostazioni di visualizzazione correnti e le annotazioni morfologiche espanse. Gli apici e i pedici nei nodi sono trattati come marcatori di formattazione. Per i caratteri speciali nel resto del testo si usano sequenze di escape. Se sono visibili frecce di movimento, archi di dipendenza su più livelli o più etichette di relazione sui rami, l’esportazione usa le coordinate TikZ per conservare i livelli e la direzione dei collegamenti. TikZ viene usato anche per personalizzare colori, caratteri, dimensioni dei caratteri, allineamento, spaziatura tra livelli, triangoli o collegamenti con le foglie. Gli alberi molto profondi o larghi vengono ridimensionati automaticamente.
- Per riprendere le modifiche in seguito, esporta l’albero in **JSON**. Incolla il contenuto del file nel campo originale e premi Invio per riaprirlo. Il JSON conserva gli ID dei nodi, la gerarchia, le categorie grammaticali, le annotazioni, le relazioni, le convenzioni di analisi, la teoria e le impostazioni di visualizzazione. Dopo una conversione il file può contenere anche la bozza originale. Controllala prima di condividere il file. Il file non include conversazioni né chiavi. La notazione tra parentesi quadre rappresenta solo le etichette e la gerarchia. Per visualizzare l’albero puoi usare SVG, PNG, WebP, JPEG o PDF. Per gli alberi grandi è consigliato SVG.
- Ogni albero può avere fino a 5.000 nodi e 1.000 livelli, con un massimo di 200 caratteri per etichetta. Se il testo o le note superano la capacità del contesto dell’assistente o della bozza locale, esporta prima il JSON. Il limite di importazione è di 4.000.000 di unità di codice UTF-16, inclusi spazi e interruzioni di riga. Se il file supera il limite, conserva l’originale e accorcia le note lunghe in una copia prima di importarla.

## Riferimenti teorici {#理论参考}

Il [capitolo su X′ di Essentials of Linguistics](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/x-bar-theory-introduction/) spiega testa e proiezione e il [capitolo sui test di costituenza](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/identifying-phrases-constituency-tests/) mostra come verificare i confini dei costituenti. Per l’analisi DP si veda lo [studio di Abney sul sintagma nominale](https://dspace.mit.edu/bitstream/handle/1721.1/14638/18147826-MIT.pdf#page=3). Gli [appunti di sintassi del MIT](https://ocw.mit.edu/courses/24-902-language-and-its-structure-ii-syntax-fall-2003/pages/lecture-notes/) trattano movimento, selezione, sollevamento e controllo. Le [dispense su Minimalist Inquiries](https://ocw.mit.edu/courses/24-952-advanced-syntax-spring-2007/9f8a608c5dbdebc17fad85a6031e7429_minimalist_hdt.pdf) illustrano un’analisi di Merge e Agree.

Per distinguere i modelli morfologici, consulta [i modelli di descrizione grammaticale di Hockett](https://babel.ucsc.edu/~hank/Hockett.pdf#page=1) e [la discussione teorica in Introducing Morphology](https://www.cambridge.org/highereducation/books/introducing-morphology/301B4B3CEB4045756E2112603B719426/theoretical-challenges/D15CDE4D340350614F619B5B31D588A2). Sulla morfologia distribuita, vedi [il lavoro di Embick e Noyer sull’interfaccia tra sintassi e morfologia](https://academic.oup.com/edited-volume/28175/chapter-abstract/213049359) e [gli appunti di Marantz sull’inserimento del vocabolario e sul blocco](https://web.mit.edu/marantz/Public/StonyBrook/MarantzBlckngHO.pdf).
