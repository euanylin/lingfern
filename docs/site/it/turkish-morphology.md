---
title: "Temi e suffissi del turco"
description: "Esamina le classi dei temi e le alternanze fonetiche fornite da TRmorph e Turkish Morphology Lexicon e le istruzioni per ricostruire l’indice locale."
---

Lingfern crea l’indice locale del turco da due risorse lessicali.

- [TRmorph](https://github.com/coltekin/TRmorph/tree/fbceb1133fbdc51bd63693d448b7cb75672e2256) di Çağrı Çöltekin fornisce classi di temi e verbi, alternanze fonetiche eccezionali, espressioni temporali, pronomi e nomi. [Avviso MIT originale](../../../public/licenses/turkish-morphology/TRmorph-LICENSE.txt)
- Il [Turkish Morphology Lexicon](https://github.com/turkish-nlp-suite/turkish-morph-lexicon/tree/680cbe5b56ba98c875408d8af4214c056b567297) di turkish-nlp-suite fornisce radici di nomi, verbi, aggettivi e pronomi, avverbi di una sola parola, composti possessivi e nomi propri. [Avviso MIT originale](../../../public/licenses/turkish-morphology/TMorph-LICENSE.txt)

Il compilatore seleziona le voci di una sola parola nelle categorie ammesse, uniforma maiuscole e minuscole secondo l’ortografia turca, conserva i circonflessi e codifica le alternanze annotate del tema. Unisce le coppie identiche di lemma e categoria conservandone la fonte. L’indice dei nomi propri riconosce il tema prima dell’apostrofo e può confermare un nome intero registrato a parte. Lingfern genera e ordina in locale le catene di suffissi. Una voce lessicale sostiene un’analisi senza garantire ogni forma intermedia o interpretazione generata.

## Ricompilare offline {#rebuilding-offline}

Conserva gli originali fuori dall’applicazione con i nomi indicati in `scripts/morphology-tr-sources.json`. Dalla radice del repository esegui `node scripts/morphology-tr.mjs /path/to/files` nell’ambiente Node.js del progetto per ricreare il pacchetto. Aggiungi `--check` per verificare gli hash delle fonti, i due avvisi e il pacchetto distribuito. La compilazione ordinaria usa il pacchetto incluso. I corpora di valutazione e gli analizzatori esterni restano separati dall’applicazione.
