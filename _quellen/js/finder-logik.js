/* Wuffgut – Logik des Kauartikel-Finders ohne DOM.
   Wird im Browser (assets/finder.min.js) und in den automatischen Tests (_werkzeuge/pruefen-statisch.mjs) genutzt.
   Bewertungen 1 bis 5 werden eindeutig einer Stufe zugeordnet:
   1–2 = kurz bzw. weich, 3 = mittel, 4–5 = lang bzw. hart. */
(function (wurzel) {
  "use strict";

  var GROESSEN = ["klein", "mittel", "gross"];
  var FILTER = {
    groesse: { feld: "hundegroessen", werte: GROESSEN },
    dauer: { feld: "kaudauer", werte: ["kurz", "mittel", "lang"] },
    haerte: { feld: "haerte", werte: ["weich", "mittel", "hart"] }
  };
  var STUFEN = { dauer: ["kurz", "mittel", "lang"], haerte: ["weich", "mittel", "hart"] };
  var ERLAUBTE_URL = /^[a-z0-9][a-z0-9-]*\.html$/;
  var ERLAUBTES_BILD = /^bilder\/[a-z0-9][a-z0-9\/_-]*\.(?:jpe?g|png|webp|avif)$/;
  var ID = /^[a-z0-9][a-z0-9-]*$/;

  /* Bewertung 1..5 -> Index 0 (niedrig), 1 (mittel), 2 (hoch) */
  function stufe(n) {
    if (n <= 2) return 0;
    if (n === 3) return 1;
    return 2;
  }

  function istSkala(n) { return typeof n === "number" && n % 1 === 0 && n >= 1 && n <= 5; }

  /* Prüft einen Kauartikel. Gibt eine Liste mit Fehlern zurück (leer = in Ordnung). */
  function pruefeProdukt(p) {
    var fehler = [];
    if (!p || typeof p !== "object") return ["kein Objekt"];
    if (typeof p.id !== "string" || !ID.test(p.id)) fehler.push("id ungültig");
    if (typeof p.name !== "string" || !p.name.trim()) fehler.push("name fehlt");
    ["kaudauer", "haerte", "zahnreinigung"].forEach(function (f) { if (!istSkala(p[f])) fehler.push(f + " nicht 1 bis 5"); });
    if (!Array.isArray(p.hundegroessen) || !p.hundegroessen.length) fehler.push("hundegroessen fehlen");
    else p.hundegroessen.forEach(function (g) { if (GROESSEN.indexOf(g) < 0) fehler.push("hundegroesse unbekannt: " + g); });
    if (p.url !== null && p.url !== undefined && (typeof p.url !== "string" || !ERLAUBTE_URL.test(p.url))) fehler.push("url nicht erlaubt");
    if (p.bilder !== undefined && p.bilder !== null) {
      if (!Array.isArray(p.bilder)) fehler.push("bilder keine Liste");
      else p.bilder.forEach(function (b) { if (!b || typeof b.pfad !== "string" || !ERLAUBTES_BILD.test(b.pfad)) fehler.push("bild nicht erlaubt"); });
    }
    return fehler;
  }

  /* Filter aus URL-Parametern lesen; Unbekanntes wird verworfen. */
  function filterAusParametern(params) {
    var f = { groesse: "", dauer: "", haerte: "" };
    Object.keys(FILTER).forEach(function (k) {
      var w = params && typeof params.get === "function" ? params.get(k) : null;
      if (w && FILTER[k].werte.indexOf(w) >= 0) f[k] = w;
    });
    return f;
  }

  /* Filter als Query-String ("" ohne aktive Filter). */
  function filterAlsQuery(f) {
    var teile = [];
    Object.keys(FILTER).forEach(function (k) { if (f[k]) teile.push(k + "=" + encodeURIComponent(f[k])); });
    return teile.length ? "?" + teile.join("&") : "";
  }

  function passt(p, f) {
    if (f.groesse && p.hundegroessen.indexOf(f.groesse) < 0) return false;
    if (f.dauer && STUFEN.dauer[stufe(p.kaudauer)] !== f.dauer) return false;
    if (f.haerte && STUFEN.haerte[stufe(p.haerte)] !== f.haerte) return false;
    return true;
  }

  function filtern(produkte, f) { return produkte.filter(function (p) { return passt(p, f); }); }

  /* Bei null Treffern: Welche Lockerungen bringen Treffer?
     Regeln:
     - Zuerst die kleinste Zahl an Lockerungen (erst einzelne, dann Paare ...).
     - Die Hundegröße bleibt erhalten, solange irgendeine Lockerung ohne sie Treffer bringt; ein Artikel,
       der für die gewählte Größe nicht passt, wird so nie vorgeschlagen.
     - Nur wenn es ohne Größenlockerung nichts gibt, kommen Vorschläge, die auch die Größe freigeben
       (mit "groesseGelockert": true, damit die Seite das offen sagen kann).
     - Alle Filter auf einmal zu lösen ist nur die letzte Möglichkeit, wenn keine Teilmenge Treffer bringt.
     Ergebnis: Liste von { ohne: [Filternamen], filter, treffer, groesseGelockert }. */
  function teilmengen(liste) {
    var alle = [];
    for (var maske = 1; maske < (1 << liste.length); maske++) {
      var t = [];
      for (var i = 0; i < liste.length; i++) if (maske & (1 << i)) t.push(liste[i]);
      alle.push(t);
    }
    return alle.sort(function (a, b) { return a.length - b.length; });
  }

  function alternativen(produkte, f) {
    var aktiv = Object.keys(FILTER).filter(function (k) { return f[k]; });
    var kandidaten = teilmengen(aktiv).filter(function (t) { return aktiv.length === 1 || t.length < aktiv.length; });
    function suche(mitGroesse) {
      for (var n = 1; n <= aktiv.length; n++) {
        var treffer = [];
        kandidaten.forEach(function (t) {
          if (t.length !== n || (t.indexOf("groesse") >= 0) !== mitGroesse) return;
          var locker = { groesse: f.groesse, dauer: f.dauer, haerte: f.haerte };
          t.forEach(function (k) { locker[k] = ""; });
          var anzahl = filtern(produkte, locker).length;
          if (anzahl > 0) treffer.push({ ohne: t, filter: locker, treffer: anzahl, groesseGelockert: mitGroesse });
        });
        if (treffer.length) return treffer;
      }
      return [];
    }
    var erhalten = suche(false);
    if (erhalten.length) return erhalten;
    var gelockert = suche(true);
    if (gelockert.length) return gelockert;
    /* Letzte Möglichkeit: alle gesetzten Filter lösen (nur wenn mindestens zwei aktiv sind und keine Teilmenge hilft) */
    if (aktiv.length > 1) {
      var alle = { groesse: "", dauer: "", haerte: "" };
      var n = filtern(produkte, alle).length;
      if (n > 0) return [{ ohne: aktiv, filter: alle, treffer: n, groesseGelockert: aktiv.indexOf("groesse") >= 0 }];
    }
    return [];
  }

  wurzel.WuffgutFinder = {
    FILTER: FILTER, STUFEN: STUFEN, GROESSEN: GROESSEN,
    stufe: stufe, pruefeProdukt: pruefeProdukt, filtern: filtern, passt: passt,
    filterAusParametern: filterAusParametern, filterAlsQuery: filterAlsQuery, alternativen: alternativen
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
