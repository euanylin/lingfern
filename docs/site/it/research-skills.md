---
title: "Origine degli strumenti di ricerca in linguistica applicata"
description: "Identifica la versione originale delle competenze di ricerca incluse in Scrittura, gli adattamenti per il browser, le verifiche e i crediti."
---

Questa versione adattata per il browser utilizza il codice scritto da Euan [upstream commit 03d44e3](https://github.com/euanylin/applied-linguistics-research-skill-pack/tree/03d44e3b5fc80066862146d348650270cdda707a). Il materiale originale rimane nella sua forma originale. La licenza Lingfern non permette la riutilizzazione di tale materiale.

Per riprodurre la versione originale, esegui `python3 scripts/build_skill_pack.py` in un checkout pulito di quel commit, poi `python3 tests/verify_package.py --archive outputs/distribution/applied-linguistics-skills.pyz`. L'hash SHA-256 dell'installer è `680357273c093c854a245f291467c61a79dc4aec4e379a2b75385bc25f2b0076`.

- Le voci 13 utilizzano i nomi e le descrizioni delle competenze dell'installer. Le istruzioni per il browser sostituiscono i comandi del shell locale con indicazioni per compiti e le dimensioni di revisione provenienti da `scripts/decisions.py` (`TASKS`). Mantenere l'ordine di registrazione Lingfern esistente per preservare gli ID delle competenze salvati.
- I riferimenti combinano indicazioni per il progetto con `AXES`, `CONTRASTS` e i controlli di sezione e astratti correlati da `scripts/writing_rules.py`. Il modello li applica al testo fornito. Il browser esegue controlli Python.
- I file della rivista rappresentano i cinque insiemi parziali di regole in `payload/journals/*.json`. Conservare, durante l'aggiornamento, la categoria, la fonte, la data, l'applicabilità e lo stato di verifica di ogni regola. Un'immagine non può stabilire la conformità attuale.
