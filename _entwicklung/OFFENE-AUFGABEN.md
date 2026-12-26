# Offene Aufgaben (Stand 26.12.2026)

## Erledigt am 26.12.2026 (lokal, nicht veröffentlicht)
- Umzug, Build, statische Prüfung und der komplette Browserlauf sind gelaufen (Ergebnisse in `../pruefung/`).
- Alt-Texte der Kategorie-Titelbilder Pflege und Zubehör: beschreiben jetzt das Foto (wie auf „Über uns“).
- Zu kleine Tippflächen (Fußzeilen-Links, Brotkrumen, Link im Vorteile-Satz) auf mindestens 24 px vergrößert, ohne den Seitenaufbau zu verschieben.
- Impressum: Abstand der Kontaktzeile entspricht wieder dem Original (12 px).

## Sofort (technisch, ohne Malte möglich)
1. Prüflauf wiederholen, wenn sich etwas ändert (im Ordner `arbeitskopie`):
   - `node _werkzeuge\pruefen.mjs --schritte build,statisch`
   - `node _werkzeuge\pruefen.mjs --schritte browser --vorher ..\vorher --bericht ..\pruefung` (etwa 1 bis 4 Minuten)
   - `node _werkzeuge\pruefen.mjs --schritte live` (nur lesend; noch nie gelaufen)
2. WebP-Bilder ansehen (Qualität 0,8), ggf. Qualität anheben.
3. CSS-Regeln ohne Treffer prüfen (`.text h3`, `.text ul`, `.foto img`, `.faq details[open] summary::after` sind Vorrat für künftige Inhalte; `.finder-leer*` entsteht erst beim Filtern) und nur entfernen, wenn sicher unbenutzt.
4. Push ist technisch gesperrt (`pushurl KEIN_PUSH_OHNE_FREIGABE`).

## Mit Malte
- Entscheidungen in `ENTSCHEIDUNGEN.md` (E-Mail, Telefon, Fußtext, Gold-Kontrast, Sets, alte Seiten, Kauartikel-Einstufung).
- Lighthouse-Messung im eigenen Browser (DevTools → Lighthouse) nach dem Build; hier nicht verfügbar.
- Freigabe zum Push.

## Vor dem Shopstart
Siehe `SHOP-VORBEREITUNG.md`, Abschnitt „Vor dem Shopstart“.

## Künftige Erweiterungen (keine Fehler)
Suche, Wunschliste, Empfehlungen, AVIF-Varianten (Canvas im Browser kann AVIF nicht zuverlässig schreiben), Hosting mit echten Sicherheitsheadern.
