---
title: "Obiettivi e criteri di valutazione per lettura e ascolto"
description: "Collega ogni unità alle competenze previste, ai materiali ammessi e ai criteri di punteggio. Verifica quali conclusioni consentono i dati sulla copertura."
---

Esegui `node scripts/teaching-coverage.mjs` per elencare per livello i 36 gruppi di obiettivi di lettura e ascolto. Nei [riscontri per ogni cella](../../../docs/teaching-coverage-matrix.json), cerca il numero dell’unità seguito da `-R` o `-L` per verificare la fonte, le condizioni di valutazione e l’applicazione a un’altra opera. Materiali e quantità dipendono dai dati registrati.

I materiali restano in inglese. Ai livelli A1–A2, le istruzioni seguono la lingua dell’interfaccia se è disponibile una traduzione. Ai livelli B1–C2 sono in inglese. I pulsanti di navigazione e di azione seguono la lingua dell’interfaccia. Queste regole valgono anche per gli esercizi salvati.

La spiegazione di base dovrebbe essere comprensibile agli studenti anche senza dipendere dalla lingua materna. Le attività avanzate devono distinguere tra limiti delle affermazioni, attribuzione delle fonti, posizione e disaccordi non risolti. Quando esistono diverse interpretazioni plausibili, è necessario stabilire chiaramente i criteri di valutazione o consentire una risposta aperta.

## Dalle unità didattiche agli esercizi {#从单元到练习}

