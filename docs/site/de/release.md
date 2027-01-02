---
title: "Freigabeprüfung und Wiederherstellung von Lingfern"
description: "Prüfen Sie als zuständige Person die Freigabe und den Versionsstand, dokumentieren Sie Bereitstellung und Quellcodeabgleich und bestimmen Sie den nötigen Wiederherstellungsumfang."
---

Verwenden Sie dieses Verfahren für eine genehmigte Veröffentlichung oder die Wiederherstellung der Produktionsumgebung. Prüfen Sie den aktuellen Quellstand und den Bereitstellungsstatus. [Lokale Einrichtung und Prüfungen](../../../docs/development.md)

## Umfang der Abnahme {#acceptance-boundaries}

Verwenden Sie anerkannte Nachweise nur dann erneut, wenn der geprüfte Quellcode, die Konfiguration und das Verhalten unverändert sind. Zur regulären Abnahme gehören lokale Regressionstests für Barrierefreiheit und responsives Layout. Eine gesonderte Testmatrix für reale Geräte, Mobilfunkanbieter oder das Korrekturlesen ist nur bei ausdrücklicher Vorgabe der Projektleitung nötig.

Prüfen Sie die tatsächliche Anmeldung und die Synchronisierung zwischen Geräten mit einem autorisierten Testkonto und einem eigenen Test-Repository. Testen Sie die Trennung der Konten, gleichzeitige Offline-Änderungen, erneute Versuche und das Löschen. Verwenden Sie kurzlebige Testfreigaben, um bei MCP Ablauf, Erkennung, Widerruf und die Ablehnung ungültiger Bearer-Token zu prüfen. Längere Beobachtungen bis zum regulären Ablauf, die Wiederherstellung bei Schlüsselverlust und die landesweite Netzleistung erfordern jeweils eigene Nachweise.

Die Prüfung der Lernaufgaben und Quellen belegt die Unterstützung der untersuchten Kombinationen. Berichten Sie über das gemessene Übungsverhalten getrennt von Sprachkompetenz und Lernergebnissen. [Unterrichtsabdeckungsmatrix](../../../docs/teaching-coverage-matrix.md)

