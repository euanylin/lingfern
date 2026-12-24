---
title: "Modifica, salvataggio ed esportazione degli alberi"
description: "Sposta i nodi e conserva una copia modificabile in JSON. Esporta il diagramma in SVG, PNG o PDF oppure inserisci il codice LaTeX in un articolo."
---

1. Apri un albero in [Albero strutturale](https://lingfern.com/library/trees) e conserva una copia dell’analisi originale. Fai clic destro o tieni premuto un nodo per rinominarlo, aggiungere o eliminare nodi.
2. Attiva **Movimento**, trascina il costituente sul nuovo nodo padre ed esci con `Esc`. Controlla posizione e ordine delle parole. Se necessario usa **Annulla**.
3. Premi **Salva** e assegna un nome riconoscibile. Ritrova l’albero nella cronologia in alto in [Biblioteca](https://lingfern.com/library).
4. Premi **Esporta**. Scegli JSON per continuare a modificare, SVG, PNG o PDF per le diapositive e LaTeX per un articolo. I nomi di file lunghi vengono abbreviati e completati con un breve codice. Puoi cambiare il nome prima di salvare senza modificare l’albero.

In **Esporta**, fai clic sull’estensione accanto al nome del file e scegli **LaTeX**.

- **Inserire l’albero in un articolo** — Scegli **Copia preambolo** e incolla il contenuto prima di `\begin{document}`. Poi scegli **Copia codice dell’albero** e incolla il codice dove vuoi che appaia l’albero.
- **Compilare solo l’albero** — Scegli **Copia documento intero** e incolla il contenuto in un file `.tex` vuoto oppure scegli **Scarica** per salvare lo stesso codice sorgente. Compila il file con XeLaTeX.

## Verificare spostamenti e dipendenze {#check}

Nell’albero a costituenti attiva **Frecce di movimento** in **Stile** per controllare la traccia e il punto di arrivo. In quello delle dipendenze uno spostamento cambia la testa e conserva l’ordine delle parole.

Controlla [le regole di modifica per ciascun tipo di albero](doc:structure-tree) prima di intervenire sulla struttura.

> [!TIP]
> La bozza senza nome rimane sul dispositivo. Dagli un nome o esporta e verifica il JSON prima di cambiare dispositivo. Un’immagine non conserva tutti i dati per la modifica.
