---
title: "Freigabeprüfung und Wiederherstellung von Lingfern"
description: "Prüfe als zuständige Person die Freigabe und den Versionsstand, dokumentiere Bereitstellung und Quellcodeabgleich und bestimme den nötigen Wiederherstellungsumfang."
---

Verwenden Sie diesen Vorgang für die autorisierte Publikation oder den Produktionswiederherstellung. Überprüfen Sie die aktuelle Quelle und den Bereitstellungsstatus. [Lokale Einrichtung und Prüfungen](../../../docs/development.md)

## Umfang der Abnahme {#acceptance-boundaries}

Nur dann wird das akzeptierte Evidence wieder verwendet, wenn Quelle, Konfiguration und Verhalten, die es abgedeckt haben, weiterhin übereinstimmen. Regelmäßige Website-Acceptanz umfasst lokale Zugänglichkeit und responsive Regressionsprüfungen. Ein separater Matrix für physische Geräte, Anbieter oder Korrektur ist nur dann erforderlich, wenn der Maintainer diesen Umfang festlegt.

Echte Identität überprüfen und die Cross-Device-Synchronisation mit einem autorisierten synthetischen Konto und Repository gewährleisten. Account-Isolation, parallele Offline-Änderungen, Wiederholungsversuche und Löschung einbeziehen. Kurzlebige synthetische Aktien verwenden, um die Ablaufdatum-Prüfung, Entdeckung, Aufhebung und die Ablehnung des Trägers zu überprüfen. Dauerhafte Beobachtungen mit natürlichen Ablaufdaten, die Wiederherstellung bei Schlüsselverlust und die Netzwerkleistung auf nationaler Ebene erfordern eigenständige Beweise.

Unterrichts- und Quellensichtungen stellen die Unterstützung für die überprüften Aufgaben- und Quellenkombinationen sicher. Die gemessene Handlungsverhalten wird unabhängig von der Kompetenz oder den Lernergebnissen berichtet. [Unterrichtsabdeckungsmatrix](../../../docs/teaching-coverage-matrix.md)

