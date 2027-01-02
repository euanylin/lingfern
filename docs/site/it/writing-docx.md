---
title: "Compatibilità dei documenti Word in entrata e in uscita"
description: "Controlla quali elementi di un DOCX rimangono modificabili, quali formati vengono mantenuti all’esportazione e quando serve un confronto con l’originale."
---

Scegli **File → Apri** o trascina un documento Word in [Scrittura](../../../docs/writing.md). L’editor a pagine legge direttamente il pacchetto Word. La ricerca e l’esportazione del testo usano una copia Markdown locale che può includere note. Il filtro per l’assistente lascia intatti l’originale e la copia. Se la selezione contiene testo nascosto o non è possibile individuarla con certezza nel corpo, non viene inviata.

## Modifica ed esportazione {#editing-and-export}

Usa **Inserisci → Immagine**, trascina un’immagine su una pagina o incollala nella posizione del cursore. Scrittura incorpora file PNG, JPEG, GIF, WebP, BMP e SVG statici nei loro formati originali. Per un albero strutturale, scegli **SVG** nel dialogo di esportazione dell'albero. I file SVG devono includere tutte le risorse necessarie e non superare 2 MiB. Script, animazioni e risorse esterne non sono supportati.

Scegli **DOCX** per conservare i contenuti multimediali originali. Usa un lettore che supporti direttamente il formato incorporato. I lettori meno recenti potrebbero non visualizzare le immagini SVG o WebP. **Stampa o salva come PDF** usa il motore di stampa del browser.

Nell’esportazione in HTML, RTF o ODT, le immagini BMP e SVG statiche vengono convertite in PNG. Le immagini grandi possono essere ridimensionate.

| Contenuto | Comportamento |
| --- | --- |
| DOCX invariato | Salva come Word scarica i byte originali. |
| Strict Open XML | Nella copia di lavoro, Scrittura converte gli spazi dei nomi Strict supportati nei corrispondenti spazi dei nomi di Transitional Open XML. Alla prima modifica conserva il pacchetto originale per consentirne il ripristino. |
| Word (.doc) | Il browser converte in DOCX i file binari supportati. Può conservare il testo formattato, le tabelle, le sezioni, le intestazioni, i piè di pagina e le immagini in linea con il testo. Conserva il DOC originale separatamente. I campi complessi, gli oggetti di disegno, la cronologia delle revisioni e il layout di pagina possono cambiare. L’importazione di file crittografati o protetti da scrittura può non riuscire. |
| DOCX modificabile | L'editor paginato salva il pacchetto corrente di Word. Supporta la formattazione dei paragrafi e dei caratteri, la configurazione della pagina, le tabelle, le immagini e i collegamenti. |
| Immagini | Le immagini grandi possono essere omesse dal testo Markdown. Le immagini inserite rimangono nel file DOCX. Aprire il file non scarica le immagini associate. |
| Estrazione del testo | Se la conversione in HTML non riesce ma il motore di Word può leggere il documento, Scrittura usa per la ricerca e l’esportazione in Markdown il corpo del testo come appare dopo l’accettazione delle modifiche. In questo caso vengono omessi la formattazione, le intestazioni, i piè di pagina e le note. Eventuali danni al file originale, come l’assenza di un componente delle note a piè di pagina, possono impedire ad altre applicazioni di aprire il file esportato. Usa **Modifica una copia del testo** per creare un nuovo DOCX dal testo recuperato. |
| Modifiche al testo con l’assistente | Scrittura può riempire pagine vuote, revisionare il testo, dividere o unire paragrafi ordinari, e inserire titoli, elenchi, collegamenti e tabelle semplici. Conserva il pacchetto originale per il recupero. Sezioni inalterate, intestazioni, piè di pagina e contenuti multimediali rimangono nel file. |
| Testo selezionato | Se individua con precisione la selezione, l’assistente può modificare il testo di un link, il testo accanto a un’immagine o un brano con stili diversi. Il testo resta invariato se la selezione comprende un’immagine o il relativo testo alternativo, oppure se non è chiaro quale carattere o dimensione mantenere. |
| Formattazione con l’assistente | L’assistente può formattare separatamente titoli, paragrafi e frasi brevi. Può modificare carattere, dimensione, enfasi, colore, evidenziazione, pedice o apice, allineamento, direzione, spaziatura, rientri e impaginazione. Per impostare la pagina il documento deve avere una sola sezione e non deve esserci testo selezionato. |
| Testo fuori dal corpo | Apri il file in Scrittura, annulla la selezione e indica nella richiesta l’intestazione, il piè di pagina, la nota a piè di pagina, la nota di chiusura o il commento. Specifica se ti riferisci all’intestazione del documento o a quella della tabella. L’assistente può ricevere il testo semplice individuabile con certezza e sostituire un’espressione che compare una sola volta in un paragrafo se la formattazione è chiara. Sono esclusi testo nascosto, campi e cronologia delle revisioni. |
| Limiti dell'assistente | Documenti protetti, campi, revisioni, limiti di formattazione ambigui e modifiche all'interno di oggetti complessi possono impedire un aggiornamento sicuro. Scrittura controlla il pacchetto prima di salvare una modifica effettuata dall'assistente. Se l'aggiornamento sicuro fallisce, il documento originale rimane invariato. Verifica il testo proposto o scaricalo come Markdown. |
| Grafici | Scrittura crea tipi di grafici comuni con un foglio di calcolo integrato. Riapri il pannello del grafico per modificare le serie, i titoli, la legenda o i colori. Fogli di calcolo esterni e grafici importati complessi hanno un supporto limitato alla modifica. |
| Revisione e impaginazione | I file DOCX protetti e i documenti con il rilevamento delle modifiche attivo si aprono in sola lettura, con paginazione e zoom se il visualizzatore li supporta. Per modificarli, cambia le restrizioni nell’applicazione di origine se disponi dell’autorizzazione. |
| Recupero | Se l’editor non si carica, riprova. Prima di scegliere **Ricarica pagina**, salva il testo che non hai ancora inviato. Nell’anteprima in sola lettura puoi scaricare separatamente il DOCX e il testo Markdown salvati. Se disponibile, **Modifica una copia del testo** crea un documento separato con il testo estratto. L’impaginazione e i dati di revisione restano nell’originale. |
| Altri formati | HTML, RTF, ODT, DOC e la stampa o l’esportazione in PDF applicano le opzioni supportate per tipo e dimensione dei caratteri. La resa dipende dai caratteri e dai glifi disponibili. Markdown e testo semplice non conservano il tipo di carattere né l’impaginazione. Usa DOCX per mantenere i grafici modificabili, i segni di revisione e le impaginazioni complesse. |

