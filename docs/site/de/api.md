---
title: "API-Schlüssel und Modell für den KI-Assistenten einrichten"
description: "Hinterlege Zugangsdaten, wähle das Protokoll und teste den Modellabruf und die Textgenerierung getrennt, um ausbleibende Antworten einzugrenzen."
---

1. Öffne [Einstellungen](https://lingfern.com/settings) → [KI-Assistent](https://lingfern.com/settings/assistant). Wähle unter **API-Schlüssel** den Eintrag **Schlüssel hinzufügen**. Prüfe Anbieter und Endpunkt und gib den Schlüssel nur im vorgesehenen Feld ein.
2. Wähle für OpenAI und kompatible Dienste im Menü **API** je nach Anbieter Chat Completions oder Responses. Speichere mit **Schlüssel hinzufügen**. Mit **Verfügbare Modelle abrufen** aktualisierst du die Liste.
3. Markiere die gewünschten Modelle und wähle **Ausgewählte Modelle hinzufügen**. Für die manuelle Eingabe wähle **Modell-ID eingeben**, gib die ID ein und klicke auf **Modell hinzufügen**.
4. Lege unter **Modelle nach Funktion** für **Schreiben** das Modell der Seitenleiste fest. Für die Bewertung von Lesen und Hören kannst du ein gemeinsames oder getrennte Modelle verwenden.
5. Klappe **Generierung testen** auf, prüfe das Modell und wähle **Textantwort**. Wenn du dafür Guthaben verwenden möchtest, starte den Test mit **Generierung testen**.

## Wenn ein aufgeführtes Modell nicht antwortet {#check}

Modellliste und Texterzeugung laufen über getrennte Anfragen. Prüfe, ob der Schlüssel aktiv ist und Protokoll, Modell-ID und Guthaben stimmen. Gib Schlüssel nie in Chats oder Fehlerberichten an.

Für Modelle eines anderen Clients kannst du [einen externen Agenten koppeln](doc:external-agent).

> [!TIP]
> Die normale Synchronisierung und das Profil-ZIP enthalten keine Schlüssel. Verwende zur Übertragung **Verschlüsselte Schlüsselsicherung** und bewahre die verschlüsselte Datei getrennt von der Passphrase auf.
