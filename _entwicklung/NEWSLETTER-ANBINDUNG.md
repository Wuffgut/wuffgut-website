# Newsletter über Shopify Messaging (vorbereitet, AUS)

Stand: 27.12.2026. Das Formular im Wuffgut-Design bleibt erhalten und ist **deaktiviert**, bis die Anbindung fertig und vollständig getestet ist.

## Grundsätze

- Shopify Messaging führt Abonnenten, Einwilligungsnachweise, Double-Opt-in, Abmeldungen, Empfängerverwaltung und Versand. Wuffgut baut **kein** eigenes Versandsystem und **keine** parallele Abonnentendatenbank.
- Keine Zugangsdaten im Frontend. Admin-Schlüssel gehören nie in Dateien dieser Seite.
- Einwilligungstext und Datenschutzhinweis sind Rechtstexte und werden nicht von James erfunden. Der Text wird von der Rechtstexte-Quelle geliefert und in `newsletter-konfiguration.json` unter `einwilligung.text` eingetragen.

## Bausteine im Projekt

| Datei | Aufgabe |
|---|---|
| `_quellen/daten/newsletter-konfiguration.json` | Einstellungen: Anbieter, Schalter (`aktiv: false`), Anmeldeweg (noch `null`), Einwilligungstext (noch `null`), Namen der Ereignisse |
| `_quellen/daten/site.json` → `newsletter.aktiv` | Hauptschalter des Formulars. Das Formular wird nur freigegeben, wenn dieser Schalter **und** `aktiv` in der Konfiguration `true` sind |
| `_quellen/js/newsletter-quelle.js` | Austauschbarer Adapter. Aktuell sendet er nichts und meldet `nicht-angebunden` |
| `_quellen/js/seite.js` | Formularlogik: Meldungen, Honigtopf, Sperre solange nicht angebunden |
| `_werkzeuge/regressionstests.mjs` Gruppe 13 | Sichert, dass das Formular deaktiviert bleibt und nichts gesendet wird |

## Ereignisse für spätere Erweiterungen (zum Beispiel KI-Kampagnenplanung)

Die Seite meldet Zustände als Browser-Ereignis `wuffgut:newsletter` (`detail.zustand`): `angefragt`, `bestaetigung-ausstehend`, `bestaetigt`, `abgelehnt`, `fehler`, `blockiert-nicht-angebunden`. Es stehen nie E-Mail-Adressen in den Ereignissen. Ein späteres Marketing-Tool setzt auf Shopify (Segmente, Kampagnen über die Shopify-Schnittstellen) und auf diese Ereignisse auf. Es gibt keine Verriegelung: Der Adapter lässt sich austauschen, ohne das Formular zu ändern.

## Offen, erst mit echtem Shop klärbar

1. Anmeldeweg: Storefront API (Kunde anlegen mit E-Mail-Marketing-Einwilligung) oder Shopify-Kundenformular. Gewählt wird der Weg, der die Bestätigungsmail **nachweislich** auslöst.
2. Ob Double-Opt-in in den Shopify-Einstellungen aktiv ist und wie die Bestätigungsmail aussieht (Absender, Text, Link).
3. Einwilligungstext und Datenschutzergänzung.
4. Sicherheitsrichtlinie (CSP): Adresse des Dienstes in `form-action` bzw. `connect-src` eintragen.
5. Auftragsverarbeitungsvertrag mit Shopify, Prüfung durch Datenschutz-Fachleute.

## Testkatalog (erst mit echter Anbindung ausführbar, alles Pflicht vor `aktiv: true`)

| Nr | Test | Erwartung | Status |
|---|---|---|---|
| T1 | Anmeldung mit neuer Testadresse | Formular zeigt verständliche Erfolgsmeldung, Anmeldung erscheint in Shopify als „nicht bestätigt“ | offen, braucht Shop |
| T2 | **Bestätigungsmail wird tatsächlich ausgelöst** | Mail kommt im Testpostfach an (Absender, Betreff, Bestätigungslink prüfen, Zeitpunkt notieren). Kein Erfolg ohne Mail | offen, braucht Shop |
| T3 | Klick auf Bestätigungslink | Status in Shopify wird „abonniert“, Zeitpunkt der Einwilligung ist gespeichert | offen |
| T4 | Einwilligungsnachweis | Zeitpunkt, Quelle (Website-Formular) und Text der Einwilligung sind in Shopify einsehbar | offen |
| T5 | Abmeldung über Link in einer Mail | Status wird „abgemeldet“, keine weiteren Mails | offen |
| T6 | Erneute Anmeldung nach Abmeldung und doppelte Anmeldung | Kein Doppeleintrag, keine Mail-Flut, verständliche Meldung | offen |
| T7 | Fehlerfälle: ungültige Adresse, leeres Feld, Dienst nicht erreichbar, Zeitüberschreitung | Verständliche Meldung, keine verlorene Eingabe, kein falscher Erfolg | offen |
| T8 | Spam-Schutz: Honigtopf ausgefüllt, viele Anmeldungen kurz hintereinander | Nichts wird gesendet bzw. Shopify-Schutz greift, keine Mail-Flut an Fremde | offen |
| T9 | Barrierefreiheit: Tastatur, Screenreader-Meldungen, Kontrast | Alle Meldungen werden vorgelesen, Formular per Tastatur bedienbar | offen |
| T10 | Nach dem Einschalten: Konsole ohne Fehler, CSP ohne Verstöße | Keine Konsolenfehler | offen |

## Schon automatisch geprüft (ohne Shop)

Siehe Regressionstests Gruppe 13: Formular und Schaltfläche bleiben deaktiviert, kein Zugangsdatum und keine Dienstadresse in der Konfiguration, Adapter sendet nichts solange nicht angebunden, Honigtopf vorhanden, Datenschutzlink vorhanden, kein erfundener Einwilligungstext.

## Einschalten (erst nach T1 bis T10)

1. Anmeldeweg und Einwilligungstext eintragen.
2. `newsletter-konfiguration.json` → `aktiv: true`, `site.json` → `newsletter.aktiv: true`.
3. CSP anpassen, bauen, Regressionstests anpassen, T1 bis T10 durchführen und dokumentieren.
