# Edit Tools für Premiere Pro

CEP-Panel für Premiere Pro 22+ (macOS).

- **Footage Sync:** importiert neue Dateien aus `02_Footage`, `03_Audio` und `04_Graphics` neben dem Projekt in passende Bins. Proxies aus `Proxy`-, `Proxies`- oder `SUB`-Ordnern werden nicht importiert, sondern ans Original gehängt.
- **Erste Sequenz:** legt bei einem neuen Projekt eine 1920×1080-Sequenz mit der Framerate des Footage an.
- **Interview Enhance:** verbessert Interviews aus `03_Audio/…Interview(s)` lokal mit DeepFilterNet: Rauschen raus, voller, P-Laute gedämpft, −8 LUFS.
- **Warp Stabilizer per Shortcut:** setzt Warp auf die markierten Clips. Clips mit Speed werden vorher automatisch genestet.

## Installation

Das Repo ist privat. Du brauchst die GitHub-CLI und einen GitHub-Account mit Zugriff auf das Repo:

```bash
brew install gh
gh auth login
```

Dann installieren:

```bash
gh api repos/fivesflip/premieretools.ff/contents/install.sh -H 'Accept: application/vnd.github.raw' | bash
```

Mit Interview Enhance (installiert ffmpeg über Homebrew und eine Python-3.11-Umgebung, ca. 1–2 GB):

```bash
gh api repos/fivesflip/premieretools.ff/contents/install.sh -H 'Accept: application/vnd.github.raw' | bash -s -- --enhance
```

Danach:

1. Premiere Pro neu starten.
2. **Fenster › Erweiterungen › Edit Tools** öffnen.
3. **Tastaturbefehle:** „Edit Tools: Warp Stabilizer“ suchen und auf **Cmd+4** legen.

Der Installer setzt `PlayerDebugMode` für CSXS 11 und 12, weil die Erweiterung nicht signiert ist. Damit lädt Premiere auch andere unsignierte Erweiterungen.

## Updates

Das Panel prüft beim Öffnen und alle 6 Stunden über den `gh`-Login, ob auf GitHub eine neuere Version liegt (`ExtensionBundleVersion` in `CSXS/manifest.xml`). Ist eine da, erscheint oben rechts **Update vX.Y.Z**. Ein Klick installiert sie, Einstellungen bleiben erhalten. Neue Shortcuts erscheinen erst nach einem Premiere-Neustart.

Ein Git-Checkout wird nie überschrieben, dort mit `git pull` aktualisieren.

**Neue Version veröffentlichen:** `ExtensionBundleVersion` und die beiden `Extension … Version` in `CSXS/manifest.xml` hochzählen, committen, nach `main` pushen.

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
