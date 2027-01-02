---
title: "Anmeldung, Repository-Synchronisierung und MCP einrichten"
description: "Teste die GitHub-Anmeldung, den Abgleich mit einem privaten Repository und MCP-Verbindungen in einer isolierten Umgebung. Prüfe die Einstellungen für den Produktivbetrieb."
---

Verwende für `https://lingfern.com` die vorhandene GitHub App und die Worker-Bindungen der Produktionsumgebung. [`wrangler.jsonc`](../../../wrangler.jsonc) enthält die Bindungen und öffentlichen App-Kennungen. [Veröffentlichung und Wiederherstellung](../../../docs/release-runbook.md) beschreibt die erforderlichen Freigaben und die [Prüfungen mit echten Diensten](../../../docs/release-runbook.md#acceptance-boundaries). Halte die Ergebnisse jeder Bereitstellung getrennt fest.

## Lokale Entwicklung {#local-development}

Zum lokalen Lernen brauchst du keine Zugangsdaten für externe Dienste.

Wenn die Vorschau den lokalen Anmeldestatus verwendet, wende die aktuellen Migrationen auf die emulierte Datenbank an:

```sh
npx wrangler d1 migrations apply lingfern-identity-local --env local --local
```

Starte die [lokale Vorschau oder die Entwicklungsserver](../../../docs/development.md#local-preview). Verwende für API-Tests ein temporäres Browserprofil. Prüfe gespeicherte Daten unter demselben Protokoll, Hostnamen und Port wie beim Speichern.

Für die lokale Anmeldung über GitHub brauchst du eine separat genehmigte GitHub App für die Entwicklung. Die Callback-URL ist `http://127.0.0.1:8787/api/auth/callback`, der Rückkehrpfad nach der Installation `/api/auth/setup`. Verwende für einen genehmigten Test mit dem echten Dienst ein eigenes privates Repository. Erlaube nur Lesezugriff auf Metadata und Lese- und Schreibzugriff auf Contents. Aktiviere den Token-Ablauf. Vergib keine Rechte für E-Mail, Administration, Workflows oder das Erstellen und Löschen von Repositories.

Speichere die genehmigten Entwicklungswerte in `.dev.vars.local`. Git ignoriert diese Datei. Halte Serverzugangsdaten aus Git, Chats, `VITE_*`-Variablen, Screenshots und Sicherungen heraus.

| Variable/Bindung | Zweck |
|---|---|
| `GITHUB_CLIENT_ID` | Öffentliche Client-ID der GitHub App |
| `GITHUB_CLIENT_SECRET` | Autorisierungscodes auf dem Server einlösen und Token verwalten |
| `GITHUB_WEBHOOK_SECRET` | Webhook-Signatur anhand des unveränderten Anfrageinhalts prüfen |
| `TOKEN_ENCRYPTION_KEY` | Fester Schlüssel für GitHub-Token aus 32 zufälligen Bytes in Standard-Base64 |
| `SHARE_ENCRYPTION_KEY` | Separater fester Schlüssel für befristete Freigaben, Agentenanfragen und Antworten aus 32 zufälligen Bytes in Standard-Base64 |
| `GITHUB_APP_SLUG` | Optionaler, geprüfter öffentlicher Slug der App. Andernfalls gelten die Installationseinstellungen |
| `SYNC_ENABLED` | Die Synchronisierung erfordert `true` sowie alle nötigen Bindungen und Geheimnisse für die Anmeldung |

## Wartung der Produktionsumgebung {#production-maintenance}

Hole für Änderungen an Ressourcen, Domains, Zugangsdaten oder Datenbankmigrationen eine ausdrückliche Freigabe ein. Prüfe die betroffene Konfiguration und behalte die Produktions-IDs bei. Speichere Geheimnisse beim Worker und halte sie aus Quellcodeexporten und Frontend-Dateien heraus. Befehle zum Setzen von Geheimnissen können den Worker hochladen oder bereitstellen. Halte dich an das freigegebene Verfahren.

Halte die beiden Schlüssel getrennt und stabil. Geht der Token-Schlüssel verloren, lassen sich gespeicherte GitHub-Token nicht mehr lesen. Ein Wechsel des Freigabeschlüssels macht bestehende Momentaufnahmen und ausstehende Agentendaten unlesbar. Widerrufe betroffene Freigaben nach dem geprüften Wiederherstellungsplan oder lass sie auslaufen. Der Server verwaltet die Verschlüsselung und kann die Daten entschlüsseln. Es besteht keine Ende-zu-Ende-Verschlüsselung. Ein Rollback des Codes stellt weder Schlüssel noch D1-Daten wieder her.

| Endpunkt | Zweck |
|---|---|
| `/api/auth/callback` | GitHub-Autorisierungs-Callback |
| `GET /api/auth/setup` | Konto und Berechtigungen der installierten GitHub App prüfen und zu den Einstellungen zurückkehren |
| `POST /api/sync/inspect` | Sicherstellen, dass das ausgewählte Repository privat ist, und Zugriffsrechte, Inhalt sowie eine etwaige Profilmarkierung prüfen |
| `POST /api/sync/bind` | Nach der Bestätigung das Repository erneut prüfen, `profile.json` anlegen, falls die Datei fehlt, und die Verknüpfung speichern |
| `/api/auth/webhook` | Signierter GitHub-Webhook |
| `/mcp` | MCP über Streamable HTTP für freigegebene Momentaufnahmen, Katalogwerkzeuge und Agentenaufträge |
| `GET /api/ai/agents?discover=1` | Kopplungsmöglichkeiten und aktive Clients für diesen Browser und diese Tabgruppe ermitteln. Nach der Anmeldung sind auch autorisierte OAuth-Clients sichtbar |
| `POST /api/ai/agents/pair` | Einmaliges Ticket ausstellen, im vorgesehenen Client einlösen oder die Kopplung trennen |
| `POST /api/ai/agents/pair/{connectionId}` | Einen gekoppelten Auftrag mit Browser-Cookie und Tabgruppe senden, abfragen, bestätigen oder abbrechen |
| `POST /api/ai/agents/{connectionId}` | Aufträge eines OAuth-Clients mit der Sitzung auf der Website und dem CSRF-Token verwalten |
| `/oauth/authorize`, `/oauth/resume`, `/oauth/token`, `/oauth/register` | Autorisierung beim Anbieter, Fortsetzen der Anmeldung, Tokenausgabe und Clientregistrierung |
| `/.well-known/oauth-authorization-server`, `/.well-known/oauth-protected-resource`, `/.well-known/oauth-protected-resource/mcp` | OAuth-Metadaten zur automatischen Erkennung |

Verwende für Webhooks eine genehmigte HTTPS-Adresse, die GitHub erreichen kann. Lass die SSL-Prüfung aktiviert. Wähle das Ereignis `repository`. GitHub sendet außerdem `github_app_authorization`, `installation` und `installation_repositories`. GitHub kann Webhooks nicht direkt an localhost zustellen. Richte dafür keinen Tunnel ein.

## MCP-Verbindungen für das Schreiben {#writing-mcp-connections}

Schreiben, Strukturbäume, das Erstellen von Begleitern und die Bewertung von Lese- oder Hörübungen können dieselbe Verbindung nutzen. Für die Kopplung mit der Website, den OAuth-Zugriff auf freigegebene Übungen und externe Toolaufrufe gelten getrennte Berechtigungen. Die Einrichtung erklärt der [Leitfaden für Clients](../../../docs/mcp-clients.md).

Wende vor dem Einsatz [externer Agentenmodelle](../../../docs/mcp-clients.md#answer-website-tasks) die genehmigten Migrationen für [OAuth-Agenten](../../../worker/migrations/0009_mcp_agents.sql) und die [Website-Kopplung](../../../worker/migrations/0010_agent_pairs.sql) auf die konfigurierte Datenbank `AUTH_DB` an. Setze den oben beschriebenen festen Schlüssel `SHARE_ENCRYPTION_KEY`. Leite `/api/*` und `/mcp` ohne Zwischenspeicherung über den Worker. Behalte Cookies und Header desselben Ursprungs bei. Website und Agent verbinden sich mit demselben bereitgestellten Ursprung. Lernende brauchen keinen lokalen Vermittlungsdienst. Rein statisches Hosting kann diese Endpunkte nicht ausführen.

Die Website stellt über `/api/ai/agents/pair` einmalig nutzbare Einladungen aus. Clients verbinden sich mit `/mcp`. Ein Kopplungstoken erlaubt nur `agent_next` und `agent_reply`. Der Worker prüft das reservierte Präfix, den gespeicherten Prüfwert und die Gültigkeitsdauer. Er greift dabei nicht auf Kontorechte zurück. OAuth verwendet die geschützte Ressource und die Berechtigungen `mcp:read` und `contexts:read`. Beide Wege funktionieren ohne Eintrag in der Liste für ausgehende Toolaufrufe. Die lokale Vorschau kann eigene Kopplungstabellen und einen temporären Schlüssel anlegen. Starte nach einem Neustart der Vorschau eine neue Sitzung. Aktiviere `LOCAL_AUTH` niemals auf einer öffentlich zugänglichen Website.

Trage in `WRITING_MCP_ENDPOINTS` die vertrauenswürdigen HTTPS-Adressen für Schreiben, Strukturbäume, Wachstumsgrafiken und die Bewertung von Übungen ein. Trenne sie durch Kommas. Jede URL muss einschließlich Pfad exakt dem Eintrag unter **MCP-Server → Externe Tools** oder in der Schreiberweiterung entsprechen. Lass Abfrageparameter, Fragmente, Zugangsdaten und explizite Portangaben weg. Eine leere Liste deaktiviert ausgehende Toolverbindungen. Ein Bearer-Token kann bei Bedarf in den eigenen Verbindungseinstellungen eingegeben werden. [Einrichtung](../../../docs/writing.md#imported-extensions)

Ersetze für einen lokalen Test die Beispieladresse in `npm run preview -- --var WRITING_MCP_ENDPOINTS:https://tools.example/mcp` durch die öffentliche URL des vertrauenswürdigen Dienstes. Übergib niemals Zugangsdaten über die Befehlszeile. Der Proxy verlangt eine exakte Übereinstimmung der URL und lehnt Weiterleitungen ab. Beschränke ausgehende Anfragen auf öffentliche Ziele und behalte die Same-Origin-CSP bei. Der Proxy kann weder die Loopback-Adresse des Lernenden erreichen noch ein lokales Programm starten. Ein stdio-Dienst benötigt eine separat verwaltete Streamable-HTTP-Brücke mit Authentifizierung. Gib keine allgemeine Shell, keinen Dateisystemzugriff und keinen offenen Proxy frei.

Modell- und Toolanfragen nutzen getrennte Routen desselben Ursprungs. Der Worker authentifiziert Modellanfragen mit dem Schlüssel des gewählten Anbieters. Sende kurzlebige Tool-Token nur an den jeweils zugelassenen Server. Halte Anfrageinhalte und Autorisierungsheader aus Protokollen, Caches und Analysen heraus. Gekoppelte Aufträge verwenden das Browser-Cookie und die Tabgruppe. OAuth-Aufträge benötigen eine angemeldete Sitzung auf der Website, CSRF-Schutz und eine eigene Freigabe für den Client. Beide Wege halten ihre Zugangsdaten getrennt. Auftragsdaten bleiben bis zum Abbruch, zur Empfangsbestätigung oder zur Bereinigung nach Ablauf verschlüsselt.

## Prüfungen nach Änderungen an diesen Pfaden {#verification-when-these-paths-change}

Führe `npm run test:sync` und `npm run test:mcp` mit isolierten Testidentitäten aus. Dokumentiere genehmigte Tests mit echten Diensten getrennt. Siehe [Grenzen der Abnahme](../../../docs/release-runbook.md#acceptance-boundaries).

Der optionale Test `npm run test:mcp -- --check-share-expiry` verkürzt die Laufzeit einer synthetischen Freigabe auf fünf Minuten. Plane zusätzlich Zeit für die Einrichtung und die übrigen [MCP- und Freigabetests](../../../tests/mcp-worker.mjs) ein.
