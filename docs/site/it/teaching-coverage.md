---
title: "Obiettivi e criteri di valutazione per lettura e ascolto"
description: "Collega ogni unità alle competenze previste, ai materiali ammessi e ai criteri di punteggio. Verifica quali conclusioni consentono i dati sulla copertura."
---

Esegui `node scripts/teaching-coverage.mjs` per elencare per livello i 36 gruppi di obiettivi di lettura e ascolto. Nei [riscontri per ogni cella](../../../docs/teaching-coverage-matrix.json), cerca il numero dell’unità seguito da `-R` o `-L` per verificare la fonte, le condizioni di valutazione e l’applicazione a un’altra opera. Materiali e quantità dipendono dai dati registrati.

Materiale in inglese mantenuto iniziale. A1–A2 indica la guida seguire il linguaggio dell'interfaccia quando è presente una traduzione, B1–C2 indica l'uso dell'inglese. I pulsanti di navigazione e operazione seguono il linguaggio dell'interfaccia; gli esercizi salvati sono visualizzati secondo questa regola.

La spiegazione di base dovrebbe essere comprensibile ai learner anche senza dipendere dalla lingua materna. Le attività avanzate devono distinguere tra limiti, appartenenza, posizione e disaccordi non risolti. Quando esistono diverse interpretazioni plausibili, è necessario stabilire chiaramente i criteri di valutazione o consentire una risposta aperta.

## Dalle unità didattiche agli esercizi {#从单元到练习}

Imposta la lettura e l'ascolto in [Oggi](https://lingfern.com/today). Temi e tipi di domanda possono essere selezionati in più. Quando si sceglie manualmente il materiale, se viene selezionato solo un singolo pezzo, segui l'indicazione e scegline un altro proveniente da un'opera diversa, oppure torna alla selezione automatica. Due passaggi estratti da stessi testi non possono essere utilizzati come prova di origine diversa.

