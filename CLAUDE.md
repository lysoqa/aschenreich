# Aschenreich – Hinweise für Claude

Isometrisches Action-RPG (eigene Welt, eigene Namen): Dungeon-Tiefen, Beute mit Seltenheiten, Passivbaum.
Der Nutzer vibecodet, spricht Deutsch, ist kein Profi. Kurz und verständlich erklären, Antworten auf Deutsch.

## Technik
- Reines JavaScript + Canvas, kein Build. `index.html` lädt `js/*.js` als klassische Scripts (Reihenfolge beachten).
- Start: `index.html` im Browser öffnen. 3 Spielstände im localStorage (`aschenreich-slot-1` bis `-3`).
- Isometrie: Welt in Kacheln (x/y), `isoX/isoY` in `core.js`. Zeichnen sortiert nach `x + y`.

| Datei | Inhalt |
|---|---|
| `js/core.js` | Canvas, Isometrie, Kamera, Eingabe, Text, Einstellungen (`Settings`: Maus/WASD, Lautstärken), Töne (`Sfx`) |
| `js/music.js` | Musik im Code erzeugt (`TRACKS`, `THEME_MUSIC`). Vorschau: `tools/musik-vorschau.html` |
| `js/level.js` | Kartenerzeugung, Boden, Wände, Fackeln, Licht/Finsternis |
| `js/items.js` | Grundtypen, Affixe, Einzigartige, Tooltip-Texte, Symbole |
| `js/passives.js` | Passivbaum (Knoten und Werte) |
| `js/classes.js` | 4 Klassen (`CLASSES`: Werte, Startausrüstung, Leiste), Druiden-Gestalten (`FORMS`), Aussehen aller Figuren |
| `js/skills.js` | Alle Fertigkeiten (`SKILLS`, Werte und Wirkung), Runen-Pool, Fertigkeits-Symbole |
| `js/entities.js` | Gegner (`ENEMY_TYPES`, `MON_MODS`, `RUNE_CHANCE`), Heldenwerte (`recalc`), Steuerung, Kampf, Geschosse, Bodenzonen, Zeichnen |
| `js/ui.js` | HUD, Inventar, Charakterwerte, Minikarte, Hilfe, Menüs |
| `js/main.js` | Spielschleife, Tiefen, Gegnergruppen (`spawnPack`), Erfahrung (`xpNeed`), Speichern |

## Testen
Electron aus `..\Soulgrind\node_modules\electron\dist\electron.exe <testskript.js>`, `index.html` laden, per `executeJavaScript` Szenarien bauen (`game.newGame()`, `game.god = true`), `capturePage()` für Screenshots. Prozess-Timeout setzen.

## Releases
Repo `lysoqa/aschenreich` (öffentlich). Der Soqa Launcher (`../Soulgrind`, Repo `lysoqa/spielhalle`) holt das Spiel aus dem neuesten Release.
1. `GAME_VERSION` in `js/main.js` erhöhen, committen, pushen.
2. Zip mit `C:\Windows\System32\tar.exe -a -cf Aschenreich-<version>.zip index.html js` (nicht `Compress-Archive`, wegen `\` als Pfadtrenner).
3. `gh release create v<version> Aschenreich-<version>.zip --title "Aschenreich <version>" --notes-file <datei.md>`. Patch Notes auf Deutsch, für Spieler.
