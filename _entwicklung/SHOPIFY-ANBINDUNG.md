# Shopify-Anbindung (vorbereitet, ausgeschaltet)

Stand 27.12.2026. Entscheidung von Malte: Shopify ist künftig das zentrale Shopsystem und die führende Quelle für Produkte, Preise, Varianten und Bestände. Die Wuffgut-Seite bleibt das eigene Frontend (Storefront API). Es gibt keine eigene Warenwirtschaft, Zahlung, Kundenverwaltung oder Bestandsdatenbank.

## Aufbau
- `_quellen/daten/shop-konfiguration.json`: Schalter und Metafeld-Zuordnung. `quelle: "json"`, `shopify.aktiv: false`. Keine Zugangsdaten. Der Build bettet nur Schalter und Metafeld-Zuordnung in die Finder-Seite ein (`#shop-konfiguration`), nie Token oder Domain.
- `_quellen/js/produkt-quelle.js`: Adapter `WuffgutProduktQuelle`. Der Finder holt Daten nur hier. `ladeDaten()` liefert jetzt die JSON-Testdaten. `vonShopify(knoten, konfig)` wandelt einen Storefront-Produktknoten in das interne Modell um, `shopifyAbfrage` ist die vorbereitete GraphQL-Abfrage (wird nirgends gesendet).
- `_quellen/daten/produkte.json`: nur Entwicklungs- und Testdaten. Preis, Bestand und Varianten bleiben leer (`null`/`[]`) und werden nie hier gepflegt.

## Wer führt welche Daten
| Feld | Führende Quelle später |
|---|---|
| preis, verfuegbarkeit, lagerbestand, varianten, artikelnummer | Shopify (Variante) |
| name, beschreibung, bilder, kategorie | Shopify (Produkt) |
| hundegroessen, kaudauer, haerte, zahnreinigung, proteinquelle, allergene, material, inhaltsstoffe, sicherheitshinweise | Shopify-Metafelder, Namespace `wuffgut` |

## Metafelder (in Shopify anzulegen)
| Key | Typ | Werte |
|---|---|---|
| hundegroessen | Liste, einzeilig | klein, mittel, gross |
| kaudauer, haerte, zahnreinigung | Ganzzahl | 1 bis 5 |
| proteinquelle, material | einzeilig | Text |
| allergene | Liste, einzeilig | Text |
| inhaltsstoffe, sicherheitshinweise | mehrzeilig | Text |
Zusätzlich im Shopify-Admin den Storefront-Zugriff für diese Metafelder freigeben (Metafield-Definition mit Storefront-Zugriff).

## Beim Shopstart noch zu tun (nicht jetzt)
1. Shopify-Shop und öffentlichen, nur lesenden Storefront-Token durch Malte anlegen lassen. Admin-Schlüssel nie ins Frontend.
2. In `shop-konfiguration.json` Domain, API-Version, Token eintragen, `quelle: "shopify"`, `aktiv: true`.
3. In `produkt-quelle.js` den asynchronen Abruf (`fetch` an die Storefront API) und im Finder das Warten auf die Daten ergänzen. Das ist bewusst noch nicht gebaut, weil es ohne echten Shop nicht testbar ist.
4. CSP um `cdn.shopify.com` und die Shop-Domain erweitern (SICHERHEIT.md).
5. Statische Produktseiten und Sitemap: Entscheiden, ob sie weiter beim Build aus Shopify-Daten erzeugt werden oder dynamisch laden. Offen.
6. Warenkorb über Cart API, Checkout bei Shopify.

## Tests
`node _werkzeuge/regressionstests.mjs`, Gruppe 12: Shopify aus, keine Zugangsdaten, Testdaten ohne Preise, Metafeld-Umwandlung, Produktmodell gleich wie JSON, Finder-Seite ohne Token.
