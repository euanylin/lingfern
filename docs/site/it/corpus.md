---
title: "Selezione e verifica dei corpora di lettura e ascolto"
description: "Risali alle fonti di brani e registrazioni e verifica i criteri di ammissione e gli elementi usati per generare gli esercizi sul dispositivo."
---

[Decisioni di preparazione](../../../content/corpus/runtime-audit.json) · [Obiettivi didattici](../../../docs/teaching-coverage-matrix.md) · [Pacchetti installabili](../../../public/resources/catalogue.json)

Conteggia separatamente articoli, estratti, registrazioni, obiettivi e ZIP. Nel catalogo, `sources.packs` elenca i pacchetti tematici per lettura e ascolto. `offline.groups` descrive i file in ciascun risorsa offline, e `downloads.packs` elenca quelle risorse che dispongono di un ZIP. Per i percorsi di installazione e per riprendere un batch, vedi [Installazione di un ZIP](../../../community-content.md#installing-a-zip).

## Ambito della revisione {#review-scope}

Le decisioni relative ai diritti in fase di raccolta riguardano materiale invariato. Fonti, edizioni, termini nuovi o modificati, o elementi in conflitto richiedono una revisione. Diritti non risolti o contestazioni rimangono in sospeso. Registrare il revisore, l'ambito di valutazione, i hash e le esclusioni. Una revisione assistita dall'IA è accettata. L'audizione è opzionale. L'accordo per il riconoscimento del parlato non stabilisce né l'allineamento della fonte né la pertinenza pedagogica. Per il parlato iniziale, i registri sintetici richiedono diritti separati di output, etichettatura e provenienza.

L'acquisto in bulk utilizza un runtime CLI di Colab proprietario con dati e codice pubblici esplicitamente elencati. Non ci sono mount di Drive, credenziali o input privati. La scelta del hardware dipende dal throughput misurato e dal costo. Recupera e verifica i risultati prima di rilasciare quel runtime. I nuovi estratti ammissibili non-Wikiquote devono essere in numero superiore agli estratti ammissibili Wikiquote nel batch di acquisizione. English Wikiquote è la sola fonte quotidiana di citazioni. Conservare le esclusioni per la Bibbia e per materiale fortemente religioso.

## Recupero e tracciabilità delle fonti {#recovery-and-provenance}

Fai una copia di sicurezza di `private/corpus/spoken/` durante il trasferimento dello spazio di lavoro. Mantieni insieme l'indice recuperabile, i registri, l'HTML grezzo e i crediti. [Report di acquisizione](../../../content/corpus/spoken-report.json)

Esegui un [processore](../../../scripts/spoken-process.mjs) alla volta. Recupera il lavoro interrotto dai suoi checkpoint. [Test di recupero](../../../tests/spoken-process-batch.test.mjs)

## Riferimenti alle fonti {#source-references}

- <https://commons.wikimedia.org/wiki/Category:Spoken_English_Wikipedia>
- <https://www.mediawiki.org/wiki/API:Categorymembers>
- <https://www.mediawiki.org/wiki/API:Imageinfo>
- <https://api.wikimedia.org/core/v1/wikipedia/en/revision/82457296/html> (risposta completa e verificata)
- <https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use>

Mantenere invariati i licenziamenti per registrazioni individuali. I diritti sul testo e l'attribuzione sono separati dai diritti sull'audio; il contenuto CC BY-SA mantiene le sue condizioni share-alike. Un licenziamento generale per progetto non deve sostituire tali termini.

## Diagnostica e aggiornamento facoltativi {#optional-diagnostics-and-refresh}

Per un'analisi diagnostica limitata, esegui `HF_HUB_OFFLINE=1 "$HOME/.local/share/uv/tools/mlx-whisper/bin/python" scripts/spoken-audit.py 1000` con il transcrittore mlx-audio-notes installato e il modello memorizzato. Confronta le coppie disponibili con il numero effettivo verificato nel rapporto [audit report](../../../content/corpus/spoken-audit-report.json). Python e i pesi del modello appartengono all'ambiente di preparazione.

Aggiorna i metadati solo per uno specifico ambito dopo aver verificato i raccoglitori attivi. Conserva i byte originali, le revisioni e le esclusioni. I registri precedenti con licenza CC BY/CC BY-SA mantengono le proprie condizioni di attribuzione e condividibilità; i metadati del directory aggiornati non possono accettare registri rifiutati.

Usa il flusso [reading and Wikiquote workflow](../../../scripts/wikiquote-colab-cli.md) e il flusso [listening workflow](../../../scripts/listening-colab.md) per la preparazione in cloud. Vedi il [topic packaging](../../../community-content.md) per i pacchetti locali e il [release runbook](../../../docs/release-runbook.md) per le verifiche di pubblicazione.
