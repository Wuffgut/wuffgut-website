# Wuffgut-Website – Entwicklung

Stand: 27.12.2026 (nach der zweiten Optimierungsrunde). Diese Unterlagen liegen bewusst außerhalb des öffentlichen Bereichs: Ordner, die mit `_` beginnen, veröffentlicht GitHub Pages nicht (zusätzlich abgesichert in `_config.yml`).

## Kurz: so arbeitest du an der Seite

1. Inhalte ändern in `_quellen/` (nie direkt in den fertigen `.html`-Dateien im Hauptordner, die überschreibt der Build).
2. Bauen: `node _werkzeuge/build.mjs`
3. Prüfen: `node _werkzeuge/pruefen.mjs` (Bilder, Build, statische Prüfung, Regressionstests, Browser, Live-Abfrage). Nur die Regressionstests: `node _werkzeuge/regressionstests.mjs` (ohne Browser: `--ohne-browser`). Mit Vergleich zum alten Stand: `--schritte build,statisch,regression,browser --vorher <Ordner mit altem Stand>`. Barrierefreiheit im Browser zusätzlich: `--schritte barrierefrei`. Lighthouse (optional, braucht Internet für `npx`): `node _werkzeuge/lighthouse.mjs`.
4. Ansehen: lokaler Server über die Prüfwerkzeuge oder einfach `index.html` im Browser öffnen (Links zur Startseite heißen `./`, im Dateimodus zeigt das den Ordner; über einen Server klappt alles).
5. Erst nach ausdrücklichem Ja von Malte committen und pushen. Gepusht wird der Hauptordner mit den fertigen Seiten **und** `_quellen/` (Quellen müssen im Repository bleiben, sie werden nur nicht veröffentlicht).

Voraussetzung: Node.js ab Version 18 (getestet mit 24). Für Bildvarianten und Browser-Tests ein installiertes Edge oder Chrome. Keine npm-Pakete, kein Framework.

## Projektstruktur

```
/                          fertige Seiten (vom Build erzeugt, nicht von Hand ändern)
  *.html                   28 Seiten (Inhalt, Produkte, Sets, Finder, 404.html) und 9 Weiterleitungsseiten alter Adressen
  assets/wuffgut.min.css   gebündeltes, verkleinertes CSS (aus _quellen/css)
  assets/finder.min.js     Kauartikel-Finder (aus _quellen/js/finder-logik.js + finder.js)
  assets/seite.min.js      Kopfhöhe für Sprungmarken, Newsletter-Meldungen
  bilder/                  Originalbilder (unverändert)
  bilder/web/              erzeugte WebP-Varianten und kleines Logo (node _werkzeuge/bilder.mjs)
  fonts/                   selbst gehostete Schriften (Cormorant Garamond, DM Sans)
  sitemap.xml, robots.txt  vom Build erzeugt
  CNAME, favicon.ico       unverändert
  _config.yml              GitHub Pages: was nicht veröffentlicht wird
_quellen/
  daten/site.json          Menü, Fuß, Kontaktdaten, Newsletter-Schalter, Domain, Hinweisband
  daten/kategorien.json    Kategorien mit Symbol und Texten für Produktseiten
  daten/produkte.json      EINZIGE Produktdatenquelle (siehe PRODUKTDATEN.md)
  daten/weiterleitungen.json  alte Adressen -> neue Adressen
  seiten/*.html            Inhalt von <main> je Seite, oben Kopfdaten als JSON
  css/                     variables, fonts, base, layout, components, shop, finder, hilfsklassen
  js/                      finder-logik.js (ohne DOM, auch in Tests), finder.js, seite.js
_werkzeuge/
  build.mjs                Build
  pruefen.mjs              alle Prüfungen (ruft die folgenden auf)
  pruefen-statisch.mjs     Links, Überschriften, SEO, Sitemap, CSP, Produktdaten, alle Filterkombinationen, CSS
  regressionstests.mjs     Regressionstests: Build-Historie, alte Adressen, Finder-Alternativen, Kontakt, Platzhaltertexte, Finder → Produkt → Finder, Knopf-Kontraste (siehe RUNDE-2.md)
  lighthouse.mjs          optionale Lighthouse-Messung über npx (schreibt nur gemessene Werte)
  testdaten/alte-adressen.json  alle früheren HTML-Adressen für den Alt-neu-Vergleich
  build-historie.json      welche HTML-Dateien der Build erzeugt hat (mit Hash); nur diese darf er später löschen
  pruefen-browser.mjs      14 Bildschirmgrößen, Überlauf, Navigation, Sprungmarken, Kontraste, Finder-Klicks, Vorher-nachher
  pruefen-barrierefrei.mjs Tastatur, Zoom, Textabstände im Browser
  browser.mjs              lokaler Server + Edge/Chrome-Steuerung (DevTools-Protokoll)
  bilder.mjs               WebP-Varianten über den Browser-Encoder
  migrieren.mjs            einmaliger Umzug vom 26.12.2026 (nicht erneut ausführen)
  letzter-build.json       Liste der zuletzt erzeugten Seiten (für die Prüfwerkzeuge)
_entwicklung/              diese Unterlagen
_archiv/                   alte Seiten, altes CSS, alte Entwurfsdaten (nicht veröffentlicht)
```

