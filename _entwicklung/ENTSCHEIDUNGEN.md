# Offene Entscheidungen für Malte

Stand 27.12.2026. Abgleich mit dem Quellcode: Punkte 1, 3, 6 und 8 sind inzwischen entschieden und umgesetzt (siehe unten „Erledigt“), die übrigen sind weiter offen. Nichts wird ohne dich veröffentlicht.

## Erledigt (mit Datum)
- **E-Mail (alt 1), 27.12.2026:** `info@wuffgut.de` ist in `site.json` eingetragen, die Kontaktseite hat einen mailto-Link. Der Hinweis „Sobald Nummer, Adresse und Profil feststehen …“ ist entfernt.
- **Instagram (alt 3), 27.12.2026:** Profil `wuffgut` eingetragen, Link `https://www.instagram.com/wuffgut/` auf Kontaktseite und Startseite.
- **Goldene Knöpfe (alt 6), 27.12.2026:** Fläche jetzt `#7A6238` (weiße Schrift 5,8:1), Hover `#5F4B2A` (8,3:1). Die Regressionstests messen alle Knöpfe inklusive Hover.
- **Alte Spielzeug-Seiten (alt 8), 27.12.2026:** `spielzeug-1`, `spielzeug-2` und `spielzeug-zubehoer` leiten auf `zubehoer.html` um, dazu `kauspass-2`, `pflege-2`, `training-2`, `trockenfutter-2`, `zubehoer-2` auf ihre Kategorie. Die Server-Vorlagen in `vorlagen/` sind angepasst (früher: `spielzeug-1` → `zubehoer-1`).

## Noch offen

1. ~~E-Mail-Adresse~~ **erledigt (27.12.2026).** Bitte trotzdem einmal bestätigen, dass `info@wuffgut.de` Senden und Empfangen kann.
2. **Telefon und WhatsApp (offen, Nummer folgt von dir).** Das Impressum nennt eine Telefonnummer. Soll sie auch auf die Kontaktseite, und ist sie per WhatsApp erreichbar? WhatsApp bleibt deaktiviert („Chat starten (folgt)“), bis du eine bestätigte Nummer nennst (`kontakt.whatsapp`, internationale Form ohne Leerzeichen).
3. ~~Instagram-Profil~~ **erledigt (27.12.2026):** `wuffgut`.
4. **Fuß-Zeile (entschieden umgesetzt, bitte bestätigen).** Bisher stand im Fuß der Startseite „Gutes Futter. Gute Wege. Bestes Leben.“, auf allen anderen Seiten „Von einem Hundemenschen für Hundemenschen.“ in einer Farbe, die auf dem grünen Fuß kaum lesbar war (Kontrast ca. 1,9:1). Jetzt steht überall der Slogan der Startseite in hellem Gold. Wenn du den anderen Satz willst: `tagline` in site.json.
5. **Impressum mit Menü.** Das Impressum hatte als einzige Seite kein Menü und einen anderen Fuß. Jetzt hat es Kopf und Fuß wie alle Seiten (Inhalt unverändert, ohne Vorschau-Band). Passt das?
6. ~~Goldene Knöpfe: Kontrast~~ **erledigt (27.12.2026):** dunkles Gold `#7A6238` mit weißer Schrift (vorher `#A68B5B`, ca. 3,3:1). Wenn dir der Ton zu dunkel ist, lässt sich die Fläche in `variables.css` ändern; die Tests melden dann, ob 4,5:1 gehalten wird.
7. **Sets verlinken.** Die drei Set-Karten der Startseite führten auf die Kategorien. Jetzt führen sie auf eigene Vorschau-Seiten (Gassi-Set, Kauspaß-Probierpaket, Pfoten- & Fellpflege), die klar als „Vorschau, noch nicht bestellbar“ gekennzeichnet sind; von dort geht es zur Kategorie. Einverstanden?
8. ~~Alte Spielzeug-Seiten~~ **erledigt (27.12.2026):** alle drei Adressen (`spielzeug-1`, `spielzeug-2`, `spielzeug-zubehoer`) leiten auf `zubehoer.html` um. Die Originalseiten sind nicht mehr im Hauptordner; sie stehen in der Git-Historie (Zweig `main`).
9. **Kauartikel-Einstufung.** Woher kommen Kaudauer, Härte und Zahnreinigung (eigener Test, Hersteller)? Hundegrößen in kg (Vorschlag aus dem Entwurf: bis 10, 10–25, ab 25 kg)? Der Begriff „Zahnreinigung“ ist werberechtlich heikel, vor dem Livegang prüfen lassen.
10. **Pflege-Platzhalterseite.** Der Platzhaltertext von `pflege-1.html` sprach von „worauf du beim Spielen achtest“ und der Knopf „Alle aus Pflege“ führte zu Zubehör (Kopierfehler). Link korrigiert, im Text „beim Spielen“ durch „bei der Anwendung“ ersetzt. Die Eckdaten-Zeilen (Material, Maße …) passen eher zu Zubehör als zu Shampoo; welche Angaben willst du bei Pflegeprodukten zeigen?
11. **Veröffentlichen.** Alles liegt nur lokal (Zweig `optimierung-runde-2` in der Arbeitskopie dieses Auftrags; zuvor `optimierung-2026-12-26`). Push nur nach deinem ausdrücklichen Ja. Vor dem Push solltest du die Seite einmal lokal ansehen.
