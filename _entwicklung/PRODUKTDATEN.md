# Produktdaten

Einzige Quelle: `_quellen/daten/produkte.json`. Daraus entstehen beim Build Produktkarten (Kategorien, Startseite), Set-Karten, alle Detailseiten, der Kauartikel-Finder (Daten werden als JSON in die Finder-Seite geschrieben; dieses JSON enthält nur die öffentlichen Felder) und die Sitemap-Einträge. Es gibt keine zweite Kopie mehr (früher: Liste im Finder-Skript und `entwurf-stufe2/kauartikel-daten.json`, Letztere liegt jetzt in `_archiv/`).

## Felder je Produkt

| Feld | Bedeutung | heute |
|---|---|---|
| `id` | Produkt-ID, klein, Bindestriche | gesetzt |
| `status` | `platzhalter` · `beispiel` · `vorschau` · `aktiv` | nur aktive Produkte werden indexiert, kommen in die Sitemap und bekommen strukturierte Produktdaten |
| `typ` | `produkt` · `kauartikel` · `set` | bestimmt die Detailseiten-Vorlage |
| `url` | Detailseite, z. B. `kauartikel-beispiel-a.html`; `null` = keine Detailseite (Karte wird dann nicht verlinkt) | gesetzt |
| `artikelnummer` | Artikelnummer/SKU | null |
| `name`, `kategorie`, `beschreibung` | Name, Kategorie-id aus kategorien.json, Beschreibung | Platzhalter |
| `bilder` | Liste `{ "pfad": "bilder/…", "alt": "…", "breite": 1200, "hoehe": 1200 }` | leer |
| `preis` | `null` oder `{ "betrag": 12.9, "waehrung": "EUR" }` | null |
| `grundpreis` | Text oder `{ "betrag", "einheit" }` (Preisangabenverordnung) | null |
| `verfuegbarkeit` | `nicht-bestellbar` · `lieferbar` · `ausverkauft` · `vorbestellbar` | nicht-bestellbar |
| `lagerbestand` | Zahl oder null | null |
| `varianten` | Liste `{ "id", "name", "artikelnummer", "preis", "lagerbestand" }` | leer |
| `hundegroessen` | Liste aus `klein`, `mittel`, `gross` | nur Kauartikel |
| `kaudauer`, `haerte`, `zahnreinigung` | Bewertung 1 bis 5 | nur Kauartikel |
| `skalaHinweise` | optionaler Text je Skala für die Detailseite | Beispiel B |
| `material`, `proteinquelle`, `inhaltsstoffe`, `allergene`, `sicherheitshinweise` | Produktangaben | meist null |
| `schild`, `setInhalt` | nur Sets: Schild-Text, Liste der Produkt-IDs im Set | Vorschau |

Der Build prüft die Datei und bricht mit einer klaren Meldung ab, wenn etwas nicht stimmt (doppelte ID oder URL, unbekannte Kategorie, Bewertung außerhalb 1 bis 5, ungültige URL, fehlendes Bild, aktives Produkt ohne Preis).

## Filterlogik des Finders

Bewertung 1 bis 5 wird eindeutig zugeordnet: **1–2 = Kurz bzw. Weich, 3 = Mittel, 4–5 = Lang bzw. Hart.** Die Skala mit fünf Kästchen bleibt sichtbar. Vorher landete eine 3 in „kurz“ und „lang“ gleichzeitig.

Filterzustand steht in der Adresse, z. B. `kauartikel-finder.html?groesse=mittel&dauer=lang&haerte=hart`. Unbekannte Werte werden verworfen. Zurück/Vor im Browser stellt den Filter wieder her, „Alle Filter zurücksetzen“ erscheint, sobald ein Filter aktiv ist.

**Filter bleiben bei Produktseiten erhalten.** Die Karten im Finder verlinken mit den aktiven Filtern (`kauartikel-beispiel-a.html?groesse=klein&haerte=hart`). `seite.js` übernimmt auf der Produktseite nur bekannte Werte und hängt sie an alle Links zurück zum Finder („Zurück zum Finder“, Brotkrumen, „Zum Kauartikel-Finder“). Der Browser-Zurück-Knopf stellt den Filter über die Adresse wieder her. Die Wertelisten in `seite.js` und `finder-logik.js` müssen übereinstimmen (Regressionstest).

**Alternativen bei null Treffern** (`alternativen()` in `finder-logik.js`): Zuerst die kleinste Zahl an Lockerungen (erst ein Filter, dann zwei …). Die Hundegröße bleibt erhalten, solange irgendeine Lockerung ohne Größenänderung Treffer bringt, damit kein ungeeigneter Artikel vorgeschlagen wird. Gibt es für die Größe nichts, werden Vorschläge mit freigegebener Größe gezeigt und im Text als solche benannt. Alle Filter zu lösen ist nur der letzte Ausweg, wenn keine Teilmenge hilft.

Die Logik steht in `_quellen/js/finder-logik.js` und wird im Browser und in den Tests (`pruefen-statisch.mjs`, alle 64 Kombinationen) mit derselben Datei ausgeführt.

## Ein echtes Produkt anlegen (später)

1. Eintrag kopieren, `status` auf `aktiv`, echte Werte eintragen (nur belegte Angaben: Hersteller, eigener Test).
2. Fotos nach `bilder/`, in `bilder.mjs` Varianten ergänzen oder das Bild mit Abmessungen in `bilder` eintragen.
3. Bauen und prüfen. Die Seite erscheint automatisch in Sitemap und Kategorie (Produkt-JSON-LD nur mit Preis).

## Später: Shop-Schnittstelle

`ladeProdukte()` in `build.mjs` und `ladeDaten()` in `finder.js` sind die einzigen Stellen, die Produktdaten lesen. Beim Wechsel auf Shopify (Storefront API) oder einen Export liefert eine neue Funktion dieselbe Form; Seiten, Karten und Finder bleiben gleich. Zuordnung der Felder: siehe `SHOP-VORBEREITUNG.md`.
