---
title: "Word-Kompatibilität bei Import und Export"
description: "Prüfe, welche DOCX-Elemente bearbeitbar bleiben, welche Formatierung beim Export erhalten bleibt und wann ein Vergleich mit dem Original sinnvoll ist."
---

Nutzen Sie **Dateien → Öffnen** oder ziehen Sie ein Word-Dokument in [Schreiben](../../../docs/writing.md). Der paginierte Editor liest das Word-Paket direkt. Ein separater Markdown-Kopie bietet Suchfunktionen, Textexporte und Kontext für den Assistant. Das Öffnen einer Datei ändert die Datei nicht.

## Bearbeiten und Exportieren {#editing-and-export}

Nutze **Einfügen → Bild**, legen Sie ein Bild auf eine Seite oder fügen Sie es an der Mausposition ein. Im Schreiben werden PNG, JPEG, GIF, WebP, BMP und statische SVG-Dateien in ihrem ursprünglichen Format eingebettet. Für eine Strukturbaum-Datei wählen Sie **SVG** im Dialogfeld zum Export der Baumstruktur. SVG-Dateien müssen selbstsitzend sein und nicht größer als 2 MiB sein. Skripte, Animationen und externe Ressourcen werden nicht unterstützt.

Wählen Sie **DOCX**, um das ursprüngliche Media zu behalten. Verwenden Sie einen Reader, der native Unterstützung für die eingebettete Formatierung bietet. Ältere Reader können SVG oder WebP nicht korrekt anzeigen. **Drucken oder als PDF speichern** verwendet den Druck-Renderer des Browsers.

| Inhalt | Verhalten |
| --- | --- |
| Unverändert DOCX | Als Word speichert das ursprüngliche Byte-Array. |
| Strikte Open XML | Schreibmaps werden so dargestellt, dass strenge Namensräume auf umschaltbare Open XML im Arbeitskopie abgebildet werden. Die erste Änderung behält das ursprüngliche Paket für die Wiederherstellung. |
| Word 97–2003 DOC | Der Browser wandelt unterstützte Binärdateien in DOCX um. Er kann formatierten Text, Tabellen, Abschnitte, Überschriften, Fußnoten und eingefügte Bilder übertragen. Speichern Sie die ursprüngliche DOC getrennt. Komplexe Felder, Zeichnungselemente, Überprüfungsgeschichte und Seitenlayout können sich ändern. Verschlüsselte oder schreibgeschützte Dateien können beim Import fehlschlagen. |
| Bearbeitbarer DOCX | Der paginierte Editor speichert den aktuellen Word-Paket. Er unterstützt Absatz- und Zeichensatz, Seitenlayout, Tabellen, Bilder und Links. |
| Bilder | Große Bilder können aus dem Markdown-Text entfernt werden. Eingebettete Bilder bleiben im DOCX. Das Öffnen der Datei lädt die verknüpften Bilder nicht herunter. |
| Textextraktion | Wenn die HTML-Konvertierung fehlschlägt, kann das Word-Engine das Dokument jedoch lesen. In diesem Fall verwendet Schreiben den anerkannten Textinhalt für Suchvorgänge und die Markdown-Exportierung. Dieser Rückgrat beinhaltet keine Formatierung, Überschriften, Fußnoten oder Seitenzahlen. Jeder Schaden im Quelltext, wie beispielsweise ein fehlender Fußnote-Teil, kann weiterhin dazu führen, dass eine andere Anwendung die Exportdatei nicht öffnen kann. Verwenden Sie **Textkopie bearbeiten**, um aus dem recovierten Text eine neue DOCX-Datei zu erstellen. |
| Assistenz-Textbearbeitungen | Schreiben füllt leere Seiten, korrigiert Text, teilt oder fügt gewöhnliche Absätze auf, fügt Überschriften, Listen, Links und einfache Tabellen ein. Es behält das ursprüngliche Paket für die Wiederherstellung. Unveränderte Abschnitte, Überschriften, Fußnoten und Medien bleiben im Datei. |
| Assistent-Formatierung | Der Assistent kann verschiedene Einstellungen für Überschriften, Absätze und kurze Phrasen anwenden. Er kann Schriftart, Größe, Betonung, Farbe, Hervorhebung, Subskript oder Superskript, Ausrichtung, Richtung, Abstand, Einrückungen und Seitenlayout-Einstellungen ändern. Die Seitenlayout-Einstellungen erfordern eine einzelne Spalte und keine Auswahl. |
| Text des Wortes außerhalb des Textes | Fragen Sie explizit nach dem Header, Footer, Fußnoten, Endnoten oder Kommentaren, um deren referenzierte Plain-Text-Inhalte zu erhalten. Der Assistent kann ein eindeutiges Wort innerhalb eines Absatzes ersetzen, wenn die Quellformatierung eindeutig ist. Felder und Änderungsverlauf werden aus diesen gezielten Bearbeitungen ausgeschlossen. |
| Assistentbegrenzungen | Geschützte Dokumente, Felder, Revisionsverläufe, unscharfe Formatierungsgrenzen und Änderungen innerhalb komplexer Objekte können ein sicheres Schreiben verhindern. Schreiben prüft das Paket vor dem Speichern einer Assistenten-Änderung. Falls ein sicheres Schreiben nicht erfolgreich ist, bleibt der ursprüngliche Inhalt erhalten. Prüfen Sie den vorgeschlagenen Text oder laden Sie ihn als Markdown herunter. |
| Diagramme | Schreiben erzeugt gemeinsame Diagrammarten mit einer eingebetteten Arbeitsmappe. Öffnen Sie den Diagrammpanel erneut, um die Serien, Überschriften, Legenden oder Farben zu bearbeiten. Äußere Arbeitsmappe und komplexe importierte Diagramme bieten eingeschränkte Bearbeitungsmöglichkeiten. |
| Überprüfung und Layout | Schützte DOCX-Dateien und Dokumente mit Track Changes aktiviert können für das Lesen mit Pagination und Zoom geöffnet werden, wenn der Renderer diese Funktionen unterstützt. Um zu bearbeiten, müssen Sie die Beschränkungen in der Erstellungssoftware ändern, falls Ihnen dies berechtigt ist. |
| Wiederherstellung | Wenn der Editor ein gespeichertes Paket sicher öffnen kann, wird versucht, es erneut zu öffnen oder das DOCX und das Markdown getrennt herunterzuladen. Sobald **Textkopie bearbeiten** verfügbar ist, wird aus dem extrahierten Text ein separates Dokument erstellt. Layout- und Überprüfungsdaten bleiben beim ursprünglichen Dokument. Portable JSON enthält die gespeicherten Word-Pakete. |
| Andere Formate | HTML, RTF, ODT, DOC und Druck/PDF unterstützen die Auswahl von Schriftarten und -größen. Verfügbare Schriftarten und Zeichensätze beeinflussen die Darstellung. Markdown- und plain-text-Dateien enthalten Text ohne Schriftart oder Seitenlayout. Verwenden Sie DOCX, um bearbeitbare Diagramme, Markups und komplexe Layouts zu erhalten. |

