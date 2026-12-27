/* Wuffgut – Kauartikel-Finder im Browser.
   Daten: <script type="application/json" id="produktdaten"> (vom Build aus _quellen/daten/produkte.json erzeugt).
   Später kann dieselbe Struktur von einer Shop-Schnittstelle kommen; dann nur ladeDaten() austauschen.
   Karten werden mit createElement/textContent gebaut (kein innerHTML), jede Angabe wird vorher geprüft.
   Filterzustand steht in der Adresse (?groesse=…&dauer=…&haerte=…), Zurück/Vor im Browser stellt ihn wieder her. */
(function () {
  "use strict";
  var F = window.WuffgutFinder;
  var form = document.getElementById("filter");
  var liste = document.getElementById("liste");
  var zaehler = document.getElementById("zaehler");
  var zurueck = document.getElementById("filter-zuruecksetzen");
  if (!F || !form || !liste || !zaehler) return;

  var NAMEN = { groesse: "Hundegröße", dauer: "Kaudauer", haerte: "Härtegrad" };
  var SCHILD = { beispiel: "Beispiel", platzhalter: "Platzhalter", vorschau: "Vorschau" };
  var ZEILEN = [["kaudauer", "Kaudauer"], ["haerte", "Härtegrad"], ["zahnreinigung", "Zahnreinigung"]];

  function ladeDaten() {
    var el = document.getElementById("produktdaten");
    if (!el) return null;
    try { return JSON.parse(el.textContent); } catch (e) { return null; }
  }

  var daten = ladeDaten();
  if (!daten || !Array.isArray(daten.produkte)) return; /* die vorab erzeugten Karten bleiben stehen */
  var groessenNamen = daten.hundegroessen || {};
  var produkte = daten.produkte.filter(function (p) {
    var fehler = F.pruefeProdukt(p);
    if (fehler.length && window.console) console.warn("Wuffgut: Kauartikel übersprungen", p && p.id, fehler.join(", "));
    return fehler.length === 0;
  });

  function el(tag, klasse, text) {
    var e = document.createElement(tag);
    if (klasse) e.className = klasse;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }

  function kaestchen(n) {
    var s = el("span", "kaestchen");
    s.setAttribute("aria-hidden", "true");
    for (var i = 1; i <= 5; i++) s.appendChild(el("i", i <= n ? "voll" : ""));
    return s;
  }

  function karte(p, f) {
    var mitLink = typeof p.url === "string" && p.url.length > 0;
    var k = el(mitLink ? "a" : "div", "produkt");
    if (mitLink) k.setAttribute("href", p.url + F.filterAlsQuery(f || {})); /* Filter reisen mit, damit \"Zurück zum Finder\" sie wiederherstellt */
    k.setAttribute("data-id", p.id);

    var foto = el("div", "foto");
    var bild = Array.isArray(p.bilder) && p.bilder[0];
    if (bild) {
      var img = el("img");
      img.setAttribute("src", bild.pfad);
      img.setAttribute("alt", bild.alt || "");
      img.setAttribute("loading", "lazy");
      img.setAttribute("decoding", "async");
      if (bild.breite) img.setAttribute("width", String(bild.breite));
      if (bild.hoehe) img.setAttribute("height", String(bild.hoehe));
      foto.appendChild(img);
    } else {
      foto.setAttribute("role", "img");
      foto.setAttribute("aria-label", "Platzhalter für Produktfoto");
      foto.appendChild(el("span", "hinweis", "Foto folgt"));
    }
    if (SCHILD[p.status]) foto.insertBefore(el("span", "schild", SCHILD[p.status]), foto.firstChild);
    k.appendChild(foto);

    var groessen = p.hundegroessen.map(function (g) { return (groessenNamen[g] && groessenNamen[g].name) || g; });
    k.appendChild(el("span", "kat", "Kauspaß · für " + groessen.join(", ")));
    k.appendChild(el("h3", null, p.name));

    var bew = el("div", "bewertung kompakt");
    ZEILEN.forEach(function (z) {
      var w = p[z[0]];
      var zeile = el("div", "skala-zeile");
      zeile.appendChild(el("span", "skala-name", z[1]));
      zeile.appendChild(kaestchen(w));
      zeile.appendChild(el("span", "skala-zahl", w + " von 5"));
      bew.appendChild(zeile);
    });
    k.appendChild(bew);
    if (!mitLink) k.appendChild(el("p", "klein leise", "Detailseite folgt"));
    return k;
  }

  function leseFormular() {
    var f = { groesse: "", dauer: "", haerte: "" };
    Object.keys(f).forEach(function (k) {
      var e = form.querySelector('input[name="' + k + '"]:checked');
      f[k] = e && F.FILTER[k].werte.indexOf(e.value) >= 0 ? e.value : "";
    });
    return f;
  }

  function setzeFormular(f) {
    Object.keys(f).forEach(function (k) {
      var ziel = form.querySelector('input[name="' + k + '"][value="' + (f[k] || "") + '"]');
      if (ziel) ziel.checked = true;
    });
  }

  function beschriftung(k, wert) {
    var e = form.querySelector('input[name="' + k + '"][value="' + wert + '"]');
    var span = e && e.parentNode && e.parentNode.querySelector("span");
    return span ? span.textContent : wert;
  }

  function leer(f) {
    var box = el("div", "finder-leer");
    box.appendChild(el("p", null, "Dazu haben wir gerade nichts. Ändere einen Filter."));
    var alt = F.alternativen(produkte, f);
    if (alt.length) {
      var gelockert = alt.some(function (a) { return a.groesseGelockert; });
      box.appendChild(el("p", "leise", gelockert
        ? "Für diese Hundegröße finden wir nichts. Mit einer anderen Größe gibt es Treffer:"
        : "So gibt es Treffer (deine Hundegröße bleibt, falls du sie gewählt hast):"));
      var ul = el("ul");
      alt.forEach(function (a) {
        var li = el("li");
        var teile = a.ohne.map(function (k) { return NAMEN[k] + " „" + beschriftung(k, f[k]) + "“"; });
        var b = el("button", "knopf leise", "Ohne " + teile.join(" und ") + " (" + a.treffer + (a.treffer === 1 ? " Artikel)" : " Artikel)"));
        b.type = "button";
        b.addEventListener("click", function () { anwenden(a.filter, true); });
        li.appendChild(b);
        ul.appendChild(li);
      });
      box.appendChild(ul);
    }
    return box;
  }

  function zeigen(f) {
    var treffer = F.filtern(produkte, f);
    while (liste.firstChild) liste.removeChild(liste.firstChild);
    if (treffer.length) treffer.forEach(function (p) { liste.appendChild(karte(p, f)); });
    else liste.appendChild(leer(f));
    zaehler.textContent = treffer.length + " von " + produkte.length + (produkte.length === 1 ? " Artikel" : " Artikeln");
    if (zurueck) zurueck.hidden = !(f.groesse || f.dauer || f.haerte);
  }

  function anwenden(f, merken) {
    setzeFormular(f);
    zeigen(f);
    if (merken && window.history && history.pushState) {
      var ziel = location.pathname + F.filterAlsQuery(f) + location.hash;
      if (ziel !== location.pathname + location.search + location.hash) history.pushState(f, "", ziel);
    }
  }

  form.addEventListener("change", function () { anwenden(leseFormular(), true); });
  form.addEventListener("submit", function (e) { e.preventDefault(); });
  if (zurueck) zurueck.addEventListener("click", function () { anwenden({ groesse: "", dauer: "", haerte: "" }, true); });
  window.addEventListener("popstate", function () { anwenden(F.filterAusParametern(new URLSearchParams(location.search)), false); });

  anwenden(F.filterAusParametern(new URLSearchParams(location.search)), false);
})();
