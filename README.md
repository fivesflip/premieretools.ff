# Edit Tools für Premiere Pro

CEP-Panel für Premiere Pro 22+ (macOS).

- **Footage Sync:** importiert neue Dateien aus `02_Footage`, `03_Audio` und `04_Graphics` neben dem Projekt in passende Bins. Proxies aus `Proxy`-, `Proxies`- oder `SUB`-Ordnern werden nicht importiert, sondern ans Original gehängt. Abgespielt werden sie nur, wenn der Schalter **Proxys** an ist (Standard: aus).
- **Erste Sequenz:** legt bei einem neuen Projekt eine 1920×1080-Sequenz mit der Framerate des Footage an.
- **Interview Enhance:** verbessert Interviews aus `03_Audio/…Interview(s)` lokal mit DeepFilterNet: Rauschen raus, voller, P-Laute gedämpft, −8 LUFS.
- **Warp Stabilizer per Shortcut:** setzt Warp auf die markierten Clips. Clips mit Speed werden vorher automatisch genestet.

## Installation

Terminal öffnen und einfügen:

```bash
curl -fsSL https://raw.githubusercontent.com/fivesflip/premieretools.ff/main/install.sh | bash
```

Mit Interview Enhance (installiert ffmpeg über Homebrew und eine Python-3.11-Umgebung, ca. 1–2 GB):

```bash
curl -fsSL https://raw.githubusercontent.com/fivesflip/premieretools.ff/main/install.sh | bash -s -- --enhance
```

Danach:

1. Premiere Pro neu starten.
2. **Fenster › Erweiterungen › Edit Tools** öffnen.
3. **Tastaturbefehle:** „Edit Tools: Warp Stabilizer“ suchen und auf **Cmd+4** legen.

Der Installer setzt `PlayerDebugMode` für CSXS 11 und 12, weil die Erweiterung nicht signiert ist. Damit lädt Premiere auch andere unsignierte Erweiterungen.

## Updates

Updates installieren sich von selbst: beim Öffnen des Panels und dann alle 3 Stunden. Läuft gerade ein Sync, eine Sequenz-Anlage oder Interview Enhance, wartet das Update, bis das fertig ist. Einstellungen bleiben erhalten. Neue Shortcuts erscheinen erst nach einem Premiere-Neustart. Schlägt ein Update fehl, erscheint oben rechts ein Button zum erneuten Versuchen.

Ein Git-Checkout wird nie überschrieben, dort mit `git pull` aktualisieren.

## Veröffentlichen (Entwicklerrechner)

`tools/autopublish.js` beobachtet das Repo. 60 Sekunden nach der letzten Änderung prüft es die Syntax aller Dateien, zählt die Patch-Version in `CSXS/manifest.xml` hoch, committet und pusht. Fehlerhafter Code wird nicht gepusht, sondern landet als Mitteilung und in `~/Library/Logs/EditTools/autopublish.log`. Hast du die Version selbst geändert, wird sie übernommen statt hochgezählt.

```bash
tools/autopublish.sh install     # startet mit dem Mac
tools/autopublish.sh status
tools/autopublish.sh uninstall
```

## Entwicklung

Den Ordner direkt als Erweiterung nutzen:

```bash
git clone https://github.com/fivesflip/premieretools.ff.git ~/Library/Application\ Support/Adobe/CEP/extensions/com.fivesflip.edittools
```

Für Remote-Debugging eine lokale `.debug` anlegen (Panel auf Port 8099, Warp-Trigger auf 8098). Die Datei ist in `.gitignore`.

- `client/`: Panel (HTML + Node)
- `host/tools.jsx`: ExtendScript, nur ES3
- `tools/enhance.py`: Interview Enhance
- Log: `~/Library/Logs/EditTools/edittools.log`