In [Oggi](https://lingfern.com/today), configura separatamente lettura e ascolto. Puoi scegliere più temi e tipi di domanda. Se selezioni manualmente un solo brano, segui l’indicazione per aggiungerne uno tratto da un’opera diversa oppure torna alla selezione automatica. Due brani della stessa opera non dimostrano l’applicazione a un’altra opera.

Quando verifichi le domande, confrontale prima con gli obiettivi e i criteri di valutazione dell’unità. Poi distingui tra [pratica e test](../../../docs/README.zh-CN.md#readme-practice). Nella pratica puoi usare gli indizi e, dopo l’invio, chiedere la correzione con IA. Durante i test non sono disponibili né indizi né assistenza dell’IA. I dati sulla copertura indicano le combinazioni di attività e materiali verificate. Non permettono di dedurre il livello dello studente o quanto abbia imparato.

## Materiali e limiti delle evidenze {#材料与证据边界}

Il corso è gratuito e si rivolge a chi ha almeno 16 anni. Le donazioni non influiscono sull’accesso. Ciascuno può scegliere la difficoltà in base ai propri obiettivi. Il peso delle attività registrate non diminuisce nel tempo. Non ci sono serie obbligatorie di giorni consecutivi, classifiche o livelli da sbloccare. Conservare le risposte, riprovare offline e uscire dall’attività ha la precedenza su animazioni e decorazioni.

Le fonti sono limitate e si sovrappongono tra obiettivi. Brani, abilità e finestre diversi possono riferirsi alla stessa opera. Per verificare l’applicazione in un nuovo contesto, usa l’identificatore dell’opera e la cronologia dei contatti con l’opera per tutti gli obiettivi. Se mancano i materiali, interrompi la generazione e mantieni i blocchi sulle fonti e i vincoli sui diritti. La riproduzione tramite software, la decodifica completa e la concordanza con il riconoscimento automatico del parlato (ASR) sono controlli distinti.

## Criteri di inclusione dei materiali lunghi {#长材料准入边界}

La tabella serve da guida per la scelta dei materiali. La lunghezza da sola non determina la difficoltà e non incide sul punteggio. Anche con testi brevi si possono esercitare competenze avanzate. La capacità di collegare le informazioni di più testi richiede riscontri specifici.

| Obiettivo | Parole da leggere | Secondi di ascolto |
| --- | --- | --- |
| A1 | 10–80 | 5–35 |
| A2 | 50–180 | 20–75 |
| B1 | 150–400 | 45–150 |
| B2 | 300–750 | 90–240 |
| C1 | 500–1200 | 120–360 |
| C2 | 700–1800 oppure più testi | 180–480 oppure in più parti |

L’[elenco di ammissione delle registrazioni lunghe](../../../content/corpus/long-listening-admission.json) riporta le condizioni per ogni estratto. Più tagli della stessa opera contano come una sola fonte. Gli estratti pubblicati devono conservare le attribuzioni, le indicazioni delle modifiche, le clausole applicabili di condivisione alle stesse condizioni e le restrizioni territoriali.

I [test di ammissione delle registrazioni lunghe](../../../tests/spokenLongAdmission.test.ts) verificano la corrispondenza fra opera, registrazione ed estratto. L’ammissione di un testo lungo non basta a convalidare un determinato tipo di domanda.

## Verifica locale {#本地核验}

Installa le dipendenze secondo le [istruzioni di sviluppo](../../../docs/development.md) ed esegui i comandi dalla radice del progetto. La verifica usa i materiali e i pacchetti del repository. Il rapporto registra gli hash delle fonti e degli input del generatore. Lo script crea la cartella `private/corpus` e conserva i rapporti esistenti. A ogni nuova esecuzione scegli un nome di file diverso usando lettere inglesi minuscole, cifre e trattini.

| Ambito di verifica | Comandi |
| --- | --- |
| Estrazione campionaria per livello e competenza, verifica della lunghezza dei materiali, durata, tipologia delle domande e criteri di valutazione | `node scripts/check-starting-points.mjs` |
| Verificare anche se, dopo l’installazione di tutti i pacchetti, si può esercitare lo stesso obiettivo su un’altra opera | `node scripts/check-starting-points.mjs --installed --output=private/corpus/starting-point-installed.json` |
| Calcolo della copertura in base a diverse cronologie di apprendimento | `node scripts/check-starting-points.mjs --coverage --coverage-output=private/corpus/teaching-sample.json` |

Il rapporto di campionamento viene salvato per impostazione predefinita in `private/corpus/starting-point-verification.json`. Con `--output=private/corpus/starting-point-<name>.json` puoi specificare un altro nome. Esegui separatamente il calcolo della copertura e indica un nuovo file con `--coverage-output`.

Nel rapporto sulla copertura, `rows` riassume i risultati in condizioni ordinarie e `verifiedPairs` elenca solo le coppie di esercizi generate da due opere diverse per lo stesso obiettivo e di cui è stata verificata la valutazione.

In assenza di un tema, di interessi o di un obiettivo di ripasso, gli esercizi di lettura B1–C2 e quelli di ascolto con pacchetti di registrazioni locali privilegiano due opere che lo studente non ha ancora incontrato. Per la lettura, i brani si raggruppano per tema associato all’hash della fonte oppure, in mancanza di etichette, per serie di provenienza. Per l’ascolto, l’hash del pacchetto installato identifica il tema nel catalogo. I pacchetti fuori catalogo partecipano separatamente all’estrazione. Se il materiale scarseggia, si possono usare brani non ancora svolti di opere già note.

Al primo sorteggio, se sono presenti anche altre categorie, ciascuno dei temi disponibili tra viaggi, vita quotidiana, lingue, alimentazione, ambiente e sport ha una possibilità in più. Se il numero delle altre categorie è almeno il doppio di quello dei temi disponibili fra questi sei, ciascuno di questi ultimi riceve un’ulteriore possibilità. Il secondo brano proviene da un’altra opera adatta allo stesso obiettivo, senza ponderazione per tema. Il download automatico si attiva solo se il materiale locale è insufficiente. Per il download, senza preferenze di interesse, ciascun tema idoneo ha la stessa probabilità. Le etichette delle fonti servono al campionamento e non determinano il tema effettivo di ogni brano.

Se manca una seconda opera adatta, negli esercizi automatici di ascolto o di lettura per tema alcuni tipi di domanda possono essere sostituiti da una coppia di esercizi di completamento. Nelle letture brevi si privilegiano tabelle e abbinamenti completi nel rispetto dei limiti al numero di campi di risposta per testo e per l’intera serie. Dopo aver installato materiali supplementari, un esercizio ripristinato conta come applicazione tra pacchetti diversi solo dopo la verifica delle due opere, del tipo di domanda, della provenienza delle registrazioni e del risultato generato per il tipo richiesto. Se si specifica il tipo di domanda, non si passa automaticamente al completamento.

## Limiti delle conclusioni {#证据与结论限制}

I conteggi, l’individuazione dei brani candidati e gli allineamenti ASR in cache non sostituiscono le verifiche puntuali del testo originale o della trascrizione, della qualità tecnica, dei criteri di valutazione e, quando occorre, del recupero offline.

I risultati delle attività basate su regole documentano solo il rendimento rispetto agli obiettivi didattici nelle condizioni della tabella. La stima del livello CEFR, i punteggi d’esame, θ, l’errore standard e gli effetti dell’apprendimento richiedono misure indipendenti. Per inferire la competenza servono inoltre una banca di quesiti calibrata, risposte rappresentative, un confronto tra algoritmi e prove della validità dell’interpretazione. Consulta la [descrizione dei livelli](https://www.coe.int/en/web/common-european-framework-reference-languages/level-descriptions), i [descrittori](https://www.coe.int/en/web/common-european-framework-reference-languages/cefr-descriptors) e le [prove di correlazione degli esami ai livelli](https://www.coe.int/en/web/common-european-framework-reference-languages/relating-examinations-to-the-cefr) del Consiglio d’Europa. Per l’ambito e le condizioni di accettazione del prodotto, vedi i [limiti della verifica prima della pubblicazione](../../../docs/release-runbook.md#acceptance-boundaries).