Wählen Sie [lokale Prüfungen](../../../docs/development.md#checks) für das betreffende Verhalten. Behandeln Sie Transaktions- und Importfehler, Konflikte, Löschungen und Wiederholungen, Kontoinnerung, Ablauf und Widerruf sowie die Wiederherstellung bei Offline-Update, wo anwendbar. Speichern Sie synthetische und echte Anbieterergebnisse getrennt.

## Freigabe und Reihenfolge {#authorization-and-order}

Eine Website-Veröffentlichungsanfrage autorisiert diese Sequenz. Führen Sie die entsprechenden lokale Prüfungen durch, überprüfen Sie eine direkte Cloudflare-Deployment, dann synchronisieren Sie die identische Quelle an GitHub ohne GitHub CI. Verwenden Sie die begrenzte Hauptprüfungseinheit nur bei Bedarf. Die lokale Vorbereitung und Überprüfung nutzen den lokalen Vorausschau.

Für dokumentationsbezogene Arbeiten außerhalb der Website-Build- und der bereitgestellten Assets verwenden Sie die [Repository-Tests](../../../tests/repository.test.mjs). Ein eigenständiges Quellpublikum benötigt einen eigenen autorisierten Umfang. Die main-check-Ausnahme unten ist auf die überprüfte Website-Release-Folge beschränkt.

Die Einstellungen erzeugen einen [Verbindungsprompt](../../../src/app/api/agentPrompt.ts) für die verfügbaren Verbindungsarten. Der Build übernimmt den HTTP-Code für gehostete Clients aus der [Anleitung für Agenten](../../../docs/lingfern-agent.en.md). [Über, die Credits und die Seitenbeschreibungen in anderen Sprachen](../../../docs/development.md#guides-and-about) sind ebenfalls im Site-Content enthalten, ebenso die Hinweise unter `public/`.

Keep Checks und Deploy auf GitHub deaktiviert. Behalte ihre [Verifikationsguards](../../../tests/ci-verification.test.mjs) und verwende gezielte Geheimnisse. Die Aktivierung, Ausführung oder Neustart eines Workflows erfordert explizite Genehmigung durch einen Maintainer. Nutze `[skip ci]` als zusätzlichen Commit-Schutz.

Änderungen an Ressourcen/Konten/Domain, neue inkompatible Migrationsprozesse, Geheimnisschaltung, Wiederherstellung von Produktionsdaten, zerstörerische Aktionen oder Umgehung umfassender Schutzmaßnahmen erfordern eine eigene explizite Berechtigung. Die routinemäßige Publikation speichert das bestehende Konto, den Worker, das Domänen- und Bindungsprofil sowie die stabilen Geheimnisse. Bitte geben Sie niemals Geheimniswerte im Chat an.

## 1. Genauen Quellstand vorbereiten {#1-prepare-the-exact-source}

1. Prüfe den Checkout, den aktiven Remote-Head, die Branch-Schutzregeln und den Cloudflare-Zustand. Speichere die uncommitted Arbeit und die Git-Geschichte. Verwende keine Reset-, Clean- oder Force-Push-Aktionen. Folge dem [Projekt-Sicherungsverfahren](../../../docs/project-backups.md), bevor Änderungen vorgenommen und vor der Übergabe vorgenommen werden, es sei denn, der Maintainer enthält explizit die Sicherung.
2. Führe die entsprechenden [lokalen Prüfungen](../../../docs/development.md#checks) auf der stabilen Quelle ab.
3. Überprüfe die aktuelle Exportgrenze in `scripts/release-files.mjs`. `npm run release:files -- --check` prüft die erlaubten Quellen ohne eine Kopie zu erstellen. Falls eine Publikation einen Export benötigt, gebe eine neue absolute Zieladresse an. Nutze die durch das Skript ermittelte Inventar aus der überprüften Quelle.
4. Quellenhashes, Node-/lockfile-Versionen, Konfigurations- und Migrationshashes, Ressourcenkatalog, Build-Flags sowie die Größe und den SHA jeder veröffentlichten Datei. Exkludiere private Originaldateien/Evidenz, Zugangsdaten, echte Profile, Browserdaten, Backups, Abhängigkeiten und Diagnoseausgaben. Dritte Parteinachweise und genaue Quellenhaltung beibehalten; Änderungen an Quellen, die nicht verändert wurden, erfordern keine umfassende Rechtsprüfung.
5. Für eine Website-Release, baue einmal auf der überprüften Quelle. Führe `npm run check:dist`, `npm run deploy:check` und `npm run test:worker -- --isolated` auf diesem Ausgabe aus. Wiederhole diese Ergebnisse aus [local checks](../../../docs/development.md#checks), wenn Eingaben und Ausgaben unverändert sind. Der Dry-Run prüft die Verpackung. Die Akzeptanz im Staging- und Production-umgebung folgt unten.

## 2. Produktionskonfiguration beibehalten {#2-preserve-production-configuration}

Prüfen Sie die [Arbeitseinstellung](../../../wrangler.jsonc) gegenüber der [Release-Schutzmaßnahme](../../../scripts/release-config.mjs) und den [lokalen IsolationsTests](../../../tests/repository.test.mjs). Die [Identitätskonfiguration](../../../worker/identity-setup.md) umfasst Callbacks, Berechtigungen und Schlüsselverwaltung.

Führen Sie bestehende Migrations nicht erneut aus oder exportieren Sie private Produktionsdaten bei einer gewöhnlichen Release. Prüfen Sie die Anforderungen für Migration und Wiederherstellung, sobald diese Wege tatsächlich geändert werden; ein Code-rollback verschiebt keine D1- oder Schlüsseländerungen.

## 3. Bereitstellen und prüfen {#3-deploy-and-verify}

Nutzen Sie den bestehenden lokalen Cloudflare-Login mit den [geschützten Release-Funktionen](../../../scripts/deploy-verified.mjs). Die CLI-Eingabe und `npm run deploy` erfordern einen geschützten GitHub Actions-Context. Für eine lokale Release werden die gemeinsamen Funktionen mit authentifizierten Wrangler-Operationen verwendet. [Staging-, Promotion- und Rollback-Tests](../../../tests/deployment.test.mjs)

1. Aktuelle Bereitstellung, Konfiguration und Eintrags- sowie Service Worker-Hashes festlegen.
2. Prüfe den kandidaten und den promoted Site gegen den gleichen abgeschlossenen Build. Überprüfe vor der Akzeptierung gleichzeitige Änderungen erneut.
3. Prüfen Sie betroffene Produktionskontrollen sowie relevante Installations- und Aktualisierungs- oder Offline-/Datenpflege in isolierten synthetischen Profilen. Speichern Sie unveränderbare Ressourcen, die den unterstützten Installationssnapshots benötigen. Inspektieren oder überschreiben Sie keine echten Lernende-Daten.

Cloudflare wählt den Worker und seine Assets pro Anfrage. Eine erfolgreiche normale Verifikation umfasst die Standorte, die die Probes verarbeitet haben. Bei Verkehrsänderungen können verwandte Anfragen kurz unterschiedliche Versionen verwenden. [Cloudflare-Version-Skew und statische Assets](https://developers.cloudflare.com/workers/versions-and-deployments/version-skew/)

Im Falle eines Fehlers kann der gemeinsame Pipeline nur seine eigens markierte Staged-/Promoted-Deployment wiederherstellen und muss die ursprüngliche Eintragung/Software (SW) überprüfen. Ein anderes Operator darf niemals überschrieben werden. Nach Timeout oder unbekanntem Ergebnis prüfen Sie die bestehende Operation vor dem erneuten Versuch eines Uploads, Verkehrsänderung oder Push. Beenden Sie Mutationen bei Unterbrechung, ungültigen Anmeldeinformationen oder Berechtigungsverweigerung; achten Sie auf die Retry-/Reset-Anweisungen des Anbieters und wechseln Sie keine Konten oder Tokens.

## 4. GitHub ohne CI synchronisieren {#4-synchronize-github-without-ci}

Nach der Produktionsannahme synchronisiere den identischen überprüften Quellcode in einem vorwärtsgerichteten Commit mit der Marke `[skip ci]`. Verwende einen batchbasierten Übertragungsprozess und eine vollständige Remote-Tree-Vergleich. Prüfe vor der Fortsetzung unerwartete Änderungen im Workflow-Zustand.

Wenn die benötigten `checks` Kontextblöcke main beeinflussen, umfasst die Genehmigung nur diese beschränkte Ausnahme:

1. Fangen Sie den aktuellen Haupthead und die vollständige Branch-Schutz-Antwort genau ein.
2. Journaliere Änderung und entspannen Sie nur den erforderlichen `checks`-Kontext für die exakte, überprüfte Fast-Forward. Behalten Sie die Administratorkontrolle und alle anderen Schutzvorkehrungen, einschließlich der Verboten von force-push, Löschung und Administratorumgehung.
3. Schnell vorwärts ohne Kraft; bei geänderter oder widersprechender Head oder Schutzregeln anhalten.
4. Restaure die ursprüngliche Anforderung sofort in `finally` bei jedem Ergebnis und vergleiche die vollständige Vor- und Nachbearbeitung. Ein Restaurationsversagen stellt unvollendete Arbeit dar, die sofort behoben werden muss.

Erstelle keinen redundante PR oder synthetische Erfolgsstatus. Stelle sicher, dass keine Actions für die Quell-SHA ausgeführt werden. Leere ausschließlich explizit autorisierte, von der Aufgabe besitzene, abgeschlossene Branches mit einer erwarteten-SHA-Prüfung. Ein GitHub-Synchronisationsfehler nach erfolgreicher Cloudflare-Akzeptanz ist eine Quell-Sync-Aufgabe, keine Ursache für eine Neudeployment oder einen Rollback der Seite.

Sichern Sie die genaue Quelle/Build-Beleg, die Cloudflare-Version und die Bereitstellung, die Akzeptanz von Assets und Routen, den GitHub-Commit, die Anzahl der Workflow-Runs, die Wiederherstellung der Schutzmaßnahmen und jede Wiederherstellung. Verwenden Sie die [lokale Vorschau-Lieferregel](../../../AGENTS.md) für die endgültige Antwort.

## Grenzen der Wiederherstellung {#recovery-boundaries}

| Fehler | Wiederherstellungsscope | Beweis erforderlich |
|---|---|---|
| Scheuer Frontend/Worker | Gepflegt Pipeline erlangt seinen eigenen fehlgeschlagenen Versuch; ein separater manueller Rollback erfordert explizite Sichtbarkeit | Fehlerhafte vorherige Version, Eintrag/SW/ressources und beibehaltene Revokationen |
| Inkompatibler Schema | Schreibvorgänge, die betroffen sind, beenden; Forward-Fix oder getrennt genehmigter isolierter Wiederherstellung überprüfen | Authentische Sitzungen/Revokationen gespeichert; Code-Rollback löst D1 nicht auf |
| Fehlende immutabile Ressource | Immutable Bytes/Katalog wiederherstellen | Genaue Hash-Werte und unterstützte installierten Snapshots werden sicher neu geöffnet |
| Verloren/gedrehter Schlüssel | Trennungsplan für Token/Share-Schlüssel | Keine Neuaktivierung von abgelaufenen oder widerrufenen Berechtigungen; Projekt-Snapshots enthalten keine Schlüssel |
| Fehler beim Browser/Profil | Daten exportieren; validieren und in ein neues Profil importieren | Original-Profil unverändert; Antworten/Snapsshots und strenge Gerätebeschränkungen erhalten |
| Fernoutage/Quotenlimit | Bewahren Sie bestehende Batch-IDs und den begrenzten Wiederholungsstatus | Lernvorgang installiert, lokale Speicherung und Export werden fortgesetzt |

Verwenden Sie das [Projekt-Sicherungsverzeichnis](../../../docs/project-backups.md) für die Wiederherstellung der lokalen Quellen, Ausnahmen und Aufbewahrung.
