---
title: "Licenze del codice, della documentazione e dei materiali di Lingfern"
description: "Distingui i termini delle opere originali e delle risorse esterne, comprese le attribuzioni per il riuso di modelli, testi, immagini e registrazioni."
---

Il codice, la documentazione, i materiali didattici e le opere grafiche di Lingfern non sono tutti soggetti alla stessa licenza. I termini seguenti si applicano solamente ai diritti controllati dai rispettivi autori di Lingfern. La presenza di un file in questo repository non costituisce titolo di proprietà e non annulla un avviso più specifico.

## Ambito di ciascuna licenza {#what-each-licence-covers}

| Materiale | Condizioni d’uso |
|---|---|
| Software sviluppato da Lingfern, compresi la logica del programma, gli strumenti di compilazione e preparazione, i test, gli stili e la configurazione funzionale | [Licenza Apache 2.0](../../../LICENSE). Conserva gli avvisi di copyright, licenza e attribuzione applicabili. Il codice di terze parti integrato mantiene le proprie condizioni. |
| Documentazione redatta da Lingfern e testi originali esterni al codice, compresi i testi originali dell’interfaccia, le istruzioni e le spiegazioni | [CC BY 4.0](../../../LICENSES/CC-BY-4.0.txt). Cita i collaboratori e il progetto, inserisci il link alla licenza e indica le modifiche. Al software che contiene una stringa di testo si applica una licenza distinta per il codice. |
| Codice di terze parti, dizionari, brani, citazioni, registrazioni, trascrizioni, caratteri tipografici, modelli e risultati soggetti a condizioni separate | Si applicano le condizioni di ciascuna fonte o componente. Le licenze di Lingfern non le sostituiscono né rimuovono le restrizioni esistenti. Al materiale di pubblico dominio non si aggiungono nuove restrizioni. |
| Il nome, il simbolo e le icone derivate del marchio Lingfern | Si applicano le [regole specifiche per il marchio](../../../BRAND.md). Queste opere non ricevono una licenza generale Apache o CC BY. |

Le traduzioni di opere di terzi e le citazioni non sono automaticamente di proprietà di Lingfern. Restano in vigore le restrizioni relative alla fonte, ai collaboratori, all’edizione e al territorio. La presenza di una scheda di preparazione non implica di per sé che la fonte sia stata approvata per la distribuzione o l’uso in una lezione.

## Attribuzione {#attribution}

Progetto: **Lingfern**  
Contributori: **Lingfern contributors**\
Link del progetto: **https://lingfern.com**  
Repository di origine: **https://github.com/euanylin/lingfern**

