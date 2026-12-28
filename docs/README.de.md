<a id="readme-top"></a>

# Lingfern

**[Website ↗](https://lingfern.com)** · **[Dokumentation ↗](https://lingfern.com/docs)**<br>
[Entwicklung](#readme-development) · [Lizenzen](#readme-license)

<a id="readme-languages"></a>

<details>
<summary>Sprachen</summary>

<table>
<tbody>
<tr><td><a href="../README.md">English</a></td><td><a href="README.zh-CN.md">简体中文</a></td></tr>
<tr><td><a href="README.zh-Hant.md">繁體中文</a></td><td><a href="README.ja.md">日本語</a></td></tr>
<tr><td><a href="README.ko.md">한국어</a></td><td><a href="README.fr.md">Français</a></td></tr>
<tr><td><a href="README.es.md">Español</a></td><td><a href="README.de.md">Deutsch</a></td></tr>
<tr><td><a href="README.pt.md">Português</a></td><td><a href="README.it.md">Italiano</a></td></tr>
<tr><td><a href="README.ru.md">Русский</a></td><td><a href="README.ar.md">العربية</a></td></tr>
<tr><td><a href="README.hi.md">हिन्दी</a></td><td><a href="README.id.md">Bahasa Indonesia</a></td></tr>
</tbody>
</table>

</details>

Lingfern ist eine Browser-App zum Englischlernen, Analysieren von Wörtern und Sätzen und Schreiben. Für Lernende ab 16 Jahren mit Lernzielen von A1 bis C2 erstellt sie auf dem Gerät Lese- und Hörübungen aus Texten und Aufnahmen. Lade die benötigten Materialien herunter, um offline und ohne Konto zu lernen.

- **[Heute](https://lingfern.com/today)** · Wähle die Stufen für Lesen und Hören getrennt. Übe einzeln oder kombiniert, sieh dir deine Antworten an oder setze eine Übung fort.
- **[Bibliothek](https://lingfern.com/library)** · Schlage englische Definitionen und den Sprachgebrauch nach. Vergleiche in der IPA-Lauttabelle zwei der 13 Sprachen.
- **[Strukturbaum](https://lingfern.com/library/trees)** · Untersuche englische Syntax in sieben Ansichten und Wortbildung in 26 Sprachen. Bearbeite einen Baum und exportiere ihn als JSON, SVG, PDF oder LaTeX.
- **[Schreiben](https://lingfern.com/writing)** · Bearbeite DOCX und Markdown im selben Editor mit Seitenansicht. Stelle frühere Versionen wieder her oder importiere Text aus einer PDF-Datei.

Dein Browser speichert Entwürfe und Lernfortschritte. Die optionale [GitHub-Synchronisierung](#readme-sync) nutzt ein eigenes privates Repository. Für KI-Feedback kannst du einen API-Anbieter einrichten oder einen [externen Agenten](#readme-agents) über MCP verbinden.

<details>
<summary>Syntaxbaum und Textentwurf</summary>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../public/docs-media/de/syntax-dark.webp">
  <img src="../public/docs-media/de/syntax.webp" width="760" alt="Konstituentenbaum für The birds sing. mit The und birds am selben Ast">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../public/docs-media/de/word-dark.webp">
  <img src="../public/docs-media/de/word.webp" width="760" alt="Die Formatleiste über der Seite mit dem Titel A walk by the river">
</picture>

</details>

<details>
<summary>Quellcode und lokale Prüfungen</summary>

Die Oberfläche [`src/app`](../src/app) nutzt React und TypeScript. [`src/core`](../src/core) erstellt Übungen, [`src/data`](../src/data) speichert Profile in IndexedDB und [`src/sw.ts`](../src/sw.ts) ermöglicht den Offlinezugriff. [`worker`](../worker) verarbeitet Anmeldungen, Synchronisierung und KI-Anfragen.

Prüfe Links und Befehle mit `npm run check:repo`. Führe nach dem [lokalen Build](#readme-development) `npm run test:worker -- --isolated` aus, um Routen und Dateien in einem isolierten Worker zu prüfen.

</details>

<a id="readme-contents"></a>

<details>
<summary>Inhalt</summary>

1. [Erste Schritte](#readme-start)
2. [Übung und Test](#readme-practice)
3. [Lese- und Audiosteuerung](#readme-workspace)
4. [Verlauf und Fortschritt](#readme-history)
5. [Bibliothek](#readme-library)
   - [Strukturbaum](#readme-syntax-tree)
6. [Offline-Downloads und ZIP-Import](#readme-offline)
7. [Profile und Sicherungen](#readme-backup)
8. [Automatische GitHub-Synchronisierung](#readme-sync)
9. [Schreiben, KI und MCP](#readme-ai)
   - [API-Schlüssel und Modelle](#readme-keys)
   - [Externe Agenten und Bewertung](#readme-agents)
   - [MCP-Tools und Freigaben](#readme-tools)
10. [Sprache und Darstellung](#readme-preferences)
11. [Daten und Datenschutz](#readme-privacy)
12. [Lokal ausführen und beitragen](#readme-development)
13. [Lizenzen und Quellen](#readme-license)

</details>

<a id="readme-start"></a>

## Erste Schritte

1. Öffne [Lingfern](https://lingfern.com), sieh dir die Einführung an und wähle Ausgangsniveaus und Interessen.
2. Wähle unter [Heute](https://lingfern.com/today) **Lesen**, **Hören** oder **Kombiniert** und in der Vorschau **Übung** oder **Test**. Kombiniertes Training speichert zwei verknüpfte Sitzungen.
3. Die [Bibliothek](https://lingfern.com/library) bietet Nachschlagewerke und Downloads; die [Einstellungen](https://lingfern.com/settings) enthalten Präferenzen, Profile und optionale Verbindungen.

Für die [Dokumentation](https://lingfern.com/docs) ist **Browsersprache verwenden** voreingestellt. Beim Wechsel über das Sprachmenü bleiben Artikel und Abschnitt geöffnet. Offline werden Texte und Bilder der ausgewählten Sprache gespeichert. Übungsmaterial lädst du separat in der Bibliothek herunter.

<a id="readme-practice"></a>

## Übung und Test

Wähle auf Heute Themen, Materialien und Fragetypen für Lesen und Hören getrennt aus oder behalte **Automatisch** bei. Das jeweilige Startniveau änderst du unter Einstellungen → [Startpunkte und Interessen ändern](https://lingfern.com/start). Die Auswahl wird pro Profil gespeichert. Je nach Material gibt es Auswahlfragen, Lücken, Belegauswahl, Zuordnungen, Tabellen, Reihenfolgen und offene Antworten.

Du kannst mehrere Themen und Fragetypen auswählen. Hast du nur einen Beitrag ausgewählt, ergänze einen aus einem anderen Werk oder lass Lingfern die Materialien auswählen.

- **Übung** · Verfügbare Beispiele, drei Hinweise (Ziel, Anhaltspunkt, Sprache), Wörterbuch und Selbsteinschätzung.
- **Test** · Dieselbe Übung ohne Hilfen oder KI; Rückmeldung nach Abschluss. Wiederholen und Springen im Audio bleiben möglich.

Für objektive Fragen erhältst du Punkte und Erklärungen. Nutze bei offenen Antworten die integrierten Rückmeldungen oder die Selbsteinschätzung. Nach der Abgabe einer Übung kannst du online eine **KI-Bewertung** anfordern. **Frage überspringen / Antwort fortsetzen** bewahrt Entwürfe und zählt Überspringen nicht als richtig.

<a id="readme-workspace"></a>

## Lese- und Audiosteuerung

- Markiere Text zum Nachschlagen oder Hervorheben und speichere Materialnotizen.
- Die Antwortübersicht springt zur Frage, ohne die Eingabe zu öffnen. Auf Mobilgeräten lässt sich der Antwortbereich ausklappen und vergrößern; am Desktop scrollt der Text mit der Seite und der Antwortbereich separat.
- Alle Gruppen und Fragen zur aktuellen Aufnahme erscheinen der Reihe nach. Pause, Wiederholung, Audiosuche und Fragenwechsel erhalten Wiedergabe und Entwürfe.
- Entwürfe werden beim Antworten gespeichert. Gib nach der letzten Frage ab, setze unvollständige Sitzungen fort oder bestätige **Neu starten**, um eine Sitzung zu ersetzen. Nutze bei Speicherfehlern vor dem Verlassen Wiederholung, Wiederherstellung oder Entwurfsexport.

<a id="readme-history"></a>

## Verlauf und Fortschritt

Öffne auf Heute den [Verlauf](https://lingfern.com/progress), um Übungen und Antworten anzusehen oder eine Übung fortzusetzen. Nach Bestätigung lassen sich eine Übung oder ein eigenständiger synchronisierter Eintrag löschen. Das Löschen einer kombinierten Übung entfernt beide verbundenen Teile. Wenn die Zeitkorrektur angeboten wird, kannst du den Abschlusszeitpunkt bestätigen.

Unter **Einstellungen → [Begleiter des Tages](https://lingfern.com/settings/growth)** kannst du aus 40 Motiven wählen, sie anpassen oder eigene Werke importieren. Gespeicherte Übungen und Suchanfragen bestimmen das Wachstum. Profilsicherungen und die aktivierte GitHub-Synchronisierung enthalten Werke und Bilder. Wenn du deinen Begleiter antippst, bewegt er sich, ohne weiterzuwachsen. [Anleitung und Beispiele auf Chinesisch](growth.md)

Jedes Tageszitat verlinkt auf die Quelle. Lange Texte lassen sich aufklappen. Beim Neuladen der Seite erscheint ein anderes Zitat.

<a id="readme-library"></a>

## Bibliothek

In der [Bibliothek](https://lingfern.com/library) findest du diese Werkzeuge unter **Nachschlagewerk**.

- **[Wörterbuch](https://lingfern.com/library/dictionary)** · Wörter mit englischen Definitionen nachschlagen, auch aus ausgewähltem Lesetext.
- **[Wörterbuch zum englischen Sprachgebrauch](https://lingfern.com/library/grammar)** · Stichwortsuche, alphabetisches Blättern und aufklappbare Erläuterungen.
- **[IPA-Lauttabelle](https://lingfern.com/library/ipa)** · Wähle in der einfachen Ansicht eine von 13 Sprachen. In der Detailansicht kannst du eine Sprache markieren oder zwei vergleichen. Ohne Auswahl spielt die IPA-Referenztabelle die Laute beim Anklicken direkt ab.
- **[Strukturbaum](https://lingfern.com/library/trees)** · Analysiere auf deinem Gerät englische Sätze in sieben Baumdarstellungen und die Wortbildung in 26 Sprachen.

Das Gebrauchswörterbuch zeigt Erklärungen in der Sprache der Benutzeroberfläche und greift bei fehlender Übersetzung auf Englisch zurück. Beispiele, Muster und Gegenüberstellungen sind auf Englisch.

Wähle Cambridge, Oxford Learner’s Dictionaries, Wiktionary oder Merriam-Webster für externe Suchen. Links öffnen die Website des Anbieters; Verweise zum Sprachgebrauch verwenden Cambridge Grammar.

Die [Lesezeichen](https://lingfern.com/library/saved) öffnest du im Wörterbuch. Mit ★/☆ neben einer Definition speicherst oder entfernst du sie. Über den [Verlauf](https://lingfern.com/library/history) oben in der Bibliothek kannst du Wörterbuch-, Gebrauchs- und IPA-Abfragen sowie benannt gespeicherte Strukturbäume erneut öffnen.

<a id="readme-syntax-tree"></a>

### Strukturbaum

**Syntaxbaum** · Gib einen Satz, einen Klammerbaum, eine eingerückte Gliederung oder eine Dependenznotation ein. **Enter** zeichnet den Baum, **Umschalt+Enter** fügt einen Zeilenumbruch ein. Eine eingefügte CCGbank-AUTO-Ableitung behält ihre Kategorien und Verzweigungen. Klammerbäume und eingerückte Gliederungen werden lokal verarbeitet.

Die Spracherkennung läuft lokal. Fehlt für die Sprache und den Baumtyp ein lokaler Parser, sendet **Enter** den Text an den eingerichteten Assistenten. Tippen und Ansichtswechsel lösen keine Anfrage aus. **Nach Erstellung automatisch prüfen** ist standardmäßig aus. Wenn du die Option aktivierst, erhält die KI den erzeugten Baum zur Prüfung.

Aktiviere **Bewegung** und ziehe die Konstituente auf ihren neuen Elternknoten. Jeder weitere Schritt hinterlässt eine Spur mit demselben Index. Im Dependenzbaum ändert sich der Kopf bei gleicher Wortfolge. Escape beendet den Modus. Rechtsklick oder langes Drücken öffnet das Knotenmenü. Sind beide Knoten sichtbar, zeigt **Stil → Bewegungspfeile** den Weg von der Spur oder Kopie zur nächsten Landeposition. Bei Bedarf verläuft der Pfeil unter der letzten Zeile.

**Morphologiebaum** · Gib ein Wort in einer der 26 unterstützten Sprachen wie `Häusern` oder `学生们`, eine Zerlegung oder Schritte wie `happy → happiness` ein. Drücke **Enter**, wähle eine Lesart und bearbeite die Knotenbeschriftung. Die Sprechblase öffnet den Assistenten mit eigenen Fähigkeiten je Modus. Die lokale Analyse funktioniert ohne API.

Bei kurzen oder gleich geschriebenen Wörtern kannst du die Sprache unter **Theorie → Analysesprache** festlegen. Fehlen Belege im Wörterbuch und in den Regeln, kann das Wort ungeteilt bleiben.

Unter **Theorie** kannst du eine Vorlage wählen, einzelne Annahmen anpassen und beide Bäume vergleichen. Ausgeblendete Knoten bleiben in der Analyse erhalten. GitHub synchronisiert auch deine gespeicherten Theorievorlagen.

Unbenannte Entwürfe bleiben auf dem Gerät. **Speichern** legt einen benannten Stand im Verlauf ab. JSON erhält die Bearbeitbarkeit. Für die Darstellung stehen SVG, PNG, WebP, JPEG und PDF bereit. [Anleitung zu Strukturbäumen auf Chinesisch](structure-tree.md)

Klicke unter **Exportieren** auf die Endung neben dem Dateinamen und wähle **LaTeX**.

- **Baum in eine Arbeit einfügen** — Wähle **Präambel kopieren** und füge den Inhalt vor `\begin{document}` ein. Wähle dann **Baumcode kopieren** und füge den Code an der gewünschten Stelle im Text ein.
- **Baum separat kompilieren** — Wähle **Ganzes Dokument kopieren** und füge den Inhalt in eine leere `.tex`-Datei ein. Mit **Herunterladen** erhältst du denselben Quelltext. Kompiliere die Datei mit XeLaTeX.

Lange Dateinamen kürzt Lingfern im Vorschlag und ergänzt eine kurze Kennung. Du kannst den Namen vor dem Speichern ändern, ohne den Baum zu verändern.

<a id="readme-offline"></a>

## Offline-Downloads und ZIP-Import

Suche unter **Offline-Inhalte** oder stöbere in **Lesen**, **Hören** und **Nachschlagewerke**. Wähle die gewünschten Pakete und dann **Herunterladen**. Um Speicher freizugeben, wähle installierte Pakete und dann **Entfernen**. Installierte Pakete stehen auf diesem Gerät offline zur Verfügung.

Bei automatisch erstellten Hörübungen werden die benötigten Aufnahmen zuerst geladen. Bei **Teilweise gespeichert** kannst du schon mit der Übung beginnen. Warte auf **Installiert**, bevor du das ganze Paket offline verwendest. Bei einem Abbruch wähle das Paket und dann **Herunterladen** oder **Entfernen**.

Englische Modelle findest du unter **Offline-Inhalte → Nachschlagewerke → Syntaxbaum**. Für Konstituentenbäume prüft die Automatik die installierten Modelle in der Reihenfolge **AJ-BERT · Hohe Genauigkeit** (auf kompatiblen Smartphones, Tablets und Computern), Stanza und Charniak. Bei Dependenzbäumen hat Stanza Vorrang vor UDPipe. AJ-BERT und beide Stanza-Pakete brauchen UDPipe. Für CCG gibt es Hol-CCG. Als Rückfall dienen die integrierten Regeln, auch offline. Prüfe das Ergebnis.

Die manuelle Auswahl unter **Parser** gilt pro Baumtyp und Profil auf diesem Gerät, bis du die Automatik wieder aktivierst. **Integrierte Regeln** überspringt die Modelle. Installation und Wechsel lassen den Baum unverändert. Bei einem noch unbearbeiteten generierten Baum kannst du **Erneut analysieren** wählen. Unter **Aktueller Baum** siehst du den tatsächlich verwendeten Parser.

Installiere eine kompatible ZIP-Datei über **Ressourcen importieren → ZIP importieren**. Bewahre die Datei für eine erneute Installation oder ein anderes Gerät auf. AJ-BERT, die beiden Stanza-Pakete und Hol-CCG gibt es nur als Direktdownload. Wird ein Sammelimport unterbrochen, importiere nur die noch fehlenden ZIP-Dateien erneut.

Unterstützte Browser können Lingfern über „Installieren/Zum Startbildschirm hinzufügen“ als Web-App einrichten.

<a id="readme-backup"></a>

## Profile und Sicherungen

Wechsle Profile unter **Einstellungen → Sicherung**. Exportiere ein ZIP mit `lingfern-YYYY-MM-DD` oder eigenem Namen; dieser wird auch intern für das wiederhergestellte Profil gespeichert. Umbenennen der ZIP-Datei ändert den internen Namen nicht.

Prüfe vor dem Import Namen und Anzahl der Einträge. Nach der Bestätigung wird das importierte Profil als separates Profil aktiviert. Das Löschen eines lokalen Profils erfordert eine Bestätigung. Andere Profile und Kopien im entfernten Repository bleiben erhalten. Löschst du das letzte Profil, wird ein neues lokales Profil angelegt.

Die ZIP-Datei des Profils ist **unverschlüsselt**. Sie enthält Sitzungen, Antworten und Entwürfe, Lesezeichen, Suchverlauf, Rückmeldungen, Einstellungen und Schreibdokumente samt Papierkorb und gespeicherten Versionen. Bewahre sie sicher auf. Installiere Ressourcen und Audios separat und exportiere API-Schlüssel über die verschlüsselte Schlüsselsicherung.

Die JSON-Sicherung des Schreibbereichs stellt Dokumente und übertragbare Erweiterungen als Kopien wieder her. Beide Sicherungen schließen Chats und unbenannte Baumentwürfe aus. Bewahre die Passphrase getrennt von der verschlüsselten Schlüsseldatei auf.

Speichere vor dem Gerätewechsel wichtige Bäume unter einem Namen oder exportiere sie als JSON. Sichere große Dokumente auch als DOCX. Gespeicherte Chats lassen sich synchronisieren. Für den vollständigen Versionsverlauf deiner Dokumente brauchst du ein Backup.

<a id="readme-sync"></a>

## Automatische GitHub-Synchronisierung

1. Verbinde GitHub in den Einstellungen und wähle ein Kontoprofil oder kopiere das lokale Profil dorthin.
2. Erstelle ein eigenes **privates** Daten-Repository mit einer README-Datei. Gewähre der GitHub App Zugriff und wähle und prüfe das Repository bei der Einrichtung.
3. Die Synchronisierung überträgt Lernzusammenfassungen, Lesezeichen, Suchverlauf, Einstellungen und unterstützte Löschungen. Ist sie aktiv, lädt sie auch [Dokumentversionen](writing.md#github-sync) innerhalb der Größengrenze samt eingebetteten Bildern und Word-Dateien hoch. Offline-Änderungen werden nach Wiederherstellung der Verbindung übertragen.

Mit dem Lernverlauf werden Materialtitel, Fragen, abgegebene Antworten und gespeicherte KI-Chats synchronisiert, auch ältere Einträge auf diesem Gerät. Dazu gehören Chats zu Texten, benannten Bäumen und Begleitern. Ein verknüpftes Dokument kann mit dem Chat hochgeladen werden. Synchronisiere offene Übungen und Entwürfe auf dem ersten Gerät und fahre auf dem anderen Gerät unter „Heute“ oder im Verlauf fort. Git kann gelöschte Inhalte im Verlauf behalten.

Ab einer Größe von mehr als 220.000 UTF-8-Bytes pro Fassung bleibt der Text lokal. Exportiere große Dokumente separat. Wenn eine gespeicherte Änderung nicht in die Warteschlange gelangt, starte den Versuch im Schreibbereich erneut.

Die Karte zeigt laufende/abgeschlossene Synchronisierung, Offline-Wartestatus oder Fehler sowie den letzten Erfolg. Nutze **Jetzt synchronisieren / Erneut versuchen**, pausiere die Automatik oder löse die Repository-Bindung in der Einrichtung. Konfliktdaten lassen sich beim entsprechenden Wiederherstellungsangebot exportieren. Gerätegebundene Tests und installierte Audios bleiben lokal. Verwende für vollständige Aufzeichnungen eine Sicherung.

**GitHub-Identität trennen** beendet Website-Sitzungen auf allen Geräten, deaktiviert Sync-Bindungen, entfernt aktive Freigaben und widerruft MCP-Verbindungen. Lokale Daten und Repository-Dateien bleiben erhalten. Folge den Hinweisen, falls der Widerruf bei GitHub nicht bestätigt wird. Einzelne MCP-Freigaben oder -Verbindungen lassen sich auch ohne Trennung der Identität widerrufen.

<a id="readme-ai"></a>

## Schreiben, KI und MCP

In [Schreiben](https://lingfern.com/writing) kannst du lokale Dokumente bearbeiten und exportieren. Im Assistenten öffnest du mit `+` die Übersicht, mit `/` wählst du einen Skill und mit `@` ein Paket.

Öffne DOCX- und Markdown-Dateien im selben Editor mit Seitenansicht. Frühere Entwürfe kannst du über den Versionsverlauf wiederherstellen.

Beim Import und beim Anhängen einer PDF-Datei im Assistenten liest Lingfern die Textebene Seite für Seite aus. Es gibt keine festen Obergrenzen für Dateigröße, Seitenzahl oder gesamte Textmenge. Führe bei Scans zuerst eine Texterkennung (OCR) durch. Große PDF-Dateien benötigen ausreichend Arbeitsspeicher und lokalen Speicherplatz. Ist der Text für eine Anfrage oder das Kontextfenster des Modells zu lang, öffne die PDF-Datei im Schreibbereich und markiere die Passage, die du senden möchtest.

Beschreibe die gewünschte Änderung mit eigenen Worten. Eindeutige Änderungen lassen sich direkt anwenden und rückgängig machen. Zum Vergleichen kannst du zuerst Varianten anfordern und dann im Chat eine auswählen.

Prüfe die Änderungen vor dem Übernehmen und bewahre bei [komplexen Word-Layouts](writing-docx.md) das Original auf.

<a id="readme-keys"></a>

### API-Schlüssel und Modelle

Füge unter **[Einstellungen → KI-Assistent](https://lingfern.com/settings/assistant)** einen API-Schlüssel hinzu oder wähle **MCP-Server → Externer Agent**.

Die Karte **KI-Assistent** zeigt das Modell der Seitenleiste, die Agentenverbindung und abweichende Modelle für die Bewertung. Öffne sie, um Modelle, Schlüssel und externe Tools zu verwalten. Die Karte und der Einrichtungstext verwenden dieselbe MCP-Adresse. Kopiere den Text für einen Cloud-Agenten auf der öffentlichen Website.

Bei OpenAI und kompatiblen Diensten wählst du unter **API** Chat Completions oder Responses. Die Modellliste bestätigt nur die Abfrage. **Generierung testen** sendet eine kurze Anfrage ohne Dokument und kann Kontingent verbrauchen.

Du kannst die Modellzuweisungen behalten und den Schlüssel vorübergehend deaktivieren. Entferne dazu unter **Schlüssel bearbeiten** das Häkchen bei **Aktivieren** und speichere. Setze es wieder, um den Schlüssel erneut zu verwenden.

Gib die Passphrase ein, wähle **Auf GitHub sichern** und bestätige das mit diesem Profil verknüpfte private Repository. Die automatische Synchronisierung schließt Schlüssel aus. Zum Wiederherstellen lade `lingfern-api-keys.json` aus dem Stammverzeichnis herunter und importiere die Datei mit der ursprünglichen Passphrase.

<a id="readme-agents"></a>

### Externe Agenten und Bewertung

Wähle auf der Website **Einrichtungsprompt kopieren** und sende den kopierten Prompt innerhalb von fünf Minuten privat an deinen Agenten. Du brauchst keine lokale Installation und keinen API-Schlüssel. Der Agent muss HTTP-Anfragen senden und weiter Aufgaben empfangen können. Nach der Kopplung wählt Lingfern automatisch den verbundenen Agenten und ein verfügbares Modell aus. Vergleiche vor dem Senden den Verbindungscode im ursprünglichen Tab. Kopiere den Prompt erneut, falls der Code abläuft. Für geteilte Übungen ist eine separate OAuth-Freigabe nötig.

Wenn du die Kopplung in der Seitenleiste des Assistenten startest, kehrst du nach der Modellregistrierung zu deinem Entwurf zurück. Du entscheidest, wann du ihn sendest. Ist das Ziel unklar, wähle den Agenten anhand des Verbindungscodes aus.

Die [Vorlage](lingfern-agent.en.md) enthält keine Einladung. Enthält der kopierte Prompt kein Ticket, nutze einen Client mit nativer MCP-Unterstützung und OAuth.

Eine Verbindung reicht für die Seitenleiste und die Bewertung von Lese- und Hörübungen. Lingfern behält das gewählte Modell bei, sofern es verfügbar ist. Andernfalls wird das Standardmodell des Agenten verwendet oder, falls keines festgelegt ist, das erste Modell der Liste. Mit **Für Seitenleiste, Lese- und Hörübungen verwenden** ersetzt du einzelne Zuordnungen. Nach der Abgabe kannst du auch nur die ausgewählten Inhalte senden und Feedback als Notiz speichern, ohne die Bewertung zu ändern.

Die Assistenten für Strukturbäume und den Begleiter des Tages nutzen das Schreibmodell. Für Lesen und Hören kannst du jeweils ein eigenes Modell festlegen. Die Modellauswahl ist in beiden Fällen gleich. Der Regler für **Denkaufwand** und die Blitztaste für den **Schnellmodus** erscheinen nur bei entsprechender Unterstützung. Im Schnellmodus können zusätzliche Kosten anfallen. [Anleitung zu Schreiben und KI auf Englisch](writing.md)

<a id="readme-tools"></a>

### MCP-Tools und Freigaben

- Für ein [MCP-Werkzeug](writing.md#imported-extensions) trägst du unter **MCP-Server → Externe Tools** die freigegebene HTTPS-Adresse ein. Prüfe die Parameter vor der Ausführung und entscheide dann, ob du das Ergebnis an die nächste Anfrage anhängen möchtest. Mit **Für nächste Anfrage anbieten** kann das Modell mehrere Aufrufe vorschlagen. Bestätige jeden Aufruf und jedes Ergebnis einzeln.
- Wähle für geeignete gespeicherte Antworten Ziel, Material/Ausschnitt, Aufgabe, Antwort und Rückmeldung. Vorschau, Kopieren, Markdown-/JSON-Export und unterstützte Systemfreigabe sind möglich. Erhaltenes Feedback einfügen/importieren, prüfen und separat speichern; ursprüngliche Antworten und Bewertungen bleiben unverändert.
- Verbinde einen **Streamable HTTP + OAuth**-Client mit `https://lingfern.com/mcp` und teile ausdrücklich einen Schnappschuss mit dieser Verbindung. Freigaben enden nach **24 Stunden** oder beim früheren Verbindungsablauf. Verwalte/widerrufe Freigaben und Clients in den Einstellungen. Berechtigte Clients können ihre Schnappschüsse suchen/lesen und mit eigener Berechtigung öffentliche Materialzusammenfassungen durchsuchen. [Einrichtung und Werkzeuge (Englisch)](mcp-clients.md).

<a id="readme-preferences"></a>

## Sprache und Darstellung

Vierzehn Oberflächensprachen; helles/dunkles/Systemdesign; getrennte Text-, Symbol- oder gemischte Navigation für Desktop/Mobilgerät; Standard-Onlinewörterbuch; anpassbare Ausgangsniveaus und Interessen; Tastatur, Touch und reduzierte Bewegung.

Die Palette lässt sich unter **Einstellungen** → **Farbthema** ändern. Es gibt **33 Paletten**: **Standard** und 32 Alternativen einschließlich **Farn**, jeweils mit hellen und dunklen Farben. System/Hell/Dunkel wird separat gespeichert. Die Auswahl gilt für die gesamte Website, Einführung und installierte Offline-Seiten einschließlich Logo und voreingestelltem Bostonfarn auf Heute.

Englische Materialien bleiben Englisch. Geprüfte A1–A2-Anleitungen haben Übersetzungshilfen; B1–C2 und About bleiben Englisch.

**Nach Updates suchen → Jetzt aktualisieren** lädt neu und behält gespeicherten Fortschritt.

Unter [Über](https://lingfern.com/settings/about) findest du Hinweise zur Offline-Nutzung, die bei der Synchronisierung und bei KI-Anfragen übertragenen Daten sowie Projektlinks, Quellen und Lizenzen. Die Quellen der einzelnen Materialien stehen in den jeweiligen Details.

<a id="readme-privacy"></a>

## Daten und Datenschutz

Daten liegen im Websitespeicher dieses Browsers. Sichere sie vor dem Löschen von Websitedaten oder Gerätewechsel. GitHub-Synchronisierung ist optional und ersetzt keine vollständige Sicherung.

Keine Werbung oder standardmäßig aktive Telemetrie. Bei der Nutzung von KI erhält der gewählte API-Anbieter oder externe Agent den Kontext deiner Anfrage. Der Schreibassistent kann bis zu zehn frühere Nachrichten aus demselben Chat mitsenden. Ein Widerruf entfernt keine bereits empfangenen Kopien bei Dritten. Ergebnisse beschreiben Aufgabenleistung, kein zertifiziertes GER-Niveau oder Prüfungsergebnis.

<a id="readme-development"></a>

## Lokal ausführen und beitragen

Verwende Node.js gemäß [`.nvmrc`](../.nvmrc) und führe im Repository-Stamm aus:

```sh
npm ci
npm run build
npm run preview
```

Öffne die [lokale Vorschau](http://127.0.0.1:8787/today). Lokales Lernen benötigt keine GitHub-/Cloudflare-Zugangsdaten.

- [Entwicklung und Prüfungen (Englisch)](development.md)
- [Community-ZIP-Format](../community-content.md)
- [MCP-Clients (Englisch)](mcp-clients.md)
- [Issues](https://github.com/euanylin/lingfern/issues)

Beschreibe Reproduktionsschritte ohne private Daten oder Zugangsdaten.

<a id="readme-license"></a>

## Lizenzen und Quellen

Eigener Code: [Apache-2.0](../LICENSE). Eigene Dokumentation/Nicht-Code-Inhalte: [CC BY 4.0](../LICENSES/CC-BY-4.0.txt). Erforderliche Namensnennungen und Projektlink erhalten. Drittmaterial behält eigene Bedingungen; für das Logo gilt die [Markenrichtlinie](../BRAND.md).

- [Lizenzen](../LICENSING.md)
- [Inhalts- und Laufzeitnachweise](../public/THIRD_PARTY_NOTICES.md)
- [Entwicklungsabhängigkeiten](../Dependency_Notices.md)

[Nach oben](#readme-top)
