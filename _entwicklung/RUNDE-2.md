# Zweite Optimierungsrunde (27.12.2026) – Änderungen und Messwerte

Ausgangspunkt: Zweig `optimierung-2026-12-26` (Tag `sicherung-vor-runde-2`), neuer Zweig `optimierung-runde-2`. Alles lokal, nichts veröffentlicht, kein Push (Push technisch gesperrt, `pushurl KEIN_PUSH_OHNE_FREIGABE`).

## Was geändert wurde

| Nr. | Thema | Änderung | Wo |
|---|---|---|---|
| 1 | Build löschte fremde Dateien | Der Build führt `_werkzeuge/build-historie.json` (erzeugte HTML-Dateien mit SHA-256). Entfernt wird nur, was in der Historie steht, nicht mehr erzeugt wird **und** unverändert ist. Von Hand geänderte Dateien bleiben („BEHALTEN“), unbekannte Dateien werden nie angefasst, ohne Historie wird nichts gelöscht. | `build.mjs` |
| 2 | Weiterleitungen | Neu: `kauspass-2` → `kauspass`, `pflege-2` → `pflege`, `spielzeug-1`, `spielzeug-2`, `spielzeug-zubehoer`, `zubehoer-2` → `zubehoer`, `training-2` → `training`, `trockenfutter-2` → `trockenfutter` (jeweils `.html`). Titel und Beschreibung der Weiterleitungsseiten nennen die alte Adresse, damit sie sich nicht doppeln. Server-Vorlagen (`_headers`, `.htaccess`, nginx) angeglichen. | `weiterleitungen.json`, `build.mjs`, `vorlagen/` |
| 3 | Filter beim Zurückkehren | Finder-Karten verlinken mit den aktiven Filtern; `seite.js` gibt bekannte Filterwerte an alle Links zum Finder auf der Produktseite weiter. Browser-Zurück stellt den Zustand über die Adresse wieder her. | `finder.js`, `seite.js` |
| 4 | Goldene Knöpfe | `.knopf.gold` und der Knopf im Zitatband: Fläche `#7A6238`, weiße Schrift 5,78:1; Hover `#5F4B2A` (8,31:1). Der Knopf im Zitatband hat einen hellgoldenen Innenring, damit er sich vom grünen Grund abhebt. | `components.css`, `variables.css` |
| 5 | Kontaktseite | Platzhalter-Box „Sobald Nummer, Adresse und Profil feststehen …“ entfernt, ersetzt durch einen Satz: WhatsApp folgt, Anbieterangaben im Impressum. E-Mail (`info@wuffgut.de`) und Instagram (`https://www.instagram.com/wuffgut/`) bleiben. WhatsApp bleibt gesperrt (`kontakt.whatsapp` ist `null`). Hinweisband: „Produkte und Preise sind Platzhalter“ (ohne „Kontaktdaten“). | `kontakt.html`, `site.json` |
| 6 | Alternativen bei null Treffern | `alternativen()` prüft erst einzelne, dann mehrere Lockerungen; die Hundegröße bleibt, solange es ohne ihre Lockerung Treffer gibt (so wird nichts Ungeeignetes vorgeschlagen). Nur wenn es für die Größe nichts gibt, kommen Vorschläge mit freigegebener Größe, im Text so benannt. Alle Filter zu lösen ist der letzte Ausweg. | `finder-logik.js`, `finder.js` |
| 7 | Dokumentation | README, PRODUKTDATEN, SHOP-VORBEREITUNG, SICHERHEIT, ENTSCHEIDUNGEN, OFFENE-AUFGABEN und Server-Vorlagen gegen den Code abgeglichen; Erledigtes markiert (mit Datum), Widersprüche korrigiert (siehe unten). | `_entwicklung/` |
| 8 | Tests | `_werkzeuge/regressionstests.mjs` (neu, in `pruefen.mjs` als Schritt `regression`). | siehe unten |
| 10 | Lighthouse | `_werkzeuge/lighthouse.mjs` (neu, optional). | siehe unten |

