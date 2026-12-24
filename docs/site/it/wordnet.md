---
title: "Dati di Open English WordNet nel dizionario inglese"
description: "Scopri come sono organizzate le definizioni e gli esempi dell’edizione 2025 per la consultazione offline e come citare correttamente la fonte."
---

Fonte: <https://en-word.net/downloads> — `2025-edition`, `english-wordnet-2025-json.zip`.
SHA originale dell'archivio: 256: `7d749f6e2c39e6970e4997839dcf6e42fd281f3c2fae0171d2192bae8cfa4b51`.

Questa è una versione adattata per Lingfern: gli elementi JSON sono raggruppati per parola centrale normalizzata e primo carattere; vengono mantenuti gli ID dei sensi, le definizioni e gli esempi in testo semplice; gli esempi in virgolette vengono omessi. Le relazioni lessicali vengono omesse. Vedere `manifest.json` per i conteggi. Il testo del dizionario è licenziato CC BY 4.0; leggi `LICENSE.md` e l'ereditato `WNDB_License.txt` prima dell'uso. Attribuzione: [Open English WordNet](https://en-word.net/), [Princeton WordNet](https://wordnet.princeton.edu/) e [Lingfern](https://lingfern.com/). Le definizioni semplici specifiche del corso in `content/dictionary-course.json` sono bozze di sviluppo di Lingfern, scritte separatamente e non fanno parte di OEWN.

Questi file vengono serviti dall'origine Lingfern. `headwords.json` è un indice di suggerimenti di ricerca deduplicato generato da parole base di OEWN, forme queryable e termini dei corsi di Lingfern; non contiene definizioni. Il pacchetto dizionario offline verificato include questo indice, i bucket delle parole e il file delle forme, quindi la ricerca e le suggerimenti funzionano senza un servizio di dizionario in tempo reale.
