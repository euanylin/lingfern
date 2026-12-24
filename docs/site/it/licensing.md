---
title: "Licenze del codice, della documentazione e dei materiali di Lingfern"
description: "Distingui i termini delle opere originali e delle risorse esterne, comprese le attribuzioni per il riuso di modelli, testi, immagini e registrazioni."
---

Il codice, la documentazione, i materiali didattici e le opere grafiche di Lingfern non sono tutti soggetti allo stesso licenziamento. I termini seguenti si applicano solamente ai diritti controllati dai rispettivi autori di Lingfern. La presenza di un file in questo repository non costituisce titolo di proprietà e non annulla una notifica più specifica.

## Ambito di ciascuna licenza {#what-each-licence-covers}

| Materiale | Termini |
|---|---|
| Software sviluppato da Lingfern, compreso del codice logico, degli strumenti di costruzione e preparazione, dei test, dei protocolli di stile e della configurazione funzionale | [Licenza Apache 2.0](../../../LICENSE). Conserva le relative notifiche di copyright, licenza e attribuzione. Il codice di terze parti integrato mantiene i propri termini. |
| Documentazione autonoma di Lingfern e testi non codificati originali, compresi l'interfaccia, testi istruzionali e spiegativi originali | [CC BY 4.0](../../../LICENSES/CC-BY-4.0.txt). Attribuisci i contributi e il progetto, fornisci il collegamento alla licenza e indica le modifiche. Il software che contiene una stringa è licenziato separatamente come codice. |
| Codice di terze parti, dizionari, passaggi, citazioni, registrazioni, trascrizioni, fonti, modelli e output soggetti a termini separati | I termini applicabili per fonte o per componente. Le licenze di Lingfern non li sostituiscono o rimuovono le restrizioni esistenti. I materiali di dominio pubblico non acquisiscono nuove restrizioni in questo caso. |
| Nome, simbolo e icone di marca derivate di Lingfern | La politica separata [brand policy](../../../BRAND.md). Questi opere non ricevono un'approvazione generale Apache o CC BY. |

Le traduzioni di opere di terze parti e testi citati non costituiscono automaticamente contenuti proprietari di Lingfern. Le restrizioni esistenti relative all'origine, ai contribuenti, all'edizione e ai territori rimangono in vigore. Il semplice fatto che un record di preparazione sia incluso non implica che la fonte sia stata approvata per la distribuzione o l'uso in un lezione.

## Attribuzione {#attribution}

Progetto: **Lingfern**  
Contributori: **Contributori di Lingfern**  
Link del progetto: **https://lingfern.com**  
Repository di origine: **https://github.com/euanylin/lingfern**

Usa il collegamento del progetto nell'attribuzione. Vedere il [guida sulla privacy e sui dati](../../../README.md#readme-privacy) per i limiti del servizio.

Per software licenziato con Apache, conservare le notifiche richieste dal licenziamento e dal documento fornito [NOTICE](../../../NOTICE). NOTIZIE include il nome Lingfern e il collegamento al progetto come attribuzione informativa. Non richiede un badge, pubblicità o approvazione preliminare e non introduce restrizioni relative all'uso commerciale o altre condizioni di licenza.

Per la documentazione e il contenuto originale non codificato coperto dalla licenza CC BY, un credito pratico è:

> Basato su Lingfern dei contributi di Lingfern — <https://lingfern.com> — CC BY 4.0: <https://creativecommons.org/licenses/by/4.0/>. Modifiche: descrivi le tue modifiche.

Usare un riconoscimento adeguato al mezzo in base alla licenza effettiva. Questo esempio non è testo obbligatorio né costituisce un'approvazione. Non deve sostituire il riconoscimento dovuto all'autore di un terzo.

Il messaggio di copyright “2026 Lingfern contributors” identifica contributi gestiti dal progetto. Non afferma il diritto di proprietà su lavori di terze parti né identifica un ente giuridico separato.

## Materiali di terzi {#third-party-material}

Mantieni i crediti, i file di licenza e le notifiche specifiche per la fonte con qualsiasi materiale che redistribuisci. Inizia con le [notifiche sui dipendenti di contenuto e esecuzione](../../../public/THIRD_PARTY_NOTICES.md) e [notifiche sui dipendenti di sviluppo](../../../Dependency_Notices.md), poi verifica le notifiche accanto al testo, al dizionario o alla registrazione specifica.

