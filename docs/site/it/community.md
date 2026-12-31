---
title: "Creazione di corsi della comunità in ZIP per l’uso offline"
description: "Verifica fonti, licenze e attribuzioni, prepara un corso importabile e controlla la disponibilità dei testi e delle registrazioni per ciascun tema."
---

## Installare un file ZIP {#installing-a-zip}

In [Biblioteca](https://lingfern.com/library) scegli **Importazione risorse → Importa ZIP**. Puoi selezionare fino a 100 archivi da 100 MiB ciascuno al massimo. Lingfern controlla il numero e le dimensioni dei file, poi li verifica e li installa uno alla volta. Se annulli l’operazione o si verifica un errore, i pacchetti già installati restano disponibili. Controlla il conteggio e importa di nuovo solo quelli mancanti.

| Cosa hai | Dove usarlo |
| --- | --- |
| Uno ZIP di un argomento o di una lezione della comunità | Importa il file originale nel profilo che utilizzerà le lezioni. Conserva il ZIP per il recupero. |
| ZIP del catalogo pubblico dei download attuale | Importalo senza ricreare l’archivio. Il browser confronta il pacchetto con il catalogo e verifica i singoli file. Le risorse pubbliche installate sono condivise tra i profili dello stesso browser. |
| Risorsa contrassegnata con **Solo download diretto, senza ZIP** | Selezionala in **Contenuti offline**, poi scegli **Scarica**. Vale per AJ-BERT, entrambi i pacchetti Stanza e Hol-CCG. |
| Archivio del profilo, di Scrittura o del compagno | Ripristinalo rispettivamente in [Backup](../../../README.md#readme-backup), in [Scrittura](../../../docs/writing.md#storage-and-exchange) o nell’[editor del compagno](../../../docs/growth.md). |

## Creare uno ZIP per una lezione della comunità {#building-a-community-lesson-zip}

Consulta il [pacchetto di esempio verificato](../../../tests/communityPack.test.ts) e lo [schema delle lezioni](../../../src/shared/content.ts). Colloca i file JSON in UTF-8 nella radice dello ZIP. Usa Store o Deflate. Inserisci i file multimediali con il loro percorso, senza racchiudere tutto in una cartella e senza voci separate per le directory. Il [validatore](../../../src/data/communityPack.ts) accetta fino a 2.000 voci e 300 MiB totali dopo la decompressione.

| File | Contenuti richiesti |
| --- | --- |
| `manifest.json` (≤ 64 KiB) | Imposta `format` su `lingfern-community-content`, `version` su `1` e `language` su `en`. L’`id` deve contenere da 1 a 64 caratteri (a–z, 0–9 e trattini) e iniziare con una lettera o una cifra. Indica in `levels` i livelli di destinazione delle lezioni e in `materialCount` il numero totale dei materiali di tutte le lezioni. In `files`, associa a ogni altro percorso la dimensione del file non compresso in `bytes` e il valore `sha256` in esadecimale con lettere minuscole. |
| `sources.json` (≤ 1 MiB) | Elenca da 1 a 100 fonti con ID univoci. Per ciascuna indica `id`, `title`, `author`, `license` e `attribution`. Se includi `sourceUrl`, usa HTTPS. |
| `lessons.json` | Al massimo 5 MiB, 50 lezioni con ID univoci e 100 materiali in totale. Ogni lezione richiede un `sourceId` valido, i campi `teaching` e `workedExample` e almeno due materiali, ciascuno con un `rootId`. Per ogni domanda del primo materiale inserisci esattamente tre suggerimenti in `hints`. I campi multilingue richiedono le tre chiavi `en`, `zh-Hans` e `zh-Hant`. La lista può essere vuota solo se il pacchetto include un corpus di lettura o di ascolto convalidato. |
| Elementi opzionali | `dictionary.json` (≤ 1 MiB) può contenere fino a 1000 voci con un termine, una definizione, un esempio e un ID di origine. Inserisci nel contenuto un riferimento a ogni file multimediale. L’hash deve corrispondere a quello nel manifesto. Usa percorsi come `media/clip-1.mp3` (≤ 20 MiB) o `media/map.png` (≤ 2 MiB). |

In ogni lezione, gli ID dei materiali, i valori di `rootId` e gli ID delle domande devono essere univoci nella rispettiva categoria. I limiti in unità di codice UTF-16 sono 160 per gli ID dei materiali, 85 per `rootId` prima dell’importazione e 80 per gli ID delle domande e `variantGroup`.

Le opzioni di risposta, i brani a sostegno della risposta, i passaggi da ordinare e le etichette delle righe devono essere distinti all’interno di ciascuna categoria. Non basta aggiungere spazi. Per ogni spazio vuoto, indica la posizione esatta nel testo originale. Ogni risposta ammessa deve rispettare il limite di parole per quello spazio.

Negli esercizi di completamento, nei testi con spazi vuoti e nelle tabelle, la risposta digitata come appare sullo schermo deve essere accettata. Ogni voce di `accepted` deve contenere caratteri visibili. Se una parola copiata contiene un trattino facoltativo o un carattere di interruzione di larghezza zero, aggiungi a `accepted` anche la forma senza questi caratteri. Lascia invariato il testo di partenza per mantenere la posizione dei passi citati.

In `completion` il numero completo, segno compreso, deve coincidere con quello del brano citato. `-US$5` e `US$-5` valgono come la stessa risposta, quindi inserisci solo una delle due forme in `accepted`. Il numero misto `2½` si può scrivere anche come `2 1/2`. La frazione `21/2` indica ventuno mezzi.

Più lezioni possono condividere lo stesso `rootId`. Il materiale compare una sola volta nell’elenco, con i nomi delle lezioni corrispondenti. Puoi salvare fino a 32 ID. Il JSON delle impostazioni, inclusi gli argomenti e i tipi di domanda, può contenere al massimo 6.000 unità di codice UTF-16. Le lezioni più grandi restano accessibili dall’elenco delle attività.

Se la selezione automatica non copre tutti i materiali di una lezione creata a mano e tutte le domande rispettano il filtro, l’esercizio può usare le domande originali. Oltre 10.000 domande la selezione è proporzionale al numero di domande per materiale e include la prima e l’ultima di ciascuno. Le parti di ogni domanda restano insieme. La lezione importata rimane intatta.

L’importatore verifica i riferimenti e i file multimediali e contrassegna le lezioni importate come bozze. Un’importazione riuscita conferma solo la compatibilità dei file. Verifica separatamente i diritti di utilizzo delle fonti e l’idoneità didattica. Di seguito sono descritti i formati speciali dei corpus e i relativi avvisi obbligatori.

## Scaricare letture e ascolti per argomento {#reading-and-listening-topic-downloads}

Conserva la documentazione richiesta dalla [guida al corpus](../../../content/corpus/README.md). Prima di rigenerare un pacchetto di riferimento modificato, aggiungi all’[elenco delle versioni da conservare](../../../content/retained-resource-packs.json) tutte le versioni precedenti ancora necessarie ai client supportati. Usa `npm run corpus:rebuild-packs` per rigenerare e verificare i pacchetti a partire dai dati controllati. Il comando elimina gli archivi obsoleti.

Se cambia il contenuto dello ZIP, assegna un nuovo URL. Segui la [guida alla pubblicazione](../../../docs/release-runbook.md) per caricare insieme i file e il relativo catalogo nell’ambiente di preproduzione.

### Riprodurre i file di origine del pacchetto {#reproducing-package-inputs}

Usa lo [strumento per creare pacchetti di contesti didattici](../../../scripts/teaching-source-packs.mjs) con `private/corpus/teaching-contexts/inputs.json`. Per [ampliare gli argomenti](../../../scripts/topic-expansion-packs.mjs), conserva separatamente dalle istantanee del progetto le acquisizioni originali, l’audio recuperato, i crediti, l’allineamento e le [attestazioni di verifica](../../../docs/history/README.md). Controlla gli input con `--check` prima di rigenerare i pacchetti.

Per l’elaborazione in blocco, indica la cartella di esportazione verificata del lotto e il numero di frammenti conservati. Confronta i byte ottenuti con la documentazione di verifica disponibile per il pacchetto.

```sh
CORPUS_BULK_EXPORT=private/corpus/verified-export
RETAINED_READING_SHARDS=8
node scripts/topic-expansion-packs.mjs \
  "$CORPUS_BULK_EXPORT/reading-complete" "$CORPUS_BULK_EXPORT/reading-reviewed" \
  "$CORPUS_BULK_EXPORT/listening-recovered" --append-after="$RETAINED_READING_SHARDS" --bulk-reading \
  --listening-review="$CORPUS_BULK_EXPORT/listening-adjudication.json" --check
```

## Struttura di un pacchetto tematico {#topic-package-structure}

[Record di lettura](../../../src/core/corpus.ts) · [Record di ascolto](../../../src/core/spokenCorpus.ts) · [Validazione ZIP](../../../src/data/zip.ts) · [Validazione pacchetto](../../../src/data/communityPack.ts) · [Catalogo](../../../src/shared/resourceCatalogue.ts)

Conserva separatamente le citazioni. Per registrazioni della stessa opera, usa lo stesso identificativo dell’opera. Verifica separatamente i diritti, la qualità audio e se la fonte giustifica ciascuna domanda. Conserva i rapporti di verifica e mantieni le restrizioni sui materiali interessati. Tieni gli ZIP originali per reinstallare i pacchetti dopo il ripristino del profilo.

## Risorse di consultazione {#reference-resources}

Il [validatore delle risorse pubbliche](../../../src/data/resourcePack.ts) accetta l’archivio `lingfern-public-resources` attuale per il gruppo e la versione indicati nel catalogo. Ogni ZIP di risorse di consultazione può contenere fino a 2.000 voci e occupare al massimo 20 MiB dopo la compressione e 40 MiB dopo l’estrazione. Conta `manifest.json` come una voce e includi i suoi byte nel totale dei file estratti. Questi limiti non si applicano ai gruppi disponibili solo tramite download diretto. Nel [catalogo di runtime](../../../public/resources/catalogue.json), `downloads.packs` elenca gli ZIP scaricabili, `offline.groups` i file di ogni gruppo e `sources.packs` i pacchetti tematici. Un pacchetto conservato per i client meno recenti potrebbe non essere più installabile dal catalogo attuale.

[Download e importazione di ZIP](../../../README.md#readme-offline) · [Modelli sintattici](../../../README.md#readme-syntax-tree) · [Ricostruzione dei modelli](../../../scripts/tree-neural/README.md) · [Strumento per creare pacchetti](../../../scripts/resource-packs.mjs)
