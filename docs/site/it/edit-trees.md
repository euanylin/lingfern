---
title: "Modifica, salvataggio ed esportazione degli alberi"
description: "Sposta i nodi e conserva una copia modificabile in JSON. Esporta il diagramma in SVG, PNG o PDF oppure inserisci il codice LaTeX in un articolo."
---

1. Apri un albero in [Albero strutturale](https://lingfern.com/library/trees) e conserva una copia dell’analisi originale. Fai doppio clic su un nodo per modificarne l’etichetta. Per aggiungere o eliminare nodi, apri il menu con un clic destro, una pressione prolungata o `Shift+F10`.
2. Se è disponibile l’opzione **Movimento**, attivala. Trascina il costituente sul nuovo nodo padre e premi `Esc` per uscire. Controlla la posizione e l’ordine delle parole. Se necessario usa **Annulla**.
3. Premi **Salva** e assegna un nome riconoscibile. Apri **Cronologia** in alto in [Biblioteca](https://lingfern.com/library). Se più dispositivi hanno salvato alberi diversi con lo stesso nome, espandi **Alberi salvati con questo nome su altri dispositivi** e scarica in formato JSON le copie da conservare.
4. Premi **Esporta**. Scegli JSON per continuare a modificare, SVG, PNG o PDF per le diapositive e LaTeX per un articolo. Se il nome del file proposto è troppo lungo, Lingfern lo abbrevia e aggiunge un breve codice. Puoi cambiare il nome prima di salvare senza modificare l’albero.

In **Esporta**, fai clic sull’estensione accanto al nome del file e scegli **LaTeX**.

- **Inserire l’albero in un articolo** — Scegli **Copia preambolo** e incolla il contenuto prima di `\begin{document}`. Poi scegli **Copia codice dell’albero** e incolla il codice dove vuoi che appaia l’albero.
- **Compilare solo l’albero** — Scegli **Copia documento intero** e incolla il contenuto in un file `.tex` vuoto oppure scegli **Scarica** per salvare lo stesso codice sorgente. Compila il file con XeLaTeX.

## Verificare spostamenti e dipendenze {#check}

Nell’albero a costituenti attiva **Frecce di movimento** in **Stile** per controllare la traccia e il punto di arrivo. L’opzione compare solo se nella vista corrente si può visualizzare una relazione di movimento o un collegamento tra nodi foglia. Nell’albero delle dipendenze uno spostamento cambia la testa e conserva l’ordine delle parole.

Controlla [le regole di modifica per ciascun tipo di albero](doc:structure-tree) prima di intervenire sulla struttura.

> [!TIP]
> La bozza senza nome rimane sul dispositivo. Dalle un nome o esporta e verifica il JSON prima di cambiare dispositivo. Un’immagine non conserva tutti i dati per la modifica.
