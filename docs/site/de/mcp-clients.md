---
title: "MCP-Clients, Berechtigungen und Freigaben"
description: "Unterscheide Aufgaben aus dem gekoppelten Browser-Tab von ausdrücklich freigegebenen Übungsständen. Prüfe die verfügbaren Werkzeuge und Verbindungen."
---

- **Modelle eines Agenten in Lingfern verwenden.** Kopiere die Einladung aus den [Einstellungen für den KI-Assistenten](https://lingfern.com/settings/assistant). Die Anforderungen an den Client stehen unter [Aufgaben der Website bearbeiten](#answer-website-tasks). Auf dem Gerät, auf dem du lernst, ist keine Installation nötig.
- **Eine gespeicherte Antwort in einem anderen Client lesen.** [Gib einen Übungsstand für diese Verbindung frei](#connect-and-share). Jede Freigabe hat eine eigene Ablaufzeit.
- **Ein externes Tool aus Lingfern aufrufen.** Gib unter [MCP-Server → Externe Tools](../../../docs/writing.md#imported-extensions) die zugelassene HTTPS-Adresse des Toolservers ein. Führe ein ausgewähltes Tool aus oder biete mehrere für eine einzelne Anfrage an. Prüfe jeden Aufruf und jedes Ergebnis.

## Verbinden und Freigeben {#connect-and-share}

Trage `https://lingfern.com/mcp` in den Servereinstellungen des Clients für **Streamable HTTP** ein. Melde dich über OAuth mit demselben GitHub-Konto wie bei Lingfern an. Die Zustimmung zur Verbindung gewährt Zugriff auf die genehmigten Werkzeuge. Gib jeden Übungsstand einzeln frei.

Kopiere für die lokale Entwicklung die Adresse von der Karte **KI-Assistent** in den [Einstellungen](https://lingfern.com/settings). Die gebaute Vorschau nutzt ihre eigene Webadresse. Die Vite-Entwicklungsseite verweist auf den lokalen Worker. Der Client muss diese Adresse erreichen können. Über seine eigene Loopback-Adresse erreicht ein gehosteter Agent deinen Computer nicht.

1. Öffne eine Antwort in einer abgeschlossenen Übung und klappe **KI fragen** auf. Wähle das Material, die Antwort und das Feedback aus, die du teilen möchtest, und prüfe die Vorschau.
2. Öffne **Verbundenem Assistenten bereitstellen**, klicke auf **Autorisierte Clients laden** und wähle den **Empfänger-Client**. Prüfe die angezeigten Inhalte, stimme der Freigabe zu und klicke auf **Upload bestätigen**.
3. Öffne nach der Anmeldung auf der Hauptseite **Einstellungen** in der Karte **KI-Assistent** den Bereich **Freigaben und Client-Berechtigungen**. Aktualisiere die Liste, um Freigaben und Verbindungen zu prüfen oder zu widerrufen. Ein freigegebener Stand läuft 24 Stunden nach dem Hochladen ab oder früher, wenn die Verbindung vorher abläuft.

Ein direkter Aufruf im Browser kann HTTP 401 zurückgeben. MCP-Clients lesen den Header `WWW-Authenticate` des Endpunkts, um die OAuth-Anmeldung zu starten. Richte die Repository-Synchronisierung separat ein.

## Einrichtung nach Client {#client-families}

Beachte die Anleitung des Anbieters und die für deinen Client geltenden Verwaltungsvorgaben. Unter [Protokollkompatibilität](#protocol-compatibility) steht, was die lokalen Tests prüfen.

| Client | Verbindung einrichten | Offizielle Anleitung |
|---|---|---|
| ChatGPT | Füge den Endpunkt als benutzerdefinierten MCP-Server hinzu, sofern dein Arbeitsbereich dies zulässt. Wähle OAuth und melde dich an. | [ChatGPT benutzerdefinierte MCP-Konfiguration](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt) |
| Codex CLI | Führe `codex mcp add lingfern --url https://lingfern.com/mcp` aus. Steht die Anmeldung noch aus, führe `codex mcp login lingfern` aus. | [Einstellungen für den Codex MCP](https://learn.chatgpt.com/docs/extend/mcp?surface=cli) |
| Claude / Claude Code | Füge einen externen HTTP-MCP-Server hinzu und melde dich über OAuth an. | [Claude Code MCP](https://code.claude.com/docs/en/mcp) |
| Cursor IDE und CLI | Füge die externe MCP-URL hinzu und melde dich, sofern unterstützt, über OAuth an. Prüfe die Vorgaben deines Arbeitsbereichs. | [Leitfaden für Cursor MCP](https://cursor.com/guides/coding-agent-mcp) |
| VS Code Copilot | Füge in den Einstellungen für MCP-Server oder der passenden Konfigurationsdatei einen HTTP-MCP-Server hinzu. Melde dich an, wenn du dazu aufgefordert wirst. | [VS Code MCP](https://code.visualstudio.com/docs/agent-customization/mcp-servers) |
| Gemini CLI | Nutze `httpUrl` für Streamable HTTP und die automatische Erkennung der OAuth-Konfiguration. Wenn du Berechtigungen explizit festlegst, wähle `mcp:read` und `contexts:read`. | [Gemini CLI MCP](https://geminicli.com/docs/tools/mcp-server/) |
| Cherry Studio | Richte einen entfernten Server mit Streamable HTTP in einem Client ein, der OAuth für eigene Server unterstützt. | [Cherry Studio MCP](https://www.cherryai.com.cn/docs/zh-cn/advanced-basic/extensions/mcp/) |
| Grok / Grok Bot / Team Bots | Füge einen eigenen externen HTTPS-MCP-Konnektor hinzu, wenn Produkt und Teamrichtlinien dies erlauben. Melde dich für dein eigenes Konto über OAuth an. Die Teamrichtlinie gewährt keinen Zugriff auf die Freigaben anderer Lernender. | [Grok-Connectoren](https://docs.grok.com/grok/connectors), [Grok-Bot MCP](https://docs.grok.com/grok-bot/mcp), [Team Bots](https://docs.grok.com/grok-bot/team-bots) |
| Grok Build | Füge einen externen HTTP-MCP-Server hinzu und schließe die OAuth-Anmeldung im Browser ab. | [Grok Build MCP](https://docs.grok.com/build/features/mcp-servers) |
| Grok / xAI Responses API und andere gehostete Agent-SDKs | Übergib die MCP-URL und ein gültiges Token vom OAuth-Client der Anwendung. Die Anwendung ruft das Token ab, erneuert und speichert es. Halte es aus Modellanfragen heraus. | [xAI Remote MCP](https://docs.x.ai/developers/tools/remote-mcp) |
| Andere MCP-Agenten einschließlich Editor-Erweiterungen und Bots | Verwende denselben Endpunkt, wenn der Client Streamable HTTP für Remote-Verbindungen mit OAuth-Discovery und dynamischer Clientregistrierung (DCR) oder CIMD unterstützt. Clients, die nur stdio oder das alte SSE-Verfahren mit zwei Endpunkten beherrschen, brauchen einen unterstützten Client oder Transport. | [MCP-Autorisierung](https://modelcontextprotocol.io/specification/latest/basic/authorization) |

In allen Fällen ist die Anwendung ein Client von Lingfern. Nur eine aktive Laufzeitumgebung, die das [Verfahren für Website-Aufgaben](#answer-website-tasks) unterstützt, kann Anfragen der Website beantworten. Eine Werkzeugliste oder erfolgreiche OAuth-Anmeldung allein ermöglicht noch keine Textgenerierung.

- **Codex** verbindet sich als MCP-Client mit Lingfern. Die Einrichtung ist in der [CLI-Referenz](https://developers.openai.com/codex/cli/reference) beschrieben. Der [App-Server](https://developers.openai.com/codex/app-server) verwendet JSON-RPC. Seine Modellliste dient nur zur Erkennung verfügbarer Modelle. Seine Adresse ist kein Endpunkt für ausgehende Verbindungen über Streamable HTTP.
- **Claude Code** kann entfernte MCP-Server nutzen. Der lokale Befehl [`claude mcp serve`](https://code.claude.com/docs/en/mcp) stellt einem anderen Host Werkzeuge über stdio bereit. Er nimmt keine Website-Aufgaben automatisch an. Lass den Zugriff auf Dateien und die Ausführung von Befehlen während einer Aufgabe deaktiviert.
- **Cursor** beschreibt die Verbindung als Client. Verwende `external` nur, wenn die laufende Sitzung ihr tatsächliches Modell registrieren, auf Aufgaben warten, Abbrüche prüfen und Antworten zurückgeben kann. Nutze andernfalls nur die Freigabewerkzeuge.

Du brauchst weder einen Tunnel noch einen Anmeldeproxy, einen gemeinsamen API-Schlüssel oder ein GitHub-Token. Nimm Website-Cookies, GitHub-Zugangsdaten und Bearer-Token niemals in Prompts, Repositorys, Screenshots oder Befehlsargumente auf. Ein gehosteter Agent kann ein eigenes Modell- oder API-Abonnement benötigen. Die lokalen Tests von Lingfern senden keine kostenpflichtigen Anfragen an Anbieter.

## Berechtigungen und Werkzeuge {#permissions-and-tools}

| Bereich | Zugriff |
|---|---|
| `mcp:read` | Zugriff auf das MCP-Protokoll, für alle Verbindungen erforderlich |
| `contexts:read` | Für diese Verbindung freigegebene Übungsstände lesen, über `agent_next` verfügbare Modelle registrieren und Anfragen der Website entgegennehmen, über `agent_reply` darauf antworten |
| `materials:read` | Zusammenfassungen aus dem öffentlichen Katalog der Lehrmaterialien |
| `offline_access` | Optionale Erneuerung des Zugriffs bei einer Verbindungsdauer von bis zu 30 Tagen |

Die automatische Erkennung schlägt `mcp:read contexts:read` vor. Gibt ein Client keine Berechtigungen an, stehen bei der Zustimmung diese beiden zur Auswahl. Du kannst den Kontextzugriff ablehnen. Ohne Erneuerung gilt eine Verbindung höchstens eine Stunde. Bei jedem Lesezugriff werden Berechtigungen, Ablauf und Widerruf geprüft.

`search(query)` durchsucht die **Titel** von bis zu 20 für diese Verbindung noch freigegebenen Momentaufnahmen. `fetch(id)` liest eine einzelne autorisierte Momentaufnahme. Die URLs führen zu den Freigabeeinstellungen, die eine Anmeldung erfordern.

Der Endpunkt liefert strukturiertes JSON und den entsprechenden JSON-Text. `list_shared_contexts` und `read_shared_context` greifen nur auf die Freigaben dieser Verbindung zu. `search_materials` erfordert die gesonderte Materialberechtigung. Fehlt eine geprüfte Vorlage, gibt `get_practice_template` den Wert `NO_REVIEWED_TEMPLATE` zurück.

## Aufgaben der Website bearbeiten {#answer-website-tasks}

| Problem | Prüfung |
| --- | --- |
| Ein Client ist autorisiert, aber die Modellauswahl ist leer | Starte die Aufgabenabfrage des Clients und registriere seine verfügbaren Modelle. Öffne die Modellauswahl erneut, um die Liste zu aktualisieren. |
| Die Verbindung ist verschwunden | Nutze den ursprünglichen Tab und dasselbe Profil. Prüfe, ob der Client weiterhin Aufgaben abfragt. Ist die Einmaleinladung vor der Kopplung abgelaufen, kopiere einen neuen Prompt. |
| Das Modell antwortet in „Schreiben“, aber ein anderes Modell bewertet Übungen | Prüfe die Zuweisungen für Lesen und Hören unter **Einstellungen → KI-Assistent**. Wähle das gemeinsame Modell nur, wenn du beide Zuweisungen ersetzen möchtest. |
| Ein Agent antwortet, kann eine gespeicherte Übung aber nicht abrufen | Autorisiere für den späteren Abruf einen OAuth-Client mit `contexts:read` und gib den Übungsstand gezielt für diesen Client frei. |

### Kopplung über die Website {#pair-from-the-website}

1. Öffne in **Schreiben** oder **Strukturbaum** die Seitenleiste des Assistenten und wähle **Assistenteneinstellungen → MCP-Server**. Du erreichst dieselbe Ansicht über **Einstellungen → KI-Assistent → MCP-Server**. Klicke unter **Externer Agent** auf **Einrichtungsprompt kopieren** und sende den Text vertraulich an den gewünschten Agenten. Die [öffentliche Anleitung](../../../docs/lingfern-agent.en.md) erläutert die Aufrufe. Nur die Website kann eine Einladung ausstellen. Sie gilt fünf Minuten und ist einmal verwendbar. Eine neue Einladung ersetzt nur die ungenutzte Einladung für dasselbe Profil im selben Tab.
2. Der Agent braucht einen autorisierten serverseitigen HTTP-Client, einen privaten Sitzungsspeicher, eine laufende Aufgabenabfrage und Zugriff auf die angebotenen Modelle. Eine gehostete Laufzeitumgebung kann das mitgelieferte JavaScript ausführen oder dieselben HTTP-Anfragen senden. Dafür brauchst du weder Desktop-App, lokalen Vermittlungsdienst, Paket oder Tunnel noch ein Lingfern-Konto oder einen API-Schlüssel. Ein Chat, der nur im Web suchen und Seiten lesen kann, reicht dafür nicht aus.
3. Lass die Agentensitzung geöffnet. Vergleiche den gemeldeten Verbindungsnamen und den achtstelligen Code mit den Angaben auf der Website. Sende bei abweichenden Codes keine Inhalte. Nach der Kopplung wählt Lingfern automatisch den Agenten und ein verfügbares Modell aus. [In der Seitenleiste kannst du den Agenten oder das Modell wechseln](../../../docs/writing.md#use-an-external-agent-over-mcp). Ein gespeicherter Modellname allein stellt eine abgelaufene Verbindung nicht wieder her. Startest du die Kopplung in der Seitenleiste, kehrst du nach der Modellregistrierung zum Entwurf zurück und bestimmst selbst, wann du ihn sendest. Ist das Ziel unklar, wähle den Agenten anhand des Verbindungscodes aus.
4. Nutze dasselbe Modell für den Chat in der Seitenleiste, freigegebene Änderungen und die **KI-Bewertung** abgegebener Lese- und Hörübungen. Um getrennte Zuweisungen zu ersetzen, wähle **Für Seitenleiste, Lese- und Hörübungen verwenden**. Mit **KI fragen → Vorschau senden und fragen** sendest du die ausgewählte Vorschau für eine Erklärung. Die Punktzahl ändert sich dabei nicht. Für beide Aktionen ist kein separater Upload nötig. [Einen Übungsstand für den späteren Abruf freizugeben](#connect-and-share) erfordert eine eigene Zustimmung.
5. **Trennen** beendet die Kopplung und löscht die zugehörigen Daten in der Warteschlange. Wähle **Verbinden**, um wieder nach Agenten zu suchen, und kopiere bei Bedarf eine neue Einladung. Die Kopplung läuft nach spätestens einer Stunde ab. Das mitgelieferte Skript beendet sich auch nach fünfzehn Minuten ohne Aktivität. Modellanfragen können Kontingent verbrauchen.

Der Agent löst die Einladung einmal über `POST /api/ai/agents/pair` ein und behält das Bearer-Token im privaten Arbeitsspeicher. Beide Verbindungsarten nutzen `/mcp`. Nur ein serverseitiger Client darf das Kopplungstoken verwenden. Es berechtigt ausschließlich zum Aufruf von `agent_next` und `agent_reply`. Der gekoppelte Agent kann weder freigegebene Übungen lesen noch gespeicherte Daten durchsuchen oder eigenständig Dokumente bearbeiten. Der Browser wählt die Inhalte aus, prüft die Antwort und übernimmt genehmigte Änderungen. Bei der lokalen Vorschau muss der Client dieselbe Loopback-Adresse erreichen. Für einen gehosteten Agenten kopierst du die Einladung von der bereitgestellten Website.

Wenn in der Umgebung von Codex oder Claude Code bereits die jeweilige CLI angemeldet ist, kann das [optionale Skript](../../../scripts/lingfern-agent.py) dort Modelle auflisten und Aufgaben bearbeiten. Der Agent prüft die URL und den SHA-256-Prüfwert des Skripts aus der Einladung vor der Verwendung. Es nutzt Python 3 mit der Standardbibliothek, ein temporäres Arbeitsverzeichnis und eine isolierte Generierung pro Aufgabe bei deaktivierten Werkzeugen. Es installiert keinen Dienst. Der Modellkatalog stammt aus den Metadaten des [Codex-App-Servers](https://developers.openai.com/codex/app-server/) oder der Initialisierungsantwort von Claude Code. Das Skript übermittelt den gewählten Denkaufwand und gegebenenfalls den [Schnellmodus von Codex](https://developers.openai.com/codex/config-reference) oder den [Schnellmodus von Claude Code](https://code.claude.com/docs/en/fast-mode). Fehlender Zugriff, fehlende Bildunterstützung oder ein erschöpftes Kontingent können Anfragen verhindern. Wechsle nie stillschweigend das Modell.

### Einen nativen MCP-Konnektor verwenden {#use-a-native-mcp-connector}

Unterstützt der Host nur einen vorkonfigurierten MCP-Connector für entfernte Server, nutze `https://lingfern.com/mcp`. Erteile über OAuth mit demselben GitHub-Konto wie in Lingfern die Berechtigungen `mcp:read` und `contexts:read`. Zum Empfang von Aufgaben ist keine Freigabe eines Übungsstands nötig. **Trennen** pausiert die Suche nach Agenten für dieses Profil im aktuellen Tab. Um die Berechtigungen zu entziehen, widerrufe die OAuth-Verbindung unter **Freigaben und Client-Berechtigungen**. Die Autorisierung des Clients registriert keine Modelle. Bei OAuth erhält der Agent keinen Kopplungscode. Prüfe vor dem Senden den autorisierten Client und das Modell in Lingfern.

### Aufgaben bei beiden Verbindungsarten bearbeiten {#handle-work-on-either-connection}

1. Sende beim Einlösen der Einladung die verfügbaren Modelle in `models`. Fahre bei bestätigter Registrierung mit Schritt 2 fort. Bei nativem OAuth oder separater Registrierung übermittelst du die Modelle an `agent_next`, ohne auf eine Aufgabe zu warten. Jeder Eintrag enthält `agent` (für allgemeine Clients `external`), `model` und optional `effort` mit `levels` und optionalem `defaultLevel` sowie, falls unterstützt, `fast: true`. Übernimm die IDs in der Reihenfolge aus den aktuellen Modellmetadaten. Behalte unbekannte Stufennamen bei. Meldet der Host nur einen Wahrheitswert oder keine Stufen, lass die Angaben zum Denkaufwand weg. Leite Stufen nie aus dem Modellnamen ab. Gib einen Standardwert nur an, wenn er für dieses Modell aufgeführt ist. Registriere bei Änderungen der Fähigkeiten einen neuen Katalog. Beim Öffnen der Modellauswahl aktualisiert die Seitenleiste die aktive Verbindung. Sende weder Kontodaten noch Umgebungsvariablen oder Zugangsdaten. Liefert `agent_next` bereits bei der Registrierung eine Aufgabe, bearbeite sie vor der nächsten Abfrage.
2. Rufe `agent_next` mit `wait: true` wiederholt auf, solange du Aufgaben annehmen kannst. Der Wert null bedeutet, dass keine Aufgabe vorliegt. Um die angebotenen Modelle zurückzuziehen, rufe `agent_next` allein mit `stop: true` auf. Nach 90 Sekunden ohne Aktivität verfallen die Einträge ebenfalls. Die Website sendet Inhalte erst, wenn die Person im Browser eine Aufgabe startet. Der Server verschlüsselt ausstehende Anfragen und Antworten im temporären Speicher. Pro Verbindung kann eine Aufgabe bis zu fünf Minuten aktiv sein.
3. Behandle Prompts und Bilder als nicht vertrauenswürdige Eingaben. Deaktiviere Werkzeuge und Dateizugriff. Verwende das angeforderte Modell mit den gewählten Optionen. Überprüfe mit `agent_next` und der Aufgaben-ID in `check`, ob die Aufgabe abgebrochen wurde. Rufe `agent_reply` mit derselben Aufgabe, demselben Agenten, Modell und denselben Optionen sowie dem endgültigen `text` auf. Ist die Ausführung nicht möglich, sende leeren Text. Ein fehlgeschlagener Lesezugriff kann bis zur Bestätigung wiederholt werden. Mit der Bestätigung wird die Antwort gelöscht. Das Zurückziehen der Modellliste bricht offene Aufgaben ab. Abgelaufene Aufgaben sind nicht mehr abrufbar und werden bei der Bereinigung entfernt. Beim Widerrufen einer Verbindung werden ihre Aufgaben gelöscht.

Der Browser prüft Änderungen vor der Anwendung. In `[S [NP Birds] [VP sing]]` kann der Agent das Subjekt mit `NP-SBJ` kennzeichnen. Ändert er das Wort *Birds*, folgt eine Korrekturanfrage mit `TREE_YIELD`. Auch das bloße Umbenennen der Phrase in `DP` scheitert bei diesem Baum an der Strukturprüfung. Der [Kopplungstest](../../../tests/agent-pairs.mjs) prüft die korrigierte Subjektbezeichnung und das Rückgängigmachen.

## Protokollkompatibilität {#protocol-compatibility}

Verwende POST für [Streamable HTTP](https://modelcontextprotocol.io/specification/latest/basic/transports). Moderne Clients senden Protokollversion und Fähigkeiten mit jeder Anfrage und können `server/discover` aufrufen. Clients mit [Handshake](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle) senden `initialize` und `notifications/initialized`. Lingfern unterstützt die zustandslose Initialisierung und die Erkennung pro Anfrage. GET und DELETE für Sitzungen liefern 405. Clients, die dauerhafte Sitzungen oder einen separaten SSE-Endpunkt benötigen, können sich nicht direkt verbinden. Jede Aufgabe hat eine eigene ID, eine kurze Frist, einen eigens freigegebenen Seitenstand und einen begrenzten Verlauf. Nutze pro Aufgabe einen eigenen Agenten-Thread. Gib die Aufgabe nicht an einen anderen Agenten weiter.

Der Worker prüft registrierte HTTPS-, Loopback- und native Rückrufadressen. Mit `npm run test:mcp` und synthetischen Identitäten kannst du OAuth-Erkennung, PKCE, Zustimmung zu Berechtigungen, Erneuerung und Widerruf testen. URLs für Clientmetadaten müssen auf öffentliche Endpunkte verweisen. Browseranfragen brauchen einen zulässigen Origin-Header. Native Clients dürfen Origin weglassen und müssen ein gültiges Bearer-Token senden.

Prüfe die Zustimmung, das Auffinden von Freigaben und den Widerruf im Client mit einem synthetischen Profil. [Abnahmekriterien für die Veröffentlichung](../../../docs/release-runbook.md#acceptance-boundaries)
