---
title: "Compatibilità dei documenti Word in entrata e in uscita"
description: "Controlla quali elementi di un DOCX rimangono modificabili, quali formati vengono mantenuti all’esportazione e quando serve un confronto con l’originale."
---

Usa **File → Apri** o trascina un documento Word in [Scrittura](../../../docs/writing.md). L'editor paginato legge direttamente il pacchetto Word. Una copia separata in Markdown fornisce ricerca, esportazioni testo e contesto per l'Assistant. Aprire un file non lo modifica.

## Modifica ed esportazione {#editing-and-export}

Usa **Inserisci → Immagine**, posiziona una foto su una pagina o incollarla al cursore. Scrittura incorpora file PNG, JPEG, GIF, WebP, BMP e SVG statici nei loro formati originali. Per un albero strutturale, scegli **SVG** nel dialogo di esportazione dell'albero. I file SVG devono essere autarchici e non devono superare 2 MiB. Sono non supportati i script, le animazioni e i risorse esterne.

Scegli **DOCX** per conservare il mediasite originale. Utilizza un lettore che supporti nativamente il formato embeddato. Lettori più vecchi potrebbero non visualizzare SVG o WebP. **Stampa o salva come PDF** utilizza il renderer di stampa del browser.

| Contenuto | Comportamento |
| --- | --- |
| DOCX invariato | Salva come Word scarica i byte originali. |
| Struttura rigorosa Open XML | Le mappature di Scrittura utilizzano spazi dei nomi rigorosi e li trasformano in Open XML Transitivo nel file di lavoro. L'edit successivo mantiene il pacchetto originale per ripristino. |
| Parola 97–2003 DOC | Il browser converte i file binari supportati in DOCX. Può trascinare testi formattati, tabelle, sezioni, intestazioni, piedi di pagina e immagini integrate. Conserva separatamente il DOC originale. Campi complessi, oggetti di disegno, storia di revisione e layout delle pagine possono subire variazioni. File criptati o protetti per la scrittura potrebbero non riuscire a essere importati. |
| DOCX modificabile | L'editor paginato salva il pacchetto corrente di Word. Supporta il formattaggio dei paragrafi e dei caratteri, la configurazione della pagina, le tabelle, le immagini e i collegamenti. |
| Foto | Le immagini grandi possono essere omesse dal testo Markdown. Le immagini inserite rimangono nel file DOCX. Aprire il file non scarica le immagini associate. |
| Estrazione del testo | Se la conversione in HTML fallisce ma l'engine Word può leggere il documento, Scrittura utilizza il testo principale accettato per la ricerca e l'esportazione in Markdown. Questo fallback omisse formattazione, intestazioni, piedi di pagina e note. Qualsiasi danno nel file originale, come una parte del note a piè di pagina mancante, può ancora impedire ad un'altra applicazione di aprire l'esportazione. Usa **Modifica una copia del testo** per creare un nuovo DOCX dal testo recuperato. |
| Modifiche al testo assistito | La scrittura può riempire pagine vuote, revisionare il testo, dividere o unire paragrafi ordinari, e inserire intestazioni, elenchi, collegamenti e tabelle semplici. Conserva il pacchetto originale per il recupero. Sezioni inalterate, intestazioni, piedi di pagina e contenuti multimediali rimangono nel file. |
| Formattazione assistente | L'Assistente può applicare diverse impostazioni ai titoli, ai paragrafi e a frasi brevi. Può modificare il font, la dimensione, l'accentuazione, il colore, l'highlight, l'esponente inferiore o superiore, l'allineamento, la direzione, lo spazio, i margini e le impostazioni di paginazione. La configurazione della pagina richiede una sola sezione e nessuna selezione. |
| Testo di parola esterno al corpo | Chiedi esplicitamente riguardo al testo del header, footer, note a piè di pagina, note alla fine del testo o commenti da includere nel loro testo semplice. L'Assistente può sostituire una parola chiave all'interno di un paragrafo quando la formattazione del testo è univoca. Campi e cronologia delle revisioni vengono esclusi da queste modifiche mirate. |
| Limiti dell'assistente | Documenti protetti, campi, revisioni, limiti di formattazione ambigui e modifiche all'interno di oggetti complessi possono impedire un'aggiornamento sicuro. Scrittura controlla il pacchetto prima di salvare una modifica effettuata dall'assistente. Se l'aggiornamento sicuro fallisce, il documento originale rimane invariato. Verifica il testo proposto o scaricalo come Markdown. |
| Grafici | Scrittura crea tipi di grafici comuni con un foglio di calcolo integrato. Riapri il pannello del grafico per modificare le serie, i titoli, la legenda o i colori. Fogli di calcolo esterni e grafici importati complessi hanno un supporto limitato alla modifica. |
| Revisione e disposizione | I documenti DOCX protetti e quelli con Track Changes abilitato si aprono per la lettura con paginazione e ingrandimento quando il renderer li supporta. Per modificare il contenuto, modifica le restrizioni nell'applicazione di creazione, se hai il permesso. |
| Recupero | Se l'editor non riesce ad aprire un pacchetto salvato in modo sicuro, prova o scarica separatamente il DOCX e il Markdown. Quando **Modifica una copia del testo** è disponibile, crea un documento separato dal testo estratto. Layout e dati di revisione rimangono con il documento originale. Il JSON portatile include i pacchetti salvati di Word. |
| Altri formati | HTML, RTF, ODT, DOC e stampa/PDF applicano scelte personalizzate di font e dimensione. I font disponibili e i caratteri influiscono sul rendering. Markdown e testo semplice trasmettono solo il testo, senza font o layout pagina. Usare DOCX per preservare grafici modificabili, revisioni di markup e layout complessi. |

