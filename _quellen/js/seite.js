/* Wuffgut – kleines Skript für alle Seiten.
   Misst die echte Höhe des fixierten Kopfs und setzt --kopf-hoehe, damit Sprungmarken (#kategorien, #sets, #newsletter …)
   nicht hinter dem Kopf verschwinden. Ohne JavaScript gelten die Ersatzwerte aus variables.css. */
(function () {
  "use strict";
  var kopf = document.querySelector(".kopf");
  if (!kopf) return;
  var wurzel = document.documentElement;
  function messen() {
    var fixiert = getComputedStyle(kopf).position === "sticky" || getComputedStyle(kopf).position === "fixed";
    wurzel.style.setProperty("--kopf-hoehe", (fixiert ? Math.ceil(kopf.getBoundingClientRect().height) : 0) + "px");
  }
  messen();
  if (window.ResizeObserver) new ResizeObserver(messen).observe(kopf);
  else window.addEventListener("resize", messen);
})();

/* Newsletter: verständliche Meldungen statt Browser-Standardtexten, Honigtopf gegen Bots.
   Solange das Formular gesperrt ist (kein Dienst angebunden), wird nichts gesendet.
   Die eigentliche Prüfung und das Double-Opt-in muss der Newsletter-Dienst auf dem Server machen. */
(function () {
  "use strict";
  var form = document.querySelector("form[data-newsletter]");
  if (!form) return;
  form.addEventListener("submit", function (e) {
    var mail = form.querySelector('input[type="email"]');
    var falle = form.querySelector('input[name="website"]');
    var meldung = form.querySelector(".meldung");
    function stopp(text) { e.preventDefault(); if (meldung) meldung.textContent = text; if (text && mail) mail.focus(); }
    if (!mail || mail.disabled) return stopp("");
    if (falle && falle.value) return stopp("");
    if (!mail.value.trim()) return stopp("Bitte gib deine E-Mail-Adresse ein.");
    if (!mail.checkValidity()) return stopp("Das sieht nicht nach einer E-Mail-Adresse aus. Beispiel: du@beispiel.de");
    var quelle = window.WuffgutNewsletterQuelle;
    if (!quelle || !quelle.istAktiv()) return stopp("Die Newsletter-Anmeldung ist noch nicht freigeschaltet.");
    if (meldung) meldung.textContent = "Einen Moment, die Anmeldung wird gesendet …";
  });
})();

/* Finder-Filter auf Produktseiten: Kommt jemand mit ?groesse=…&dauer=…&haerte=… aus dem Kauartikel-Finder,
   tragen alle Links zurück zum Finder (Zurück-Knopf, Brotkrumen, Aufrufe) dieselben Filter. So bleibt der
   Zustand auch bei den eigenen Knöpfen erhalten (der Browser-Zurück-Knopf stellt ihn ohnehin selbst wieder her).
   Nur bekannte Werte werden übernommen; die Liste muss zu FILTER in finder-logik.js passen (wird automatisch geprüft). */
(function () {
  "use strict";
  var ERLAUBT = { groesse: ["klein", "mittel", "gross"], dauer: ["kurz", "mittel", "lang"], haerte: ["weich", "mittel", "hart"] };
  var params;
  try { params = new URLSearchParams(location.search); } catch (e) { return; }
  var teile = [];
  Object.keys(ERLAUBT).forEach(function (k) {
    var w = params.get(k);
    if (w && ERLAUBT[k].indexOf(w) >= 0) teile.push(k + "=" + encodeURIComponent(w));
  });
  if (!teile.length) return;
  var query = "?" + teile.join("&");
  var links = document.querySelectorAll('a[href="kauartikel-finder.html"]');
  for (var i = 0; i < links.length; i++) links[i].setAttribute("href", "kauartikel-finder.html" + query);
})();