Il [catalogo dei crediti](../../../content/about-credits.json) elenca le dipendenze dirette, i componenti integrati, i loro ruoli, i repository upstream e gli identificatori delle licenze. Fornisce le informazioni per la pagina "About" e per le notifiche generate sui componenti. Il [documento relativo al parser](../../../public/THIRD_PARTY_NOTICES.md#vendored-and-adapted-components) collega le fonti e le notifiche conservate per gli engine, i modelli e i runtimes.

L'indice [delle versioni dei pacchetti](../../../content/about-packages.json) elenca i pacchetti trovati nelle costruzioni dell'applicazione e dei worker. Un pacchetto può avere più voci sotto il suo nome quando diverse copie integrate contengono avvisi diversi. I [messaggi sui dipendenti installati](../../../public/THIRD_PARTY_NOTICES.md) conservano anche i record per i pacchetti installati esclusi dal codice in esecuzione.

| Componente | Record di origine e adattamento |
| --- | --- |
| Controlli di layout e editor di Word | [HarfBuzz](../../../public/licenses/@docx-editor.dev__core@2.43.0/licenses/HarfBuzz-COPYING.txt), [harfbuzzjs](../../../public/licenses/@docx-editor.dev__core@2.43.0/THIRD_PARTY_NOTICES.md), [Material Symbols](../../../public/licenses/@docx-editor.dev__react@2.43.0/licenses/MaterialSymbols-NOTICE.md) e [shadcn/ui](../../../public/licenses/@docx-editor.dev__react@2.43.0/licenses/shadcn-ui-MIT.md). |
| Rendering DOT | [HPCC WebAssembly](../../../public/licenses/@hpcc-js__wasm-graphviz@1.32.1/THIRD-PARTY-NOTICES.txt) include i componenti Graphviz, Expat, zlib e Emscripten. |
| Parseri inglesi opzionali | [Stanza constituency](../../../public/resources/tree-stanza-v1/README.md), [Stanza dependency](../../../public/resources/tree-dependency-v1/README.md) e [Hol-CCG](../../../public/resources/tree-hol-ccg-v1/README.md). Entrambi i pacchetti Stanza si riferiscono a termini separati per i vettori di parole. |
| Dizionari integrati di formazione di parole | [Inglese](../../../public/licenses/english-morphology/README.md), [Francese](../../../public/licenses/french-morphology/README.md), [Italiano, Spagnolo e Portoghese](../../../public/licenses/romance-morphology/README.md), [Tedesco, Russo, Polacco, Ungherese e Finlandese](../../../public/licenses/paradigm-morphology/README.md), [Malese e Indonesiano](../../../public/licenses/malindo-morphology/README.md), [Turco](../../../public/licenses/turkish-morphology/README.md) e [le altre 13 lingue](../../../public/licenses/multilingual-morphology/README.md). |
| Validazione dello schema JSON nel browser | [@cfworker/json-schema](../../../public/licenses/@cfworker__json-schema@4.1.1/LICENSE.md), inclusa nel SDK MCP. |

Il pacchetto opzionale [AJ-BERT pack](../../../public/resources/tree-aj-bert-v1/README.md) contiene il [BSD-2-Clause notice](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt), i [termini Apache-2.0 per BERT](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt) e una [descrizione della conversione](../../../public/resources/tree-aj-bert-v1/NOTICE.txt). Utilizza i file [UDPipe e il modello](../../../public/resources/tree-parser-v1/README.md) installati separatamente. Può quindi fare riferimento a [Charniak](../../../public/resources/tree-constituency-v1/README.md). È necessario rispettare le specifiche di ciascun componente. Prima della distribuzione commerciale, è necessario verificare separatamente le modalità di distribuzione e l’origine dei dati utilizzati. Queste notifiche non conferiscono accesso ai dati del Penn Treebank.

L'editor del tree structure utilizza il modello extra-small da [Efficient Language Detector](https://github.com/nitotm/efficient-language-detector-js) per la rilevazione linguistica su dispositivo. Il suo [licenza Apache-2.0](../../../public/licenses/eld@2.1.1/LICENSE) è inclusa nell'applicazione. I file PDF possono incorporare Fern Tree Bold, una versione ridotta del [DejaVu Sans Bold 2.37](https://dejavu-fonts.github.io/). Vedi il [copyright e licenza della font](../../../public/licenses/fern-tree/LICENSE).

L’esportazione degli alberi in LaTeX usa sottoinsiemi rinominati di Noto Sans, Noto Sans CJK SC e Plangothic. [Diritti d’autore dei caratteri e SIL Open Font License](../../../public/licenses/fern-tree-latex/OFL.txt).

L'algoritmo [Java tidy-tree originale](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8) dichiara il suo codice in dominio pubblico nel commento della fonte. La [versione in JavaScript utilizzata da Lingfern](https://github.com/stetrevor/non-layered-tidy-tree-layout) dichiara MIT, e il [suo avviso MIT originale](../../../public/licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE) è conservato.

<a id="pending-provenance-checks"></a>

### Origine delle regole per individuare la testa del sintagma {#phrase-head-rule-provenance}

Lingfern utilizza heuristiche basate su testate di frasi di tipo primario, basate su categorie grammaticali e sulla posizione dei componenti. I principi di bracketing del Penn Treebank II definiscono il vocabolario delle etichette. [Implementazione della testata di frasi](../../../src/shared/tree-forms.ts) · [Guidelines del Penn Treebank II](https://languagelog.ldc.upenn.edu/myl/PennTreebank1995.pdf)

Dati, credenziali e prove private del training non sono concessi per la pubblicazione in base a questi termini. La versione pubblica non contiene alcuna autorizzazione all'accesso ai record di apprendimento o ai servizi collegati di un utente.

## Testi delle licenze {#licence-texts}

I testi standard sono conservati inalterati in [LICENSE](../../../LICENSE) e [LICENSES/CC-BY-4.0.txt](../../../LICENSES/CC-BY-4.0.txt). I loro termini, insieme alle avvisi specifici applicabili, sono autorevoli. Nessuna condizione aggiuntiva del progetto li sovrappone.
