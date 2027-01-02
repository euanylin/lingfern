---
title: "Word-Kompatibilität bei Import und Export"
description: "Prüfe, welche DOCX-Elemente bearbeitbar bleiben, welche Formatierung beim Export erhalten bleibt und wann ein Vergleich mit dem Original sinnvoll ist."
---

Wähle **Dateien → Öffnen** oder ziehe ein Word-Dokument in den Bereich [Schreiben](../../../docs/writing.md). Der Editor mit Seitenansicht liest das Word-Paket direkt. Suche und Textexport verwenden eine lokale Markdown-Kopie, die Fuß- und Endnoten enthalten kann. Die Filterung für den Assistenten lässt Original und Kopie unverändert. Enthält die Auswahl ausgeblendeten Text oder lässt sie sich dem Haupttext nicht eindeutig zuordnen, wird sie nicht gesendet.

## Bearbeiten und Exportieren {#editing-and-export}

Wähle **Einfügen → Grafik**, ziehe ein Bild auf eine Seite oder füge es an der Cursorposition ein. „Schreiben“ bettet PNG, JPEG, GIF, WebP, BMP und statische SVG-Dateien im ursprünglichen Format ein. Wähle für einen Strukturbaum im Exportdialog des Baums **SVG**. SVG-Dateien müssen alle benötigten Daten enthalten und dürfen höchstens 2 MiB groß sein. Skripte, Animationen und externe Ressourcen werden nicht unterstützt.

Wähle **DOCX**, um die Originalmedien zu behalten. Öffne die Datei in einem Programm, das die eingebetteten Bildformate unterstützt. Ältere Programme zeigen SVG oder WebP unter Umständen nicht an. **Drucken oder als PDF speichern** nutzt die Druckfunktion des Browsers.

Beim Export als HTML, RTF oder ODT werden BMP-Dateien und statische SVG-Bilder in PNG umgewandelt. Große Bilder können verkleinert werden.

| Inhalt | Verhalten |
| --- | --- |
| Unveränderte DOCX-Datei | Beim Speichern als Word-Datei lädst du das Original bytegenau herunter. |
| Strict Open XML | „Schreiben“ ordnet in der Arbeitskopie die unterstützten Strict-Namensräume den entsprechenden Namensräumen von Transitional Open XML zu. Bei der ersten Bearbeitung bleibt das Originalpaket zur Wiederherstellung erhalten. |
| Word (.doc) | Der Browser konvertiert unterstützte Binärdateien in DOCX. Dabei können formatierter Text, Tabellen, Abschnitte, Kopf- und Fußzeilen sowie Bilder in der Textzeile erhalten bleiben. Bewahre die ursprüngliche DOC-Datei separat auf. Komplexe Felder, Zeichnungsobjekte, der Überarbeitungsverlauf und das Seitenlayout können sich ändern. Bei verschlüsselten oder schreibgeschützten Dateien kann der Import fehlschlagen. |
| Bearbeitbare DOCX-Datei | Der Editor mit Seitenansicht speichert das aktuelle Word-Paket. Er unterstützt Absatz- und Zeichenformatierung, Seiteneinstellungen, Tabellen, Bilder und Links. |
| Bilder | Große Bilder können in der Markdown-Kopie fehlen. Eingebettete Bilder bleiben in der DOCX-Datei. Beim Öffnen werden verlinkte Bilder nicht heruntergeladen. |
| Textextraktion | Scheitert die HTML-Konvertierung, kann die Word-Engine das Dokument aber noch lesen, verwendet „Schreiben“ für Suche und Markdown-Export den Haupttext mit angenommenen Änderungen. Formatierung, Kopf- und Fußzeilen sowie Fuß- und Endnoten entfallen dabei. Schäden an der Quelldatei, etwa ein fehlender Fußnotenteil, können verhindern, dass eine andere Anwendung die exportierte Datei öffnet. Mit **Textkopie bearbeiten** erstellst du aus dem wiederhergestellten Text eine neue DOCX-Datei. |
| Textänderungen durch den Assistenten | „Schreiben“ kann leere Seiten füllen, Text überarbeiten, einfache Absätze teilen oder zusammenführen und Überschriften, Listen, Links und einfache Tabellen einfügen. Das Originalpaket bleibt zur Wiederherstellung erhalten. Unveränderte Abschnitte, Kopf- und Fußzeilen sowie Medien bleiben in der Datei. |
| Markierter Text | Kann der Assistent die Auswahl eindeutig zuordnen, kann er Linktext, Text neben einem Bild oder Text mit unterschiedlichen Formatierungen bearbeiten. Enthält die Auswahl ein Bild oder dessen Alternativtext oder ist unklar, welche Schriftart oder Schriftgröße erhalten bleiben soll, bleibt der Text unverändert. |
| Formatierung durch den Assistenten | Der Assistent kann Überschriften, Absätze und kurze Textstellen getrennt formatieren. Er kann Schriftart, Größe, Auszeichnung, Farbe, Hervorhebung, Hoch- und Tiefstellung, Ausrichtung, Schreibrichtung, Abstände, Einzüge und Seitenumbrüche anpassen. Für Änderungen am Seitenlayout darf das Dokument nur einen Abschnitt enthalten und kein Text ausgewählt sein. |
| Text außerhalb des Haupttextes | Öffne die Datei in „Schreiben“, hebe die Auswahl auf und nenne in der Anfrage die gewünschte Kopfzeile, Fußzeile, Fußnote, Endnote oder den Kommentar. Unterscheide dabei zwischen der Kopfzeile des Dokuments und der Tabellenkopfzeile. Der Assistent kann eindeutig zuordenbaren Klartext erhalten und bei klarer Formatierung eine in einem Absatz nur einmal vorkommende Formulierung ersetzen. Ausgeblendeter Text, Felder und der Änderungsverlauf sind ausgeschlossen. |
| Grenzen des Assistenten | Dokumentenschutz, Felder, nachverfolgte Änderungen, unklare Formatierungsgrenzen oder Änderungen in komplexen Objekten können das sichere Speichern verhindern. „Schreiben“ prüft das Paket vor dem Speichern einer Änderung des Assistenten. Ist das Speichern nicht sicher möglich, bleibt die Originaldatei unverändert. Prüfe den Textvorschlag oder lade ihn als Markdown herunter. |
| Diagramme | „Schreiben“ erstellt gängige Diagrammtypen mit eingebettetem Arbeitsblatt. Öffne den Diagrammbereich erneut, um Datenreihen, Titel, Legende oder Farben zu ändern. Externe Arbeitsmappen und komplexe importierte Diagramme lassen sich nur eingeschränkt bearbeiten. |
| Überprüfung und Layout | Geschützte DOCX-Dateien und Dokumente mit aktivierter Änderungsverfolgung (Track Changes) werden schreibgeschützt mit Seitenansicht und Zoom geöffnet, sofern die Anzeige diese Funktionen unterstützt. Zum Bearbeiten kannst du die Einschränkungen im ursprünglichen Programm ändern, wenn du dazu berechtigt bist. |
| Wiederherstellung | Falls der Editor nicht lädt, versuche es erneut. Sichere ungesendete Texte, bevor du **Seite neu laden** wählst. In der schreibgeschützten Vorschau kannst du die gespeicherte DOCX-Datei und den Markdown-Text getrennt herunterladen. Mit **Textkopie bearbeiten** erstellst du, sofern verfügbar, ein eigenes Dokument aus dem extrahierten Text. Layout und Überarbeitungsdaten bleiben im Original. |
| Andere Formate | HTML, RTF, ODT, DOC und Druck/PDF übernehmen unterstützte Schriftarten und -größen. Verfügbare Schriften und Glyphen beeinflussen die Darstellung. Markdown und reiner Text enthalten keine Angaben zu Schriftart oder Seitenlayout. Verwende DOCX, um bearbeitbare Diagramme, Überarbeitungsmarkierungen und komplexe Layouts zu erhalten. |

