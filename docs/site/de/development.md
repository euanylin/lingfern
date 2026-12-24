---
title: "Lokale Entwicklung und Build-Prüfungen für Lingfern"
description: "Starte eine lokale Vorschau, prüfe die erstellte Website und grenze Ladefehler oder Probleme bei der Dokumentkonvertierung in der Entwicklungsumgebung ein."
---

## Lokale Vorschau {#local-preview}

Folge den [Einrichtungsbefehlen](../../../README.md#readme-development) für ein built [Heute](http://127.0.0.1:8787/today). Nutze Node.js von [`.nvmrc`](../../../.nvmrc) und führe die Befehle im Hauptverzeichnis des Repositorys aus. Nutze synthetische Profile.

Für das Live-Editing führen Sie `npm run dev` in einem zweiten Terminal aus. Vite leitet API-, MCP- und OAuth-Anfragen an den Worker bei `127.0.0.1:8787` weiter. Jeder Port verfügt über getrennte Browser-Speicher. Für die Bearbeitung neben Playwright verwenden Sie `npm run dev -- --port 5197 --strictPort`, damit der Fixture-Server 5173 nutzen kann.

Im standardmäßigen lokalen Vorschau wird eine Anfrage an `/api/session` mit HTTP 503 und `AUTH_NOT_CONFIGURED` zurückgegeben. [Arbeitsschritte überprüfen](../../../scripts/check-worker.mjs) bestätigen diese Antwort. Lokale Profile, Heute und Über funktionieren weiterhin. Nutzen Sie `npm run test:mcp` für den isolierten Client und die Paarungsflüsse.

## Prüfungen {#checks}

```sh
npm run check -- --plan
npm run check
npm run check -- --full --browser
```

[Selection](../../../scripts/local-check.mjs) verwendet nicht kommittierte Pfade. Nutzen Sie `--full`, um die kommittierten Änderungen einzuschließen, `--browser` für die Abdeckung von Interaktionen und `--serial`, um Vitest und Playwright auf einen Worker zu beschränken. Der integrierte Testrunner von Node behält seine eigenen Konkurrenz-Einstellungen. Der vollständige lokale Check führt Lint-Prüfungen, portable Tests, Validierung der Quellexportierung, das Buildverfahren, Prüfungen der Assets, einen Bereitstellungs-Vorlauf und einen isolierten Worker aus. Er veröffentlicht das Build nicht.

| Trennende Prüfungen | Wann verwenden? |
| --- | --- |
| `npm run check:repo` · `npm run check:workflow` | Dokumentation vor der Installation von Abhängigkeiten oder Änderungen am Workflow selbst |
| `npm run test:source-evidence` | Vorbereitung der Quellen mit beibeholten Originaldateien außerhalb des öffentlichen Abzugs |
| `npm run test:worker -- --isolated` | Starte einen temporären lokalen Worker mit der bereitgestellten Anwendung, prüfe die öffentlichen und privaten Routen und überprüfe die Resource-ZIP-Dateien ohne die Voransicht-Port-Verwendung. |
| `npm run test:worker` · `npm run test:first-screen` | Prüfe den laufenden Vorschau auf 8787 gegenüber `dist` und misse „Heute“ in frischen Chrome-Kontexten für alle 14 Sprachen. |
| `npm run test:sync` · `npm run test:mcp` | Übe den lokalen Worker, temporären D1-Datenbanken und simulierten Providern. Füge `-- --check-share-expiry` dem MCP-Test hinzu, um Ablauf zu überprüfen. |
| `npm run worker:types -- --check` | Nach Worker-Konfiguration oder Wrangler-Änderungen |
| `npm run test:e2e -- tests/browser/writing` | Gegen die aktuelle Build-Datei schreiben. 5173 für Test-Fixtures frei lassen |
| `npm run test:offline` · `npm run test:update` | Offline-Fixture und Update-Recovery. Um eine frühere Build-Version zu vergleichen, verwenden Sie `node tests/sw-update.mjs --previous-dist=/path/to/previous/dist` |

Die vollständige lokale Browser-Setup erfordert Chrome und den Playwright-Webkit-Engine. Installieren Sie den letzteren mit `npx playwright install webkit`. Bauen Sie vor dem Start mit `npm run test:e2e`. Das Setup kann einen laufenden Preview auf 8787 sowie einen Server für **test-fixtures** auf 5173 wiederverwenden. Ein regulärer Vite-Server auf 5173 liefert andere Daten. Bleibe während der Tests stabil. Führe `npm run test:offline` separat mit freiem Port 8788 aus.

Nutzen Sie `node tests/sw-update.mjs --assistant-recovery --previous-dist=/path/to/previous/dist` mit einem eindeutigen vorherigen Build, das gemeinsame Model- und MCP-Einstellungen enthält. Dadurch wird ein echter Service Worker-Update aktiviert, das in einem temporären Browser-Profil getestet wird, die verschlüsselte Schlüssel, globale und Lesemodelle sowie die MCP-Endpunkt-Offline-Optionen werden überprüft, danach wird der wiederhergestellte Schlüssel gegen eine synthetische Antwort getestet.

### Produktionsbundles {#production-bundles}

Führe `npm run build` aus, gefolgt von `npm run check:dist`. Der [Asset-Check](../../../scripts/check-dist.mjs) überprüft den Service Worker und die öffentlichen Dateien. Der Standardwert für die JavaScript-Grenze beträgt 500,000 Bytes pro Datei in `dist/assets`, einschließlich Module-Workers. Die Diagrammlayout-Struktur, der Parser und die Graphviz-Teile haben jeweils separate Grenzen von 600,000, 680,000 und 850,000 Bytes. [Chunk-Gruppen](../../../scripts/build-chunks.ts) halten Merkdaten und Editor-Code hinter ihren lazy Imports. [Engine-Splitting](../../../scripts/bundle-modules.ts) verarbeitet vorab gebundene ESM-Abhängigkeiten. Nach der Änderung dieser Abhängigkeiten wird das Bearbeiten von Wörtern, die PDF-Importierung und die Offline-Wiederherstellung gegenüber dem gebauten Vorschau durchgeführt.

### Anleitungen und Seite „About“ {#guides-and-about}

Die [Englische Anleitung](../../../README.md) und die 13 übersetzten Anleitungen unter `docs/README.*.md` teilen Anchors und öffentliche Ziele. Die Anleitung für Vereinfachtes Chinesisch verwendet `zh-CN` im Dateinamen und `zh-Hans` in den [Benutzeroberflächen-Strings](../../../src/locales/zh-Hans/messages.json). Ordnen Sie die Steuerelementnamen den jeweiligen Lokalitäten zu. Führen Sie `npm run check:repo` aus, um die Links, Befehle und Beschriftungen zu überprüfen.

[Über](../../../src/app/About.tsx) zeigt den gleichen [Englischen Text](../../../src/app/aboutCopy.ts) in allen Lokalitäten. Der Rücklink und die [Metadaten](../../../src/shared/seo.ts) folgen der Benutzeroberflächen-Sprache. Prüfen Sie den [Credits-Katalog](../../../content/about-credits.json) sowie die Quellenangaben. Eine Änderung an „About“, an den Credits, einer Benachrichtigung oder an der Lokalität `seo.json` wirkt sich auf die generierte Webseite aus. Nach dem Build führen Sie `npx vitest run tests/aboutCredits.test.ts tests/seo.test.ts` und `npm run test:e2e -- tests/browser/about` aus. Fügen Sie die [Offline-Prüfungen](../../../tests/offline/about.spec.ts) für lokale Lizenzlinks hinzu.

Der [indirekte Paketindex](../../../content/about-packages.json) stammt aus den Quellmaps der Browserbuild und den Moduleingaben, die Code an den Service Worker und den Server liefern. Führen Sie `node scripts/about-packages.mjs` nach einer Build-Phase aus, um den Index zu vergleichen. Bei Änderungen der Abhängigkeiten führen Sie `node scripts/about-packages.mjs --write` aus, überprüfen Sie die Differenz und starten Sie erneut die Build-Prozedur. Der [Audit-Skript](../../../scripts/about-packages.mjs) enthält für jede gebundene Kopie des gleichen Pakets getrennte Hinweise. Prüfen Sie WebAssembly, Schriften, Daten und Symbole getrennt mithilfe der Komponentenhinweise.

### Dokumentationsseiten pflegen {#documentation-site}

Die öffentliche Artikelliste steht in `docs/site/catalogue.json`. Lege Anleitungen in jedem Sprachordner `docs/site/<locale>` als Markdown an. Trage `title` und `description` in die Metadaten am Dateianfang ein. Behalte für alle Sprachen dieselben URL-Kürzel und Abschnitts-IDs wie `{#check}` bei. Verwende für Bildschirmfotos in `public/docs-media` nur Beispieldaten. Private Aufzeichnungen, alte Arbeitsnotizen und Quellen mit eingeschränkter Freigabe gehören nicht in die Liste.

Ändere bei Referenztexten das Original und alle Übersetzungen zusammen. Prüfe Links, Code und Beispiele, bevor du den SHA-256-Wert `digest` der Quelldatei und das Datum `updated` aktualisierst. Führe `npm run build` und `npm run test:worker -- --isolated` aus. Teste unter `/docs` die Browsersprache und die manuelle Auswahl. Prüfe, ob der Artikel ohne JavaScript lesbar ist und die Abschnittslinks nach dem Neuladen funktionieren.

### Anfragen des Assistenten {#assistant-requests}

Schreibbereich, Strukturbäume, Begleitererstellung und Übungsbewertung nutzen dieselbe [Modellauswahl](../../../src/app/api/AssistantModels.tsx). Bei API-Modellen überlassen die vier Assistentenfunktionen optionale Ausgabelimits dem Anbieter. Anthropic Messages erfordert `max_tokens`. Der Worker verwendet den Wert aus dem Modellkatalog, sucht das Modell bei Bedarf auf und fällt nur auf 8192 zurück, wenn neither ein Wert bereitstellt. Der Client beendet eine Anfrage nach fünf Minuten ohne Daten. Aktive Streams haben keine Gesamtzeitbegrenzung. Individuelle bufferisierte Antworten, Ereignisse und Werkzeugargumente verfügen noch über Speicherhauste. Ein Anbieterlängenstop erfordert einen manuellen Neustart.

Führen Sie `node tests/assistant-worker.mjs` vom Projektroot aus aus. Der [lokale Worker-Test](../../../tests/assistant-worker.mjs) fängt jede Anfrage an der Quelle ab. Es umfasst die vier AI-Wege, einschließlich Antworten, plus eine SDK-Tool-Server-Instanz, präzises Allowlisting, JSON und gestreamte Antworten, Unicode-Aufteilung, Anbieterfehler, Tool-Fallback und parallele Anfragen. Es erfordert keine Schlüssel oder eine Vorschau. Verwenden Sie die Browser-Tools für Dokumente, Baumstruktur, Begleit- und Bewertungsverhalten.

[Website-Paarung](../../../worker/agentPairs.ts) und [OAuth-Klienten](../../../docs/mcp-clients.md#use-a-native-mcp-connector) teilen die [Aufgabenwarteumsetzung](../../../worker/agents.ts) mit separaten Tabellen und Autorisierung. Ein einmaliger Code legt lediglich einen Aufgabenempfänger fest. Browser-Zugriff erfordert den gleichen Ursprung (same-origin) HttpOnly-Cookie sowie die pro-Tab-, pro-Profil-Gruppe. Der Worker hashiert die Einladung, den Client-Bearer und den Browser-Beweis vor der Speicherung. Offene Aufgaben und Antworten verwenden AES-GCM mit dem Empfänger, der Aufgabe und der Richtung als zusätzliche Daten. Jede Warteschlange akzeptiert eine nicht abgelaufene Aufgabe. Ein Anspruch ändert seinen Zustand atomar. Ein [Batch D1](https://developers.cloudflare.com/d1/worker-api/d1-database/#batch) committekt den Queue-Zustand und die verschlüsselten Teile gemeinsam. Die Bestätigung löscht die verschlüsselten Teile. [Voraussetzungen für die Bereitstellung](../../../worker/identity-setup.md#writing-mcp-connections)

Führen Sie `npm run test:mcp` mit einem gebauten Site aus, um OAuth, Website-Paarung, Optionen-Validierung, Antwortlieferung und Abbruch zu testen. Der [isolated browser test](../../../tests/agent-pairs.mjs) interceptiert alle Anfragen an den öffentlichen Origin und führt den vertrauenswürdigen [setup code](../../../docs/lingfern-agent.en.md) mit einem simulierten Agent aus. Der [CLI-Adapter-Test](../../../tests/browser/agent-pairing.spec.ts) verwendet Python 3 mit synthetischen Ausführbaren auf einem privaten PATH. Beide zeigen keinen Zugriff auf ein externes Modell. Der [Codex-App-Server](https://developers.openai.com/codex/app-server) liefert Metadaten. Generation verwendet [Codex exec](https://developers.openai.com/codex/cli/reference) oder [Claude Code print mode](https://code.claude.com/docs/en/cli-reference), sobald der entsprechende Agent den optionalen Helper ausführt. Task- und Bilddaten dürfen nicht in Prozessargumente aufgenommen werden.

[Besitzrechte anfordern](../../../src/app/api/request.ts) und [Validierung](../../../src/app/api/turn.ts) folgen dem Muster für Abbruch und Wiederherstellung in Vercels [Chat](https://github.com/vercel/ai/blob/main/packages/ai/src/ui/chat.ts) und [Tool-Parser](https://github.com/vercel/ai/blob/main/packages/ai/src/generate-text/parse-tool-call.ts). Ein abgebrochen oder ersetzt Request kann kein späteres Turn abwickeln. Ein Validierungsfehler kann eine Korrektur auslösen. Ein Transportinterruption beendet das Turn.

Der [gemeinsame Decoder](../../../src/shared/providerStream.ts) prüft die Vollendung vor der Rückgabe einer Aktion. Bei Änderungen im Upper-Protokoll vergleiche [OpenAI-Auswahlabhandlung](https://github.com/openai/openai-node/blob/main/src/lib/ChatCompletionStream.ts), [Anthropic Content-Blöcke](https://github.com/anthropics/anthropic-sdk-typescript/blob/main/src/lib/MessageStream.ts) und [eventsource-parser Zeilenverarbeitung](https://github.com/rexxars/eventsource-parser/blob/main/src/parse.ts). Der Editor prüft weiterhin Ziel und Revision vor dem Speichern.

Die Katalogentdeckung folgt der [Claude-Pagination](https://platform.claude.com/docs/en/api/models/list) und den [Gemini-Page-Tokens](https://github.com/googleapis/googleapis/blob/master/google/ai/generativelanguage/v1beta/model_service.proto) auf der ursprünglichen Anbieter-URL. Anpassbare Gateways können eine Liste bereitstellen, `data` oder `models`. Die Entdeckung folgt niemals einer von dem Server bereitgestellten URL.

Der [outbound proxy](../../../worker/externalMcp.ts) implementiert ein begrenztes Subset von [Streamable HTTP](https://modelcontextprotocol.io/specification/latest/basic/transports/streamable-http). Er untersucht moderne Entdeckung getrennt von [legacy Initialisierung und Sitzungsverwaltung](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports). Der Browser verwendet keinen persistierenden Server-Token. Der [offizielle SDK](https://github.com/modelcontextprotocol/typescript-sdk) verarbeitet einkommdende MCP-Verkehr und liefert den Testserver. Der [Browser-Validator](https://github.com/cfworker/cfworker/tree/main/packages/json-schema) prüft Eingaben und strukturierte Ausgaben in einem zeitbasierten Web Worker. Unbekannte Dialekte und ungelöste Verweise blockieren die Ausführung oder das Teilen von Ergebnissen. `tests/mcp-transport.test.ts` enthält den Adapter und `tests/browser/assistant-runtime.spec.ts` testet das angebaute UI mit einem lokalen SDK-Server und einem synthetischen Modell.

Der [Planner](../../../src/app/api/toolLoop.ts) verfügt über eine pro-Runde-Registrierung. Chat-Completions, Nachrichten, Antworten sowie die Wiederholung von Gemini-ergebnissen für native Werkzeuge erfolgen über Call-ID. Textpläne und ausgelassene Provider-IDs verwenden eine separate Verarbeitung mit genehmigten Beweisen. Für Reasoning-Protokolle, die einen privaten Zustand benötigen, führt der Adapter einen neuen Durchlauf mit überprüften Beweisen durch. Der Responses-Adapter erfordert keine Speicherung und liest den abgeschlossenen Output-Snapshot. Die [Planungs-Tests](../../../tests/provider-runtime.test.ts) umfassen die Aufteilung von Argumenten, ungültige Empfänger, doppelte Aufrufe, Abbruch und unterbrochene Lesen. Eine Seitenaktion bleibt von der Planung getrennt und unterzieht sich eigenen Validierungs- und Überprüfungsschritten.

### Lernbegleiter auf der Seite „Heute“ {#todays-companion}

Nutzen Sie `node scripts/growth-resources.mjs --check`, um das [Format und Beispiele](../../../docs/growth.md) mit dem Laufzeit-Schema und den integrierten Zeichnungen zu vergleichen. Für die Aktualisierung führen Sie `node scripts/growth-resources.mjs --overview` aus. Daraufhin werden 40-Designs an vier Wachstumspositionen an `output/playwright/growth/overview.html` und drei PNG-Arbeitsblätter generiert, inklusive zweier importierbarer ZIP-Beispiele und eines Beispiel-Produktionsprompts. Es verwendet isolierte Chrome-Instanzen und synthetische Daten.

Für gezielte Prüfungen führen Sie `npx vitest run tests/growth*.test.ts` und `npm run test:e2e -- tests/browser/growth` aus. Das Offline-Set arbeitet an der Wiederherstellung von Kunstwerken und Bildern. Verwenden Sie einen lokalen Modellstub für Tests zur Erstellung, Stornierung und Wiederholung. Prüfen Sie das Profilarchiv und die Synchronisationsrunden getrennt von dem portablen Arbeitsformat.

### Wiederholbare Aktualisierungstests {#repeatable-update-matrix}

Speichere die tatsächlichen Eingaben beider Builds, jeweils aus einem separaten Checkout mit eigener Lockfile. Nutze den [Matrix Runner](../../../tests/sw-update-matrix.mjs), falls ein älteres Checkout ihn nicht enthält.

```bash
node tests/sw-update-matrix.mjs --record /absolute/dist COMMIT_SHA NODE_VERSION LOCKFILE_SHA256 'npm run build'
LINGFERN_SW_TEST_DIST=/absolute/candidate/dist node tests/sw-update-matrix.mjs /absolute/previous/dist /absolute/previous-retained/dist
```

Ein separater Vorläufer für die Retain-Tab wird nur dann bereitgestellt, wenn die frühere Build alle vier lazy Chunks (Dictionary, TreeDiagram, IpaChart und GrammarLookup) mit dem Kandidaten teilt. Nur Worker mit gleicher Buildversion können keinen Nachweis für die Cross-Version-Recovery liefern.

## Word-Dokumente lokal konvertieren {#local-word-conversion}

Der optionale macOS-Adapter führt Konverter mit Netzwerkzugriff deaktiviert durch `sandbox-exec`. Legen Sie `pandoc` auf `PATH` fest, plus `soffice` für DOC-Eingabe oder DOC/PDF-Ausgabe und `pdftotext` für PDF-Eingabe. Scannete PDF-Dateien benötigen eine Textschicht. Verwenden Sie unterschiedliche Formate und einen neuen Zielordner. Eingabe und Ausgabe müssen jeweils innerhalb von 24 MiB liegen. [Browser-Format-Unterstützung](../../../docs/writing.md#storage-and-exchange)

```sh
node scripts/writing-convert.mjs source.doc converted.html
node scripts/writing-convert.mjs draft.docx exported.doc
node scripts/writing-convert.mjs draft.md exported.docx
node scripts/writing-convert.mjs source.pdf extracted.md
```

Für die Browser-DOC-Exportfunktion über LibreOffice füge `soffice` an `PATH` hinzu und beende den regulären Vorschau-Modus. Führe diese Befehle in separaten Terminalfenstern aus. Verwende ein synthetisches Profil, wenn du den Adapter validierst.

```sh
npx wrangler dev --env local --local --ip 127.0.0.1 --port 8789
node scripts/writing-doc-preview.mjs
```

## Wartung {#maintenance}

Für neue Abhängigkeiten: aktualisieren Sie [Über Credits](../../../content/about-credits.json), führen Sie `npm run notices` aus und überprüfen Sie `npx vitest run tests/aboutCredits.test.ts`. Prüfen Sie die Quelllinks und die offline- Lizenzkopien im gebauten Site. Dokumentieren Sie alle angepassten Assets sowie die installierten Pakete.

[Spracherkennung](../../../src/shared/tree-language.ts) verwendet das lokale ELD-Modell der Größe extra-small. Prüfen Sie `npx vitest run tests/tree-language.test.ts tests/tree-analyzers.test.ts`, wenn die Erkennung oder die [Analyseauswahl](../../../docs/tree-analyzers.md) geändert wird.

Die Baumlexik mit `npm run tree:lexicon` erneuern. Ein anderes Extrakt mit `scripts/build-dictionary.py --clause-frames <source-zip> --check` überprüfen. Ungewisse Bindungen und ungelöste Kategorien erfordern einen kontextuellen Überblick. [Modellneuinstallation](../../../scripts/tree-neural/README.md) · [Ressourcenpakete](../../../community-content.md#reference-resources)

[Quellwiederherstellung](../../../docs/project-backups.md) · [Profilabspeicherungen](../../../README.md#readme-backup) · [Identitätskonfiguration](../../../worker/identity-setup.md) · [Release und Wiederherstellung](../../../docs/release-runbook.md)
