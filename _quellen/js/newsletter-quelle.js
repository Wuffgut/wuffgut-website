/* Wuffgut – Newsletter-Quelle (Adapter). Das Formular fragt nur diese Schicht, nie direkt einen Dienst.
   Aktuell ist die Anbindung AUS: anmelden() sendet nichts und liefert "nicht-angebunden".
   Später führt Shopify Messaging Abonnenten, Einwilligung, Double-Opt-in, Abmeldung und Versand; hier wird nichts gespeichert.
   Ereignisse (CustomEvent "wuffgut:newsletter", detail.zustand) sind die Schnittstelle für spätere Erweiterungen,
   zum Beispiel ein eigenes KI-Kampagnentool. Adressen stehen nie im Ereignis. Keine Zugangsdaten im Code. */
(function (global) {
  "use strict";

  var KONFIG = null;
  function konfig() {
    if (KONFIG) return KONFIG;
    var el = document.getElementById("newsletter-konfiguration");
    try { KONFIG = el ? JSON.parse(el.textContent) : { aktiv: false }; } catch (e) { KONFIG = { aktiv: false }; }
    return KONFIG;
  }

  function melden(zustand) {
    try { document.dispatchEvent(new CustomEvent("wuffgut:newsletter", { detail: { zustand: zustand } })); } catch (e) { /* ältere Browser: ignorieren */ }
  }

  /* Ergebnis: { ok, zustand }. Solange nicht angebunden, wird nichts gesendet. */
  function anmelden(/* email */) {
    var k = konfig();
    if (!k.aktiv || !k.shopify || !k.shopify.anmeldeweg) {
      melden("blockiert-nicht-angebunden");
      return Promise.resolve({ ok: false, zustand: "nicht-angebunden" });
    }
    /* Shopify-Anmeldung ist bewusst nicht gebaut: erst mit echtem Shop und Testkatalog T1 bis T8 (_entwicklung/NEWSLETTER-ANBINDUNG.md). */
    melden("fehler");
    return Promise.resolve({ ok: false, zustand: "nicht-umgesetzt" });
  }

  global.WuffgutNewsletterQuelle = { anmelden: anmelden, istAktiv: function () { var k = konfig(); return !!(k.aktiv && k.shopify && k.shopify.anmeldeweg); } };
})(typeof window !== "undefined" ? window : globalThis);
