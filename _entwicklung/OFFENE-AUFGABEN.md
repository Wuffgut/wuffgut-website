# Offene Aufgaben (Stand 27.12.2026, nach der zweiten Optimierungsrunde)

Abgeglichen mit dem Quellcode am 27.12.2026. Was in `RUNDE-2.md` als erledigt steht, ist hier nicht mehr offen.

## Erledigt (Runde 1, 26.12.2026)
- Umzug, Build, statische Prüfung und der komplette Browserlauf sind gelaufen.
- Alt-Texte der Kategorie-Titelbilder Pflege und Zubehör beschreiben das Foto.
- Zu kleine Tippflächen (Fußzeilen-Links, Brotkrumen, Link im Vorteile-Satz) auf mindestens 24 px vergrößert.
- Impressum: Abstand der Kontaktzeile wie im Original (12 px).

## Erledigt (Runde 2, 27.12.2026)
- Build löscht nur noch, was er nachweislich selbst erzeugt hat (`_werkzeuge/build-historie.json`); Regressionstest vorhanden.
- Alle früheren Adressen führen auf eine Seite oder Weiterleitung (9 Weiterleitungen), Vergleichsliste `_werkzeuge/testdaten/alte-adressen.json`.
- Finder → Produkt → Finder stellt alle Filter wieder her (eigene Knöpfe, Brotkrumen und Browser-Zurück), getestet für alle Kombinationen mit Treffern.
- Goldene Knöpfe: dunkles Gold `#7A6238`, Hover `#5F4B2A`, Kontrast gemessen.
- Kontaktseite: Hinweis „Nummer, Adresse und Profil folgen“ entfernt; E-Mail und Instagram eingetragen; WhatsApp bleibt gesperrt.
- Finder: bei null Treffern Vorschläge mit mehreren Lockerungen, Hundegröße bleibt erhalten, wenn möglich.
- Dokumentation gegen den Code abgeglichen (README, PRODUKTDATEN, SHOP-VORBEREITUNG, SICHERHEIT, ENTSCHEIDUNGEN, Server-Vorlagen).
- Lighthouse gemessen (nur lokal, Werte siehe `RUNDE-2.md`).

## Sofort (technisch, ohne Malte möglich)
1. Prüflauf wiederholen, wenn sich etwas ändert (im Ordner `arbeitskopie`):
   - `node _werkzeuge/build.mjs`
   - `node _werkzeuge/pruefen.mjs --schritte build,statisch,regression` (Regressionstests brauchen Edge/Chrome, etwa 1 Minute)
   - `node _werkzeuge/pruefen.mjs --schritte browser,barrierefrei --vorher <Ordner mit altem Stand>` (etwa 3 bis 4 Minuten)
   - `node _werkzeuge/pruefen.mjs --schritte live` (nur lesend)
   - `node _werkzeuge/lighthouse.mjs` (optional, braucht Internet für `npx lighthouse`)
2. WebP-Bilder ansehen (Qualität 0,8), ggf. Qualität anheben.
3. CSS-Regeln ohne Treffer prüfen (`.text h3`, `.text ul`, `.foto img`, `.faq details[open] summary::after` sind Vorrat für künftige Inhalte; `.finder-leer*` entsteht erst beim Filtern) und nur entfernen, wenn sicher unbenutzt.
4. Push ist technisch gesperrt (`pushurl KEIN_PUSH_OHNE_FREIGABE`).
5. Lighthouse-Hinweise aus dem lokalen Lauf (nicht kritisch): ungenutztes CSS (ca. 11 bis 18 KiB je Seite, weil ein gemeinsames CSS für alle Seiten geladen wird), blockierendes CSS, Bildauslieferung auf der Startseite (ca. 27 KiB).

## Mit Malte
- Offene Entscheidungen in `ENTSCHEIDUNGEN.md` (WhatsApp-Nummer, Fußtext, Impressum-Menü, Sets, Kauartikel-Einstufung, Pflege-Eckdaten).
- Lighthouse gegen die Live-Seite nach dem Veröffentlichen messen (Hosting, Header und Komprimierung fehlen im lokalen Test).
- Freigabe zum Push.

## Vor dem Shopstart
Siehe `SHOP-VORBEREITUNG.md`, Abschnitt „Vor dem Shopstart“.

## Künftige Erweiterungen (keine Fehler)
Suche, Wunschliste, Empfehlungen, AVIF-Varianten (Canvas im Browser kann AVIF nicht zuverlässig schreiben), Hosting mit echten Sicherheitsheadern.


## Newsletter (Shopify Messaging)

- Anmeldeweg wählen und Bestätigungsmail nachweislich auslösen (Testkatalog T2), erst mit echtem Shop möglich.
- Einwilligungstext und Datenschutzergänzung von der Rechtstexte-Quelle eintragen (nicht von James erfunden).
- Danach T1 bis T10 durchführen, dann beide Schalter auf true. Details: NEWSLETTER-ANBINDUNG.md.
