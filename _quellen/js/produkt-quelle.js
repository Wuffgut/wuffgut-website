/* Wuffgut – Produktquelle (Adapter). Der Finder fragt nur diese Schicht, nie direkt eine Datei oder den Shop.
   Quelle "json": Testdaten aus dem Build (#produktdaten). Quelle "shopify": vorbereitet, aber ausgeschaltet.
   Preise, Verfügbarkeit, Varianten und Bestände führt später Shopify; hier wird nichts dauerhaft gespeichert oder doppelt gepflegt.
   Einstellungen: _quellen/daten/shop-konfiguration.json (im Build als #shop-konfiguration eingebettet). Keine Zugangsdaten im Code. */
(function (global) {
  "use strict";

  function leseJson(id) {
    var el = document.getElementById(id);
    if (!el) return null;
    try { return JSON.parse(el.textContent); } catch (e) { return null; }
  }

  /* Metafeld-Wert (Text) in den internen Wert umrechnen. Unbekanntes bleibt null, nichts wird erfunden. */
  function zahl1bis5(w) {
    var n = parseInt(w, 10);
    return n >= 1 && n <= 5 ? n : null;
  }
  function liste(w) {
    if (Array.isArray(w)) return w;
    if (typeof w !== "string" || !w) return [];
    try { var j = JSON.parse(w); if (Array.isArray(j)) return j; } catch (e) { /* kein JSON */ }
    return w.split(",").map(function (s) { return s.trim(); }).filter(Boolean);
  }
  function metafeld(node, konfig, name) {
    var f = konfig.metafelder.felder[name];
    var treffer = (node.metafields || []).filter(function (m) { return m && m.namespace === konfig.metafelder.namespace && m.key === f.key; })[0];
    return treffer ? treffer.value : null;
  }

  /* Ein Storefront-API-Produkt (GraphQL-Knoten mit metafields) in das interne Produktmodell umwandeln. */
  function vonShopify(node, konfig) {
    var k = konfig && konfig.shopify ? konfig.shopify : konfig;
    var varianten = ((node.variants && node.variants.nodes) || []).map(function (v) {
      return {
        id: v.id, name: v.title, artikelnummer: v.sku || null,
        preis: v.price ? { betrag: parseFloat(v.price.amount), waehrung: v.price.currencyCode } : null,
        lagerbestand: typeof v.quantityAvailable === "number" ? v.quantityAvailable : null,
        verfuegbar: !!v.availableForSale
      };
    });
    var lieferbar = varianten.some(function (v) { return v.verfuegbar; });
    var bild = node.featuredImage;
    return {
      id: node.handle, status: "aktiv", typ: "kauartikel", url: node.handle ? node.handle + ".html" : null,
      artikelnummer: varianten[0] ? varianten[0].artikelnummer : null,
      name: node.title, kategorie: node.productType || null, beschreibung: node.description || null,
      bilder: bild ? [{ pfad: bild.url, alt: bild.altText || "", breite: bild.width || null, hoehe: bild.height || null }] : [],
      preis: varianten[0] ? varianten[0].preis : null, grundpreis: null,
      verfuegbarkeit: lieferbar ? "lieferbar" : "nicht-bestellbar",
      lagerbestand: null, varianten: varianten,
      hundegroessen: liste(metafeld(node, k, "hundegroessen")),
      kaudauer: zahl1bis5(metafeld(node, k, "kaudauer")),
      haerte: zahl1bis5(metafeld(node, k, "haerte")),
      zahnreinigung: zahl1bis5(metafeld(node, k, "zahnreinigung")),
      material: metafeld(node, k, "material"),
      proteinquelle: metafeld(node, k, "proteinquelle"),
      inhaltsstoffe: metafeld(node, k, "inhaltsstoffe"),
      allergene: liste(metafeld(node, k, "allergene")),
      sicherheitshinweise: metafeld(node, k, "sicherheitshinweise")
    };
  }

  /* GraphQL-Abfrage für später (nur Text, wird nirgends gesendet, solange shopify.aktiv false ist). */
  var SHOPIFY_ABFRAGE = "query Produkte($n:Int!){products(first:$n){nodes{handle title description productType featuredImage{url altText width height} " +
    "variants(first:50){nodes{id title sku availableForSale quantityAvailable price{amount currencyCode}}} " +
    "metafields(identifiers:[{namespace:\"wuffgut\",key:\"hundegroessen\"},{namespace:\"wuffgut\",key:\"kaudauer\"},{namespace:\"wuffgut\",key:\"haerte\"},{namespace:\"wuffgut\",key:\"zahnreinigung\"},{namespace:\"wuffgut\",key:\"proteinquelle\"},{namespace:\"wuffgut\",key:\"allergene\"},{namespace:\"wuffgut\",key:\"material\"},{namespace:\"wuffgut\",key:\"inhaltsstoffe\"},{namespace:\"wuffgut\",key:\"sicherheitshinweise\"}]){namespace key value}}}}";

  function konfiguration() {
    return leseJson("shop-konfiguration") || { quelle: "json", shopify: { aktiv: false } };
  }

  /* Liefert { hundegroessen, produkte } wie bisher. Solange Shopify aus ist, kommt immer die JSON-Testquelle. */
  function ladeDaten() {
    var konfig = konfiguration();
    if (konfig.quelle === "shopify" && !(konfig.shopify && konfig.shopify.aktiv)) {
      if (global.console) console.warn("Wuffgut: Shopify-Quelle ist vorbereitet, aber nicht aktiviert. Es werden die Testdaten verwendet.");
    }
    /* Die Shopify-Quelle (asynchron per fetch an die Storefront API) wird erst beim Shopstart ergänzt. */
    return leseJson("produktdaten");
  }

  global.WuffgutProduktQuelle = { ladeDaten: ladeDaten, konfiguration: konfiguration, vonShopify: vonShopify, shopifyAbfrage: SHOPIFY_ABFRAGE };
})(typeof window !== "undefined" ? window : globalThis);