Wählen Sie die [lokalen Prüfungen](../../../docs/development.md#checks) für die betroffenen Funktionen aus. Prüfen Sie je nach Anwendungsfall fehlgeschlagene Transaktionen und Importe, Konflikte, das Löschen und erneute Anwenden von Ereignissen, die Trennung der Konten, den Ablauf und Widerruf von Berechtigungen und die Wiederherstellung nach einem Offline-Update. Halten Sie simulierte Ergebnisse und Ergebnisse mit dem tatsächlichen Anbieter getrennt fest.

## Freigabe und Reihenfolge {#authorization-and-order}

Der Auftrag zur Veröffentlichung der Website umfasst die lokalen Prüfungen, die direkte Bereitstellung bei Cloudflare mit Abnahme und anschließend die Synchronisierung desselben Quellstands mit GitHub ohne GitHub CI. Die begrenzte Ausnahme für main gilt nur bei Bedarf. Nutzen Sie für lokale Vorbereitungen und Prüfungen die lokale Vorschau.

Wenn ausschließlich Dokumentation außerhalb des Website-Builds und der ausgelieferten Dateien betroffen ist, verwenden Sie die [Repository-Tests](../../../tests/repository.test.mjs). Eine separate Veröffentlichung des Quellcodes erfordert eine eigene Genehmigung. Die folgende Ausnahme für die Prüfung auf main gilt nur für den verifizierten Ablauf der Website-Veröffentlichung.

Die Einstellungen erzeugen einen [Verbindungsprompt](../../../src/app/api/agentPrompt.ts) für die verfügbaren Verbindungsarten. Der Build übernimmt den HTTP-Code für gehostete Clients aus der [Anleitung für Agenten](../../../docs/lingfern-agent.en.md). [Über, die Credits und die Seitenbeschreibungen in anderen Sprachen](../../../docs/development.md#guides-and-about) sind ebenfalls im Site-Content enthalten, ebenso die Hinweise unter `public/`.

Lassen Sie die GitHub-Workflows Checks und Deploy deaktiviert. Behalten Sie die [Prüfmechanismen](../../../tests/ci-verification.test.mjs) bei und beschränken Sie die Rechte der Zugangsdaten auf das Nötigste. Das Aktivieren, Auslösen oder erneute Ausführen eines Workflows bedarf der ausdrücklichen Genehmigung der Projektleitung. Ergänzen Sie die Commit-Nachricht vorsorglich um `[skip ci]`.

Änderungen an Ressourcen, Konto oder Domain, inkompatible Migrationen, der Austausch von Geheimnissen, die Wiederherstellung von Produktionsdaten, destruktive Eingriffe und weitergehende Ausnahmen von Schutzregeln erfordern eine eigene ausdrückliche Genehmigung. Behalten Sie beim regulären Veröffentlichen Konto, Worker, Domain, Bindungen und Geheimnisse bei. Fragen Sie im Chat nie nach geheimen Werten.

## 1. Genauen Quellstand vorbereiten {#1-prepare-the-exact-source}

1. Prüfen Sie Arbeitskopie, aktuellen Stand des Remote-Branches, Branch-Schutz und Cloudflare-Status. Bewahren Sie nicht eingecheckte Änderungen und den Git-Verlauf. Verwenden Sie weder reset noch clean oder force-push. Führen Sie vor der Bearbeitung und vor der Übergabe je eine [Projektsicherung](../../../docs/project-backups.md) durch, sofern die Projektleitung sie nicht ausdrücklich ausnimmt.
2. Führen Sie die erforderlichen [lokalen Prüfungen](../../../docs/development.md#checks) am unveränderten Quellstand durch.
3. Prüfen Sie den zulässigen Exportumfang in `scripts/release-files.mjs`. `npm run release:files -- --check` prüft die zulässigen Quelldateien, ohne sie zu kopieren. Falls die Veröffentlichung einen Export erfordert, geben Sie den absoluten Pfad zu einem neuen lokalen Verzeichnis an. Verwenden Sie die Dateiliste, die das Skript aus dem geprüften Quellstand ermittelt.
4. Erfassen Sie die Hashwerte von Quellcode, Konfiguration und Migrationen, die Versionen von Node und Lockdatei, den Ressourcenkatalog, die Build-Optionen sowie Größe und SHA-Wert jeder veröffentlichten Datei. Schließen Sie private Originale und Nachweise, Zugangsdaten, echte Profile, Browserdaten, Backups, Abhängigkeiten und Diagnoseausgaben aus. Behalten Sie die Hinweise Dritter und die Veröffentlichungssperren für die betroffenen Quellen bei. Unveränderte Quellen benötigen keine erneute umfassende Rechteprüfung.
5. Erstellen Sie den Website-Build einmal aus dem geprüften Quellstand. Führen Sie `npm run check:dist`, `npm run deploy:check` und `npm run test:worker -- --isolated` für diesen Build aus. Übernehmen Sie die Ergebnisse der [lokalen Prüfungen](../../../docs/development.md#checks), wenn Ein- und Ausgaben unverändert sind. Der Probelauf prüft die Bündelung. Die Abnahme in der Test- und Produktionsumgebung folgt weiter unten.

## 2. Produktionskonfiguration beibehalten {#2-preserve-production-configuration}

Prüfen Sie die [Worker-Konfiguration](../../../wrangler.jsonc) gegenüber der [Release-Schutzmaßnahme](../../../scripts/release-config.mjs) und den [lokalen Isolationstests](../../../tests/repository.test.mjs). Die [Identitätskonfiguration](../../../worker/identity-setup.md) umfasst Callbacks, Berechtigungen und Schlüsselverwaltung.

Führen Sie bei einer regulären Veröffentlichung bereits angewandte Migrationen nicht erneut aus. Exportieren Sie keine privaten Produktionsdaten. Prüfen Sie bei Änderungen an den betreffenden Funktionen die Migrations- und Wiederherstellungsanforderungen. Ein Code-Rollback macht Änderungen an D1 oder Schlüsseln nicht rückgängig.

## 3. Bereitstellen und prüfen {#3-deploy-and-verify}

Verwenden Sie für eine lokale Veröffentlichung die vorhandene Cloudflare-Anmeldung und rufen Sie die [abgesicherten Funktionen](../../../scripts/deploy-verified.mjs) mit authentifizierten Wrangler-Operationen auf. Der CLI-Einstiegspunkt und `npm run deploy` setzen eine geschützte GitHub-Actions-Umgebung voraus. [Tests für Staging, Freischaltung und Rollback](../../../tests/deployment.test.mjs)

1. Erfassen Sie die aktuelle Bereitstellung und Konfiguration. Übergeben Sie die ID der aktiven Worker-Version an `capturePublicEntry`. Bei `/today` muss `X-Lingfern-Version` mit dieser ID übereinstimmen. Die Antwortinhalte von `/today` und `/sw.js` dürfen nicht leer sein. Speichern Sie die Bytezahlen und Hashwerte zum Abgleich bei der Wiederherstellung.
2. Vergleichen Sie den Kandidaten im Staging und die Website nach der Freischaltung mit demselben unveränderlich gesicherten Build. Prüfen Sie vor der Abnahme erneut, ob es zwischenzeitlich weitere Änderungen gab.
3. Prüfen Sie betroffene Funktionen im Produktivbetrieb mit isolierten, synthetischen Profilen. Testen Sie gegebenenfalls Updates installierter Anwendungen, Offlinebetrieb und Datenerhalt. Bewahren Sie unveränderliche Ressourcen für unterstützte installierte Snapshots. Sehen Sie keine echten Lerndaten ein und überschreiben Sie sie nicht.

Cloudflare wählt den Worker und seine Assets pro Anfrage. Eine erfolgreiche reguläre Prüfung erfasst die Standorte, die die Testanfragen verarbeitet haben. Bei Verkehrsänderungen können verwandte Anfragen kurz unterschiedliche Versionen verwenden. [Cloudflare-Version-Skew und statische Assets](https://developers.cloudflare.com/workers/versions-and-deployments/version-skew/)

Im Fehlerfall darf die Pipeline nur das durch ihre eindeutige Markierung identifizierte eigene Staging- oder Produktionsdeployment zurücknehmen. Prüfen Sie die ursprüngliche Worker-ID bei `/today` und vergleichen Sie für beide Antworten die Bytezahlen und Hashwerte mit den gespeicherten Werten. Überschreiben Sie keine fremden Bereitstellungen. Prüfen Sie nach einem Timeout oder bei unklarem Ausgang den laufenden Vorgang vor einem erneuten Upload, einer Verkehrsumstellung oder einem Push. Stoppen Sie Änderungen bei Sperren, ungültigen Zugangsdaten oder fehlender Berechtigung. Befolgen Sie die Vorgaben des Anbieters für Wiederholungen und Rücksetzungen, ohne Konto oder Token zu wechseln.

## 4. GitHub ohne CI synchronisieren {#4-synchronize-github-without-ci}

Übertragen Sie nach der Produktionsabnahme denselben geprüften Quellstand mit einem einzigen vorwärts gerichteten Commit mit `[skip ci]`. Übertragen Sie die Dateien gebündelt und vergleichen Sie den vollständigen Remote-Dateibaum einmal. Klären Sie unerwartete Änderungen des Workflow-Status, bevor Sie fortfahren.

Blockiert die erforderliche Prüfung `checks` die Aktualisierung von main, gilt die bestehende Genehmigung nur für folgende Ausnahme.

1. Speichern Sie die vollständige SHA des aktuellen Commits von main und die vollständige Antwort zu den Branch-Schutzregeln.
2. Protokollieren Sie die Änderung. Lockern Sie ausschließlich die Pflichtprüfung `checks` für das konkret geprüfte Fast-Forward. Alle übrigen Schutzregeln gelten weiter, auch für Administratoren. Ein erzwungener Push (force-push), das Löschen des Branches und das Umgehen der Regeln durch Administratoren bleiben verboten.
3. Aktualisieren Sie den Branch nur per Fast-Forward ohne Zwang. Stoppen Sie bei Änderungen oder Konflikten am Branch-Endstand oder an den Schutzregeln.
4. Stellen Sie die ursprüngliche Anforderung in `finally` unabhängig vom Ausgang sofort wieder her. Vergleichen Sie beide vollständigen Antworten zum Branch-Schutz. Schlägt die Wiederherstellung fehl, ist die Arbeit unvollständig und das Problem sofort zu beheben.

Erstellen Sie weder unnötige PRs noch künstliche Erfolgsmeldungen. Bestätigen Sie mit einer gezielten Abfrage, dass für die Quell-SHA kein Actions-Lauf vorliegt. Entfernen Sie nur ausdrücklich freigegebene, abgeschlossene Branches dieser Aufgabe nach Prüfung ihrer erwarteten SHA. Scheitert die GitHub-Synchronisierung nach erfolgreicher Cloudflare-Abnahme, beheben Sie das Synchronisierungsproblem ohne erneute Bereitstellung oder Rollback der Website.

Dokumentieren Sie die Nachweise für den genauen Quellstand und Build, die Cloudflare-Version und Bereitstellung, die Abnahme der Ressourcen und Routen, den GitHub-Commit, die Zahl der Workflow-Ausführungen, die Wiederherstellung der Schutzregeln und etwaige Wiederherstellungsmaßnahmen. Verwenden Sie die [lokale Vorschau-Lieferregel](../../../AGENTS.md) für die endgültige Antwort.

## Grenzen der Wiederherstellung {#recovery-boundaries}

| Fehler | Umfang der Wiederherstellung | Erforderlicher Nachweis |
|---|---|---|
| Fehler im Frontend oder Worker | Die Pipeline korrigiert nur ihren eigenen fehlgeschlagenen Versuch. Ein manueller Rollback erfordert einen ausdrücklich genehmigten Umfang | Richtiger vorheriger Stand, Einstiegsdatei, Service Worker und Ressourcen geprüft. Widerrufe bleiben wirksam |
| Inkompatibles Schema | Betroffene Schreibvorgänge stoppen und eine geprüfte Korrektur anwenden oder eine separat genehmigte isolierte Wiederherstellung durchführen | Maßgebliche Sitzungen und Widerrufe bleiben erhalten. Ein Code-Rollback nimmt D1-Änderungen nicht zurück |
| Fehlende unveränderliche Ressource | Freigegebene Originalbytes und Katalog wiederherstellen | Exakte Hashwerte und sicheres Öffnen unterstützter installierter Snapshots |
| Schlüsselverlust oder -wechsel | Getrennte Pläne für Token- und Freigabeschlüssel anwenden | Abgelaufene und widerrufene Berechtigungen bleiben unwirksam. Projektsicherungen enthalten keine Schlüssel |
| Browser- oder Profilfehler | Verbliebene Daten exportieren, prüfen und in ein neues Profil importieren | Originalprofil unverändert. Antworten, Snapshots und strenge Gerätevorgaben bleiben erhalten |
| Dienstausfall oder erschöpftes Kontingent | Ausstehende Batch-IDs und den Stand begrenzter Wiederholungsversuche erhalten | Lernen mit installierten Inhalten, lokales Speichern und Exportieren bleiben möglich |

Beachten Sie die [Anleitung zur Projektsicherung](../../../docs/project-backups.md) zur Wiederherstellung des lokalen Quellcodes, zu ausgeschlossenen Dateien und zur Aufbewahrung.
