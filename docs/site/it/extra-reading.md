---
title: "Fonti e criteri di scelta delle letture supplementari"
description: "Cerca i testi per istituzione e verifica le condizioni d’uso, la classificazione per argomento e i requisiti per l’inclusione nei pacchetti di lettura."
---

[Indice di lettura](../../../content/corpus/additional.json) · [Mappa tematica](../../../content/corpus/additional-topics.json) · [Ciclo dell'acqua](../../../content/corpus/usgs-water-cycle.json) · [Revisione delle fonti delle riviste](../../../content/corpus/reading-expansion-source-review.json)

## Enti di provenienza {#agency-sources}

Esegui `node scripts/additional-corpus.mjs --test` per le verifiche locali senza raccogliere dati. Se disponi dell’archivio conservato, esegui `node scripts/additional-corpus.mjs` dalla cartella principale del progetto per ricostruire i record di NASA, NOAA e USGS. I dati mancanti di NASA e NOAA vengono recuperati da siti ufficiali autorizzati. Per ricostruire solo i record di USGS, usa `node scripts/additional-corpus.mjs --usgs`.

Escludi dalla raccolta le citazioni e i brani incompleti che dipendono da diagrammi. Non presentare gli estratti o le attività generate come pubblicazioni ufficiali degli enti.

Confronta le copie archiviate in `raw/` con i [dati di provenienza](../../../content/corpus/additional/provenance.json) e con le condizioni in `policies/`. Gli indirizzi online possono cambiare. Escludi dagli estratti gli elementi di navigazione, i contenuti multimediali di terzi e i marchi.

La NASA consente il riutilizzo a fini informativi o editoriali se si cita la fonte senza suggerire che la NASA approvi tale uso. Rispetta la sua politica ufficiale e le restrizioni specifiche sui contenuti multimediali di terzi, sugli identificativi e sull’attribuzione dei contenuti generati dall’IA. Salvo diversa indicazione, la NOAA consente di copiare e distribuire le sue informazioni pubbliche citando la fonte e senza attribuire in modo ingannevole al governo la paternità dei contenuti o l’approvazione del loro uso. Ai materiali delle due fonti non si applicano nuove licenze di Lingfern né CC0. L’origine governativa non implica che siano tutti di pubblico dominio in ogni paese. Qui non si distribuiscono immagini, registrazioni, diagrammi, video o marchi di terzi.

Usa la revisione archiviata delle fonti per verificare i paragrafi inclusi, le esclusioni, le attribuzioni e gli hash. Esamina i singoli esercizi con lo schema del corpus e i controlli del generatore. Valuta separatamente l’ammissione di una fonte, i livelli degli studenti, la riproduzione con le risorse installate e la verifica della distribuzione.
