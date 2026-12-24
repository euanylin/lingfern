---
title: "Segmentazione e annotazione linguistica del corpus locale"
description: "Individua i modelli e verifica nel contesto i confini di frase, le parti del discorso e le dipendenze prima di integrare i brani selezionati."
---

Verifica i limiti delle frasi, i tag di posizione e le dipendenze in contesto. Un tag solo non può stabilire un distrattore valido o un livello di apprendimento.

La [autorizzazione del modello](https://github.com/explosion/spacy-models/releases/tag/en_core_web_sm-3.8.0) specifica l’intervallo di valori consentiti per spaCy nei suoi [metadati di compatibilità](https://raw.githubusercontent.com/explosion/spacy-models/master/meta/en_core_web_sm-3.8.0.json). È necessario conservare separatamente i file che contengono le informazioni sulla libreria, sul modello e sulle fonti di training, insieme a questo file.

Riproduci in un ambiente isolato e con la versione specificata di spaCy, insieme al file wheel ufficiale del modello. Elenco delle dipendenze installate: private/corpus/spoken/nlp-environment.txt. Avvia dal root del progetto.

```sh
private/nlp-env/bin/python scripts/annotate-corpus.py private/corpus/spoken/processed.json private/corpus/spoken/nlp-annotations.jsonl --self-check
```

Usa un percorso di output nuovo. Mantieni il modello e i file sidecars privati. Conserva esattamente il testo visualizzato normalizzato utilizzato per calcolare gli offset.

## Integrazione finale dei brani {#final-passage-integration}

Ricondizionare ogni passaggio finale dopo le modifiche al testo. Verificare gli offset, i diritti di accesso alla fonte e l'uso editoriale prima di accettare i metadati. Conservare l'identità del registrato, l'attribuzione e i vincoli di qualità. [Test di intervallo](../../../tests/reading-annotations.test.ts)
