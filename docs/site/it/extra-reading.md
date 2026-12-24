---
title: "Fonti e criteri di scelta delle letture supplementari"
description: "Cerca i testi per istituzione e verifica le condizioni d’uso, la classificazione per argomento e i requisiti per l’inclusione nei pacchetti di lettura."
---

[Indice di lettura](../../../content/corpus/additional.json) · [Mappa tematica](../../../content/corpus/additional-topics.json) · [Ciclo dell'acqua](../../../content/corpus/usgs-water-cycle.json) · [Recupero del giornale](../../../content/corpus/reading-expansion-source-review.json)

## Enti di provenienza {#agency-sources}

Esegui `node scripts/additional-corpus.mjs --test` per verifiche locali senza raccolta. Con l'archivio mantenuto disponibile, `node scripts/additional-corpus.mjs` ricostruisce i dati di NASA, NOAA e USGS dal root del progetto. I dati mancanti di NASA e NOAA vengono recuperati da siti ufficiali approvati. Per l'uso esclusivo di USGS utilizza `node scripts/additional-corpus.mjs --usgs`.

Mantenere le citazioni e i passaggi incompleti legati ai diagrammi fuori dal banco. Non presentare estratti o attività generate come pubblicazioni ufficiali di un'agenzia.

Verifica le copie archiviate in `raw/` rispetto a [provenienza](../../../content/corpus/additional/provenance.json) e ai termini in `policies/`. I collegamenti live possono variare. Escludi la navigazione, i contenuti di terze parti e i segni dalle estrazioni.

NASA permette l'uso fattuale/editoriale con citazione e senza implicazione di endorso; mantenere la politica ufficiale di NASA e le sue restrizioni separate per i media terzi, gli identificatori e l'attribuzione dei contenuti generati da intelligenza artificiale. NOAA permette la copia e la distribuzione delle sue informazioni pubbliche a meno che non sia indicato, richiedendo un riconoscimento e vietando qualsiasi attribuzione governativa ingannevole o endorsement. Né la fonte né il materiale sono rilasciati in versione Lingfern, CC0 o una dichiarazione generale di dominio pubblico globale del governo. Qui non vengono distribuite immagini, registrazioni, diagrammi, video o segni di terze parti.

Usa il controllo del documento originale per verificare i paragrafi inclusi, le esclusioni, i crediti e i hash. Utilizza lo schema del corpus e i controlli del generatore per esaminare esempi di utilizzo. Interpreta l'accesso al materiale originale separatamente dai livelli degli apprendenti, dal playback installato e dalla verifica della distribuzione.
