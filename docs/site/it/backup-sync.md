---
title: "Backup del profilo e sincronizzazione con GitHub"
description: "Esporta il profilo in ZIP e verifica i dati sincronizzati. Prepara separatamente gli alberi senza nome, le versioni dei documenti e le risorse offline."
---

1. Sul vecchio dispositivo apri [Impostazioni](https://lingfern.com/settings) → **Backup**, verifica il profilo e scegli **Scarica backup**. Dai allo ZIP un nome chiaro e proteggilo perché non è cifrato.
2. Esporta gli alberi senza nome in JSON e i documenti Word grandi in DOCX. Per le chiavi usa **Backup cifrato delle chiavi**. Reinstalla i pacchetti e l’audio sul nuovo dispositivo.
3. Importa lo ZIP dall’area di backup del nuovo dispositivo. Verifica nome e numero di elementi prima di ripristinare in un profilo separato. Controlla cronologia, preferiti, documenti e revisioni.
4. Per sincronizzare regolarmente collega GitHub, conferma il profilo dell’account e associa un repository privato dedicato. Verificalo, premi **Sincronizza ora** e controlla l’ora dell’ultima sincronizzazione riuscita.

![Comandi per scaricare o ripristinare un backup sotto il profilo attivo](/docs-media/it/backup-sync.webp)

## Verificare i dati trasferiti {#check}

Confronta sui due dispositivi una risposta inviata, un preferito e un documento. Lo ZIP esclude le chat con l’assistente e le bozze di alberi senza nome. La sincronizzazione automatica tralascia parte della cronologia di scrittura.

Per ritrovare una modifica specifica, [consulta la cronologia del documento](doc:restore) sul dispositivo precedente.

> [!TIP]
> Domande, risposte originali, documenti supportati e chat salvate possono essere caricati nel repository privato. Conserva i vecchi dati e il backup fino al termine delle verifiche.
