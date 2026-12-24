---
title: "API-Schlüssel und Modell für den KI-Assistenten einrichten"
description: "Hinterlege Zugangsdaten, wähle das Protokoll und teste den Modellabruf und die Textgenerierung getrennt, um ausbleibende Antworten einzugrenzen."
---

1. Öffne [Einstellungen](https://lingfern.com/settings) → [KI-Assistent](https://lingfern.com/settings/assistant). Wähle unter **API-Schlüssel** den Eintrag **Schlüssel hinzufügen**. Prüfe Anbieter und Endpunkt und gib den Schlüssel nur im vorgesehenen Feld ein.
2. Wähle für OpenAI und kompatible Dienste im Menü **API** je nach Anbieter Chat Completions oder Responses. Speichere und wähle **Verfügbare Modelle abrufen** oder trage die Modell-ID laut Anbieter ein.
3. Weise unter **Modelle nach Funktion** der Seitenleiste ein Modell zu. Für die Bewertung von Lesen und Hören kannst du ein gemeinsames oder getrennte Modelle verwenden.
4. Wenn du mit dem Verbrauch von Guthaben einverstanden bist, fordere mit **Generierung testen** eine kurze Antwort an.

## Wenn ein aufgeführtes Modell nicht antwortet {#check}

Modellliste und Texterzeugung laufen über getrennte Anfragen. Prüfe, ob der Schlüssel aktiv ist und Protokoll, Modell-ID und Guthaben stimmen. Gib Schlüssel nie in Chats oder Fehlerberichten an.

Für Modelle eines anderen Clients kannst du [einen externen Agenten koppeln](doc:external-agent).

> [!TIP]
> Die normale Synchronisierung und das Profil-ZIP enthalten keine Schlüssel. Verwende zur Übertragung **Verschlüsselte Schlüsselsicherung** und bewahre die verschlüsselte Datei getrennt von der Passphrase auf.
