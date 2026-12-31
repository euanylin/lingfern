---
title: "Scelta del tipo di albero, della teoria e dell’analizzatore"
description: "Seleziona un quadro teorico e un modello locale, ripeti l’analisi e controlla nell’albero attuale quale analizzatore ha prodotto il risultato."
---

1. Inserisci una breve frase inglese nella vista sintattica di [Albero strutturale](https://lingfern.com/library/trees). Scegli Costituenti, X-barra o Struttura sintagmatica nuda e premi Invio. Confronta le strutture cambiando le impostazioni predefinite di **Teoria**.
2. Per aggiungere un modello, apri [Biblioteca](https://lingfern.com/library) → **Contenuti offline**. In **Riferimenti**, espandi **Albero sintattico**. Seleziona il modello e avvia il download. Le dipendenze necessarie vengono selezionate automaticamente.
3. Nell’editor apri **Analizzatore**. Mantieni la scelta automatica o specifica un modello installato. Scegli **Regole integrate** per ignorare i modelli.
4. Su un albero generato e non ancora modificato premi **Analizza di nuovo** e verifica **Albero attuale**. L’installazione o la scelta di un modello lascia intatto l’albero fino alla nuova analisi.

## Selezione automatica e alternative {#check}

Per gli alberi a costituenti in inglese, prima dell’analisi l’editor sceglie il primo modello compatibile e pronto nell’ordine AJ-BERT, Stanza e Charniak. Se AJ-BERT fallisce dopo l’avvio, per quel tentativo l’editor salta Stanza e prova Charniak, se installato. Per le dipendenze dà la precedenza a Stanza rispetto a UDPipe. Per le derivazioni CCG usa Hol-CCG. Se mancano risorse o la verifica fallisce, può usare le regole integrate.

Il [confronto tra gli analizzatori di inglese](doc:tree-engines) elenca i file e le dipendenze richiesti da ciascun modello.

> [!TIP]
> AJ-BERT ed entrambi i pacchetti Stanza richiedono UDPipe. Le scelte sono locali per profilo e tipo di albero. Prima del confronto salva a parte le modifiche manuali.
