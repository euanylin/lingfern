---
title: "Costruzione e analisi degli alberi sintattici in inglese"
description: "Analizza «The birds sing.» per costituenti e per dipendenze. Individua il sintagma nominale e quello verbale e osserva il rapporto tra soggetto e verbo."
---

1. Apri [Albero strutturale](https://lingfern.com/library/trees). Se il titolo è **Albero morfologico**, selezionalo per passare a **Albero sintattico**. Scegli un albero a costituenti.
2. Scrivi `The birds sing.` e premi `Invio`. Per andare a capo usa `Maiusc+Invio`.
3. Leggi le parole alla base dell’albero. Controlla l’ordine e il punto finale. Segui i rami verso l’alto per trovare il sintagma nominale `The birds` e `sing` nel sintagma verbale.
4. Apri **Analizzatore** e consulta **Albero attuale** per sapere quale analizzatore è stato usato. Per conservare l’albero, premi **Salva** e dagli un nome.

![Albero dei costituenti di The birds sing. con The e birds nello stesso ramo](/docs-media/it/syntax.webp)

## Costituenti e dipendenze {#check}

I rami di `The` e `birds` si incontrano nel nodo `NP`. L’intero sintagma nominale funge da soggetto. Allo stesso livello, `VP` indica il sintagma verbale.

Passa all’albero delle dipendenze. L’etichetta `nsubj` indica che `birds` è il soggetto di `sing`. L’etichetta `det` identifica `The` come determinante di `birds`.

Per confrontare i risultati, [verifica quale analizzatore è stato usato](doc:parsers). Per una tesi puoi [modificare i nodi ed esportare il codice LaTeX](doc:edit-trees).

> [!TIP]
> L’inglese si può analizzare in locale. Se manca un analizzatore locale per la lingua o il tipo di albero, Invio può trasmettere il testo all’assistente configurato. Leggi prima l’avviso.