Wähle **Speichern unter → Word (.docx) → Speichern** aus und behalte die Quelldatei. Öffne die Exportdatei in der Empfängeranwendung. Vergleiche Seitenumbrüche, Header und Footer, Abschnittsorientierung, Felder, markierte Änderungen und Chartbezeichnungen mit der Quelle. Prüfe die Drucklayout mit den beabsichtigten Schriftarten, die installiert sind.

## Lokale Speicherung und Prüfung {#local-storage-and-validation}

**Speichern** speichert den aktuellen Entwurf in diesem Browser. **Speichern unter** erstellt eine separate Datei. Um einen bearbeitbaren Word-Dokument zu verschieben, exportiere DOCX. Um das gespeicherte Dokument zusammen mit dem ursprünglichen Paket zu behalten, wenn verfügbar, verwende den JSON-Datei-Format für einzelne Dokumente. Um lokale Checkpoints zu behalten, verwende einen [Schreib- oder Profil-Sicherungsbackup](../../../docs/writing.md#storage-and-exchange).

Das [Synchronisationslimit](../../../docs/writing.md#github-sync) gilt für die codierte Revision, einschließlich Word-Dateien und eingebettete Bilder. Ein Dokument kann lokal geöffnet und gespeichert werden, selbst wenn diese Revision 220,000 UTF-8 Bytes überschreitet. Erstelle eine exportierte Kopie, wenn der Editor eine lokale nur-Revision meldet.

Word-Dateien müssen innerhalb von 24,000,000 Bytes liegen. Ein DOCX-Paket kann bis zu 350 Einträgen enthalten und sich auf 32,000,000 Bytes erweitern. Checkpoints und Schreibvorgänge oder Profilrückstände können sowohl die ursprüngliche als auch die bearbeitete Version enthalten. Bei Erreichen des Backuplimits in einem großen Arbeitsbereich sollten einzelne Dokumente als JSON- oder DOCX-Export verwendet werden.

Schreiben vergleicht [EigenPal’s OOXML-Baumstrukturen](https://github.com/eigenpal/docx-editor), bevor bearbeitet wird. Die entsprechenden Namespace-Listen und die Reihenfolge der Run-Eigenschaften können je nach Anwendung variieren. Der Editor prüft Text, Formatierung und Struktur und kopiert unveränderte Pakette aus der Quelle. Der binäre DOC-Import verwendet [documents.js](https://github.com/ExaDev/documents.js).

Die Öffnung und Bearbeitung einer Datei erfolgt lokal. Wenn die automatische Synchronisierung aktiviert ist, können berechtigte Änderungen nach einem Speichern hochgeladen werden. Prüfen Sie den ausgewählten Text, die Anhänge und den Zielort, bevor Sie eine Anfrage an ein Assistent- oder externes Tool senden.
