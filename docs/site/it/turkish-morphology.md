---
title: "Temi e suffissi del turco"
description: "Esamina le classi dei temi e le alternanze fonetiche fornite da TRmorph e Turkish Morphology Lexicon e le istruzioni per ricostruire l’indice locale."
---

Lingfern costruisce l'indice turco locale a partire da due risorse lessicali.

- [TRmorph a fbceb11](https://github.com/coltekin/TRmorph/tree/fbceb1133fbdc51bd63693d448b7cb75672e2256) di Çağrı Çöltekin fornisce classi di radice, alternanze sonore eccezionali, classi verbo, espressioni temporali, pronomi e nomi. [Notifica MIT originale](../../../public/licenses/turkish-morphology/TRmorph-LICENSE.txt)
- [Lessico morfologico turco a 680cbe5](https://github.com/turkish-nlp-suite/turkish-morph-lexicon/tree/680cbe5b56ba98c875408d8af4214c056b567297) del turkish-nlp-suite fornisce radici per sostenitori, verbi, aggettivi e pronomi, entrate per avverbi a singola parola, composti possessivi e nomi propri. [Notifica MIT originale](../../../public/licenses/turkish-morphology/TMorph-LICENSE.txt)

Il compilatore seleziona le voci a singola parola dalle classi lessicali supportate, normalizza la maiuscolità utilizzando la grafia turca, preserva i circumflessi e trasforma le alternazioni del morfema annotate in flag. Unisce coppie di lemma e categoria identiche e conserva la fonte di ciascuna voce. L'indice dei nomi concede un'origine del nome proprio prima di un apostrofo. Può anche confermare un nome intero elencato autonomamente. Lingfern genera e classifica catene di suffissi localmente. Un'entità lessicale supporta un'analisi lessicale e non certifica ogni intermedio o interpretazione generata.

## Ricompilare offline {#rebuilding-offline}

Recupera i file elencati in `scripts/morphology-tr-sources.json` utilizzando esattamente i nomi dei file. Conserva le copie originali esterne all'applicazione. Dal root del repository con Node 24, esegui `node scripts/morphology-tr.mjs /path/to/files` per ricostruire o aggiungere `--check` per verificare gli hash delle fonti, sia i messaggi che il pacchetto fornito. I costrutti ordinari utilizzano il pacchetto integrato. I corpus di valutazione e gli analizzatori esterni sono separati dall'applicazione.
