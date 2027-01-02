---
title: "Profilsicherung, GitHub-Synchronisierung und Gerätewechsel"
description: "Exportiere dein Profil als ZIP-Datei und prüfe den Umfang der Synchronisierung. Plane die Übernahme unbenannter Bäume, älterer Dokumentversionen und Offline-Daten."
---

1. Öffne auf dem alten Gerät [Einstellungen](https://lingfern.com/settings) → **Backup**. Prüfe das Profil und wähle **Backup herunterladen**. Um andere Antworten offline wiederherzustellen, wähle **Andere Antworten und Hinweise pro Frage sichern (kein Import in älteren App-Versionen)**. Gib der unverschlüsselten ZIP-Datei einen erkennbaren Namen und bewahre sie geschützt auf.
2. Exportiere unbenannte und wichtige Bäume als JSON und große Word-Dateien als DOCX. Nutze für Schlüssel **Verschlüsselte Schlüsselsicherung**. Installiere Materialpakete und Audio auf dem neuen Gerät erneut.
3. Importiere die ZIP-Datei im Sicherungsbereich des neuen Geräts. Prüfe Profilname und Anzahl der Einträge. Die Vorschau zählt jede verfügbare Antwort, jedes genutzte Lernmaterial und jedes Lesezeichen nur einmal, auch wenn die ZIP-Datei eine lokale und eine synchronisierte Kopie enthält. Stelle die Daten in einem eigenen Profil wieder her und prüfe Verlauf, Lesezeichen, Dokumente und frühere Stände.
4. Wähle in den Einstellungen **GitHub verbinden**. Wenn du nach einem Profil gefragt wirst, wähle **Aktuelles Profil für dieses Konto kopieren**, um eine Kopie der aktuellen oder wiederhergestellten Daten zu synchronisieren. **Zum Kontoprofil wechseln** öffnet das Kontoprofil, ohne die lokalen Daten damit zusammenzuführen.
5. Ist bereits ein Repository verknüpft, prüfe den Namen und den Synchronisierungsstatus. Erstelle für die erste Verknüpfung ein eigenes **privates** Repository mit einer README-Datei. Gewähre der GitHub App nur darauf Zugriff. Wähle in den Einstellungen **Autorisierte Repositorys suchen**, das gewünschte Repository und dann **Repository prüfen**. Prüfe die Angaben vor dem Klick auf **Verknüpfung bestätigen**. Die automatische Synchronisierung kann direkt nach der Profilwahl oder der Bestätigung beginnen.
6. Gehört das Repository zu einem anderen Profil, wechsle zu diesem Profil oder wähle ein anderes Repository. Wenn du online bist und die automatische Synchronisierung aktiviert ist, wähle **Jetzt synchronisieren** und prüfe die Zeit unter **Letzte erfolgreiche Synchronisierung**.

![Schaltflächen zum Herunterladen und Wiederherstellen einer Sicherung unter dem aktuellen Profil](/docs-media/de/backup-sync.webp)

## Übertragene Daten überprüfen {#check}

Vergleiche auf beiden Geräten je eine abgegebene Antwort, ein Lesezeichen und ein Dokument. Das Profil-ZIP enthält weder Assistentenchats noch unbenannte Baumentwürfe. Die automatische Synchronisierung umfasst nur einen Teil des Schreibverlaufs.

Eine bestimmte Fassung findest du über [den Versionsverlauf des Dokuments](doc:restore) auf dem bisherigen Gerät.

Schließe die Synchronisierung auf dem ersten Gerät ab, bevor du wechselst. Änderungen an verschiedenen Lücken, Tabellenzellen, Zuordnungen oder Teilen einer schriftlichen Antwort lassen sich einzeln zusammenführen. Bei Sortieraufgaben wird die gesamte Reihenfolge synchronisiert.

Wenn zwei Geräte dasselbe Feld ändern, zeigt eine unterstrichene Nummer in der **Antwortübersicht** an, dass eine weitere Antwort vorliegt. Öffne vor der Abgabe bei dieser Aufgabe **Weitere synchronisierte Antworten** und wähle **Diese Antwort verwenden**, um nur dieses Feld zu ersetzen.

- Das Kästchen in Schritt 1 ist standardmäßig leer. Die normale ZIP-Datei enthält den aktuellen Entwurf und bei ausreichendem Platz auch die pro Frage geöffneten Hinweise und die Einstellung zur Browsersprache. Synchronisiere nach dem Wiederherstellen erneut, um andere Antworten abzurufen. Bei unvollständigen Daten oder einer veralteten App können Alternativen fehlen.
- Setzt du das Häkchen, speichert die ZIP-Datei bei offenen Übungen auch die sichtbaren Alternativen und die pro Frage geöffneten Hinweise. Beides bleibt beim erneuten Packen erhalten. Nach dem Wiederherstellen kannst du offline ohne erneute Synchronisierung eine andere Antwort wählen. Die Option ändert nichts daran, welche Daten hochgeladen werden.

Beim erneuten Packen einer normalen ZIP-Datei können Verweise auf frühere synchronisierte Fassungen der Entwürfe verloren gehen. Setzt du in Schritt 1 das Häkchen, bleiben diese Verweise in der erweiterten ZIP-Datei auch beim erneuten Packen erhalten. Bewahre das Original auf, wenn du später eine normale ZIP-Datei exportierst. Lässt sich ein wiederhergestellter Entwurf nicht sicher zusammenführen, bleibt er auf diesem Gerät. Die synchronisierte Fassung bleibt unverändert. Vergleiche beide vor der Abgabe.

Wenn du dieselbe Übung auf zwei Geräten abgibst, lässt Lingfern Fragen mit widersprüchlichen Antworten in der Statistik aus. Fehlt eine der ursprünglichen Antworten, bleiben manche Konflikte unerkannt.

Ist dieselbe Frage als beantwortet und als übersprungen markiert, zählt sie bei einem gültigen Vermerk zum Überspringen bis zur Klärung des Konflikts nicht für die Statistik. In der normalen ZIP-Datei steht der optionale Vermerk im Kommentar zum Eintrag `syncEvents.json` und kann beim erneuten Packen verloren gehen. Die erweiterte ZIP-Datei speichert vorhandene Vermerke in `recovery.json`. Dort bleiben sie beim erneuten Packen erhalten.

Wenn du eine Übung wegen gelöschter Einträge nicht mehr abgeben kannst, wähle im [Verlauf](doc:resume) den Titel der Übung aus und lade die verbliebenen Antworten herunter.

Löschst du eine Übung oder einen Test auf einem anderen Gerät oder wählst du dort **Neu starten**, entfernt die Synchronisierung den bisherigen Eintrag auch hier. Nur im noch offenen Tab bleiben die dort bearbeiteten, nicht abgegebenen Antworten vorübergehend verfügbar. Wähle vor dem Verlassen **Aktuelle Antwort herunterladen**. Der Eintrag wird dadurch weder wiederhergestellt noch erneut synchronisiert. Bei gerätegebundenen Tests entfällt diese Option.

Nach Abschluss eines gerätegebundenen Tests können die Ergebnisübersicht, die Fragen und die abgegebenen Antworten synchronisiert werden. Der vollständige Test und die installierten Audiodateien bleiben auf dem ursprünglichen Gerät.

> [!TIP]
> Die Profil-ZIP-Datei enthält Entwürfe und Bilder für den Begleiter des Tages. Die Synchronisierung kann sie auch in das private Repository hochladen. Das private Repository kann vollständige Übungstexte, Fragen, Musterlösungen, deine Entwürfe und abgegebenen Antworten, unterstützte Dokumente und gespeicherte Chats enthalten. Große importierte Lektionen werden unter Umständen nicht vollständig übertragen. Behalte die alten Daten und die Sicherung bis zum Abschluss der Prüfung.
