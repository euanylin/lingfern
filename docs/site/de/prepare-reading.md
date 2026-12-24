---
title: "Lesetexte und Wikiquote-Auszüge mit der Colab CLI"
description: "Verarbeite Passagen und Zitate getrennt, begrenze die Stichprobe öffentlicher Daten und kontrolliere die Quellenangaben vor der Übernahme."
---

Folgen Sie den [Korpusbeschränkungen](../../../content/corpus/README.md#review-scope) hinsichtlich Privatsphäre, Hardware, Stichproben und Akzeptanz. [Community-Inhalte](../../../community-content.md) verfügen über die lokale Verpackung. Speichern Sie die Akquisitionsmetadaten von Wikiquote, Quellhashes und Ausschlussentscheidungen unter `private/wikiquote/`.

## Verarbeitung öffentlicher Daten eingrenzen {#prepare-a-scoped-public-workload}

1. Wählen Sie die Daten aus den [Quellenakten](../../../content/corpus/README.md#recovery-and-provenance) aus, nachdem Sie die Rechte und Beschränkungen überprüft haben. Lassen Sie die Datei PG4710 weiterhin gespeichert. Laden Sie nur jene öffentlichen Daten hoch, die ausdrücklich zugelassen werden.
2. Prüfe die Eingaben und Ausgaben des Fahrers. Wikiquote verwendet die Bundle- und Run-Skripte unten, die Editions- und Work-Allowlists sowie exakte Text-Matchers. Verwende `reading-expansion-colab.py`, `reading-expansion-additional-colab.py` und `reading-expansion-scope-colab.py` für neue, nicht-Wikiquote-Texte, bei denen die entsprechenden Allowlists passen.
3. Wikiquote-öffentlichen Bundle erstellen und den lokalen Parser/Path/Manifest-Selbstcheck ausführen:

```sh
python3 scripts/wikiquote-colab-bundle.py
python3 scripts/wikiquote-colab-run.py --self-test
```

Vergleiche die erzeugten Bundle- und Manifest-Hash-Werte mit den Pins des Treibers. Halte die lokale Selbstprüfung getrennt von den Cloud-Ausführungsbelegen.

## In der für diese Aufgabe reservierten Umgebung ausführen {#execute-on-a-task-owned-runtime}

Nutze den konfigurierten Colab-CLI und die private Zustandsdatei `private/colab-cli/sessions.json`. Überprüfe die CLI-Hilfe und bestätige die Besitzung und den Zustand, bevor `LINGFERN_COLAB_SESSION` auf die Session-ID der Aufgabe gesetzt wird. Halte die Authentifizierungsdaten geheim und mounte den Drive nicht.

```sh
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" upload -s "$LINGFERN_COLAB_SESSION" private/wikiquote/colab/public-corpus-bundle.zip /content/public-corpus-bundle.zip
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" exec -s "$LINGFERN_COLAB_SESSION" -f scripts/wikiquote-colab-run.py --timeout 1800
```

Führen Sie die vollständige Quellintegrität/Exklusion/Vorbereitung sowie die zugehörige religiöse-Material-Prüfung im aktuellen Cloud-Arbeitsraum durch. Halten Sie die ursprünglichen Grenzen, Zitier- und Arbeitswurzeln, die genaue Lizenz-/Ausgabe-Nachweise und alle Ergebnisse der anerkannten/verbleibenden/ausgeschlossenen Kandidaten. Prüfe semantische/Quellenergebnisse getrennt; strukturelle Kandidaten werden nicht als Zitate anerkannt.

Bei einem Übertragungsfehler werden die überprüften Teile und der Bestätigungsbeleg für den Versuch beibehalten. Für große öffentliche Eingaben und Ausgaben werden die begrenzten Übertragungs-Hilfsmittel verwendet. Integritäts- und Pfadprüfungen werden beibehalten, der von der Cloud erzeugte Ausgangswert wird erhalten, und der aktive Prozess wird abgeschlossen, bevor an das Hardware-System geändert wird.

## Ergebnisse abrufen, integrieren und Umgebung freigeben {#retrieve-integrate-and-release}

Archiv abrufen, per-Datei-Manifest, Code-Hashes, Ausnahmeland- und Provenienzprotokolle sowie Ausführungs-, Geräte- und Zeitnachweise über die CLI. Jedes Element überprüfen, das rekonstruierte Archiv, alle Mitglieder und alle offiziellen Eingabechecksummen. Eingangs- und Ausgabesicherheit bestätigen und fehlgeschlagene und aufgehobene Originale beibehalten.

Verwende überprüfte, rechtskonforme Ausgaben im bestehenden Themen- und Ressourcenpipeline. Stelle die Cloud-Ausführung sicher und führe anschließend die entsprechenden Quell-, Paket-, Generatoren-, Scoring-, installierte/abwesende und Wiederherstellungskontrollen durch. Halte die Sessionebene Wikiquote-Grenze bei der gewöhnlichen Generierung.

Sobald die erforderlichen Ausgaben sicher abgerufen/verifiziert wurden und der eigene Runtime-Instanz inaktiv ist, wird diese Runtime nur freigegeben:

```sh
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" stop -s "$LINGFERN_COLAB_SESSION"
```

Die tatsächige Ausführung, Abfrage und Laufzeitfreigabe dokumentieren Sie in dem datengestützten privaten Protokoll. Ein separates Rechts- und Produktzustimmungsverfahren ist vor jeder autorisierten Veröffentlichung erforderlich.
