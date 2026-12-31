---
title: "Segmentazione e annotazione linguistica del corpus locale"
description: "Individua i modelli e verifica nel contesto i confini di frase, le parti del discorso e le dipendenze prima di integrare i brani selezionati."
---

Controlla nel contesto i confini delle frasi, le parti del discorso e le dipendenze. Una singola etichetta non basta per valutare la validità di un distrattore o determinare il livello di chi studia.

La [scheda del modello](https://github.com/explosion/spacy-models/releases/tag/en_core_web_sm-3.8.0) indica nei [metadati di compatibilità](https://raw.githubusercontent.com/explosion/spacy-models/master/meta/en_core_web_sm-3.8.0.json) le versioni di spaCy supportate. Conserva insieme a questo file le note distinte sulla libreria, sul modello e sulle fonti dei dati di addestramento.

Usa un ambiente isolato con la versione indicata di spaCy e il file wheel ufficiale del modello. L’elenco dei pacchetti installati si trova in private/corpus/spoken/nlp-environment.txt. Esegui il comando dalla radice del progetto.

```sh
private/nlp-env/bin/python scripts/annotate-corpus.py private/corpus/spoken/processed.json private/corpus/spoken/nlp-annotations.jsonl --self-check
```

Scegli un nuovo percorso di output. Mantieni privati il modello e i file ausiliari. Conserva senza modifiche il testo normalizzato visualizzato su cui sono state calcolate le posizioni dei caratteri.

## Integrazione finale dei brani {#final-passage-integration}

Se il testo cambia, annota di nuovo ogni brano nella sua forma definitiva. Prima di integrare i metadati, verifica le posizioni, i diritti sulle fonti e l’uso editoriale previsto. Conserva gli identificativi e le attribuzioni delle registrazioni e mantieni le restrizioni d’uso per motivi di qualità. [Test degli intervalli](../../../tests/reading-annotations.test.ts)