Wähle **Speichern unter → Word (.docx) → Speichern** und behalte die Quelldatei. Öffne die exportierte Datei im Zielprogramm. Vergleiche Seitenumbrüche, Kopf- und Fußzeilen, Seitenausrichtung der Abschnitte, Felder, nachverfolgte Änderungen und Diagrammbeschriftungen mit dem Original. Prüfe das Drucklayout mit den vorgesehenen Schriftarten auf dem Gerät.

## Lokale Speicherung und Prüfung {#local-storage-and-validation}

**Speichern** sichert den aktuellen Entwurf in diesem Browser. **Speichern unter** erstellt eine separate Datei. Exportiere DOCX, um ein bearbeitbares Word-Dokument zu übertragen. Der JSON-Export eines einzelnen Dokuments enthält auch das Originalpaket, sofern es verfügbar ist. Für lokale Speicherstände brauchst du eine [Sicherung des Schreibbereichs oder des Profils](../../../docs/writing.md#storage-and-exchange).

Die [Synchronisierungsgrenze](../../../docs/writing.md#github-sync) gilt für die kodierte Fassung einschließlich Word-Paketen und eingebetteten Bildern. Auch Fassungen mit mehr als 220.000 UTF-8-Byte lassen sich lokal öffnen und speichern. Meldet der Editor, dass eine Fassung nur lokal vorliegt, exportiere eine Kopie.

Word-Dateien dürfen höchstens 24.000.000 Byte groß sein. Ein DOCX-Paket darf bis zu 350 Einträge enthalten und entpackt höchstens 32.000.000 Byte belegen. Lokale Speicherstände sowie Sicherungen des Schreibbereichs oder Profils können sowohl das ursprüngliche als auch das bearbeitete Word-Paket enthalten. Erreicht dein Arbeitsbereich die Größenbegrenzung für Sicherungen, exportiere einzelne Dokumente als JSON oder DOCX.

Vor dem Bearbeiten vergleicht „Schreiben“ die [OOXML-Bäume von EigenPal](https://github.com/eigenpal/docx-editor). Je nach Anwendung können gleichwertige Listen von Namensräumen und die Reihenfolge der Eigenschaften von Textabschnitten (Runs) abweichen. Der Editor prüft Text, Formatierung und Struktur und kopiert unveränderte Paketteile aus dem Original. Binäre DOC-Dateien werden mit [documents.js](https://github.com/ExaDev/documents.js) importiert.

Dateien werden lokal geöffnet und bearbeitet. Bei aktiver automatischer Synchronisierung können geeignete Fassungen nach dem Speichern hochgeladen werden. Prüfe den ausgewählten Text, die Anhänge und den Empfänger, bevor du eine Anfrage an einen Assistenten oder ein externes Werkzeug sendest.