Scegli **Salva con nome → Word (.docx) → Salva** e conserva il file originale. Riapri l'esportazione nell'applicazione ricevente. Confronta i break di pagina, i testi di intestazione e di fine pagina, l'orientamento delle sezioni, i campi, le modifiche tracciate e le etichette dei grafici rispetto all'originale. Verifica l'assetto di stampa con i font previsti installati.

## Archiviazione locale e verifica {#local-storage-and-validation}

**Salva** salva il draft attuale in questo browser. **Salva con nome** crea un file separato. Per spostare un documento Word modificabile, esporta in formato DOCX. Per mantenere il documento salvato insieme al suo pacchetto originale, quando disponibile, usa un JSON a singolo documento. Per conservare anche i checkpoint locali, usa un [backup della scrittura o del profilo](../../../docs/writing.md#storage-and-exchange).

Il limite [sync limit](../../../docs/writing.md#github-sync) si applica alla revisione codificata, inclusi i pacchetti Word e le immagini integrate. Un documento può aprire e salvare localmente anche se quella revisione supera 220,000 byte UTF-8. Conserva una copia esportata quando l'editor segnala una revisione disponibile solo localmente.

I file Word devono essere inferiori a 24,000,000 byte. Un pacchetto DOCX può contenere fino a 350 elementi e può raggiungere 32,000,000 byte. I checkpoint e i backup di scrittura o profili possono includere sia il pacchetto originale che il pacchetto modificato. Usare esportazioni in formato JSON o DOCX singolo documento quando uno spazio di lavoro esteso raggiunge il limite di backup.

Scrittura confronta [gli alberi di EigenPal in formato OOXML](https://github.com/eigenpal/docx-editor) prima della modifica. Le liste di spazi dei nomi e l'ordine delle proprietà run possono variare tra le applicazioni. L'editor verifica testo, formattazione e struttura, e copia parti del pacchetto inalterati dalla fonte. L'importazione binaria di DOC utilizza [documents.js](https://github.com/ExaDev/documents.js).

Aprire e modificare un file funziona in modo locale. Con il sincronizzazione automatica abilitato, le revisioni idonee possono essere inviate dopo un salvataggio. Verifica il testo selezionato, i file allegati e la destinazione prima di inviare una richiesta a un assistente o a un tool esterno.