Includi il link al progetto nell’attribuzione. Per i limiti del servizio consulta la [guida ai dati e alla privacy](../../../README.md#readme-privacy).

Per il software con licenza Apache conserva gli avvisi richiesti dalla licenza e il file [NOTICE](../../../NOTICE) fornito. NOTICE riporta il nome di Lingfern e il link al progetto a titolo informativo. Non richiede distintivi, pubblicità o autorizzazioni preventive e non impone restrizioni all’uso commerciale né altre condizioni di licenza.

Ecco un esempio di attribuzione per la documentazione e i testi originali esterni al codice coperti dalla licenza CC BY.

> Basato su Lingfern, opera dei contributori di Lingfern — <https://lingfern.com> — CC BY 4.0: <https://creativecommons.org/licenses/by/4.0/>. Modifiche: descrivi le tue modifiche.

Usare un riconoscimento adeguato al mezzo in base alla licenza effettiva. Questo esempio non è testo obbligatorio né costituisce un'approvazione. Non deve sostituire il riconoscimento dovuto agli autori delle opere di terzi.

L’avviso di copyright “2026 Lingfern contributors” identifica contributi gestiti dal progetto. Non afferma il diritto di proprietà su lavori di terze parti né identifica un ente giuridico separato.

## Materiali di terzi {#third-party-material}

Conserva i crediti originali, i file di licenza e gli avvisi specifici delle fonti insieme al materiale che ridistribuisci. Consulta prima gli [avvisi sui contenuti e sulle dipendenze di esecuzione](../../../public/THIRD_PARTY_NOTICES.md) e gli [avvisi sulle dipendenze di sviluppo](../../../Dependency_Notices.md), poi verifica gli avvisi allegati al testo, al dizionario o alla registrazione.

Il [catalogo dei crediti](../../../content/about-credits.json) elenca le dipendenze dirette, i componenti inclusi, le loro funzioni, i repository di origine e gli identificatori delle licenze. Fornisce i dati per la pagina «Informazioni» e per gli avvisi generati sui componenti. Le [note sui pacchetti di analisi sintattica](../../../public/THIRD_PARTY_NOTICES.md#vendored-and-adapted-components) rimandano alle fonti e agli avvisi conservati per i motori, i modelli e gli ambienti di esecuzione.

L’[indice dei pacchetti indiretti](../../../content/about-packages.json) elenca i pacchetti inclusi nelle build dell’applicazione e del Worker. Lo stesso pacchetto può comparire più volte se le copie incluse riportano avvisi diversi. Gli [avvisi sulle dipendenze installate](../../../public/THIRD_PARTY_NOTICES.md) conservano anche le informazioni sui pacchetti installati esclusi dal codice in esecuzione.

| Componente | Record di origine e adattamento |
| --- | --- |
| Impaginazione dei documenti Word e comandi dell’editor | [HarfBuzz](../../../public/licenses/@docx-editor.dev__core@2.43.0/licenses/HarfBuzz-COPYING.txt), [harfbuzzjs](../../../public/licenses/@docx-editor.dev__core@2.43.0/THIRD_PARTY_NOTICES.md), [Material Symbols](../../../public/licenses/@docx-editor.dev__react@2.43.0/licenses/MaterialSymbols-NOTICE.md) e [shadcn/ui](../../../public/licenses/@docx-editor.dev__react@2.43.0/licenses/shadcn-ui-MIT.md). |
| Rendering DOT | [HPCC WebAssembly](../../../public/licenses/@hpcc-js__wasm-graphviz@1.32.1/THIRD-PARTY-NOTICES.txt) include i componenti Graphviz, Expat, zlib e Emscripten. |
| Analizzatori opzionali per l’inglese | [Analisi in costituenti con Stanza](../../../public/resources/tree-stanza-v1/README.md), [analisi delle dipendenze con Stanza](../../../public/resources/tree-dependency-v1/README.md) e [Hol-CCG](../../../public/resources/tree-hol-ccg-v1/README.md). Ai vettori di parole di entrambi i pacchetti Stanza si applicano condizioni d’uso distinte. |
| Dizionari integrati per la formazione delle parole | [Inglese](../../../public/licenses/english-morphology/README.md), [francese](../../../public/licenses/french-morphology/README.md), [italiano, spagnolo e portoghese](../../../public/licenses/romance-morphology/README.md), [tedesco, russo, polacco, ungherese e finlandese](../../../public/licenses/paradigm-morphology/README.md), [malese e indonesiano](../../../public/licenses/malindo-morphology/README.md), [turco](../../../public/licenses/turkish-morphology/README.md) e [altre 13 lingue](../../../public/licenses/multilingual-morphology/README.md). |
| Validazione dello schema JSON nel browser | [@cfworker/json-schema](../../../public/licenses/@cfworker__json-schema@4.1.1/LICENSE.md), incluso nell’SDK MCP. |

Il [pacchetto facoltativo AJ-BERT](../../../public/resources/tree-aj-bert-v1/README.md) include l’[avviso BSD-2-Clause](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt), le [condizioni Apache-2.0 per BERT](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt) e una [descrizione della conversione](../../../public/resources/tree-aj-bert-v1/NOTICE.txt). Usa i [file e il modello UDPipe](../../../public/resources/tree-parser-v1/README.md) installati separatamente e, se necessario, può ricorrere a [Charniak](../../../public/resources/tree-constituency-v1/README.md). Conserva le condizioni di ciascun componente. Prima di una distribuzione commerciale, verifica separatamente il contenuto effettivo della distribuzione e la provenienza dei dati di addestramento. Questi avvisi non danno accesso ai dati del Penn Treebank.

L’editor degli alberi di struttura usa il modello extra-small di [Efficient Language Detector](https://github.com/nitotm/efficient-language-detector-js) per identificare la lingua sul dispositivo. La sua [licenza Apache-2.0](../../../public/licenses/eld@2.1.1/LICENSE) è inclusa nell’applicazione. I file PDF esportati possono incorporare Fern Tree Bold, un sottoinsieme rinominato di [DejaVu Sans Bold 2.37](https://dejavu-fonts.github.io/). Consulta le [informazioni sul copyright e sulla licenza del carattere](../../../public/licenses/fern-tree/LICENSE).

L’esportazione degli alberi in LaTeX usa sottoinsiemi rinominati di Noto Sans, Noto Sans CJK SC e Plangothic. [Diritti d’autore dei caratteri e SIL Open Font License](../../../public/licenses/fern-tree-latex/OFL.txt).

L’intestazione del file sorgente dell’[algoritmo tidy-tree originale in Java](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8) dichiara il codice di pubblico dominio. Il [port in JavaScript usato da Lingfern](https://github.com/stetrevor/non-layered-tidy-tree-layout) indica la licenza MIT e conserva l’[avviso MIT originale](../../../public/licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE).

<a id="pending-provenance-checks"></a>

### Origine delle regole per individuare la testa del sintagma {#phrase-head-rule-provenance}

Lingfern individua la testa di un sintagma con euristiche proprie basate sulle categorie grammaticali e sulla posizione dei costituenti. Le linee guida per la parentesizzazione del Penn Treebank II descrivono le etichette utilizzate. [Implementazione della scelta della testa](../../../src/shared/tree-forms.ts) · [Linee guida del Penn Treebank II](https://languagelog.ldc.upenn.edu/myl/PennTreebank1995.pdf)

Queste condizioni non autorizzano la pubblicazione dei dati privati di apprendimento, delle credenziali o della documentazione privata di supporto. Il codice sorgente pubblico non autorizza l’accesso ai dati di apprendimento o ai servizi collegati di un utente.

## Testi delle licenze {#licence-texts}

I testi ufficiali sono conservati senza modifiche in [LICENSE](../../../LICENSE) e [LICENSES/CC-BY-4.0.txt](../../../LICENSES/CC-BY-4.0.txt). Fanno fede le loro condizioni e gli avvisi specifici applicabili. Nessuna condizione aggiuntiva del progetto può prevalere su di essi.
