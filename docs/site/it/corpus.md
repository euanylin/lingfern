---
title: "Selezione e verifica dei corpora di lettura e ascolto"
description: "Risali alle fonti di brani e registrazioni e verifica i criteri di ammissione e gli elementi usati per generare gli esercizi sul dispositivo."
---

[Decisioni di preparazione](../../../content/corpus/runtime-audit.json) · [Obiettivi didattici](../../../docs/teaching-coverage-matrix.md) · [Pacchetti installabili](../../../public/resources/catalogue.json)

Contare separatamente articoli, estratti, registrazioni, obiettivi e file ZIP. Nel catalogo, `sources.packs` elenca i pacchetti tematici di lettura e ascolto, `offline.groups` descrive i file contenuti in ogni risorsa offline e `downloads.packs` indica quali risorse sono disponibili in formato ZIP. Per le modalità di installazione e la ripresa di un lotto, consultare [Installazione di un file ZIP](../../../community-content.md#installing-a-zip).

## Ambito della revisione {#review-scope}

Le valutazioni sui diritti effettuate al momento della raccolta restano valide per i materiali invariati. Verifica le fonti, le edizioni e le condizioni d’uso nuove o modificate e le eventuali evidenze contrastanti. Lascia in sospeso i materiali se i diritti o il contesto restano incerti. Registra il nome di chi ha svolto la verifica, l’ambito, gli hash e le esclusioni. Puoi avvalerti dell’IA. L’ascolto è facoltativo. La corrispondenza fra la trascrizione automatica (ASR) e il testo da sola non conferma che la registrazione corrisponda alla fonte o sia adatta alla didattica. Per le voci sintetiche destinate ai principianti, verifica a parte i diritti sull’audio generato, indica che si tratta di sintesi vocale e documenta la provenienza.

Per la raccolta in blocco, usare un ambiente di esecuzione Colab CLI gestito in proprio. Ammettere soltanto dati e codice pubblici espressamente autorizzati. Non montare Drive né fornire credenziali o dati privati. Scegliere l’hardware in base al rendimento misurato e al costo. Scaricare e verificare i risultati prima di liberare le risorse di calcolo. In ogni lotto, i nuovi estratti idonei provenienti da altre fonti devono superare in numero gli estratti idonei di Wikiquote. Le citazioni giornaliere provengono solo da Wikiquote in inglese. Restano esclusi i passi biblici e i materiali a forte connotazione religiosa.

## Recupero e tracciabilità delle fonti {#recovery-and-provenance}

Quando si trasferisce l’area di lavoro, eseguire un backup separato di `private/corpus/spoken/`. Conservare insieme l’indice per la ripresa delle attività, le registrazioni, i file HTML originali e i crediti. [Rapporto sulla raccolta](../../../content/corpus/spoken-report.json)

Eseguire una sola istanza del [programma di elaborazione](../../../scripts/spoken-process.mjs) alla volta. Dopo un’interruzione, ripartire dall’ultimo punto di controllo. [Test di ripristino](../../../tests/spoken-process-batch.test.mjs)

## Riferimenti alle fonti {#source-references}

- <https://commons.wikimedia.org/wiki/Category:Spoken_English_Wikipedia>
- <https://www.mediawiki.org/wiki/API:Categorymembers>
- <https://www.mediawiki.org/wiki/API:Imageinfo>
- <https://api.wikimedia.org/core/v1/wikipedia/en/revision/82457296/html> (risposta completa e verificata)
- <https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use>

Ogni registrazione mantiene la propria licenza. Verificare i diritti sul testo e gli obblighi di attribuzione separatamente dai diritti sull’audio. Per i contenuti CC BY-SA rimane in vigore la clausola «Condividi allo stesso modo». La licenza generale del progetto non sostituisce queste condizioni.

## Diagnostica e aggiornamento facoltativi {#optional-diagnostics-and-refresh}

Per verificare un campione, eseguire `HF_HUB_OFFLINE=1 "$HOME/.local/share/uv/tools/mlx-whisper/bin/python" scripts/spoken-audit.py 1000` con lo strumento di trascrizione di mlx-audio-notes già installato e il modello in cache. Nel [rapporto di verifica](../../../content/corpus/spoken-audit-report.json), confrontare il numero di coppie disponibili con quello delle coppie effettivamente controllate. Python e i pesi del modello servono solo nell’ambiente di preparazione.

Verificare quali processi di raccolta sono in corso, quindi aggiornare solo i metadati richiesti. Conservare i file originali, le revisioni e le esclusioni. Le registrazioni esistenti con licenza CC BY e CC BY-SA mantengono gli obblighi di attribuzione e, ove previsto, di condivisione allo stesso modo. L’aggiornamento del catalogo non deve reinserire le registrazioni escluse.

Per la preparazione nel cloud, consultare le procedure per [lettura e Wikiquote](../../../scripts/wikiquote-colab-cli.md) e per [ascolto](../../../scripts/listening-colab.md). Le istruzioni sui [pacchetti tematici](../../../community-content.md) descrivono la preparazione locale. Per i controlli prima della pubblicazione, consultare la [guida alla pubblicazione](../../../docs/release-runbook.md).