## Seiten und Bausteine

Eine Quellseite in `_quellen/seiten/` sieht so aus:

```html
<!--seite
{ "titel": "Kauspaß · Wuffgut", "beschreibung": "…", "index": true, "nav": "kauspass",
  "brotkrumen": [ { "name": "Start", "url": "./" }, { "name": "Kauspaß" } ] }
-->
<section class="buehne">… <!-- @brotkrumen {"inBuehne":true} --> …</section>
```

Kopfdaten: `titel`, `beschreibung` (Pflicht), `index` (false = noindex, nicht in der Sitemap), `nav` (id des aktiven Menüpunkts), `brotkrumen`, `band` (false = ohne Hinweisband), `skripte` (z. B. `["finder"]`), `korbAktiv`.

Kopf, Menü, Logo, Warenkorb-Anzeige, Fuß, Meta-Angaben (canonical, Open Graph, CSP), strukturierte Daten und Sitemap baut der Build für alle Seiten gleich. Eine Änderung in `site.json` oder `build.mjs` wirkt überall.

Bausteine im Inhalt (`<!-- @name {json} -->`):

| Baustein | Wirkung |
|---|---|
| `@brotkrumen` | Brotkrumen aus den Kopfdaten (`{"inBuehne":true}` in der Bühne) |
| `@produktkarte {"url":"kauspass-1.html"}` | Produktkarte aus produkte.json (auch `{"id":"…"}`) |
| `@kategorien` | Kategorie-Kacheln aus kategorien.json |
| `@sets` | Set-Karten aus produkte.json (typ set) |
| `@newsletter` | Newsletter-Formular (gesperrt, Schalter in site.json und newsletter-konfiguration.json, siehe NEWSLETTER-ANBINDUNG.md) |
| `@kontakt-kurz` / `@kontakt-karten` | Kontaktmodul der Startseite / der Kontaktseite (Daten aus site.json) |
| `@finder-filter` / `@finder-liste` | Filter und Trefferliste des Kauartikel-Finders |

Produkt-, Set- und Kauartikel-Detailseiten entstehen automatisch aus produkte.json (`produktSeite()` in build.mjs). Bilder: ein normales `<img src="bilder/x.jpg" width height alt sizes>` im Inhalt bekommt beim Build automatisch `<picture>` mit WebP-Varianten, sobald es sie in `bilder/web/` gibt.

## CSS-Regeln

- Farben, Abstände, Schriftgrößen nur über Variablen aus `variables.css`.
- Einheitliche Breakpoints: bis 420 · bis 600 · ab 720 · ab 960 · ab 1240 px.
- Kein `style="…"` im HTML (die CSP verbietet es auch). Für einmalige Abstände gibt es `hilfsklassen.css`.
- `!important` nur für `[hidden]` und für reduzierte Bewegung.
- Schriften: Cormorant Garamond 500/600/500 kursiv für Logo und Überschriften, DM Sans 400/600 für alles andere. Keine 700.
- Gold `#A68B5B` nur für Flächen und Linien; als Schrift auf hellem Grund `#7A6238`. Goldene Knöpfe (`.knopf.gold`, Knopf im Zitatband) haben `#7A6238` als Fläche mit weißer Schrift (5,8:1), Hover `#5F4B2A` (8,3:1).
- Der Build löscht nie Dateien, die er nicht selbst erzeugt hat: Aufräumen nur nach `build-historie.json` und nur, wenn die Datei unverändert ist. Handgeschriebene `.html`-Dateien im Hauptordner bleiben also stehen (werden aber auch nicht von Hand-Änderungen verschont, wenn eine Quelle mit demselben Namen entsteht).

## Für Entwicklerinnen, Entwickler und KI-Assistenten

- Lies zuerst diese Datei, dann `PRODUKTDATEN.md`, `OFFENE-AUFGABEN.md` und `RUNDE-2.md` (was zuletzt geändert wurde).
- Nichts erfinden: keine Produktdaten, Preise, Bewertungen, Kundenstimmen, Rechtstexte, Kontaktdaten. Unbekanntes bleibt `null` bzw. Platzhalter (heute offen: WhatsApp-Nummer).
- Design, Farben, Schriften und Texte erhalten. Keine Neugestaltung ohne Auftrag.
- Keine externen Dienste, keine CDN-Einbindungen, keine Tracking-Skripte (die CSP würde sie ohnehin blockieren).
- Nach jeder Änderung: bauen, `pruefen.mjs` laufen lassen, Ergebnis lesen.
- Nie pushen oder veröffentlichen ohne ausdrückliche Freigabe von Malte.
- Rechtsseiten (Impressum, Datenschutz, AGB, Widerruf, Versand) nicht inhaltlich ändern; Texte kommen von Fachleuten bzw. einem Rechtstexte-Dienst.
