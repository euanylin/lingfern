---
title: "Configurazione della chiave API e del modello di IA"
description: "Aggiungi le credenziali, seleziona il protocollo e prova separatamente l’elenco dei modelli e la generazione di testo per individuare la causa di una mancata risposta."
---

1. In [Impostazioni](https://lingfern.com/settings) → [Assistente IA](https://lingfern.com/settings/assistant) scegli **Aggiungi chiave** sotto **Chiavi API**. Verifica fornitore e indirizzo del servizio. Inserisci la chiave solo nel campo dedicato.
2. Per OpenAI e i servizi compatibili, scegli Chat Completions o Responses dal menu **API** in base alle indicazioni del fornitore. Premi **Aggiungi chiave** per salvarla. Per aggiornare l’elenco, scegli **Ottieni i modelli disponibili**.
3. Spunta i modelli che vuoi usare e premi **Aggiungi modelli selezionati**. In alternativa, digita l’ID del modello fornito dal servizio nel campo **Inserisci un ID modello** e premi **Aggiungi modello**.
4. In **Modelli per funzionalità**, scegli il modello della barra laterale per **Scrittura**. Per correggere lettura e ascolto puoi usare il modello predefinito o modelli separati.
5. Espandi **Prova generazione**, controlla il modello e scegli **Risposta testuale**. Se accetti di consumare credito, premi **Prova generazione** per avviare la prova.

## Se un modello in elenco non risponde {#check}

Elencare i modelli e generare testo sono richieste diverse. Controlla che la chiave sia attiva e verifica protocollo, ID del modello e credito. Non incollare chiavi in chat o segnalazioni di errori.

Per usare un modello fornito da un altro client, [associa un agente esterno](doc:external-agent).

> [!TIP]
> La sincronizzazione ordinaria e lo ZIP del profilo escludono le chiavi. Per trasferirle usa **Backup cifrato delle chiavi** e conserva il file cifrato separato dalla frase segreta.
