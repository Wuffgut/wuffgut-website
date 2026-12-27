# Shop-Vorbereitung (P9)

Aktuelle Festlegung (27.12.2026): Shopify führt Produkte, Preise, Varianten und Bestände, die Seite bleibt Frontend. Details und Metafeld-Zuordnung: SHOPIFY-ANBINDUNG.md. Der Lader ist jetzt der Adapter `produkt-quelle.js`.

Die Seite bleibt eine Vorschau. Vorbereitet ist das Gerüst, damit der Shop später ohne Neuentwicklung andockt. Nichts davon simuliert Bestellungen oder Zahlungen.

| Baustein | Stand jetzt | Später ergänzen |
|---|---|---|
| Zentrale Produktverwaltung | `produkte.json` ist die einzige Quelle; Build prüft sie | Lader `ladeProdukte()` gegen Shopify-Export oder Storefront API tauschen |
| Varianten | Feld `varianten` (id, name, artikelnummer, preis, lagerbestand) | Auswahl auf der Detailseite (Größe, Farbe) |
| Lagerbestand | Feld `lagerbestand`, `verfuegbarkeit` | Anzeige „lieferbar / ausverkauft“; strukturierte Daten nutzen `verfuegbarkeit` |
| Dynamische Preise | Feld `preis` {betrag, waehrung}; Anzeige formatiert „12,90 €“ | Preise aus dem Shop laden; Hinweis zu Umsatzsteuer/Versand (Text von Fachleuten) |
| Grundpreise | Feld `grundpreis`, Zeile „Grundpreis“ in den Eckdaten | Pflichtangabe nach Preisangabenverordnung, Werte aus dem Shop |
| Filter | Kauartikel-Finder mit Logik ohne DOM, URL-Zustand, Filter reisen zur Produktseite und zurück | weitere Filter (Material, Allergene) über dieselbe Logik |
| Suche | – | clientseitig über die Produktdaten oder Shop-Suche |
| Warenkorb | Seite `warenkorb.html` als Platzhalter; Anzeige `Warenkorb (<span data-korb-anzahl>0</span>)` im Kopf | Shopify Cart API; Zahl über `data-korb-anzahl` setzen |
| Gutscheine, Rabattaktionen | – | im Shop-System, nicht selbst bauen |
| Versandkosten | Seite `versand.html` (Platzhalter) | Werte aus dem Shop, Text von Fachleuten |
| Kundenkonten, Gastbestellung, Zahlungsanbieter, Bestellbestätigungen | – | im Shop-System (Shopify Checkout) |
| Newsletter | Formular vorbereitet, gesperrt (siehe SICHERHEIT.md) | Dienst mit Double-Opt-in |
| Bewertungen | Platzhalter „Stimmen“; keine erfundenen Bewertungen; keine Bewertungs-Strukturdaten | nur echte, geprüfte Bewertungen; dann `AggregateRating` |
| Wunschliste, Empfehlungen | – | später, z. B. „Das passt dazu“ über `kategorie` oder `setInhalt` |
| Strukturierte Daten | Product/Offer erzeugt der Build automatisch, sobald `status: "aktiv"` und ein Preis da sind; ItemList auf Kategorieseiten ebenso | – |
| Sitemap | aktive Produkte kommen automatisch hinein, Platzhalter nicht | beim Shopstart neu prüfen |

## Zuordnung zu Shopify (falls Shopify genutzt wird)

| produkte.json | Shopify |
|---|---|
| `id` | `handle` |
| `artikelnummer` | `variants[].sku` |
| `name`, `beschreibung` | `title`, `descriptionHtml` |
| `kategorie` | `productType` oder Collection |
| `bilder` | `images` (dann CSP um `cdn.shopify.com` erweitern) |
| `preis` | `variants[].price` |
| `verfuegbarkeit`, `lagerbestand` | `availableForSale`, `quantityAvailable` |
| `varianten` | `variants` |
| `hundegroessen`, `kaudauer`, `haerte`, `zahnreinigung`, `material`, `proteinquelle`, `inhaltsstoffe`, `allergene`, `sicherheitshinweise` | Metafelder (Namespace z. B. `wuffgut`) |

## Vor dem Shopstart (Technik)

1. Rechtstexte von Fachleuten bzw. Rechtstexte-Dienst einsetzen (Impressum, Datenschutz, AGB, Widerruf, Versand) – die Seiten sind technisch vorbereitet.
2. Noch offen: WhatsApp-Nummer nach Bestätigung in `site.json` (`kontakt.whatsapp`) eintragen; E-Mail und Instagram sind eingetragen (siehe ENTSCHEIDUNGEN.md).
3. CSP gezielt für Shop, Zahlung, Newsletter erweitern (SICHERHEIT.md).
4. Platzhalter-Produkte durch echte ersetzen (`status: "aktiv"`), Beispiel-Kauartikel löschen oder ersetzen.
5. Sitemap und robots.txt prüfen (der Build erzeugt beide), in der Search Console einreichen.
6. Hinweisband „Vorschau“ in `site.json` ändern oder `band` auf allen Seiten abschalten.
7. `node _werkzeuge/pruefen.mjs` laufen lassen und `node _werkzeuge/lighthouse.mjs` (misst gegen den lokalen Server; die Live-Seite nach dem Veröffentlichen zusätzlich in Chrome/Edge DevTools messen, weil Hosting und Header dort anders sind).
8. Hosting-Header (HSTS usw.) prüfen; auf GitHub Pages nicht möglich, ggf. Hosterwechsel (Vorlagen liegen bereit).
