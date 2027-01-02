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

Dein Browser speichert Entwürfe und Lernfortschritte. Die optionale [GitHub-Synchronisierung](#readme-sync) nutzt ein separates privates Repository, das du verwaltest. Für KI-Feedback kannst du einen API-Anbieter einrichten oder einen [externen Agenten](#readme-agents) über MCP verbinden.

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

1. Öffne [Lingfern](https://lingfern.com) und folge der Einführung. Wähle Sprache, Lernziel und Interessen aus. Lege die Startstufen für Lesen und Hören getrennt fest. Optionale Angaben kannst du überspringen. Wähle zum Schluss **Speichern und zu Heute**.
2. Wähle unter [Heute](https://lingfern.com/today) **Lesen**, **Hören** oder **Kombiniertes Training** und in der Vorschau **Üben** oder **Test**. Beim kombinierten Training kommt zuerst das Lesen, dann das Hören. Beide Sitzungen werden zusammen gespeichert.
3. Die [Bibliothek](https://lingfern.com/library) bietet Nachschlagewerke und Downloads; die [Einstellungen](https://lingfern.com/settings) enthalten Präferenzen, Profile und optionale Verbindungen.

Für die [Dokumentation](https://lingfern.com/docs) ist **Browsersprache verwenden** voreingestellt. Beim Wechsel über das Sprachmenü bleiben Artikel und Abschnitt geöffnet.

Mit **Diese Sprache offline speichern** kannst du Artikel und Bilder offline ansehen und die Dokumentation durchsuchen. Warte auf **Offline verfügbar**, bevor du die Verbindung trennst. Wenn **Offline-Kopie aktualisieren** fehlschlägt, bleibt die gespeicherte Kopie lesbar. Übungsmaterial lädst du separat in der Bibliothek herunter.

<a id="readme-practice"></a>

## Übung und Test

Wähle auf Heute Themen, Materialien und Fragetypen für Lesen und Hören getrennt aus oder behalte **Automatisch** bei. Das jeweilige Startniveau änderst du unter Einstellungen → [Startpunkte und Interessen ändern](https://lingfern.com/start). Die Auswahl wird pro Profil gespeichert. Je nach Material gibt es Auswahlfragen, Lücken, Belegauswahl, Zuordnungen, Tabellen, Reihenfolgen und offene Antworten.

Du kannst mehrere Themen und Fragetypen auswählen. Hast du nur einen Beitrag ausgewählt, ergänze einen aus einem anderen Werk oder lass Lingfern die Materialien auswählen.

Wähle für eine importierte Lektion alle zugehörigen Materialien aus, höchstens 32. Bei Kurzantworten muss **Aufgabentyp** auf **Automatisch** stehen. Sonst kannst du auch alle Aufgabentypen der ursprünglichen Lektion auswählen. Bei zu vielen Materialien oder Speicherproblemen findest du die Lektion unter „Heute“ über **Aufgaben suchen** anhand ihres Titels. Über die Aufgabenliste kannst du die Übung beginnen oder fortsetzen. Die Option **Test** fehlt dort.

Die Vorschau kann die automatische Auswahl erklären. **Erneut ansehen** folgt auf mehrere Fehler in Folge bei derselben Fertigkeit. **Erneut üben** kann erscheinen, wenn du einen Fehler machst, einen Hinweis nutzt, ein Wort nachschlägst oder mehrmals versuchst, dieselbe Aufnahme abzuspielen. Auch wenn du nach einer Pause fortfährst oder es nach einem Wiedergabefehler erneut versuchst, zählt das als weiterer Versuch. **Wiederholen** zeigt an, dass eine Wiederholung ansteht.

- **Üben** · Verfügbare Beispiele, drei Hinweise (Ziel, Anhaltspunkt, Sprache), Wörterbuch und Selbsteinschätzung.
- **Test** · Dieselbe Übung ohne Hilfen oder KI; Rückmeldung nach Abschluss. Wiederholen und Springen im Audio bleiben möglich.

Für objektive Fragen erhältst du Punkte und Erklärungen. Nutze bei offenen Antworten die integrierten Rückmeldungen oder die Selbsteinschätzung. Nach der Abgabe einer Übung kannst du online eine **KI-Bewertung** anfordern. Bei offenen Fragen bleibt dein Entwurf erhalten, wenn du **Frage überspringen** wählst. Mit **Antwort fortsetzen** kannst du ihn vor der Abgabe weiterbearbeiten.

<a id="readme-workspace"></a>

## Lese- und Audiosteuerung

- Markiere Text zum Nachschlagen oder Hervorheben und speichere Materialnotizen.
- Die Antwortübersicht springt zur Frage, ohne die Eingabe zu öffnen. Auf Mobilgeräten lässt sich der Antwortbereich ausklappen und vergrößern; am Desktop scrollt der Text mit der Seite und der Antwortbereich separat.
- Beim Hören siehst du alle Gruppen und Fragen zur aktuellen Aufnahme der Reihe nach. Du kannst die Wiedergabe anhalten, die Aufnahme wiederholen oder zu einer anderen Stelle springen. Beim Wechsel zwischen Fragen zur selben Aufnahme läuft die Wiedergabe weiter und deine Entwürfe bleiben erhalten.
- Deine Entwürfe werden beim Antworten gespeichert. Gib nach der letzten Frage ab. Eine begonnene, noch nicht abgeschlossene Sitzung kannst du fortsetzen oder mit **Neu starten** nach Bestätigung ersetzen. Schlägt das Speichern fehl, nutze vor dem Verlassen die angezeigte Option für einen neuen Versuch, die Wiederherstellung oder den Export des Entwurfs.
- Bearbeite eine Aufgabe nur in einem Tab. Wenn in einem anderen Tab eine abweichende Antwort gespeichert wurde, kopiere zuerst deine ungespeicherten Eingaben. Wähle dann **Erneut versuchen**, um die gespeicherten Antworten zu laden.

<a id="readme-history"></a>

## Verlauf und Fortschritt

Öffne auf Heute den [Verlauf](https://lingfern.com/progress), um Übungen und Antworten anzusehen oder eine Übung fortzusetzen. Nach Bestätigung lassen sich eine Übung oder ein eigenständiger synchronisierter Eintrag löschen. Das Löschen einer kombinierten Übung entfernt beide verbundenen Teile. Wenn die Zeitkorrektur angeboten wird, kannst du den Abschlusszeitpunkt bestätigen.

Wenn du eine Übung löschst, bleibt gespeichert, welche Texte oder Aufnahmen du schon kennst. Nach der Synchronisierung nutzen andere Geräte diese Angaben, um Wiederholungen zu vermeiden. **Neu starten** entfernt diese Angaben nur für die betreffende Übung.

Öffne im Verlauf mit dem Pfeil neben dem Titel die gespeicherten Antworten. Der Titel eines vollständigen Eintrags führt zu den ursprünglichen Fragen, dem Feedback und der Punktzahl. Bei einer synchronisierten Zusammenfassung kann ein Klick auf den Titel direkt die Wiederholung starten.

Klappe für eine Wiederholung den Eintrag auf und wähle **Üben**, falls verfügbar. Ein passender Entwurf für dieselben Fragen außerhalb des kombinierten Trainings wird fortgesetzt. Sonst beginnt ein neuer Versuch. Das ursprüngliche Ergebnis bleibt erhalten. Für die Wiederholung eines vollständig gespeicherten, abgegebenen Tests gelten weiterhin die Testregeln.

Klappe auch zugehörige Zusammenfassungen derselben Übung auf. Lade vor dem Wechsel in den Offlinemodus die angezeigten fehlenden Materialien herunter. Sind nur noch synchronisierte Zusammenfassungen vorhanden, können sich die Antwortmöglichkeiten oder die zu ordnenden Schritte ändern. Ohne den ursprünglichen Aufgabentext kann auch die Lücke an einer anderen Stelle stehen.

Unter **Einstellungen → [Begleiter des Tages](https://lingfern.com/settings/growth)** kannst du aus 40 Motiven wählen, sie anpassen oder eigene Werke importieren. Abgegebene Übungsantworten und gespeicherte Suchanfragen helfen deinem Begleiter zu wachsen. Wenn du deinen Begleiter antippst, bewegt er sich, ohne weiterzuwachsen. [Anleitung und Beispiele auf Chinesisch](growth.md)

Jedes Tageszitat verlinkt auf die Quelle. Lange Texte lassen sich aufklappen. Beim Neuladen der Seite erscheint ein anderes Zitat.

<a id="readme-library"></a>

## Bibliothek

In der [Bibliothek](https://lingfern.com/library) findest du diese Werkzeuge unter **Nachschlagewerk**.

- **[Wörterbuch](https://lingfern.com/library/dictionary)** · Gib ein Wort ein und drücke die Eingabetaste oder wähle einen Vorschlag, um englische Definitionen zu sehen. In Leseübungen kannst du markierte Wörter nachschlagen. Einzelne Bedeutungen speicherst du im Wörterbuch.
- **[Wörterbuch zum englischen Sprachgebrauch](https://lingfern.com/library/grammar)** · Stichwortsuche, alphabetisches Blättern und aufklappbare Erläuterungen.
- **[IPA-Lauttabelle](https://lingfern.com/library/ipa)** · Wähle in der einfachen Ansicht eine von 13 Sprachen. In der Detailansicht kannst du eine Sprache markieren oder zwei vergleichen. Ohne Auswahl spielt die IPA-Referenztabelle die Laute beim Anklicken direkt ab.
- **[Strukturbaum](https://lingfern.com/library/trees)** · Analysiere auf deinem Gerät englische Sätze in sieben Baumdarstellungen und die Wortbildung in 26 Sprachen.

Das Gebrauchswörterbuch zeigt Erklärungen in der Sprache der Benutzeroberfläche und greift bei fehlender Übersetzung auf Englisch zurück. Beispiele, Muster und Gegenüberstellungen sind auf Englisch.

Wähle Cambridge, Oxford Learner’s Dictionaries, Wiktionary oder Merriam-Webster für externe Suchen. Links öffnen die Website des Anbieters; Verweise zum Sprachgebrauch verwenden Cambridge Grammar.

Die [Lesezeichen](https://lingfern.com/library/saved) öffnest du im Wörterbuch. Mit ★/☆ neben einer Definition speicherst oder entfernst du sie. Über den [Verlauf](https://lingfern.com/library/history) oben in der Bibliothek kannst du Wörterbuch-, Gebrauchs- und IPA-Abfragen sowie benannt gespeicherte Strukturbäume erneut öffnen. Wenn Geräte unterschiedliche Bäume unter demselben Namen gespeichert haben, klappe den Eintrag auf und lade die anderen Kopien als JSON herunter.

<a id="readme-syntax-tree"></a>

### Strukturbaum

**Syntaxbaum** · Gib einen Satz, einen Klammerbaum, eine eingerückte Gliederung oder eine Dependenznotation ein. **Enter** zeichnet den Baum, **Umschalt+Enter** fügt einen Zeilenumbruch ein. Eine eingefügte CCGbank-AUTO-Ableitung behält ihre Kategorien und Verzweigungen. Klammerbäume und eingerückte Gliederungen werden lokal verarbeitet.

Die Spracherkennung läuft lokal. Fehlt für die Sprache und den Baumtyp ein lokaler Parser, sendet **Enter** den Text an den eingerichteten Assistenten. Tippen und Ansichtswechsel lösen keine Anfrage aus. **Nach Erstellung automatisch prüfen** ist standardmäßig aus. Wenn du die Option aktivierst, erhält die KI den erzeugten Baum zur Prüfung.

Wenn **Bewegung** verfügbar ist, aktiviere die Option und ziehe die Konstituente auf ihren neuen Elternknoten. Jedes weitere Verschieben derselben Konstituente hinterlässt eine neue Spur mit demselben Index. Im Dependenzbaum ändert sich der Kopf bei gleicher Wortfolge. Escape beendet den Modus. Rechtsklick oder langes Drücken öffnet das Knotenmenü. Sind beide Knoten sichtbar, zeigt **Stil → Bewegungspfeile** den Weg von der Spur oder Kopie zur nächsten Landeposition. Bei Bedarf verläuft der Pfeil unter der letzten Zeile.

**Morphologiebaum** · Gib ein Wort in einer der 26 unterstützten Sprachen wie `Häusern` oder `学生们`, eine Zerlegung oder Schritte wie `happy → happiness` ein. Drücke **Enter**, wähle eine Lesart und bearbeite die Knotenbeschriftung. Die Sprechblase öffnet den Assistenten mit eigenen Fähigkeiten je Modus. Für die lokale Analyse brauchst du keinen API-Schlüssel.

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

Englische Modelle findest du unter **Offline-Inhalte → Nachschlagewerke → Syntaxbaum**. Für Konstituentenbäume prüft die Automatik die installierten, kompatiblen Modelle in der Reihenfolge **AJ-BERT · Hohe Genauigkeit** (auf kompatiblen Smartphones, Tablets und Computern), Stanza und Charniak. Scheitert die Analyse mit dem ausgewählten AJ-BERT, überspringt die Automatik für diesen Satz Stanza und versucht es mit Charniak, sofern verfügbar. Bei Dependenzbäumen hat Stanza Vorrang vor UDPipe. AJ-BERT und beide Stanza-Pakete brauchen UDPipe. Für CCG gibt es Hol-CCG. Als Rückfall dienen die integrierten Regeln, auch offline. Prüfe das Ergebnis.

Die manuelle Auswahl unter **Parser** gilt pro Baumtyp und Profil auf diesem Gerät, bis du die Automatik wieder aktivierst. **Integrierte Regeln** überspringt die Modelle. Installation und Wechsel lassen den Baum unverändert. Bei einem noch unbearbeiteten generierten Baum kannst du **Erneut analysieren** wählen. Unter **Aktueller Baum** siehst du den tatsächlich verwendeten Parser.

Installiere eine kompatible ZIP-Datei über **Ressourcen importieren → ZIP importieren**. Bewahre die Datei für eine erneute Installation oder ein anderes Gerät auf. AJ-BERT, die beiden Stanza-Pakete und Hol-CCG gibt es nur als Direktdownload. Wird ein Sammelimport unterbrochen, importiere nur die noch fehlenden ZIP-Dateien erneut.

Unterstützte Browser können Lingfern über „Installieren/Zum Startbildschirm hinzufügen“ als Web-App einrichten.

<a id="readme-backup"></a>

## Profile und Sicherungen

Wechsle das Profil unter **Einstellungen → Backup**. Verwende beim Export den vorgeschlagenen Namen `lingfern-YYYY-MM-DD` oder wähle einen eigenen. Der in der ZIP-Datei gespeicherte Name wird beim Wiederherstellen zum Profilnamen. Ein Umbenennen der Datei ändert ihn nicht. Prüfe bei gleichnamigen Profilen vor dem Wechseln oder Löschen die Erstellungszeit oder die Nummer.

Die normale ZIP-Datei enthält den aktuellen Entwurf und bei ausreichendem Platz auch die pro Frage geöffneten Hinweise und die Einstellung zur Browsersprache. Bewahre das Original auf. Beim erneuten Packen können Verweise auf synchronisierte Entwürfe und die Übersicht übersprungener Fragen verloren gehen. Wähle beim Export **Andere Antworten und Hinweise pro Frage sichern (kein Import in älteren App-Versionen)**, um die sichtbaren Alternativen und geöffneten Hinweise laufender Übungen offline wiederherzustellen. In der erweiterten ZIP-Datei bleiben diese Angaben beim erneuten Packen erhalten.

Prüfe vor dem Import Namen und Anzahl der Einträge. Nach der Bestätigung wird das importierte Profil als separates Profil aktiviert. Das Löschen eines lokalen Profils erfordert eine Bestätigung. Andere Profile und Kopien im entfernten Repository bleiben erhalten. Löschst du das letzte Profil, wird ein neues lokales Profil angelegt. Ändert sich bei geöffnetem Dialog ein gespeichertes Dokument, auch im Papierkorb, prüfe den aktualisierten Hinweis und bestätige das Löschen erneut.

Die ZIP-Datei des Profils ist **unverschlüsselt**. Sie enthält Sitzungen, Antworten und Entwürfe, Lesezeichen, Suchverlauf, Rückmeldungen, Einstellungen, Entwürfe und Bilder für den Begleiter des Tages und Schreibdokumente samt Papierkorb und gespeicherten Versionen. Bewahre sie sicher auf. Installiere Ressourcen und Audios separat und exportiere API-Schlüssel über die verschlüsselte Schlüsselsicherung.

Die JSON-Sicherung des Schreibbereichs stellt Dokumente und übertragbare Erweiterungen als Kopien wieder her. Beide Sicherungen schließen Chats und unbenannte Baumentwürfe aus. Bewahre die Passphrase getrennt von der verschlüsselten Schlüsseldatei auf.

Exportiere wichtige Bäume vor dem Gerätewechsel separat als JSON. Sichere große Dokumente auch als DOCX. Gespeicherte Chats lassen sich synchronisieren. Für den vollständigen Versionsverlauf deiner Dokumente brauchst du ein Backup.

<a id="readme-sync"></a>

## Automatische GitHub-Synchronisierung

1. Wähle in den Einstellungen **GitHub verbinden**. Wenn du nach einem Profil gefragt wirst, wähle **Aktuelles Profil für dieses Konto kopieren**, um eine Kopie der aktuellen oder wiederhergestellten Daten zu synchronisieren. **Zum Kontoprofil wechseln** öffnet das Kontoprofil, ohne die lokalen Daten damit zusammenzuführen.
2. Ist bereits ein Repository verknüpft, prüfe den Namen und den Synchronisierungsstatus. Erstelle für die erste Verknüpfung ein eigenes **privates** Repository mit einer README-Datei. Gewähre der GitHub App nur darauf Zugriff. Wähle in den Einstellungen **Autorisierte Repositorys suchen**, das gewünschte Repository und dann **Repository prüfen**. Prüfe die Angaben vor dem Klick auf **Verknüpfung bestätigen**. Die automatische Synchronisierung kann direkt nach der Profilwahl oder der Bestätigung beginnen.
3. Die Synchronisierung überträgt Lernzusammenfassungen, Lesezeichen, Suchverlauf, Einstellungen, Entwürfe und Bilder für den Begleiter des Tages und unterstützte Löschungen. Ist sie aktiv, lädt sie auch [Dokumentversionen](writing.md#github-sync) innerhalb der Größengrenze samt eingebetteten Bildern und Word-Dateien hoch. Offline-Änderungen werden nach Wiederherstellung der Verbindung übertragen.

Bei offenen und abgeschlossenen Übungen, die sich synchronisieren lassen, können der vollständige Materialtext, die Fragen und vorhandene Musterlösungen zusammen mit deinen Entwürfen und abgegebenen Antworten hochgeladen werden. Das gilt auch für ältere Einträge auf diesem Gerät. Für die Lektion und den Antwortdatensatz gilt im JSON-Format jeweils ein Limit von 4.096.000 UTF-16-Codeeinheiten. Ist einer der beiden Datensätze größer, übertrage die vollständige Übung mit der ZIP-Datei des Profils.

Gespeicherte KI-Chats aus dem Schreibbereich, zu benannten Bäumen und zu Begleiterentwürfen werden mit deinen Lerndaten synchronisiert. Ein verknüpftes Dokument kann mit dem Chat hochgeladen werden. Synchronisiere offene Übungen und Entwürfe auf dem ersten Gerät und fahre auf dem anderen Gerät unter „Heute“ oder im Verlauf fort. Git kann gelöschte Inhalte im Verlauf behalten.

Änderungen an verschiedenen Lücken einer Aufgabe lassen sich einzeln zusammenführen. Wurde dieselbe Lücke auf zwei Geräten geändert und lassen sich beide Änderungen prüfen, kannst du unter **Weitere synchronisierte Antworten** die Antwort auswählen, die du behalten möchtest.

Lässt sich ein wiederhergestellter Entwurf nicht sicher zusammenführen, bleibt er auf diesem Gerät. Die synchronisierte Fassung bleibt unverändert. Vergleiche beide vor der Abgabe.

Ein Chat bleibt auf diesem Gerät, wenn er mehr als 6.000 Nachrichtenfragmente benötigt oder das verknüpfte Dokument bzw. die gespeicherte Baumstruktur bei der ersten Synchronisierung zu groß ist. Auch eine Textfassung mit mehr als 220.000 UTF-8-Bytes bleibt lokal. Exportiere große Dokumente separat. Gelangt eine gespeicherte Änderung nicht in die Warteschlange, wähle unter Schreiben die Option **Erneut versuchen**.

Nach Abschluss eines gerätegebundenen Tests können die Ergebnisübersicht, die Fragen und die abgegebenen Antworten synchronisiert werden. Der vollständige Test und die installierten Audiodateien bleiben auf dem ursprünglichen Gerät. Verwende die ZIP-Datei des Profils, um alle Übungsdaten zu übertragen.

Die Karte zeigt den aktuellen Status und den Zeitpunkt der letzten erfolgreichen Synchronisierung. In den Einstellungen kannst du **Jetzt synchronisieren / Erneut versuchen** wählen, die automatische Synchronisierung anhalten oder das Repository trennen. Wenn der Abschnitt **Synchronisierungskonflikte** erscheint, wähle **Konfliktdiagnose exportieren**. Die Zusammenfassung enthält keine ursprünglichen Antworten oder Rückmeldungen.

**GitHub-Identität trennen** beendet Website-Sitzungen auf allen Geräten, deaktiviert Sync-Bindungen, entfernt aktive Freigaben und widerruft die OAuth-Berechtigungen der MCP-Clients dieses Kontos. Trenne im Browser gekoppelte Agenten separat. Lokale Daten und Repository-Dateien bleiben erhalten. Folge den Hinweisen, falls der Widerruf bei GitHub nicht bestätigt wird. Einzelne MCP-Freigaben oder -Verbindungen lassen sich auch ohne Trennung der Identität widerrufen.

<a id="readme-ai"></a>

## Schreiben, KI und MCP

In [Schreiben](https://lingfern.com/writing) kannst du lokale Dokumente bearbeiten und exportieren. Im Assistenten öffnest du mit `+` die Übersicht der Skills und Pakete. Mit `/` wählst du einen Skill und mit `@` ein Paket.

Öffne DOCX- und Markdown-Dateien im selben Editor mit Seitenansicht. Frühere Entwürfe kannst du über den Versionsverlauf wiederherstellen. In der Dokumentliste und im Papierkorb kannst du mehrzeiligen Text oder Formeln in das Suchfeld einfügen.

Beim Import und beim Anhängen einer PDF-Datei im Assistenten liest Lingfern die Textebene Seite für Seite aus. Es gibt keine festen Obergrenzen für Dateigröße, Seitenzahl oder gesamte Textmenge. Führe bei Scans zuerst eine Texterkennung (OCR) durch. Große PDF-Dateien benötigen ausreichend Arbeitsspeicher und lokalen Speicherplatz. Ist der Text für eine Anfrage oder das Kontextfenster des Modells zu lang, öffne die PDF-Datei im Schreibbereich und markiere die Passage, die du senden möchtest.

Beschreibe die gewünschte Änderung mit eigenen Worten. Eindeutige Änderungen lassen sich direkt anwenden und rückgängig machen. Zum Vergleichen kannst du zuerst Varianten anfordern und dann im Chat eine auswählen.

Prüfe die Änderungen vor dem Übernehmen und bewahre bei [komplexen Word-Layouts](writing-docx.md) das Original auf.

<a id="readme-keys"></a>

### API-Schlüssel und Modelle

Füge unter **[Einstellungen → KI-Assistent](https://lingfern.com/settings/assistant)** einen API-Schlüssel hinzu oder wähle **MCP-Server → Externer Agent**.

Die Karte **KI-Assistent** zeigt das Modell der Seitenleiste, die Agentenverbindung und abweichende Modelle für die Bewertung. Öffne sie, um Modelle, API-Schlüssel und externe Tools zu verwalten. Kopiere den Einrichtungsprompt auf der Website, die du verwenden willst. Seine MCP-Adresse entspricht der auf der Karte. Eine lokale Vorschau funktioniert nur mit Clients, die diese Adresse erreichen können.

Bei OpenAI und kompatiblen Diensten wählst du unter **API** Chat Completions oder Responses. Anthropic und Gemini verwenden jeweils ihr eigenes Protokoll.

Gib für einen [eigenen Anbieter](writing.md#choose-a-model-source) die öffentliche HTTPS-Basisadresse mit dem erforderlichen Pfad ein. Lass Abfrageparameter und die Endungen `/models`, `/chat/completions` oder `/responses` weg. Wähle je nach Anbieter Bearer, `api-key` oder `x-api-key`. Prüfe die Adresse, bevor du einen Schlüssel erneut verwendest.

Die Modellliste bestätigt nur den Zugriff auf den Katalog. Mit **Generierung testen** prüfst du eine kurze Antwort, die Argumente für einen Werkzeugaufruf oder eine Beispielbewertung. Die Tests verwenden Beispieldaten und können Kontingent verbrauchen. Sie führen keine externen Werkzeuge aus und speichern keine Bewertungen.

Du kannst die Modellzuweisungen behalten und den Schlüssel vorübergehend deaktivieren. Entferne dazu unter **Schlüssel bearbeiten** das Häkchen bei **Aktivieren** und speichere. Setze es wieder, um den Schlüssel erneut zu verwenden.

Gib unter **Verschlüsselte Schlüsselsicherung** eine Passphrase ein, wähle **Auf GitHub sichern** und bestätige das mit diesem Profil verknüpfte private Repository. Die automatische Synchronisierung schließt Schlüssel aus. Lade zum Wiederherstellen `lingfern-api-keys.json` aus dem Stammverzeichnis des Repositorys herunter. Gib die ursprüngliche Passphrase ein, klicke auf **Verschlüsselte Schlüssel importieren** und wähle die Datei aus. Der Import ersetzt Einträge mit derselben ID und bricht ohne Änderungen ab, wenn neue IDs die Grenze von 100 Schlüsseln pro Profil überschreiten würden.

<a id="readme-agents"></a>

### Externe Agenten und Bewertung

Wähle auf der Website **Einrichtungsprompt kopieren** und sende den Prompt innerhalb von fünf Minuten privat an deinen Agenten. Du brauchst keine lokale Installation und keinen API-Schlüssel. Der Agent muss die angezeigte Adresse per HTTP von seinem Server aus erreichen und weiter auf Aufgaben warten. Nach der Kopplung wählt Lingfern den Agenten und ein verfügbares Modell aus. Vergleiche vor dem Senden den Verbindungscode im ursprünglichen Tab. Kopiere den Prompt erneut, falls die Einladung abläuft. Für geteilte Übungsstände ist eine separate OAuth-Freigabe nötig.

Wenn du die Kopplung in der Seitenleiste des Assistenten startest, kehrst du nach der Modellregistrierung zu deinem Entwurf zurück. Du entscheidest, wann du ihn sendest. Ist das Ziel unklar, wähle den Agenten anhand des Verbindungscodes aus.

Die [Vorlage](lingfern-agent.en.md) enthält keine Einladung. Enthält der kopierte Prompt kein Ticket, nutze einen Client mit nativer MCP-Unterstützung und OAuth. Bei OAuth erhält der Agent keinen Kopplungscode. Prüfe vor dem Senden den autorisierten Client und das Modell in Lingfern.

Eine Verbindung reicht für die Seitenleiste und die Bewertung von Lese- und Hörübungen. Lingfern behält das gewählte Modell bei, sofern es verfügbar ist. Andernfalls wird das Standardmodell des Agenten verwendet oder, falls keines festgelegt ist, das erste Modell der Liste. Mit **Für Seitenleiste, Lese- und Hörübungen verwenden** ersetzt du einzelne Zuordnungen. Nach der Abgabe bewertet **KI-Bewertung** offene Antworten. Mit **KI fragen** sendest du nur die in der Vorschau ausgewählten Inhalte. Das Feedback kannst du als Notiz speichern, ohne die Bewertung zu ändern.

Die Assistenten für Strukturbäume und den Begleiter des Tages nutzen das Schreibmodell. Für Lesen und Hören kannst du jeweils ein eigenes Modell festlegen. API-Modelle und externe Agenten stehen in derselben Modellauswahl. Der Regler für **Denkaufwand** und die Blitztaste für den **Schnellmodus** erscheinen nur bei entsprechender Unterstützung. Im Schnellmodus können zusätzliche Kosten anfallen. [Anleitung zu Schreiben und KI auf Englisch](writing.md)

<a id="readme-tools"></a>

### MCP-Tools und Freigaben

- Trage die freigegebene HTTPS-Adresse eines [MCP-Tools](writing.md#imported-extensions) unter **MCP-Server → Externe Tools** ein. Rufe das Tool manuell auf oder wähle **Für nächste Anfrage anbieten**. Prüfe jeden Aufruf und sein Ergebnis einzeln. Anhand der freigegebenen Ergebnisse kann das Modell weitere Aufrufe vorschlagen.
- Wähle für geeignete gespeicherte Antworten Ziel, Material/Ausschnitt, Aufgabe, Antwort und Rückmeldung. Vorschau, Kopieren, Markdown-/JSON-Export und unterstützte Systemfreigabe sind möglich. Erhaltenes Feedback einfügen/importieren, prüfen und separat speichern; ursprüngliche Antworten und Bewertungen bleiben unverändert.
- Verbinde einen **Streamable HTTP + OAuth**-Client mit `https://lingfern.com/mcp` und gib eine Momentaufnahme ausdrücklich für diese Verbindung frei. Die Freigabe endet nach **24 Stunden** oder früher, wenn die Verbindung abläuft. In den Einstellungen kannst du Freigaben und Clients verwalten und Berechtigungen widerrufen. Autorisierte Clients können die für sie freigegebenen Momentaufnahmen durchsuchen und lesen. Für die Suche in öffentlichen Materialzusammenfassungen benötigen sie eine eigene Berechtigung. Mit der Leseberechtigung für freigegebene Inhalte kann der Client auch die Aufgaben empfangen und beantworten, die du ihm sendest. [Einrichtung und Werkzeuge (Englisch)](mcp-clients.md).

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

Für den von Lingfern entwickelten Code gilt [Apache-2.0](../LICENSE). Die eigene Dokumentation und andere von Lingfern verfasste Inhalte außerhalb des Codes stehen unter [CC BY 4.0](../LICENSES/CC-BY-4.0.txt). Behalte die erforderlichen Quellenangaben und den Projektlink bei. Für Inhalte Dritter gelten deren eigene Bedingungen und für das Logo die gesonderte [Markenrichtlinie](../BRAND.md).

- [Lizenzen](../LICENSING.md)
- [Inhalts- und Laufzeitnachweise](../public/THIRD_PARTY_NOTICES.md)
- [Lizenzhinweise zu Entwicklungsabhängigkeiten](../Dependency_Notices.md)

[Nach oben](#readme-top)
