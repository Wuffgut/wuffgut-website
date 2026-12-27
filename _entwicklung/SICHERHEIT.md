# Sicherheit und Datenschutz – Stand und Vorlagen fürs Hosting

## Was die Seite selbst schon tut (in jedem erzeugten HTML)

| Maßnahme | Umsetzung | Wirkt auf GitHub Pages? |
|---|---|---|
| Content-Security-Policy | `<meta http-equiv="Content-Security-Policy">`: `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'self'; object-src 'none'` | ja, als Meta-Tag (ohne `frame-ancestors`, das geht nur als Header) |
| Referrer-Policy | `<meta name="referrer" content="strict-origin-when-cross-origin">` | ja |
| Keine Inline-Skripte, keine `style=`-Angaben | Skripte nur aus `assets/`, Stile nur aus `assets/wuffgut.min.css`; JSON-Daten in `<script type="application/json">` werden nicht ausgeführt | ja |
| Keine externen Dienste | Schriften, Bilder, Skripte selbst gehostet; Prüfung `pruefen-statisch.mjs` meldet jede externe Adresse | ja |
| Finder ohne innerHTML | Karten mit `createElement`/`textContent`; jede Angabe geprüft (ID-Muster, Bewertung 1–5, bekannte Hundegrößen, Ziel nur `name.html` im eigenen Ordner, Bilder nur aus `bilder/`); fehlerhafte Einträge werden übersprungen, Karte ohne Detailseite wird nicht verlinkt | ja |
| Keine Zugangsdaten im Frontend | keine Schlüssel, Tokens oder Passwörter im Code (bei Shop-Anbindung: nur öffentliche Storefront-Tokens, nie Admin-Schlüssel) | – |
| Interne Unterlagen nicht öffentlich | `_quellen`, `_werkzeuge`, `_entwicklung`, `_archiv` beginnen mit `_` (Jekyll veröffentlicht sie nicht), zusätzlich `exclude` in `_config.yml` | nach dem Push prüfen (siehe unten) |

## Was nur als HTTP-Header geht (GitHub Pages erlaubt keine eigenen Header)

GitHub Pages liefert feste Header. Diese Schutzmaßnahmen lassen sich dort **nicht** setzen, auch nicht per Meta-Tag:

- `Strict-Transport-Security` (HSTS)
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options` bzw. CSP `frame-ancestors` (Schutz vor Einbettung, „Clickjacking“)
- `Permissions-Policy`
- eigene Cache-Regeln (GitHub Pages: `max-age=600`)
- echte 301-Weiterleitungen (deshalb Weiterleitungsseiten mit `meta refresh`, aktuell 9 alte Adressen: siehe `_quellen/daten/weiterleitungen.json`)

Auf GitHub Pages bleibt: in den Repository-Einstellungen unter Pages „Enforce HTTPS“ einschalten (durchgängig HTTPS). Ob es aktiv ist, zeigt `node _werkzeuge/pruefen.mjs --schritte live` (http:// muss auf https:// umleiten; Abfrage vom 27.12.2026: http://wuffgut.de/ antwortet mit 301 auf https).

## Vorlagen für einen späteren Hoster mit eigenen Headern

Liegen in `_entwicklung/vorlagen/`:

- `_headers` – Netlify oder Cloudflare Pages
- `apache-htaccess.txt` – Apache (viele deutsche Webhoster), beim Einsatz in `.htaccess` umbenennen
- `nginx.conf` – Ausschnitt für nginx

Alle drei setzen: HSTS (1 Jahr, ohne preload, bis HTTPS überall sicher läuft), nosniff, `frame-ancestors 'none'` + `X-Frame-Options: DENY`, Referrer-Policy, Permissions-Policy (Kamera, Mikrofon, Standort, Zahlung aus – Zahlung bei Shopstart freigeben), CSP als Header, lange Cache-Zeit für `assets/`, `fonts/`, `bilder/` (Dateinamen tragen `?v=`-Prüfsummen) und 301-Weiterleitungen der alten Adressen.

## Bei Shop- und Zahlungsanbindung anpassen

Die CSP ist absichtlich streng. Für Shop und Zahlung später **gezielt** ergänzen, nie `*` oder `'unsafe-inline'`:

- Shopify Buy Button / Storefront API: `script-src` und `connect-src` um die Shop-Domain (`https://<shop>.myshopify.com`), `img-src` um `https://cdn.shopify.com`, `frame-src` für den Checkout, falls eingebettet. Einfacher und sicherer: Checkout auf der Shopify-Seite (Weiterleitung), dann reicht `connect-src`.
- Zahlungsanbieter (z. B. PayPal, Stripe): deren offiziell dokumentierte Domains in `script-src`, `frame-src`, `connect-src`; `Permissions-Policy: payment=(self "https://…")`.
- Newsletter-Dienst: dessen Formular-Adresse in `form-action`.

Die CSP steht an einer Stelle: `CSP` in `_werkzeuge/build.mjs` (und in den Vorlagen).

## Newsletter

Die Anbindung über Shopify Messaging ist geplant und vorbereitet, siehe `NEWSLETTER-ANBINDUNG.md` (Integrationsplan, Testkatalog T1 bis T10, Ereignisse). Alles ist AUS.

Das Formular ist vorbereitet, aber gesperrt (`site.json` → `newsletter.aktiv: false`):

- `method="post"`, Feld `email` mit `required`, `maxlength=254`, Autovervollständigung
- Honigtopf-Feld `website` gegen Bots (für Menschen unsichtbar)
- verständliche Meldungen auf Deutsch (`seite.js`), Live-Bereich für Screenreader
- Link zur Datenschutzerklärung

Was der Dienst selbst leisten muss (nicht im Frontend lösbar): serverseitige Prüfung der Adresse, Double-Opt-in mit Bestätigungs-Mail und Protokoll (Zeitpunkt, IP, Text der Einwilligung), Abmeldelink in jeder Mail, Spam-Schutz (Rate-Limit, Honigtopf auswerten), Auftragsverarbeitungsvertrag. Erst danach: `aktiv: true`, `action` eintragen, `form-action` in der CSP ergänzen, Datenschutztext ergänzen lassen.

## Nach dem ersten Veröffentlichen prüfen

Diese Adressen müssen 404 liefern:

- https://wuffgut.de/entwurf-stufe2/UEBERGABE.md (der Ordner `entwurf-stufe2` ist aus dem Hauptordner entfernt, die Übergabe liegt in `_entwicklung/archiv/`). Die Live-Abfrage vom 27.12.2026 lieferte für `entwurf-stufe2/` und die Dateien darin bereits 404; ob sie früher erreichbar waren, ist nicht belegt.
- https://wuffgut.de/_quellen/daten/produkte.json
- https://wuffgut.de/_entwicklung/README.md
- https://wuffgut.de/AGENTS.md

`node _werkzeuge/pruefen.mjs --schritte live` fragt einige davon automatisch ab (nur lesend).
