---
title: "Lokale Entwicklung und Build-Prüfungen für Lingfern"
description: "Starten Sie eine lokale Vorschau, prüfen Sie die erstellte Website und grenzen Sie Ladefehler oder Probleme bei der Dokumentkonvertierung in der Entwicklungsumgebung ein."
---

## Lokale Vorschau {#local-preview}

Führen Sie die [Einrichtungsbefehle](../../../README.md#readme-development) aus, um die Website zu erstellen und die lokale Vorschau von [Heute](http://127.0.0.1:8787/today) zu öffnen. Verwenden Sie die in [`.nvmrc`](../../../.nvmrc) angegebene Node.js-Version. Führen Sie die Befehle im Stammverzeichnis des Repositorys aus und verwenden Sie für Tests nur Profile mit fiktiven Daten.

Um Änderungen sofort zu sehen, führen Sie `npm run dev` in einem zweiten Terminal aus. Vite leitet API-, MCP- und OAuth-Anfragen an den Worker unter `127.0.0.1:8787` weiter. Lokale Profile werden für jeden Port getrennt gespeichert. Falls die GitHub-Anmeldung eingerichtet ist, führt sie zurück zu Port 8787.

Für KI-Anfragen und die Kopplung von Agenten öffnen Sie die App unter `127.0.0.1` auf Port 8787 oder 5173. Wenn Playwright läuft, reservieren Sie 5173 für den Testserver und verwenden Sie `npm run dev -- --port 5197 --strictPort` nur zur Vorschau der Benutzeroberfläche.

In der standardmäßigen lokalen Vorschau wird eine Anfrage an `/api/session` mit HTTP 503 und `AUTH_NOT_CONFIGURED` zurückgegeben. [Worker-Tests](../../../scripts/check-worker.mjs) bestätigen diese Antwort. Lokale Profile, Heute und Über funktionieren weiterhin. Nutzen Sie `npm run test:mcp` zum isolierten Testen des Clients und der Kopplungsabläufe.

## Prüfungen {#checks}

```sh
npm run check -- --plan
npm run check
npm run check -- --full --browser
```

Die [Testauswahl](../../../scripts/local-check.mjs) richtet sich nach den Pfaden mit nicht eingecheckten Änderungen. Mit `--full` prüfen Sie auch bereits eingecheckten Code, mit `--browser` die Bedienung im Browser. Mit `--serial` verwenden Vitest und Playwright jeweils nur einen Worker. Der integrierte Test-Runner von Node behält seine eigene Parallelität. Die vollständige lokale Prüfung umfasst Linting, portable Tests, die Prüfung des Quellexports, den Build, die Prüfung der ausgelieferten Dateien, einen Probelauf der Bereitstellung und einen isolierten Worker. Dabei wird nichts veröffentlicht.

Die Tests für die Aufbereitung der Wikiquote- und Wörterbuchdaten verwenden die Python-Standardbibliothek. Wenn `python3` fehlt, werden diese beiden Tests als übersprungen gekennzeichnet.

| Einzelprüfungen | Wann verwenden? |
| --- | --- |
| `npm run check:repo` | Prüfen Sie Links, Befehle und Bezeichnungen in der Dokumentation. Das geht bereits vor `npm ci`. |
| `npm run check:workflow` | Installieren Sie die Abhängigkeiten mit `npm ci` und testen Sie dann Änderungen an den Abläufen für Sicherungen, Prüfungen und Veröffentlichungen. |
| `npm run test:source-evidence` | Prüfen Sie die aufbereiteten Materialien anhand der Originaldateien außerhalb des öffentlichen Repositorys. |
| `npm run test:worker -- --isolated` | Starten Sie einen temporären lokalen Worker mit dem fertigen Build und prüfen Sie öffentliche und geschützte Routen sowie die ZIP-Dateien der Ressourcen. Der Vorschauport bleibt frei. |
| `npm run test:worker` · `npm run test:first-screen` | Vergleichen Sie die Vorschau auf Port 8787 mit `dist` und messen Sie für jede der 14 Sprachen die komprimierte Größe der JS- und CSS-Dateien für die erste Ansicht von „Heute“ in einem neuen Chrome-Kontext. |
| `npm run test:sync` · `npm run test:mcp` | Testen Sie Synchronisierung und MCP mit einem lokalen Worker, temporären D1-Datenbanken und simulierten Anbietern. Ergänzen Sie den MCP-Test um `-- --check-share-expiry`, um den Ablauf einer Freigabe zu prüfen. |
| `npm run worker:types -- --check` | Nach Worker-Konfiguration oder Wrangler-Änderungen |
| `npm run test:e2e -- tests/browser/writing` | Testen Sie die Schreibfunktionen mit der Vorschau des Builds auf Port 8787 und dem Testdatenserver auf Port 5173. |
| `npm run test:offline` · `npm run test:update` | Offline-Fixture und Update-Recovery. Um eine frühere Build-Version zu vergleichen, verwenden Sie `node tests/sw-update.mjs --previous-dist=/path/to/previous/dist` |

Für alle lokalen Browsertests benötigen Sie Chrome und die WebKit-Engine von Playwright. Installieren Sie WebKit mit `npx playwright install webkit`. Erstellen Sie den Build, bevor Sie `npm run test:e2e` ausführen. Die Tests können eine laufende Vorschau auf Port 8787 und einen **test-fixtures**-Server auf Port 5173 verwenden. Ein regulärer Vite-Server auf Port 5173 liefert andere Daten. Lassen Sie den Build während der Tests unverändert. Führen Sie `npm run test:offline` separat aus und halten Sie Port 8788 dafür frei. Jede lokale Projektkopie speichert die Daten für Browser- und Offline-Tests in ihrem eigenen Verzeichnis `output/test-fixtures`.

Verwenden Sie `node tests/sw-update.mjs --assistant-recovery --previous-dist=/path/to/previous/dist` mit einem anderen, früheren Build, der die gemeinsamen Modell- und MCP-Einstellungen enthält. Der Test aktiviert in einem temporären Browserprofil ein echtes Service-Worker-Update. Er prüft offline den verschlüsselten Schlüssel, die globale Modellauswahl, das Lesemodell und den MCP-Endpunkt. Danach testet er den wiederhergestellten Schlüssel mit einer simulierten Antwort.

### Produktionsbundles {#production-bundles}

Führen Sie `npm run build` aus, gefolgt von `npm run check:dist`. Der [Asset-Check](../../../scripts/check-dist.mjs) überprüft den Service Worker und die öffentlichen Dateien. Der Standardwert für die JavaScript-Grenze beträgt 500.000 Bytes pro Datei in `dist/assets`, einschließlich der Modul-Worker. Für die Dateien zur Diagrammanordnung, zum Parser und zu Graphviz gelten in dieser Reihenfolge Höchstgrößen von 600.000, 680.000 und 850.000 Bytes. [Chunk-Gruppen](../../../scripts/build-chunks.ts) sorgen dafür, dass die Daten einzelner Funktionen und der Editor-Code erst bei Bedarf geladen werden. [Engine-Splitting](../../../scripts/bundle-modules.ts) verarbeitet vorab gebündelte ESM-Abhängigkeiten. Testen Sie nach Änderungen an diesen Abhängigkeiten in der Vorschau des Builds die Bearbeitung von Word-Dokumenten, den PDF-Import und die Offline-Wiederherstellung.

Wenn die Aktualisierung der Downloadpakete abbricht, behalten Sie `content/resource-packs.json.retiring.tmp` und führen Sie `npm run packs:build` mit denselben Eingabedateien erneut aus. Blockiert ein nicht aufgeführtes ZIP-Archiv die Aktualisierung, prüfen Sie seine Herkunft, bevor Sie es verschieben.

### Anleitungen und Seite „About“ {#guides-and-about}

Die [Englische Anleitung](../../../README.md) und die 13 übersetzten Anleitungen unter `docs/README.*.md` verwenden dieselben Sprungmarken und öffentlichen Linkziele. Die Anleitung für Vereinfachtes Chinesisch verwendet `zh-CN` im Dateinamen und `zh-Hans` in den [Benutzeroberflächen-Strings](../../../src/locales/zh-Hans/messages.json). Verwenden Sie für die Bedienelemente die Bezeichnungen der jeweiligen Sprachfassung. Führen Sie `npm run check:repo` aus, um die Links, Befehle und Beschriftungen zu überprüfen.

[Über](../../../src/app/About.tsx) zeigt den gleichen [englischen Text](../../../src/app/aboutCopy.ts) in allen Sprachen. Der Rücklink und die [Metadaten](../../../src/shared/seo.ts) folgen der Benutzeroberflächen-Sprache. Prüfen Sie den [Credits-Katalog](../../../content/about-credits.json) sowie die Quellenangaben. Änderungen an „Über“, den Credits, einem ausgelieferten Lizenzhinweis oder der Datei `seo.json` einer Sprache wirken sich auf die gebaute Website aus. Nach dem Build führen Sie `npx vitest run tests/aboutCredits.test.ts tests/seo.test.ts` und `npm run test:e2e -- tests/browser/about` aus. Fügen Sie die [Offline-Prüfungen](../../../tests/offline/about.spec.ts) für lokale Lizenzlinks hinzu.

Der [Index der indirekten Abhängigkeiten](../../../content/about-packages.json) basiert auf den Source Maps des Browser-Builds und den Modulen, die Code zum Service Worker und zum Server beitragen. Führen Sie `node scripts/about-packages.mjs` nach einer Build-Phase aus, um den Index zu vergleichen. Bei Änderungen der Abhängigkeiten führen Sie `node scripts/about-packages.mjs --write` aus, überprüfen Sie die Differenz und starten Sie erneut die Build-Prozedur. Das [Prüfskript](../../../scripts/about-packages.mjs) behält für jede eingebundene Kopie desselben Pakets gesonderte Lizenzhinweise bei. Prüfen Sie WebAssembly, Schriften, Daten und Symbole getrennt mithilfe der Komponentenhinweise.

### Dokumentationsseiten pflegen {#documentation-site}

Die öffentliche Artikelliste steht in `docs/site/catalogue.json`. Legen Sie Anleitungen in jedem Sprachordner `docs/site/<locale>` als Markdown an. Tragen Sie `title` und `description` in die Metadaten am Dateianfang ein. Behalten Sie für alle Sprachen dieselben URL-Kürzel und Abschnitts-IDs wie `{#check}` bei. Verwenden Sie für Bildschirmfotos in `public/docs-media` nur Beispieldaten. Private Aufzeichnungen, alte Arbeitsnotizen und Quellen mit eingeschränkter Freigabe gehören nicht in die Liste.

Ändern Sie bei Referenztexten das Original und alle Übersetzungen zusammen. Prüfen Sie Links, Code und Beispiele, bevor Sie den SHA-256-Wert `digest` der Quelldatei und das Datum `updated` aktualisieren. Führen Sie `npm run build` und `npm run test:worker -- --isolated` aus. Testen Sie unter `/docs` die Browsersprache und die manuelle Auswahl. Prüfen Sie, ob der Artikel ohne JavaScript lesbar ist und die Abschnittslinks nach dem Neuladen funktionieren.

Bei Modellpaketen bleibt der mitgelieferte Hinweis die `source`. Lassen Sie `original` weg. Für jede Sprache einschließlich Englisch gibt es eine eigene Lesefassung. Eine Änderung des Hinweises würde die Prüfsumme des Pakets ändern.

### Anfragen des Assistenten {#assistant-requests}

Schreibbereich, Strukturbäume, Begleitererstellung und Übungsbewertung nutzen dieselbe [Modellauswahl](../../../src/app/api/AssistantModels.tsx). Bei API-Modellen überlassen die vier Assistentenfunktionen optionale Ausgabelimits dem Anbieter. Anthropic Messages erfordert `max_tokens`. Der Worker verwendet den Wert aus dem Modellkatalog, sucht das Modell bei Bedarf auf und fällt nur auf 8192 zurück, wenn weder der Katalog noch die Modellabfrage einen Wert liefert. Der Client beendet eine Anfrage nach fünf Minuten ohne Daten. Aktive Streams haben keine Gesamtzeitbegrenzung. Für einzelne gepufferte Antworten, Ereignisse und Werkzeugargumente gelten weiterhin Speichergrenzen. Bricht der Anbieter die Ausgabe wegen des Längenlimits ab, müssen Sie die Anfrage manuell wiederholen.

Führen Sie `node tests/assistant-worker.mjs` im Stammverzeichnis des Projekts aus. Der [lokale Worker-Test](../../../tests/assistant-worker.mjs) fängt alle Anfragen an vorgelagerte Dienste ab. Er deckt alle vier KI-Routen einschließlich Responses ab, plus eine SDK-Tool-Server-Instanz, präzises Allowlisting, JSON und gestreamte Antworten, auf mehrere Datenblöcke verteilte Unicode-Zeichen, Anbieterfehler, Tool-Fallback und parallele Anfragen. Er benötigt weder Schlüssel noch eine laufende Vorschau. Verwenden Sie die Browsertests, um das Verhalten der Dokumente, Bäume, Begleiter und Bewertungsfunktionen zu prüfen.

[Kopplung über die Website](../../../worker/agentPairs.ts) und [OAuth-Clients](../../../docs/mcp-clients.md#use-a-native-mcp-connector) verwenden denselben [Code für die Aufgabenwarteschlange](../../../worker/agents.ts) mit getrennten Tabellen und Berechtigungen. Ein einmaliger Code legt lediglich einen Aufgabenempfänger fest. Der Browser benötigt das HttpOnly-Cookie desselben Ursprungs und die Gruppe, die dem jeweiligen Tab und Profil zugeordnet ist. Der Worker berechnet vor dem Speichern die Hashwerte der Einladung, des Bearer-Tokens des Clients und des Browsernachweises. Offene Aufgaben und Antworten verwenden AES-GCM mit dem Empfänger, der Aufgabe und der Richtung als zusätzliche Daten. Jede Warteschlange akzeptiert eine nicht abgelaufene Aufgabe. Beim Übernehmen einer Aufgabe ändert sich ihr Status atomar. Ein [D1-Batch](https://developers.cloudflare.com/d1/worker-api/d1-database/#batch) speichert den Zustand der Warteschlange und die verschlüsselten Teile zusammen. Die Bestätigung löscht die verschlüsselten Teile. [Voraussetzungen für die Bereitstellung](../../../worker/identity-setup.md#writing-mcp-connections)

Führen Sie nach dem Build `npm run test:mcp` aus, um OAuth, die Kopplung über die Website, die Prüfung von Optionen, die Zustellung von Antworten und den Abbruch zu testen. Der [isolierte Browsertest](../../../tests/agent-pairs.mjs) fängt alle Anfragen an den öffentlichen Ursprung ab und führt den vertrauenswürdigen [Einrichtungscode](../../../docs/lingfern-agent.en.md) mit einem simulierten Agenten aus. Der [Test des CLI-Adapters](../../../tests/browser/agent-pairing.spec.ts) verwendet Python 3 und Testprogramme in einem eigenen PATH. Keiner der Tests belegt den Zugriff auf ein externes Modell. Der [Codex-App-Server](https://developers.openai.com/codex/app-server) liefert Metadaten. [Codex exec](https://developers.openai.com/codex/cli/reference) oder der [Ausgabemodus von Claude Code](https://code.claude.com/docs/en/cli-reference) erzeugen nur dann Antworten, wenn der jeweilige Agent das optionale Hilfsprogramm ausführt. Übergeben Sie Aufgaben und Bilddaten nie als Prozessargumente.

[Zuordnung der Anfragen](../../../src/app/api/request.ts) und [Validierung](../../../src/app/api/turn.ts) folgen dem Muster für Abbruch und Wiederherstellung in Vercels [Chat](https://github.com/vercel/ai/blob/main/packages/ai/src/ui/chat.ts) und [Tool-Parser](https://github.com/vercel/ai/blob/main/packages/ai/src/generate-text/parse-tool-call.ts). Eine abgebrochene oder ersetzte Anfrage kann keine spätere Gesprächsrunde abschließen. Ein Validierungsfehler kann eine Korrektur auslösen. Eine Unterbrechung der Übertragung beendet die aktuelle Runde.

Der [gemeinsame Decoder](../../../src/shared/providerStream.ts) prüft vor der Rückgabe einer Aktion, ob die Antwort vollständig ist. Vergleichen Sie bei Änderungen am Protokoll des Anbieters die [Verarbeitung der Antwortoptionen bei OpenAI](https://github.com/openai/openai-node/blob/main/src/lib/ChatCompletionStream.ts), die [Inhaltsblöcke von Anthropic](https://github.com/anthropics/anthropic-sdk-typescript/blob/main/src/lib/MessageStream.ts) und die [Zeilenverarbeitung von eventsource-parser](https://github.com/rexxars/eventsource-parser/blob/main/src/parse.ts). Der Editor prüft vor dem Speichern weiterhin Ziel und Revision.

Die Katalogentdeckung folgt der [Claude-Pagination](https://platform.claude.com/docs/en/api/models/list) und den [Gemini-Page-Tokens](https://github.com/googleapis/googleapis/blob/master/google/ai/generativelanguage/v1beta/model_service.proto) auf der ursprünglichen Anbieter-URL. Anpassbare Gateways können eine Liste bereitstellen, `data` oder `models`. Die Entdeckung folgt niemals einer von dem Server bereitgestellten URL.

Der [Proxy für ausgehende Anfragen](../../../worker/externalMcp.ts) unterstützt einen begrenzten Teil von [Streamable HTTP](https://modelcontextprotocol.io/specification/latest/basic/transports/streamable-http). Er prüft die moderne Diensterkennung unabhängig von der [älteren Initialisierung und Sitzungsverwaltung](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports). Der Browser verwendet kein dauerhaftes Server-Token. Das [offizielle SDK](https://github.com/modelcontextprotocol/typescript-sdk) verarbeitet eingehende MCP-Anfragen und stellt den Testserver bereit. Sein [Validator im Browser](https://github.com/cfworker/cfworker/tree/main/packages/json-schema) prüft Eingaben und strukturierte Ausgaben in einem Web Worker mit Zeitlimit. Unbekannte Dialekte oder nicht aufgelöste Verweise verhindern die Ausführung oder die Weitergabe des Ergebnisses. `tests/mcp-transport.test.ts` prüft den Adapter. `tests/browser/assistant-runtime.spec.ts` testet die gebaute Oberfläche mit einem lokalen SDK-Server und einem simulierten Modell.

Der [Planer](../../../src/app/api/toolLoop.ts) führt für jede Gesprächsrunde ein eigenes Register. Chat Completions, Messages, Responses und Gemini ordnen zulässige Ergebnisse nativer Werkzeuge beim Zurücksenden der jeweiligen Aufruf-ID zu. Bei Textplänen oder fehlender Aufruf-ID sendet der Adapter die freigegebenen Belege in einer separaten Anfrage. Muss ein Protokoll internen Zustand für das Schlussfolgern mitführen, beginnt der Adapter eine neue Anfrage mit den geprüften Belegen. Der Responses-Adapter fordert keine Speicherung an und liest die abgeschlossene Ausgabe. Die [Tests des Planers](../../../tests/provider-runtime.test.ts) prüfen aufgeteilte Argumente, ungültige Empfänger, doppelte Aufrufe, Abbrüche und unterbrochene Lesevorgänge. Aktionen auf der Seite laufen getrennt von der Planung und haben eigene Prüfungen für Eingaben und Revisionen.

### Lernbegleiter auf der Seite „Heute“ {#todays-companion}

Vergleichen Sie mit `node scripts/growth-resources.mjs --check` das [Format und die Beispiele](../../../docs/growth.md) mit dem zur Laufzeit verwendeten Schema und den integrierten Zeichnungen. Führen Sie zum Aktualisieren `node scripts/growth-resources.mjs --overview` aus. Das Skript zeigt außerdem 40 Entwürfe in je vier Wachstumsstadien in `output/playwright/growth/overview.html` und auf drei PNG-Übersichten. Es erzeugt zwei importierbare ZIP-Beispiele und einen Beispielprompt für die Gestaltung. Es verwendet eine isolierte Chrome-Instanz und synthetische Daten.

Für gezielte Prüfungen führen Sie `npx vitest run tests/growth*.test.ts` und `npm run test:e2e -- tests/browser/growth` aus. Die Offline-Tests prüfen die Wiederherstellung von Entwürfen und Bildern. Verwenden Sie einen lokalen Modellstub für Tests zur Erstellung, Stornierung und Wiederholung. Prüfen Sie das Profilarchiv und die Synchronisationsrunden getrennt von dem portablen Arbeitsformat.

### Wiederholbare Aktualisierungstests {#repeatable-update-matrix}

Erfassen Sie die tatsächlichen Eingaben beider Builds aus getrennten Arbeitskopien mit jeweils eigener Lockdatei. Fehlt in der älteren Arbeitskopie das [Skript für die Testmatrix](../../../tests/sw-update-matrix.mjs), verwenden Sie das Skript aus der Arbeitskopie des Kandidaten.

```bash
node tests/sw-update-matrix.mjs --record /absolute/dist COMMIT_SHA NODE_VERSION LOCKFILE_SHA256 'npm run build'
LINGFERN_SW_TEST_DIST=/absolute/candidate/dist node tests/sw-update-matrix.mjs /absolute/previous/dist /absolute/previous-retained/dist
```

Sind die Hashwerte der vier nachgeladenen Module (Dictionary, TreeDiagram, IpaChart und GrammarLookup) im vorherigen Build und im Kandidaten identisch, erfassen Sie einen weiteren früheren Build mit mindestens einem abweichenden Modul. Geben Sie dessen Pfad für den Test mit offen gebliebenem Tab als zweites Argument an. Andernfalls genügt der erste Pfad. Ein wartender Service Worker desselben Builds belegt keine Wiederherstellung über einen Buildwechsel hinweg.

## Word-Dokumente lokal konvertieren {#local-word-conversion}

Der optionale macOS-Adapter sperrt den Netzwerkzugriff der Konverter mit `sandbox-exec`. Legen Sie `pandoc` auf `PATH` fest, plus `soffice` für DOC-Eingabe oder DOC/PDF-Ausgabe und `pdftotext` für PDF-Eingabe. Gescannte PDF-Dateien benötigen eine Textschicht. Verwenden Sie unterschiedliche Formate und einen noch nicht vorhandenen Pfad für die Ausgabedatei. Eingabe und Ausgabe müssen jeweils innerhalb von 24 MiB liegen. [Browser-Format-Unterstützung](../../../docs/writing.md#storage-and-exchange)

```sh
node scripts/writing-convert.mjs source.doc converted.html
node scripts/writing-convert.mjs draft.docx exported.doc
node scripts/writing-convert.mjs draft.md exported.docx
node scripts/writing-convert.mjs source.pdf extracted.md
```

Für die Browser-DOC-Exportfunktion über LibreOffice fügen Sie `soffice` an `PATH` hinzu und beenden Sie den regulären Vorschau-Modus. Führen Sie diese Befehle in separaten Terminalfenstern aus. Verwenden Sie zur Validierung des Adapters ein synthetisches Profil.

```sh
npx wrangler dev --env local --local --ip 127.0.0.1 --port 8789
node scripts/writing-doc-preview.mjs
```

Öffnen Sie `http://127.0.0.1:8787`, um den DOC-Export zu testen. Ist die erzeugte DOCX-Datei größer als 4.000.000 Byte, verwendet Lingfern den integrierten Konverter.

## Wartung {#maintenance}

Aktualisieren Sie bei neuen Abhängigkeiten die [Quellenangaben auf der Seite „Über“](../../../content/about-credits.json), führen Sie `npm run notices` aus und überprüfen Sie `npx vitest run tests/aboutCredits.test.ts`. Prüfen Sie die Quelllinks und die offline verfügbaren Lizenzkopien auf der erstellten Website. Dokumentieren Sie alle angepassten Assets sowie die installierten Pakete.

Die [Spracherkennung im Baumeditor](../../../src/shared/tree-language.ts) verwendet das lokale ELD-Modell der Größe extra-small. Prüfen Sie `npx vitest run tests/tree-language.test.ts tests/tree-analyzers.test.ts`, wenn die Erkennung oder die [Auswahl des Analysators](../../../docs/tree-analyzers.md) geändert wird.

`npm run dictionary:index` erzeugt die Suchvorschläge, die Tabelle der Flexionsformen und die Wortartindizes des Wörterbuchs. `npm run dictionary:check` prüft sie, ohne Dateien zu schreiben.

Das Lexikon für die Baumanalyse mit `npm run tree:lexicon` erneuern. Eine geänderte Extraktion mit `python3 scripts/build-dictionary.py --clause-frames release.zip --check` überprüfen. Prüfen Sie mehrdeutige syntaktische Zuordnungen und ungeklärte Kategorien im Kontext. [Modell neu erstellen](../../../scripts/tree-neural/README.md) · [Ressourcenpakete](../../../community-content.md#reference-resources)

[Quellwiederherstellung](../../../docs/project-backups.md) · [Profilsicherungen](../../../README.md#readme-backup) · [Identitätskonfiguration](../../../worker/identity-setup.md) · [Release und Wiederherstellung](../../../docs/release-runbook.md)