Nel verificare i compiti, confrontare gli obiettivi del modulo e i criteri di valutazione, poi distinguere tra [Esercizi e test](../../../docs/README.zh-CN.md#readme-practice). Gli esercizi forniscono suggerimenti; dopo la consegna è possibile richiedere un'analisi AI. Durante i test non sono disponibili suggerimenti né supporto AI. Il numero di compiti coperti riflette le combinazioni di attività e materiali verificati, e non può essere usato per dedurre il livello o l'efficacia apprendimento del learner.

## Materiali e limiti delle evidenze {#材料与证据边界}

Il corso è destinato a utenti di età 16 anni e oltre, gratuito e accessibile anche con donazioni, senza che queste influisca sull'uso. Gli utenti possono scegliere livelli di difficoltà in base all'obiettivo. I record delle attività non subiscono decadimento, non esistono obblighi di presenza continua, classifiche o meccanismi di svelamento di livelli. La conservazione delle risposte, la possibilità di riprovare offline e l'abilità di uscire dal programma hanno priorità rispetto agli effetti visivi o ai decori.

Pool di origine limitato e sovrapposizione tra obiettivi. Fragmenti, competenze e finestre diversi possono provenire dallo stesso originale. Quando si verifica l'applicazione in un nuovo contesto, il riferimento all'originale e i record di interazione tra obiettivi sono i criteri principali. In caso di mancanza di materiale, la generazione viene interrotta e il pool di origini viene congelato insieme a limiti sui diritti. Il software descrive separatamente l'ambito di controllo per la riproduzione, la decodifica completa e la coerenza del riconoscimento del linguaggio.

## Criteri di inclusione dei materiali lunghi {#长材料准入边界}

La tabella seguente può essere utilizzata come riferimento per la scelta dei materiali. La lunghezza non permette di determinare da sola il livello di difficoltà e non viene considerata nel punteggio. I testi brevi possono essere utilizzati per esercitarsi su obiettivi avanzati, mentre la capacità di comprendere testi di diversa natura richiede evidenze a sostegno.

| Obiettivo | Parole da leggere | Secondi di ascolto |
| --- | --- | --- |
| A1 | 10–80 | 5–35 |
| A2 | 50–180 | 20–75 |
| B1 | 150–400 | 45–150 |
| B2 | 300–750 | 90–240 |
| C1 | 500–1,200 | 120–360 |
| C2 | 700–1,800 oppure più articoli | 180–480 oppure in più parti |

[Elenco di accesso per l'ascolto lungo](../../../content/corpus/long-listening-admission.json) registra le condizioni di applicazione per i frammenti. I diversi tagli dello stesso materiale originale vengono considerati come un'unica fonte. I frammenti pubblicati devono conservare il nome dell'autore, le note di modifica, i termini di condivisione condivisi in modo identico e le restrizioni geografiche.

[Test di accesso all'ascolto lungo](../../../tests/spokenLongAdmission.test.ts) include la corrispondenza con il testo originale, l'audio e frammenti. L'accesso al testo lungo non sostituisce le prove specifiche per ciascun tipo di domanda.

## Verifica locale {#本地核验}

Installa le dipendenze secondo le istruzioni di [sviluppo](../../../docs/development.md), eseguendo il comando nella cartella radice del progetto. Verifica l'origine dei materiali e dei pacchetti di risorse presenti nel repository, e registra i valori di hash dei generatori di input. Lo script creerà `private/corpus`, mantenendo i report esistenti. In caso di esecuzione ripetuta, verrà utilizzato un nuovo nome di file; il nome può contenere solo lettere minuscole, numeri e trattini.

| Ambito di verifica | Comandi |
| --- | --- |
| Estrazione campionaria per livello e competenza, verifica della lunghezza dei materiali, durata, tipologia delle domande e criteri di valutazione | `node scripts/check-starting-points.mjs` |
| Verifica se, dopo l'installazione di tutti i pacchetti, è possibile utilizzare un altro dispositivo originale per eseguire esercizi mirati allo stesso obiettivo | `node scripts/check-starting-points.mjs --installed --output=private/corpus/starting-point-installed.json` |
| Elenco delle aree coperture, basato sulle condizioni di registrazione degli studi | `node scripts/check-starting-points.mjs --coverage --coverage-output=private/corpus/teaching-sample.json` |

Il rapporto di campionamento è predefinito come `private/corpus/starting-point-verification.json`, può essere salvato come `--output=private/corpus/starting-point-<name>.json`. L'elaborazione delle statistiche viene eseguita in modo indipendente e richiede l'uso di `--coverage-output` per specificare il nuovo file.

In assenza di tema, interessi o obiettivi di ripasso, B1–C2 cerca due opere inedite per l'ascolto, utilizzando pacchetti di registrazione locali. La lettura è raggruppata per temi corrispondenti al hash della fonte; i materiali non etichettati vengono raggruppati secondo la serie di origine. Per l'ascolto, vengono cercati temi all'interno dei directory basati sul hash dell'installazione; i pacchetti esterni ai directory partecipano al campionamento. Anche in caso di scarsa disponibilità di materiali, è possibile utilizzare frammenti non ancora esplorati di opere già conosciute.

Durante l'estrazione del primo materiale, le categorie "viaggio", "vita quotidiana", "linguaggio", "alimentazione", "ambiente" e "attività fisica" ricevono ciascuna un'opportunità aggiuntiva quando sono mescolate con altre categorie. Quando il numero di esempi di altre categorie raggiunge il doppio del numero di categorie disponibili tra le sei menzionate, ognuna di queste riceve un'ulteriore opportunità. Il secondo materiale è selezionato da opere originali che supportano lo stesso obiettivo di esercitazione, senza applicare un peso tematico. Scarica automaticamente solo quando il materiale locale è insufficiente, e quando non ci sono preferenze di interesse, tutte le tematiche compatibili hanno la stessa probabilità. I etichette di origine vengono utilizzate esclusivamente per il campionamento e non possono essere utilizzate per determinare il tema effettivo di ogni testo selezionato.

Nel caso in cui manchino opere originali adatte per esercizi di ascolto automatico o di lettura tematizzato, alcuni tipi di domande possono essere ritrasmessi in forme a completamento a coppie. Per i testi brevi, i tipi di domanda a tabella e a match vengono mantenuti integralmente, entro i limiti previsti per il materiale e per i punti di risposta di ogni esercizio. Dopo l'installazione dei materiali supplementari, i test recuperati possono essere conteggiati come parte di applicazioni interconnesse soltanto se sono state verificate l'origine delle due opere, il tipo di domanda, l'attribuzione del suono e il risultato generato per il tipo specifico di domanda. Non passa automaticamente a un campo di risposta quando viene specificato il tipo di domanda.

## Limiti delle conclusioni {#证据与结论限制}

Conteggio, localizzazione dei candidati e caching dell'allineamento ASR non possono sostituire il testo originale o la trascrizione precisa, la qualità tecnica, la valutazione didattica e l'analisi del recupero offline.

L'indicazione delle prove per compiti regolamentari è supportata soltanto per le performance degli obiettivi didattici in condizioni di condizione tabellare. L'indicazione delle capacità CEFR, i punteggi degli esami, θ, l'errore standard e l'efficacia di apprendimento richiedono prove indipendenti. L'inferenza delle capacità richiede inoltre calibrazioni del banco di domande, dati di risposta rappresentativi, confronti algoritmici e prove di validità esplorativa. Si veda la [descrizione dei livelli](https://www.coe.int/en/web/common-european-framework-reference-languages/level-descriptions) del Comitato Europeo, [le descrizioni dettagliate](https://www.coe.int/en/web/common-european-framework-reference-languages/cefr-descriptors) e [le prove relative alle prove d’esame](https://www.coe.int/en/web/common-european-framework-reference-languages/relating-examinations-to-the-cefr). Gli ambiti e le condizioni per la valutazione del prodotto sono descritti nella [linea guida per la valutazione del prodotto](../../../docs/release-runbook.md#acceptance-boundaries).