### Korrigierte Widersprüche in der Dokumentation
- README: „24 Seiten, 3 Weiterleitungen“ → tatsächlich 28 Seiten und 9 Weiterleitungsseiten; Werkzeugliste um Regressionstests, Lighthouse, Build-Historie, Testdaten und die Barrierefreiheitsprüfung ergänzt; Gold-Regel um die Knöpfe ergänzt; Aufräumregel des Builds beschrieben.
- ENTSCHEIDUNGEN: E-Mail, Instagram, Gold-Kontrast und alte Spielzeug-Seiten als erledigt gekennzeichnet; WhatsApp bleibt offen; Behauptung „`spielzeug-2.html` gab es nicht“ ersetzt (die Adresse leitet jetzt um); Zweigname aktualisiert.
- Server-Vorlagen: leiteten `spielzeug-1` auf `zubehoer-1`, die Seite selbst leitet auf `zubehoer.html`; jetzt gleiche Liste wie `weiterleitungen.json` (wird getestet).
- SICHERHEIT: Behauptung, `entwurf-stufe2/UEBERGABE.md` sei „vorher öffentlich erreichbar“ gewesen, ist nicht belegt (Live-Abfrage 27.12.2026: 404); Text korrigiert. Weiterleitungsangabe aktualisiert, HTTPS-Umleitung mit Messdatum.
- PRODUKTDATEN: Finder-Beschreibung (Alternativen, Filter auf Produktseiten) an den Code angepasst.
- SHOP-VORBEREITUNG: Kontaktpunkt (nur WhatsApp offen), Lighthouse-Werkzeug, Filter.
- Im Code selbst: der statische Kontrasttest prüfte noch das alte Gold `#A68B5B` und meldete einen Hinweis; er prüft jetzt `#7A6238` und die Hover-Farbe.

## Tests (alle am 27.12.2026 gelaufen)

Gesamtlauf `node _werkzeuge/pruefen.mjs --schritte bilder,build,statisch,regression,browser,barrierefrei,live --vorher <alter Stand>`:

| Prüfung | Ergebnis |
|---|---|
| Build | 37 Seiten (28 Seiten + 9 Weiterleitungen), 11 in der Sitemap |
| Statische Prüfung | 13 bestanden, 0 Fehler, 2 Hinweise (`!important` nur für `[hidden]`/reduzierte Bewegung; Klasse `svg` ohne Fundstelle) |
| Regressionstests | 53 bestanden, 0 Fehler |
| Browser (Chrome 159, 14 Bildschirmgrößen, 28 Seiten) | kein Überlauf, Navigation immer erreichbar, alle Bilder geladen, 96 Sprungmarken nicht verdeckt, Finder 64/64 Kombinationen richtig, keine JS-/404-/CSP-Probleme, Kontraste ohne Fund, keine zu kleinen Tippflächen |
| Weiterleitungen im Browser | alle 9 landen auf der erwarteten Seite |
| Barrierefreiheit im Browser | 36 Tastaturdurchläufe, 42 Zoomprüfungen, 12 Textabstandsprüfungen, alle ohne Probleme |
| Live-Abfrage wuffgut.de (nur lesend) | Startseite 200, interne Ordner und `.md`-Dateien 404, `http://` leitet mit 301 auf `https://` |

Die Regressionstests (`regressionstests.mjs`) decken ab:
1. Build-Historie: manuelle HTML-Dateien bleiben (auch nach aufräumendem Build), unveränderte erzeugte Dateien werden entfernt, handgeänderte erzeugte bleiben, ohne Historie keine Löschung.
2. Alt/Neu-Vergleich: alle 30 früheren HTML-Adressen (Liste in `testdaten/alte-adressen.json`) führen auf Seite oder Weiterleitung mit existierendem Ziel; Ziele entsprechen der Vorgabe; Server-Vorlagen stimmen mit `weiterleitungen.json` überein.
3. Finder-Alternativen: einzelne vor mehreren Lockerungen, Größe bleibt, passende Treffer, alle 140 leeren Kombinationen (echte Artikel und Testdaten).
4. Parameterliste von `seite.js` entspricht `finder-logik.js`.
5. Kontaktseite (kein alter Hinweis, mailto, Instagram, WhatsApp gesperrt).
6. Veraltete Platzhaltertexte in allen 37 Seiten und den Quellen.
7. Browser: Finder → Produkt → Finder für alle 22 Kombinationen mit Treffern, je über den Knopf, über die Brotkrumen und über Browser-Zurück; Wiederherstellung aller drei Filter, Trefferliste, Zähler und Adresse; unbekannte Parameter werden verworfen.
7b. Browser: alle 42 leeren Kombinationen zeigen Vorschläge, jeder Klick liefert die angekündigten Treffer (10 Fälle mit mehreren Lockerungen).
8. Kontrast aller Knöpfe (74 gemessen, 73 mit Hover) mindestens 4,5:1; zusätzlich eingesetzte Varianten `knopf gold`, `knopf gold leise` und Knopf im Zitatband; gesperrte Knöpfe verändern sich beim Hover nicht.
10. Alle 28 Seiten in 320, 390, 768 und 1440 px: Navigation vollständig sichtbar, „Warenkorb (0)“ sichtbar, kein waagerechter Überlauf.
11. Keine JS-Fehler oder 404 während der Tests.

