# Susi schwimmt

Web-App (Android, installierbar, offline nutzbar) für das Ziel 2000 m unter 40 Minuten bei der Hölle von Q am 05.09.2027.
Kein Server, keine Abhängigkeiten, kein Build. Trainingsdaten liegen im Browser des Handys und, sobald verbunden, als Sicherung im eigenen intervals.icu-Konto.

- `plan.js` Trainingslogik (Stufen, Tests, Empfehlung, Einheiten), ohne Oberfläche
- `sync.js` Garmin über intervals.icu (nur lesen; Susis vívoactive 3 zeigt keine Schwimmtrainings an, zeichnet sie aber auf)
- `sicherung.js` automatische Sicherung als Kalendernotizen am 01.01.2026 in intervals.icu
- `app.js`, `style.css`, `bilder.js` Oberfläche und Symbole, `wissen.js` Hintergrund mit Quellen, `sw.js` offline

## Starten und testen

    python3 -m http.server 8000     # http://localhost:8000
    node --test

## Veröffentlichen

GitHub Pages liefert den Branch `main` direkt aus. Jeder Push ist nach kurzer Zeit online.
Auf dem Handy in Chrome öffnen → Menü → App installieren.

## Garmin

Susi braucht ein eigenes intervals.icu-Konto mit verbundenem Garmin. Den API-Key trägt sie in der App unter „Mehr“ ein.

## Annahmen in der Logik

- Startwert Dauertempo 2:12/100 m (Herleitung aus 44:35 im Jahr 2026 in `plan.js`), bis das erste Schwimmen oder ein Test vorliegt
- Prognose = CSS × 20 bis CSS × 20 + 4 % (grobe Faustregel, nicht wissenschaftlich validiert)
- Bis 400 m am Stück zwei Strecken-Einheiten auf eine Tempo-Einheit, danach im Wechsel
- Nächste Stufe nach zwei gut bewerteten Einheiten, eine Stufe zurück nach zwei sehr harten oder ab 28 Tagen Pause
- Renndatum und Zielzeit stehen oben in `plan.js` (`RENNEN`)
