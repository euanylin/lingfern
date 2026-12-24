---
title: "Anmeldung, Repository-Synchronisierung und MCP einrichten"
description: "Teste die GitHub-Anmeldung, den Abgleich mit einem privaten Repository und MCP-Verbindungen in einer isolierten Umgebung. Prüfe die Einstellungen für den Produktivbetrieb."
---

Nutzen Sie die bestehenden Produktionsbindungen des GitHub-Apps und Workers für `https://lingfern.com`. [`wrangler.jsonc`](../../../wrangler.jsonc) enthält die Bindungen und die öffentlichen App-Identifikatoren. [Release und Wiederherstellung](../../../docs/release-runbook.md) definiert die Autorisierung und [echte-Provider-Prüfungen](../../../docs/release-runbook.md#acceptance-boundaries). Notieren Sie das Ergebnis separat für jede Bereitstellung.

## Lokale Entwicklung {#local-development}

Lokales Lernen erfordert keine remote-basierten Anmeldeinformationen.

Für eine Vorschau, die den lokalen Identitätszustand verwendet, führen Sie die aktuellen Migrations an der emulierten Datenbank aus:

```sh
npx wrangler d1 migrations apply lingfern-identity-local --env local --local
```

Starte die [lokale Vorschau oder Entwicklungsserver](../../../docs/development.md#local-preview). Verwende ein temporäres Browser-Profil für API-Tests und behalte die gleiche Frontend-Quelle bei der Prüfung der gespeicherten Daten.

Ein lokaler Authentifizierungsprozess erfordert eine separat autorisierte Entwicklung-GitHub-App. Der Callback-URL ist `http://127.0.0.1:8787/api/auth/callback`, der Installationsrückruf ist `/api/auth/setup`. Für eine autorisierte Prüfung durch den echten Anbieter wählen Sie ein spezielles privates Repository mit den Berechtigungen „Metadata lesen“, „Inhalte lesen/ändern“ und „Token-Ablaufzeit“. Befahren Sie E-Mail, Administration, Workflow, Repository-Erstellung und -Löschrechte außerhalb der App.

Setzene die autorisierten Entwicklungsvariablenwerte in die ignorierten `.dev.vars.local`. Halte Serverwerte außerhalb von Git, Chat, `VITE_*`, Screenshoten und Backups.

| Variable/Bindung | Zweck |
|---|---|
| `GITHUB_CLIENT_ID` | Publicer App-Kundenidentifikator |
| `GITHUB_CLIENT_SECRET` | Server-seitiger Code/Token-Operationen |
| `GITHUB_WEBHOOK_SECRET` | Unterschreibung des Rohkörper-Webhook-Zertifikats |
| `TOKEN_ENCRYPTION_KEY` | Stabile 32 Zufallsbytes im Standard-Base64 für GitHub-Tokens |
| `SHARE_ENCRYPTION_KEY` | Ein anderes stabiles 32-Byte Base64-Schlüssel für temporäre Teile, Agentenanfragen und Antworten |
| `GITHUB_APP_SLUG` | Optionales, verifizierte öffentliche App-Slug; sonst die Installations-Einstellungen verwenden |
| `SYNC_ENABLED` | Muss `true` zusammen mit den erforderlichen Identity-Bindings/Sekreten für die Synchronisierung verfügbar sein |

## Wartung der Produktionsumgebung {#production-maintenance}

Änderungen an Ressourcen, Domain, Authentifizierungsdaten und bei der Migration erfordern konkrete Genehmigung. Prüfen Sie die betroffenen Konfigurationen und behalten Sie die Produktions-IDs. Speichern Sie Geheime Daten auf dem Worker außerhalb der Quellexporte und Frontend-Assets. Befehle zur Geheimnis-Übertragung können eine Worker-Version hochladen oder bereitstellen, daher müssen Sie das genehmigte Produktionsverfahren befolgen.

Die Token- und Share-Schlüssel müssen getrennt und stabil bleiben. Die Verlust des Token-Schlüssels führt dazu, dass die obere Sequenz von Token nicht mehr lesbar ist; eine Rotation des Share-Schlüssels macht bestehende Snapshots und bestehende Agenten-Payloads unlesbar. Die betroffenen Berechtigungen sollten unter einer überprüften Rotation-/Wiederherstellungsstrategie widerrufen oder abgelaufen werden. Server-gerichtete Verschlüsselung ist keine End-zu-Ende-Verschlüsselung; ein Code-Rollback versorgt keine Schlüssel oder D1-Daten.

| Endpunkt | Zweck |
|---|---|
| `/api/auth/callback` | GitHub-Autorisierungs-Callback |
| `/api/auth/setup` | Bestätigtes Konto/Installation/Repository-Konfiguration |
| `/api/auth/webhook` | Gefügte GitHub Webhook |
| `/mcp` | Streambare HTTP-MCP für gemeinsame Snapshots, Katalogwerkzeuge und Agententasks |
| `GET /api/ai/agents?discover=1` | Verfügbarkeit von Paarungen und aktive Clients für diesen Browser und Tab. Eine angemeldete Sitzung kann außerdem autorisierte OAuth-Kunden erkennen. |
| `POST /api/ai/agents/pair` | Ein einmaliges Ticket ausstellen, es vom gewünschten Kunden einlösen oder den gepaarten Kunden abmelden |
| `POST /api/ai/agents/pair/{connectionId}` | Ein gepaartes Job-Aufgabe senden, abfragen, bestätigen oder abbrechen mit dem Browser-Cookie und der Tab-Gruppe |
| `POST /api/ai/agents/{connectionId}` | Ein OAuth-Kundenjob mit der Website-Sitzung und dem CSRF-Token verwalten |
| `/oauth/authorize`, `/oauth/resume`, `/oauth/token`, `/oauth/register` | Provider-Autorisierung, Wiederherstellung, Token und Client-Registrierung |
| `/.well-known/oauth-authorization-server`, `/.well-known/oauth-protected-resource`, `/.well-known/oauth-protected-resource/mcp` | OAuth-Aufentdeckung |

Webhooks erfordern erreichbare autorisierte HTTPS- und SSL-Verifikation. Wählen Sie das `repository`-Ereignis; GitHub bietet außerdem `github_app_authorization`, `installation` und `installation_repositories` an. Ein Plain localhost kann keine Lieferungen empfangen; fügen Sie keinen Zugriffstunnel hinzu.

## MCP-Verbindungen im Schreibbereich {#writing-mcp-connections}

Die gleiche Verbindung kann für Schreiben, Strukturbaum-Generierung, Erstellung von Begleitmaterialien sowie für die Bewertung von Lesen oder Hören verwendet werden. Die Website-Paarung, der OAuth-Zugriff auf gemeinsame Übungen sowie der Zugriff auf externe Tools verfügen über getrennte Berechtigungen. Weitere Informationen zur entsprechenden Einrichtung finden Sie im [Client-Guide](../../../docs/mcp-clients.md).

Für [externe Agent-Modelle](../../../docs/mcp-clients.md#answer-website-tasks) wenden Sie die [OAuth-Agent](../../../worker/migrations/0009_mcp_agents.sql) und [Website-Paarung](../../../worker/migrations/0010_agent_pairs.sql)-Migrationen auf die konfigurierten `AUTH_DB` an, bevor die Site aktiviert wird. Setzen Sie den stabilen `SHARE_ENCRYPTION_KEY` fest. `/api/*` und `/mcp` werden über den Worker weitergeleitet, gleiche Ursprung-Cookies und Header werden beibehalten und Cache-Abfragen werden umgangen. Die Website und der Agent verbinden sich mit dem bereitgestellten Ursprung. Lernende benötigen keine lokale Relay-Instanz. Ein statischer Host kann die Endpunkte nicht ausführen.

Die Website sendet einweg-Einladungen über `/api/ai/agents/pair`. Es gibt eine MCP-URL, `/mcp`. Ein Pairing-Bearer kann nur `agent_next` und `agent_reply` verwenden. Der Worker überprüft seinen reservierten Prüfungspräfix und validiert den gespeicherten Digest und die Lease, ohne auf Berechtigungen des Kontos zurückzugreifen. OAuth-Kunden verwenden die bestehenden geschützten Ressourcen und Scopes, einschließlich `mcp:read` und `contexts:read`. Keine der Routen benötigt eine Ausgangs-Allowlist-Eintrag. Der lokale Vorab-Modus kann seine eigenen isolierten Paarungstabellen und einen temporären Verschlüsselungsschlüssel erstellen. Die Sitzung nach dem Neustart des Vorschaus wiederherstellen. `LOCAL_AUTH` sollte niemals auf einer öffentlichen Bereitstellung aktiviert werden.

Setze `WRITING_MCP_ENDPOINTS` auf eine durch Kommas getrennte Liste an vertrauenswürdigen HTTPS-Endpunkt-URLs für ausgehende Verbindungen aus Writing, Strukturbäumen, Wachstumsbildern und Übungsbewertungen. Verwende die vollständige URL inklusive Pfad, genau wie in **MCP-Server → externe Werkzeuge** oder der Writing-Erweiterung eingegeben. Query-Parameter, Fragmente, Credentials und explizite Ports werden ignoriert. Eine leere Allowlist deaktiviert den Ausgangsadapter. Benutzer geben jedes Bearer-Token in ihren eigenen Verbindungseinstellungen ein. [Endnutzerkonfiguration](../../../docs/writing.md#imported-extensions)

Für einen lokalen Test verwenden Sie `npm run preview -- --var WRITING_MCP_ENDPOINTS:https://tools.example/mcp` mit der öffentlichen, vertrauenswürdigen Dienst-URL ersetzt. Legen Sie niemals Anmeldeinformationen an der Kommandozeile fest. Der Proxy prüft die genaue URL und lehnt Umleitungen ab. Wahren Sie die öffentliche Fetch-Routen und die gleiche Ursprung-CP. Es kann den Lernschleifen-Loopback oder ein lokales Ausführbares erreichen. Ein stdio-Dienst erfordert einen separat verwaltetem, authentifizierten Streamable-HTTP-Bridge. Exponieren Sie niemals einen allgemeinen Shell-, Dateisystem- oder offenen Forwarding-Proxy.

Model- und Werkzeuganfragen verwenden separate, gleich-origin-Wege. Nur genehmigte Werkzeuganfragen können ihren Server-Short-Lived-Bearer-Token tragen. Der Worker muss den ausgewählten Provider-Schlüssel sehen, um die Authentifizierung an der Upper-Ende zu konstruieren. Die Anfragedaten und Autorisierungsheader dürfen nicht in Logs, Caches oder Analysen aufgenommen werden. Der Agent-Pfad verwendet die authentizierte Website-Sitzung, CSRF-Schutz und einen separaten OAuth-Grant. Die Aufgabenload werden verschlüsselt gespeichert, bis zur Abbruch-, Bestätigung oder Ablaufreinigung. Die beiden Pfade tauschen keine Authentifizierungsdaten aus.

## Prüfungen nach Änderungen an diesen Pfaden {#verification-when-these-paths-change}

Nutzen Sie `npm run test:sync` und `npm run test:mcp` mit isolierten synthetischen Identitäten. Protokollieren Sie jedes autorisierte, echte Anbieter-Evidenz-getrennt. [Akzeptanzgrenzen](../../../docs/release-runbook.md#acceptance-boundaries)

Fünf Minuten Zeit für den optionalen beschleunigten Ablauftest mit `npm run test:mcp -- --check-share-expiry`. [MCP und Lebenszyklusprüfung der gemeinsamen Ressourcen](../../../tests/mcp-worker.mjs)
