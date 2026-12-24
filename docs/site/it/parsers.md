---
title: "Scelta del tipo di albero, della teoria e dell’analizzatore"
description: "Seleziona un quadro teorico e un modello locale, ripeti l’analisi e controlla nell’albero attuale quale analizzatore ha prodotto il risultato."
---

1. Inserisci una breve frase inglese nella vista sintattica di [Albero strutturale](https://lingfern.com/library/trees). Scegli un tipo di albero e confronta le strutture cambiando le impostazioni predefinite di **Teoria**.
2. Per aggiungere un modello, apri [Biblioteca](https://lingfern.com/library) → **Contenuti offline**. In **Riferimenti**, espandi **Albero sintattico**. Seleziona il modello e avvia il download. Le dipendenze necessarie vengono selezionate automaticamente.
3. Nell’editor apri **Analizzatore**. Mantieni la scelta automatica o specifica un modello installato. Scegli **Regole integrate** per ignorare i modelli.
4. Su un albero generato e non ancora modificato premi **Analizza di nuovo** e verifica **Albero attuale**. L’installazione o la scelta di un modello lascia intatto l’albero fino alla nuova analisi.

## Selezione automatica e alternative {#check}

Sui dispositivi compatibili l’analisi dei costituenti inglesi prova i modelli disponibili nell’ordine AJ-BERT, Stanza e Charniak. Per le dipendenze usa prima Stanza e poi UDPipe. CCG usa Hol-CCG. Se mancano risorse o un controllo fallisce, si può tornare alle regole.

Il [confronto tra gli analizzatori di inglese](doc:tree-engines) elenca i file richiesti da ciascun modello.

> [!TIP]
> AJ-BERT ed entrambi i pacchetti Stanza richiedono UDPipe. Le scelte sono locali per profilo e tipo di albero. Prima del confronto salva a parte le modifiche manuali.
