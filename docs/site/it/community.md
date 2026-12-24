---
title: "Creazione di corsi della comunità in ZIP per l’uso offline"
description: "Verifica fonti, licenze e attribuzioni, prepara un corso importabile e controlla la disponibilità dei testi e delle registrazioni per ciascun tema."
---

## Installare un file ZIP {#installing-a-zip}

In [Biblioteca](https://lingfern.com/library), scegli **Importazione risorse → Importa ZIP**. Seleziona fino a 100 archivi contemporaneamente. Lingfern verifica il numero di file e il limite di 100 MiB per file prima di procedere. Poi controlla e installa un file alla volta. Se un file successivo fallisce o sei cancellato, le installazioni completate rimangono disponibili. Verifica il numero di pacchetti installati e riprova solo i pacchetti mancanti.

| Cosa hai | Dove usarlo |
| --- | --- |
| Un argomento o un corso di comunità in formato ZIP | Importa il file originale nel profilo che utilizzerà le lezioni. Conserva il ZIP per il recupero. |
| Un ZIP dal catalogo di download pubblico attuale | Importalo senza ripacchettarlo. Il browser controlla l'archivio contro il catalogo e verifica i singoli file. I risorse pubbliche installate vengono condivise dai profili in quel browser. |
| Un risorsa contrassegnata **Download diretto solo, senza ZIP** | Selezionarlo sotto **Contenuti offline** e scegliere **Scarica**. Questo include AJ-BERT, entrambi i pacchetti Stanza e Hol-CCG. |
| Un profilo, un archivio di scrittura o di accompagnamento | Restauralo in [Backup](../../../README.md#readme-backup), [Scrittura](../../../docs/writing.md#storage-and-exchange) oppure [l'editor complementare](../../../docs/growth.md), rispettivamente. |

## Creare uno ZIP per una lezione della comunità {#building-a-community-lesson-zip}

Usa l'esempio del [pacchetto testato](../../../tests/communityPack.test.ts) e lo [schema lezione](../../../src/shared/content.ts). Posiziona i file alla radice dell'archivio. Usa JSON in UTF-8, entrate memorizzate o deflate, e nessuna directory esterna. Il [validator](../../../src/data/communityPack.ts) accetta fino a 2,000 voci e 300 MiB espansi.

| File | Contenuti richiesti |
| --- | --- |
| `manifest.json` | `format` è `lingfern-community-content`, `version` è `1` e `language` è `en`. Fornisci un `id` di 1–64 lettere minuscole, cifre e trattini, che inizi per una lettera o cifra. Elenca l'obiettivo della lezione `levels` e il totale `materialCount` tra le lezioni. In `files`, mappa ogni altro percorso al suo `bytes` decompresso e alla versione in maiuscolo esadecimale `sha256`. |
| `sources.json` | Elenco delle fonti 1–100 con ID univoci. Ogni elemento ha bisogno di `id`, `title`, `author`, `license` e `attribution`. Usa HTTPS per un `sourceUrl` opzionale. |
| `lessons.json` | Elencare fino a 50 lezioni con ID univoci e al massimo 100 materiali in totale. Ogni lezione deve avere un valido `sourceId` e ogni materiale deve avere un `rootId`. Solo un pacchetto che contenga un corpus di lettura o di parlato validato può fornire una lista di lezioni vuota. |
| Elementi opzionali | `dictionary.json` può contenere fino a 1,000 voci con un termine, una definizione, un esempio e un ID di origine. Fare riferimento a ogni file multimediale presente nel contenuto e verificare il suo hash. Usare percorsi come `media/clip-1.mp3` o `media/map.png`. |

L'importatore verifica i riferimenti e i media e segna le lezioni importate come bozze. Un'importazione riuscita stabilisce la compatibilità del file solo. Verifica separatamente i permessi sull'origine e la pertinenza didattica. I formati speciali dei corpus e le relative avvisi sono descritti di seguito.

## Scaricare letture e ascolti per argomento {#reading-and-listening-topic-downloads}

Mantenere l'evidenza richiesta dal [guida corpus](../../../content/corpus/README.md). Prima di ricostruire un nuovo pacchetto di riferimento modificato, aggiungere qualsiasi versione precedente ancora necessaria da parte di clienti supportati alla [lista di conservazione](../../../content/retained-resource-packs.json). Ricostruire e verificare a partire da input esaminati con `npm run corpus:rebuild-packs`. Questo elimina archivi obsoleti.

Usa un nuovo URL con versione ogni volta che i byte del ZIP cambiano. Segui il [release runbook](../../../docs/release-runbook.md) per distribuire esattamente le risorse con il loro catalogo.

### Riprodurre i file di origine del pacchetto {#reproducing-package-inputs}

Utilizzare il [teaching-context packager](../../../scripts/teaching-source-packs.mjs) insieme a `private/corpus/teaching-contexts/inputs.json`. Per quanto riguarda l’[espansione del tema](../../../scripts/topic-expansion-packs.mjs), è necessario mantenere separatamente le registrazioni originali, il suono recuperato, i crediti, l’allineamento e i [riferimenti di revisione](../../../docs/history/README.md) rispetto alle immagini del progetto. Verificare le input con `--check` prima di ricostruire il progetto.

Per un insieme di input in bulk, sostituisci il suo directory di esportazione verificato e il numero di shard conservato. Verifica i byte ottenuti contro le evidenze del pacchetto disponibile.

```sh
CORPUS_BULK_EXPORT=/path/to/verified/export
RETAINED_READING_SHARDS=8
node scripts/topic-expansion-packs.mjs \
  "$CORPUS_BULK_EXPORT/reading-complete" "$CORPUS_BULK_EXPORT/reading-reviewed" \
  "$CORPUS_BULK_EXPORT/listening-recovered" --append-after="$RETAINED_READING_SHARDS" --bulk-reading \
  --listening-review="$CORPUS_BULK_EXPORT/listening-adjudication.json" --check
```

## Struttura di un pacchetto tematico {#topic-package-structure}

[Recordi di lettura](../../../src/core/corpus.ts) · [Recordi di ascolto](../../../src/core/spokenCorpus.ts) · [Validazione ZIP](../../../src/data/zip.ts) · [Validazione pacchetto](../../../src/data/communityPack.ts) · [Catalogo](../../../src/shared/resourceCatalogue.ts)

Mantieni le citazioni distinte e preserva le identità dei lavori sottostanti nei diversi registri. I diritti di autore, la qualità audio e il supporto a una domanda sono decisioni indipendenti. Conserva i report di revisione e i materiali trattenuti nel loro ambito originario. Mantenere i ZIP originali per il recupero dopo il ripristino di un profilo utente.

## Risorse di consultazione {#reference-resources}

Il [validatore di risorse pubbliche](../../../src/data/resourcePack.ts) accetta l'archivio attuale `lingfern-public-resources` per un gruppo e una versione elencati. I limiti sono 20 MiB compressi e 40 MiB espansi. Verifica il [catalogo di runtime](../../../public/resources/catalogue.json) per i file ZIP scaricabili sotto `downloads.packs`, elenchi individuali dei file sotto `offline.groups` e i pacchetti tematici sotto `sources.packs`. Un pacchetto mantenuto per clienti più vecchi non deve necessariamente essere installabile dal nuovo catalogo.

[Download e importazioni ZIP](../../../README.md#readme-offline) · [Modelli di sintassi](../../../README.md#readme-syntax-tree) · [Riconstruzione del modello](../../../scripts/tree-neural/README.md) · [Packager](../../../scripts/resource-packs.mjs)