Scegli **Salva con nome → Word (.docx) → Salva** e conserva il file originale. Riapri il file esportato nell’applicazione di destinazione. Confronta con l’originale le interruzioni di pagina, le intestazioni, i piè di pagina, l’orientamento delle sezioni, i campi, le revisioni e le etichette dei grafici. Verifica l’impaginazione di stampa dopo aver installato i caratteri previsti.

## Archiviazione locale e verifica {#local-storage-and-validation}

**Salva** salva la bozza attuale in questo browser. **Salva con nome** crea un file separato. Per spostare un documento Word modificabile, esporta in formato DOCX. Per mantenere il documento salvato insieme al suo pacchetto originale, quando disponibile, usa un JSON a singolo documento. Per conservare anche le versioni locali, usa un [backup di Scrittura o del profilo](../../../docs/writing.md#storage-and-exchange).

Il [limite di sincronizzazione](../../../docs/writing.md#github-sync) si applica alla revisione codificata, inclusi i pacchetti Word e le immagini incorporate. Puoi aprire e salvare il documento in locale anche se la revisione supera i 220.000 byte in UTF-8. Se l’editor segnala che la revisione è disponibile solo in locale, conserva una copia esportata.

I file Word possono avere una dimensione massima di 24.000.000 byte. Un pacchetto DOCX può contenere fino a 350 voci e occupare fino a 32.000.000 byte una volta decompresso. Le versioni salvate e i backup di Scrittura o del profilo possono includere il pacchetto originale e quello modificato. Se l’area di lavoro raggiunge il limite del backup, esporta i singoli documenti in JSON o DOCX.

Scrittura confronta [gli alberi di EigenPal in formato OOXML](https://github.com/eigenpal/docx-editor) prima della modifica. Le applicazioni possono usare elenchi equivalenti di spazi dei nomi e ordinare diversamente le proprietà dei segmenti di testo. L’editor verifica testo, formattazione e struttura, poi copia dall’originale le parti invariate del pacchetto. L'importazione binaria di DOC utilizza [documents.js](https://github.com/ExaDev/documents.js).

I file si aprono e si modificano sul dispositivo. Con la sincronizzazione automatica attiva, le versioni idonee possono essere caricate dopo il salvataggio. Verifica il testo selezionato, gli allegati e il destinatario prima di inviare una richiesta a un assistente o a uno strumento esterno.