## Lighthouse (gemessen, Lighthouse 13.9.1, Chrome 159, lokaler Testserver)

Gemessen mit `node _werkzeuge/lighthouse.mjs` gegen den lokalen Server, nicht gegen die Live-Seite. Hosting-Header, Komprimierung und CDN fehlen darum; die Werte können live abweichen. Je Seite eine Messung (keine Mittelwerte), daher sind Schwankungen von einigen Punkten möglich.

| Seite | Modus | Leistung | Barrierefreiheit | Best Practices | SEO |
|---|---|---|---|---|---|
| index | Smartphone | 99 | 100 | 96 | 100 |
| index | Desktop | 100 | 100 | 100 | 100 |
| kauspass | Smartphone / Desktop | 100 / 100 | 100 / 100 | 100 / 100 | 100 / 100 |
| kauartikel-finder | Smartphone / Desktop | 99 / 100 | 100 / 100 | 100 / 100 | 100 / 100 |
| kauartikel-beispiel-a | Smartphone / Desktop | 99 / 100 | 100 / 100 | 100 / 100 | 66 / 66 |
| kontakt | Smartphone / Desktop | 100 / 100 | 100 / 100 | 100 / 100 | 100 / 100 |
| warenkorb | Smartphone / Desktop | 100 / 100 | 100 / 100 | 100 / 100 | 66 / 66 |

Erklärung SEO 66: Beide Seiten sind bewusst `noindex` (Platzhalter bzw. Warenkorb); die Lighthouse-Prüfung „Seite ist crawlbar“ schlägt deshalb absichtlich an. Beim Shopstart ändert sich das für Produktseiten mit `status: aktiv`. Startseite Smartphone, Best Practices 96: Lighthouse nennt „Bildgröße passend zur Anzeige“ (`image-size-responsive`); nicht weiter untersucht. Kennzahlen Smartphone (simulierte Drosselung): erste Darstellung 0,9 s, größter Inhalt 0,9 bis 1,4 s, Blockierzeit 40 bis 120 ms, Layoutverschiebung 0. Rohdaten: `pruefung-lighthouse.json`.

## Nicht durchgeführt oder nicht belegbar
- **Echte Geräte** (iPhone/Android, Safari, Firefox): nicht geprüft. Alle Browserprüfungen laufen in Chrome 159 mit simulierten Bildschirmgrößen; Edge wurde nicht separat gemessen.
- **Lighthouse gegen die Live-Seite**: nicht möglich, weil nichts veröffentlicht wurde; lokale Messung, eine Messung pro Seite und Modus.
- **Browser-Zurück mit Seitencache (bfcache)**: Lighthouse meldet „bf-cache: 2 Fehlergründe“; der Filterzustand wird dennoch über die Adresse wiederhergestellt (Test bestanden). Die Fehlergründe wurden nicht weiter untersucht.
- **HTTP-Header (HSTS, nosniff, frame-ancestors)**: auf GitHub Pages technisch nicht setzbar, siehe `SICHERHEIT.md`.
- **Rechtstexte, Preise, Produktdaten**: unverändert Platzhalter, nichts erfunden.
- **WhatsApp**: bleibt gesperrt, bis die bestätigte Nummer vorliegt.
- **Veröffentlichung/Push**: nicht erfolgt, nicht ohne ausdrückliche Freigabe.
