// Wuffgut – Build: erzeugt aus _quellen/ die fertigen, statischen Seiten im Hauptordner.
// Aufruf: node _werkzeuge/build.mjs
// Keine Abhängigkeiten außer Node.js (ab Version 18). Ergebnis ist reines HTML/CSS/JS, geeignet für GitHub Pages.
//
// Quellen:
//   _quellen/daten/site.json        Menü, Fuß, Kontakt, Newsletter, Domain
//   _quellen/daten/kategorien.json  Kategorien (Startseiten-Kacheln, Produktseiten-Texte)
//   _quellen/daten/produkte.json    EINZIGE Produktdatenquelle (Karten, Detailseiten, Finder, Sitemap)
//   _quellen/seiten/*.html          Inhalt je Seite (nur <main>) mit Kopfdaten im Kommentar <!--seite {…} -->
//   _quellen/css/*.css, _quellen/js/*.js
// Bausteine im Seiteninhalt: <!-- @name {json} --> (siehe KOMPONENTEN unten).
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

export const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const Q = path.join(WURZEL, "_quellen");
const lies = (p) => fs.readFileSync(path.join(WURZEL, p), "utf8");
const liesJson = (p) => JSON.parse(lies(p));
const schreib = (p, inhalt) => { const z = path.join(WURZEL, p); fs.mkdirSync(path.dirname(z), { recursive: true }); fs.writeFileSync(z, inhalt); };
const hash = (s) => crypto.createHash("sha256").update(s).digest("hex").slice(0, 10);

export const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Finder-Logik (dieselbe Datei wie im Browser) zum Prüfen der Kauartikel laden
export function ladeFinderLogik() {
  const ctx = { globalThis: {} };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(lies("_quellen/js/finder-logik.js"), ctx);
  return ctx.WuffgutFinder;
}

// ---------------------------------------------------------------- Daten laden und prüfen
// Später durch eine Shop-Schnittstelle ersetzbar: Hauptsache, das Ergebnis hat dieselbe Form.
export function ladeProdukte() { return liesJson("_quellen/daten/produkte.json"); }

const STATUS = new Set(["platzhalter", "beispiel", "vorschau", "aktiv"]);
const TYPEN = new Set(["produkt", "kauartikel", "set"]);
const URL_MUSTER = /^[a-z0-9][a-z0-9-]*\.html$/;

export function pruefeDaten(site, kat, daten, seitenDateien) {
  const F = ladeFinderLogik();
  const fehler = [];
  const katIds = new Set(kat.kategorien.map((k) => k.id));
  const ids = new Set(), urls = new Set();
  for (const p of daten.produkte) {
    const w = (m) => fehler.push(`Produkt ${p.id || "?"}: ${m}`);
    if (!p.id || !/^[a-z0-9][a-z0-9-]*$/.test(p.id)) w("id fehlt oder ungültig");
    if (ids.has(p.id)) w("id doppelt"); ids.add(p.id);
    if (!STATUS.has(p.status)) w("status unbekannt");
    if (!TYPEN.has(p.typ)) w("typ unbekannt");
    if (!katIds.has(p.kategorie)) w("kategorie unbekannt");
    if (p.url !== null) {
      if (!URL_MUSTER.test(p.url || "")) w("url ungültig");
      if (urls.has(p.url)) w("url doppelt"); urls.add(p.url);
      if (seitenDateien.includes(p.url)) w("url kollidiert mit einer Inhaltsseite");
    }
    if (p.preis !== null && !(p.preis && typeof p.preis.betrag === "number" && p.preis.betrag > 0 && p.preis.waehrung === "EUR")) w("preis muss null oder {betrag, waehrung:\"EUR\"} sein");
    if (p.status === "aktiv" && !p.preis) w("aktive Produkte brauchen einen Preis");
    for (const b of p.bilder || []) if (!b.pfad || !fs.existsSync(path.join(WURZEL, b.pfad))) w("Bild fehlt: " + (b && b.pfad));
    if (p.typ === "kauartikel") for (const f of F.pruefeProdukt(p)) w(f);
  }
  return fehler;
}

// ---------------------------------------------------------------- Bilder
const BILDORDNER = path.join(WURZEL, "bilder", "web");
function variantenListe() {
  const v = {};
  if (!fs.existsSync(BILDORDNER)) return v;
  for (const d of fs.readdirSync(BILDORDNER)) {
    const m = d.match(/^(.+)-(\d+)w\.(webp|avif|png|jpg)$/);
    if (!m) continue;
    (v[m[1]] ||= []).push({ datei: "bilder/web/" + d, breite: Number(m[2]), typ: m[3] });
  }
  for (const k of Object.keys(v)) v[k].sort((a, b) => a.breite - b.breite);
  return v;
}

// <img src="bilder/x.jpg"> -> <picture> mit WebP-Varianten, sobald es welche gibt
function bilderVeredeln(html, varianten, basis) {
  return html.replace(/<img ([^>]*?)src="(bilder\/([a-z0-9-]+)\.(?:jpe?g|png))"([^>]*)>/g, (alles, vor, src, name, nach) => {
    const attrs = vor + nach;
    if (/srcset=/.test(attrs) || /data-ohne-varianten/.test(attrs)) return alles;
    let img = `<img ${vor}src="${basis}${src}"${nach}>`;
    if (!/decoding=/.test(attrs) && !/fetchpriority="high"/.test(attrs)) img = img.replace(/<img /, '<img decoding="async" ');
    const webp = (varianten[name] || []).filter((x) => x.typ === "webp");
    if (!webp.length) return img;
    const sizes = (attrs.match(/sizes="([^"]*)"/) || [])[1] || "100vw";
    const srcset = webp.map((x) => `${basis}${x.datei} ${x.breite}w`).join(", ");
    return `<picture><source type="image/webp" srcset="${srcset}" sizes="${sizes}">${img}</picture>`;
  });
}

function logoNav(basis) {
  const da = (d) => fs.existsSync(path.join(WURZEL, d));
  if (da("bilder/web/logo-44w.webp") && da("bilder/web/logo-88w.webp") && da("bilder/web/logo-88w.png"))
    return `<picture><source type="image/webp" srcset="${basis}bilder/web/logo-44w.webp 1x, ${basis}bilder/web/logo-88w.webp 2x"><img src="${basis}bilder/web/logo-88w.png" width="44" height="44" alt=""></picture>`;
  return `<img src="${basis}bilder/logo-64.png" width="44" height="44" alt="">`;
}

// ---------------------------------------------------------------- CSS und JS bündeln
const CSS_REIHENFOLGE = ["variables", "fonts", "base", "layout", "components", "shop", "finder", "hilfsklassen"];
export function cssMinimieren(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ")
    .replace(/\s*([{};,])\s*/g, "$1").replace(/:\s+/g, ":").replace(/;}/g, "}").trim();
}
function jsMinimieren(js) {
  return js.replace(/^\s*\/\*[\s\S]*?\*\/\s*$/gm, "").split("\n").map((z) => z.trim()).filter((z) => z && !z.startsWith("//")).join("\n");
}
function assetsBauen() {
  const css = CSS_REIHENFOLGE.map((n) => lies(`_quellen/css/${n}.css`)).join("\n");
  const cssMin = "/* Wuffgut – erzeugt aus _quellen/css (lesbare Fassung dort) */\n" + cssMinimieren(css) + "\n";
  const finder = jsMinimieren(lies("_quellen/js/finder-logik.js") + "\n" + lies("_quellen/js/produkt-quelle.js") + "\n" + lies("_quellen/js/finder.js")) + "\n";
  const seite = jsMinimieren(lies("_quellen/js/newsletter-quelle.js") + "\n" + lies("_quellen/js/seite.js")) + "\n";
  schreib("assets/wuffgut.min.css", cssMin);
  schreib("assets/finder.min.js", finder);
  schreib("assets/seite.min.js", seite);
  return { css: hash(cssMin), finder: hash(finder), seite: hash(seite) };
}

// ---------------------------------------------------------------- Sicherheit (Meta-Angaben, siehe _entwicklung/SICHERHEIT.md)
export const CSP = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'self'; object-src 'none'";

// ---------------------------------------------------------------- Bausteine
const PFOTE = '<svg viewBox="0 0 64 64" fill="currentColor" aria-hidden="true"><ellipse cx="32" cy="43" rx="14" ry="12"/><ellipse cx="13" cy="27" rx="6" ry="8"/><ellipse cx="25" cy="15" rx="6" ry="8"/><ellipse cx="39" cy="15" rx="6" ry="8"/><ellipse cx="51" cy="27" rx="6" ry="8"/></svg>';
const KORB = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 4h2l2.4 11h10.2L20 8H6.2"/><circle cx="9" cy="20" r="1.5"/><circle cx="17" cy="20" r="1.5"/></svg>';
const ZU = { kauspass: "Zum Kauspaß", trockenfutter: "Zum Trockenfutter", zubehoer: "Zum Zubehör", pflege: "Zur Pflege", training: "Zum Training" };
const SCHILD = { platzhalter: "Platzhalter", beispiel: "Beispiel", vorschau: "Vorschau" };

const preisText = (p) => p.preis ? p.preis.betrag.toFixed(2).replace(".", ",") + " €" : null;

function fotoPlatzhalter(p, mitPfote = true) {
  const b = (p.bilder || [])[0];
  const schild = SCHILD[p.status] ? `<span class="schild">${SCHILD[p.status]}</span>` : "";
  if (b) return `<div class="foto">${schild}<img src="${esc(b.pfad)}" alt="${esc(b.alt || "")}"${b.breite ? ` width="${b.breite}" height="${b.hoehe}"` : ""} loading="lazy"></div>`;
  return `<div class="foto" role="img" aria-label="Platzhalter für Produktfoto">${schild}${mitPfote ? PFOTE : ""}<span class="hinweis">Foto folgt</span></div>`;
}

function produktkarte(p, kat) {
  const k = kat.kategorien.find((x) => x.id === p.kategorie);
  const preis = preisText(p) || "Preis folgt";
  const tag = p.url ? `a class="produkt" href="${esc(p.url)}"` : 'div class="produkt"';
  return `<${tag}>${fotoPlatzhalter(p)}<span class="kat">${esc(k.name)}</span><h3>${esc(p.name)}</h3><span class="preis">${esc(preis)}</span></${p.url ? "a" : "div"}>`;
}

function kaestchen(n) {
  let s = "";
  for (let i = 1; i <= 5; i++) s += i <= n ? '<i class="voll"></i>' : "<i></i>";
  return `<span class="kaestchen" aria-hidden="true">${s}</span>`;
}
function groessenText(p, daten, liste = false) {
  const n = p.hundegroessen.map((g) => daten.hundegroessen[g][liste ? "name" : "plural"]);
  if (liste) return n.join(", ");
  const satz = n.length > 1 ? n.slice(0, -1).join(", ") + " und " + n[n.length - 1] : n[0];
  return satz.charAt(0).toUpperCase() + satz.slice(1) + " Hunde";
}
const ZEILEN = [["kaudauer", "Kaudauer"], ["haerte", "Härtegrad"], ["zahnreinigung", "Zahnreinigung"]];
function finderKarte(p, daten) {
  const zeilen = ZEILEN.map(([f, name]) => `<div class="skala-zeile"><span class="skala-name">${name}</span>${kaestchen(p[f])}<span class="skala-zahl">${p[f]} von 5</span></div>`).join("");
  const tag = p.url ? `a class="produkt" href="${esc(p.url)}" data-id="${esc(p.id)}"` : `div class="produkt" data-id="${esc(p.id)}"`;
  return `<${tag}>${fotoPlatzhalter(p, false)}<span class="kat">Kauspaß · für ${esc(groessenText(p, daten, true))}</span><h3>${esc(p.name)}</h3><div class="bewertung kompakt">${zeilen}</div>${p.url ? "" : '<p class="klein leise">Detailseite folgt</p>'}</${p.url ? "a" : "div"}>`;
}

function brotkrumen(liste, inBuehne, basis) {
  const teile = liste.map((t, i) => i === liste.length - 1 || !t.url ? `<li aria-current="page">${esc(t.name)}</li>` : `<li><a href="${link(t.url, basis)}">${esc(t.name)}</a></li>`);
  return `<nav class="brotkrumen${inBuehne ? " in-buehne" : ""}" aria-label="Brotkrumen"><ol>${teile.join("")}</ol></nav>`;
}

function link(url, basis) {
  if (!basis || /^(https?:|mailto:|#)/.test(url)) return url;
  if (url === "./") return "/";
  return "/" + url.replace(/^\.\//, "");
}

function kontaktWerte(site) {
  const k = site.kontakt;
  return {
    whatsapp: k.whatsapp ? `<a href="https://wa.me/${esc(k.whatsapp)}">WhatsApp-Chat öffnen</a>` : '<span class="platzhalter">WhatsApp-Nummer folgt</span>',
    instagram: k.instagram ? `<a href="https://www.instagram.com/${esc(k.instagram)}/">@${esc(k.instagram)}</a>` : '<span class="platzhalter">Instagram-Profil folgt</span>',
    email: k.email ? `<a href="mailto:${esc(k.email)}">${esc(k.email)}</a>` : '<span class="platzhalter">E-Mail-Adresse folgt</span>'
  };
}

const KOMPONENTEN = {
  brotkrumen: (a, c) => brotkrumen(c.meta.brotkrumen || [], a.inBuehne, c.basis),
  produktkarte: (a, c) => {
    const p = c.daten.produkte.find((x) => x.url === a.url || x.id === a.id);
    if (!p) throw new Error("Produktkarte: kein Produkt zu " + JSON.stringify(a));
    return produktkarte(p, c.kat);
  },
  kategorien: (a, c) => '<div class="kategorien">\n' + c.kat.kategorien.map((k) =>
    `    <a class="kategorie" href="${k.url}"><span class="symbol">${k.symbol}</span><h3>${esc(k.name)}</h3><p>${esc(k.text)}</p><span class="weiter">Ansehen →</span></a>`).join("\n") + "\n  </div>",
  sets: (a, c) => '<div class="sets">' + c.daten.produkte.filter((p) => p.typ === "set").map((p) =>
    `<a class="set" href="${esc(p.url)}"><span class="schild">${esc(p.schild)}</span><h3>${esc(p.name)}</h3><p>${esc(p.beschreibung)}</p><span class="weiter">Set ansehen →</span></a>`).join("") + "</div>",
  newsletter: (a, c) => {
    const n = c.site.newsletter, aus = n.aktiv ? "" : " disabled";
    const nk = liesJson("_quellen/daten/newsletter-konfiguration.json");
    /* nur Schalter, nie Zugangsdaten */
    const nkJson = JSON.stringify({ aktiv: !!(n.aktiv && nk.aktiv), shopify: { anmeldeweg: nk.shopify.anmeldeweg } }).replace(/</g, "\\u003c");
    return `<form class="formular" action="${n.aktiv && n.action ? esc(n.action) : "#newsletter"}" method="post" aria-describedby="nl-hinweis" novalidate data-newsletter>
    <label for="nl-mail">Deine E-Mail-Adresse</label>
    <div class="zeile"><input id="nl-mail" name="email" type="email" autocomplete="email" placeholder="du@beispiel.de" required maxlength="254" aria-describedby="nl-meldung"${aus}><button class="knopf" type="submit"${aus}>Anmelden</button></div>
    <div class="falle" aria-hidden="true"><label for="nl-website">Dieses Feld bitte leer lassen</label><input id="nl-website" name="website" type="text" tabindex="-1" autocomplete="off"${aus}></div>
    <p class="meldung" id="nl-meldung" role="status"></p>
    <p class="einwilligung">Hinweise zum Datenschutz stehen in der <a href="${link("datenschutz.html", c.basis)}">Datenschutzerklärung</a>.</p>
    <p class="hinweis" id="nl-hinweis">${n.aktiv ? "" : 'Die Newsletter-Anmeldung ist noch nicht freigeschaltet. Sie startet, sobald der Versand eingerichtet ist.'}</p>
  </form>
  <script type="application/json" id="newsletter-konfiguration">${nkJson}</script>`;
  },
  "kontakt-kurz": (a, c) => {
    const k = kontaktWerte(c.site);
    return `<div class="kanaele">
    <div class="kanal"><h3>WhatsApp</h3><p>Kurze Frage zu einem Produkt? Ab in den Chat.</p><p>${k.whatsapp}</p><a href="kontakt.html#whatsapp">Zum Kontakt →</a></div>
    <div class="kanal"><h3>Instagram</h3><p>Hundefotos, neue Produkte und ein Blick hinter die Kulissen.</p><p>${k.instagram}</p><a href="kontakt.html#instagram">Zum Kontakt →</a></div>
    <div class="kanal"><h3>Häufige Fragen</h3><p>Versand, Bezahlen, Rücksendung: Die Antworten stehen gesammelt an einem Ort.</p><a href="faq.html">Zu den FAQ →</a></div>
  </div>`;
  },
  "kontakt-karten": (a, c) => {
    const s = c.site.kontakt, k = kontaktWerte(c.site);
    const chat = s.whatsapp ? `<a class="knopf" href="https://wa.me/${esc(s.whatsapp)}">Chat starten</a>` : '<span class="knopf" aria-disabled="true">Chat starten (folgt)</span>';
    const profil = s.instagram ? `<a class="knopf leise" href="https://www.instagram.com/${esc(s.instagram)}/">Zum Profil</a>` : '<span class="knopf leise" aria-disabled="true">Zum Profil (folgt)</span>';
    return `<div class="kanaele">
    <div class="kanal" id="whatsapp"><h2>WhatsApp</h2><p>Der schnellste Weg für kurze Fragen.</p><p>${k.whatsapp}</p>${chat}</div>
    <div class="kanal" id="mail"><h2>E-Mail</h2><p>Für alles, was etwas länger ist.</p><p>${k.email}</p></div>
    <div class="kanal" id="instagram"><h2>Instagram</h2><p>Hundefotos, neue Produkte und ein Blick hinter die Kulissen.</p><p>${k.instagram}</p>${profil}</div>
  </div>`;
  },
  "finder-filter": (a, c) => {
    const gruppe = (name, legende, optionen) => `<fieldset><legend>${legende}</legend>\n` + optionen.map(([w, t], i) =>
      `      <label><input type="radio" name="${name}" value="${w}"${i === 0 ? " checked" : ""}><span>${esc(t)}</span></label>`).join("\n") + "\n    </fieldset>";
    const kau = c.daten.produkte.filter((p) => p.typ === "kauartikel");
    return `<form class="filter" id="filter" aria-label="Kauartikel filtern">
    ${gruppe("groesse", "Hundegröße", [["", "Alle"], ["klein", "Klein"], ["mittel", "Mittel"], ["gross", "Groß & schwer"]])}
    ${gruppe("dauer", "Kaudauer", [["", "Egal"], ["kurz", "Eher kurz"], ["mittel", "Mittel"], ["lang", "Eher lang"]])}
    ${gruppe("haerte", "Härtegrad", [["", "Egal"], ["weich", "Eher weich"], ["mittel", "Mittel"], ["hart", "Eher hart"]])}
    <div class="filter-fuss"><p class="filter-zaehler" id="zaehler" aria-live="polite">${kau.length} von ${kau.length} Artikeln</p><button class="knopf leise filter-zuruecksetzen" id="filter-zuruecksetzen" type="button" hidden>Alle Filter zurücksetzen</button></div>
  </form>`;
  },
  "finder-liste": (a, c) => {
    const kau = c.daten.produkte.filter((p) => p.typ === "kauartikel");
    const oeffentlich = {
      hundegroessen: Object.fromEntries(Object.entries(c.daten.hundegroessen).map(([k, v]) => [k, { name: v.name }])),
      produkte: kau.map((p) => ({ id: p.id, status: p.status, name: p.name, url: p.url, bilder: p.bilder, hundegroessen: p.hundegroessen, kaudauer: p.kaudauer, haerte: p.haerte, zahnreinigung: p.zahnreinigung }))
    };
    const json = JSON.stringify(oeffentlich).replace(/</g, "\\u003c");
    const sk = liesJson("_quellen/daten/shop-konfiguration.json");
    /* nur Schalter und Metafeld-Zuordnung, nie Zugangsdaten */
    const shopKonfig = JSON.stringify({ quelle: sk.quelle, shopify: { aktiv: sk.shopify.aktiv, metafelder: sk.shopify.metafelder } }).replace(/</g, "\\u003c");
    return `<h2 class="sr">Passende Kauartikel</h2>
  <div class="raster" id="liste">${kau.map((p) => finderKarte(p, c.daten)).join("")}</div>
  <script type="application/json" id="produktdaten">${json}</script>
  <script type="application/json" id="shop-konfiguration">${shopKonfig}</script>`;
  }
};

function bausteineEinsetzen(inhalt, ctx) {
  return inhalt.replace(/<!-- @([a-z-]+)(?: (\{.*?\}))? -->/g, (m, name, json) => {
    const f = KOMPONENTEN[name];
    if (!f) throw new Error(`Unbekannter Baustein @${name} in ${ctx.datei}`);
    return f(json ? JSON.parse(json) : {}, ctx);
  });
}

// ---------------------------------------------------------------- Strukturierte Daten (nur echte, sichtbare Angaben)
function strukturierteDaten(ctx) {
  const { meta, site, datei } = ctx;
  const url = seitenUrl(site, datei);
  const graph = [];
  if (datei === "index.html") {
    graph.push({ "@type": "Organization", "@id": site.domain + "/#organisation", name: site.name, url: site.domain + "/", logo: site.domain + "/" + site.ogBild.pfad, slogan: site.tagline });
    graph.push({ "@type": "WebSite", "@id": site.domain + "/#website", name: site.name, url: site.domain + "/", inLanguage: site.sprache, publisher: { "@id": site.domain + "/#organisation" } });
  }
  if (meta.brotkrumen && meta.brotkrumen.length > 1) {
    graph.push({ "@type": "BreadcrumbList", itemListElement: meta.brotkrumen.map((t, i) => ({ "@type": "ListItem", position: i + 1, name: t.name, item: t.url ? absolut(site, t.url) : url })) });
  }
  if (meta.produkt && meta.produkt.status === "aktiv" && meta.produkt.preis) {
    const p = meta.produkt;
    const prod = { "@type": "Product", name: p.name, sku: p.artikelnummer || undefined, url, description: p.beschreibung || undefined,
      image: (p.bilder || []).map((b) => absolut(site, b.pfad)),
      offers: { "@type": "Offer", price: p.preis.betrag.toFixed(2), priceCurrency: "EUR", url,
        availability: p.verfuegbarkeit === "lieferbar" ? "https://schema.org/InStock" : "https://schema.org/OutOfStock" } };
    graph.push(prod);
  }
  if (meta.aktiveProdukte && meta.aktiveProdukte.length) {
    graph.push({ "@type": "ItemList", itemListElement: meta.aktiveProdukte.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: absolut(site, p.url), name: p.name })) });
  }
  if (!graph.length || meta.index === false) return "";
  return `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c")}</script>\n`;
}
const absolut = (site, u) => site.domain + "/" + (u === "./" ? "" : u.replace(/^\.\//, ""));
const seitenUrl = (site, datei) => site.domain + "/" + (datei === "index.html" ? "" : datei);

// ---------------------------------------------------------------- Seitenrahmen
function rahmen(ctx, inhalt) {
  const { meta, site, datei, v, basis } = ctx;
  const url = seitenUrl(site, datei);
  const L = (u) => link(u, basis);
  const nav = site.hauptmenue.map((m) => `<a href="${L(m.url)}"${meta.nav === m.id ? ' aria-current="page"' : ""}>${esc(m.name)}</a>`).join("");
  const fuss = site.fuss.map((s) => `    <div><h2>${esc(s.titel)}</h2><ul>${s.links.map((l) => `<li><a href="${L(l.url)}">${esc(l.name)}</a></li>`).join("")}</ul></div>`).join("\n");
  const skripte = (meta.skripte || []).map((s) => `<script src="${basis}assets/${s}.min.js?v=${v[s]}" defer></script>\n`).join("");
  const robots = meta.index === false ? '<meta name="robots" content="noindex">\n' : `<link rel="canonical" href="${url}">\n`;
  const weiter = meta.weiterleitung ? `<meta http-equiv="refresh" content="0; url=${esc(meta.weiterleitung)}">\n` : "";
  const og = site.ogBild;
  return `<!DOCTYPE html>
<html lang="${site.sprache}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="referrer" content="strict-origin-when-cross-origin">
<title>${esc(meta.titel)}</title>
<meta name="description" content="${esc(meta.beschreibung)}">
${robots}${weiter}<meta property="og:type" content="website">
<meta property="og:locale" content="${site.locale}">
<meta property="og:site_name" content="${esc(site.name)}">
<meta property="og:title" content="${esc(meta.titel)}">
<meta property="og:description" content="${esc(meta.beschreibung)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${site.domain}/${og.pfad}">
<meta property="og:image:type" content="${og.typ}">
<meta property="og:image:width" content="${og.breite}">
<meta property="og:image:height" content="${og.hoehe}">
<meta property="og:image:alt" content="${esc(og.alt)}">
<meta name="twitter:card" content="summary">
<meta name="theme-color" content="${site.themeColor}">
<link rel="preload" href="${basis}fonts/dm-sans-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${basis}fonts/cormorant-garamond-500-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${basis}assets/wuffgut.min.css?v=${v.css}">
<link rel="icon" type="image/png" sizes="64x64" href="${basis}bilder/logo-64.png">
<link rel="icon" href="${basis}favicon.ico" sizes="any">
<script src="${basis}assets/seite.min.js?v=${v.seite}" defer></script>
${skripte}${strukturierteDaten(ctx)}</head>
<body>
<a class="sprunglink" href="#inhalt">Zum Inhalt springen</a>
${meta.band === false ? "" : `<p class="band">${esc(site.band)}</p>\n`}<header class="kopf"><div class="huelle">
  <a class="marke" href="${L("./")}">${logoNav(basis)}Wuffgut</a>
  <nav class="hauptmenue" aria-label="Hauptmenü">${nav}</nav>
  <a class="korb-link" href="${L("warenkorb.html")}"${meta.korbAktiv ? ' aria-current="page"' : ""}>${KORB}Warenkorb (<span data-korb-anzahl>${site.warenkorbAnzahl}</span>)</a>
</div></header>
<main id="inhalt" tabindex="-1">
${inhalt.trim()}
</main>
<footer class="fuss"><div class="huelle">
  <div class="spalten">
    <div><a class="marke" href="${L("./")}">${PFOTE}${esc(site.name)}</a><p class="tagline">${esc(site.tagline)}</p></div>
${fuss}
  </div>
  <div class="unten"><span>© ${site.jahr} ${esc(site.name)}</span><span>wuffgut.de</span></div>
</div></footer>
</body>
</html>
`;
}

// ---------------------------------------------------------------- Produktseiten aus den Daten
function eckdatenWert(p, label) {
  const feld = { "Artikelnummer": "artikelnummer", "Grundpreis": "grundpreis", "Material": "material", "Proteinquelle": "proteinquelle",
    "Inhaltsstoffe": "inhaltsstoffe", "Zusammensetzung": "inhaltsstoffe", "Allergene": "allergene", "Sicherheitshinweise": "sicherheitshinweise" }[label];
  const w = feld ? p[feld] : null;
  return w ? esc(typeof w === "object" ? JSON.stringify(w) : w) : '<span class="platzhalter">folgt</span>';
}
const eckdaten = (p, labels) => `<dl class="eckdaten mt-28">\n${labels.map((l) => `      <div><dt>${esc(l)}</dt><dd>${eckdatenWert(p, l)}</dd></div>`).join("\n")}\n    </dl>`;
const KAUFHINWEIS = '<p class="kleingedruckt"><span class="platzhalter">Platzhalter</span> Bestellen geht erst, wenn der Shop angebunden ist.</p>';
const VORTEILE = '<ul class="vorteile"><li>Ausgesucht von einem Hundemenschen</li><li>Gesetzliches 14-Tage-Widerrufsrecht</li><li>Fragen? Wir antworten persönlich: <a href="kontakt.html">Kontakt</a></li></ul>';

function produktSeite(p, ctx) {
  const k = ctx.kat.kategorien.find((x) => x.id === p.kategorie);
  const ps = k.produktseite;
  const preis = preisText(p);
  const preisHtml = preis ? esc(preis) : (p.typ === "set" ? '<span class="platzhalter">Set-Preis folgt mit dem Shop</span>' : (p.typ === "kauartikel" ? '<span class="platzhalter">Preis folgt</span>' : "Preis folgt"));
  const krumen = [{ name: "Start", url: "./" }, { name: k.name, url: k.url }];
  if (p.typ === "kauartikel") krumen.push({ name: "Kauartikel-Finder", url: "kauartikel-finder.html" });
  krumen.push({ name: p.name });
  let rechts;
  if (p.typ === "kauartikel") {
    const zeile = (f) => {
      const sk = ctx.daten.skalen[f], n = p[f];
      const eigen = p.skalaHinweise && p.skalaHinweise[f];
      let h = esc(eigen || (f === "zahnreinigung" ? "Hilft durch Reibung beim Kauen, ersetzt keine Zahnpflege." : `Stufe: ${sk.stufen[n - 1]}.`));
      if (f === "kaudauer") h += ' <span class="platzhalter">Angabe folgt von Malte</span>';
      return `      <div class="skala-zeile"><span class="skala-name">${esc(sk.nameLang)}</span>${kaestchen(n)}<span class="skala-zahl">${n} von 5</span><span class="skala-hilfe">${h}</span></div>`;
    };
    rechts = `<p class="dachzeile mb-10">${esc(k.name)}</p>
    <h1>${esc(p.name)}</h1>
    <p class="preis">${preisHtml}</p>
    <div class="bewertung mt-22" role="group" aria-label="Bewertung des Kauartikels">
      <h2>So kaut sich das</h2>
${["kaudauer", "haerte", "zahnreinigung"].map(zeile).join("\n")}
      <div class="skala-zeile"><span class="skala-name">Passt für</span><span class="skala-wert">${esc(groessenText(p, ctx.daten))}</span></div>
    </div>
    ${p.sicherheitshinweise ? `<p class="nutzen"><strong>Wichtig:</strong> ${esc(p.sicherheitshinweise)}</p>` : ""}
    <div class="platzhalter-box mt-24"><span class="schild">${SCHILD[p.status] || "Hinweis"}</span><p class="mt-10">${p.beschreibung ? esc(p.beschreibung) : "Produktbeschreibung folgt: Material, Herkunft, Größen, Hinweise. Alle Angaben kommen vom Hersteller oder aus eigenem Test, nichts wird geschätzt."}</p></div>
    <form class="kaufen"><button class="knopf" type="button" disabled>In den Warenkorb</button><a class="knopf leise" href="kauartikel-finder.html">Zurück zum Finder</a></form>
    ${KAUFHINWEIS}
    ${eckdaten(p, ["Artikelnummer", "Material", "Proteinquelle", "Inhaltsstoffe", "Allergene", "Grundpreis", "Lieferzeit"])}`;
  } else if (p.typ === "set") {
    rechts = `<p class="dachzeile mb-10">Set · ${esc(p.schild)}</p>
    <h1>${esc(p.name)}</h1>
    <p class="preis">${preisHtml}</p>
    <p class="kleingedruckt">Vorschau: Dieses Set ist noch nicht bestellbar.</p>
    <p class="mt-20">${esc(p.beschreibung)}</p>
    <div class="platzhalter-box mt-24"><span class="schild">Vorschau</span><p class="mt-10">Was genau im Set steckt, steht hier, sobald die Produkte ausgesucht sind. Alle Angaben kommen vom Hersteller und vom Shop, nichts wird geschätzt.</p></div>
    <form class="kaufen"><button class="knopf" type="button" disabled>In den Warenkorb</button><a class="knopf leise" href="${k.url}">${ZU[k.id]}</a></form>
    ${KAUFHINWEIS}
    ${eckdaten(p, ["Set-Inhalt", "Grundpreis", "Artikelnummer", "Lieferzeit"])}`;
  } else {
    rechts = `<p class="dachzeile mb-10">${esc(k.name)}</p>
    <h1>${esc(p.name)}</h1>
    <p class="preis">${preisHtml}</p>
    <p class="kleingedruckt"><span class="platzhalter">Hinweis zu Umsatzsteuer und Versandkosten folgt</span> · <a href="versand.html">Versand &amp; Zahlung</a></p>
    <div class="platzhalter-box mt-24"><span class="schild">${SCHILD[p.status] || "Hinweis"}</span><p class="mt-10">${p.beschreibung ? esc(p.beschreibung) : esc(ps.beschreibungHinweis)}</p></div>
    <p class="nutzen"><strong>Darum lohnt es sich:</strong> Unsere Beschreibung sagt dir ehrlich, was drinsteckt und für welchen Hund es passt. So bestellst du ohne Rätselraten.</p>
    <form class="kaufen" action="warenkorb.html" method="get">
      <label class="menge" for="menge">Menge <input id="menge" name="menge" type="number" min="1" value="1" disabled></label>
      <button class="knopf" type="submit" disabled>In den Warenkorb</button>
      <a class="knopf leise" href="warenkorb.html">Zum Warenkorb</a>
    </form>
    ${KAUFHINWEIS}
    ${VORTEILE}
    ${eckdaten(p, ps.eckdaten)}`;
  }
  const mehr = p.typ === "kauartikel"
    ? `<div class="kopfzeile"><span class="nummer">Mehr davon</span><h2>Noch mehr <em>Kauspaß</em></h2></div>
  <div class="aufrufe mt-0"><a class="knopf" href="kauartikel-finder.html">Zum Kauartikel-Finder</a><a class="knopf leise" href="kauspass.html">Alle aus Kauspaß</a></div>`
    : `<div class="kopfzeile"><span class="nummer">Mehr davon</span><h2>${ps.mehrTitel}</h2></div>
  <div class="aufrufe mt-0"><a class="knopf" href="${k.url}">Alle aus ${esc(k.name)}</a></div>`;
  const inhalt = `<div class="huelle"><!-- @brotkrumen --></div>
<section class="huelle produktseite">
  ${fotoPlatzhalter(p, p.typ !== "kauartikel")}
  <div>
    ${rechts}
  </div>
</section>
<section class="abschnitt creme"><div class="huelle">
  ${mehr}
</div></section>`;
  const titel = `${p.name} · ${k.name} · Wuffgut`;
  const beschreibung = p.typ === "kauartikel"
    ? `${p.name}: Beispiel für die Kauartikel-Bewertung nach Kaudauer, Härtegrad und Zahnreinigung. Angaben folgen.`
    : p.typ === "set" ? `${p.name} bei Wuffgut (Vorschau): ${p.beschreibung}` : `Platzhalter für ein Produkt aus der Kategorie ${k.name} bei Wuffgut. Angaben folgen.`;
  return { titel, beschreibung, index: p.status === "aktiv", nav: k.id, brotkrumen: krumen, produkt: p, inhalt };
}

// ---------------------------------------------------------------- Build-Historie
const HISTORIE = "_werkzeuge/build-historie.json";
const hash256 = (s) => crypto.createHash("sha256").update(s).digest("hex");
function ladeHistorie() {
  try { const h = liesJson(HISTORIE); if (h && typeof h.dateien === "object") return h; } catch { /* erster Build: keine Historie, also wird nichts entfernt */ }
  return { dateien: {} };
}

// ---------------------------------------------------------------- Hauptablauf
export function bauen({ still = false } = {}) {
  const log = (s) => { if (!still) console.log(s); };
  const site = liesJson("_quellen/daten/site.json");
  const kat = liesJson("_quellen/daten/kategorien.json");
  const daten = ladeProdukte();
  const seitenDateien = fs.readdirSync(path.join(Q, "seiten")).filter((d) => d.endsWith(".html"));
  const fehler = pruefeDaten(site, kat, daten, seitenDateien);
  if (fehler.length) throw new Error("Produktdaten fehlerhaft:\n" + fehler.join("\n"));
  const weiterleitungen = liesJson("_quellen/daten/weiterleitungen.json").weiterleitungen;

  const v = assetsBauen();
  const varianten = variantenListe();
  const erzeugt = [];
  const erzeugtHash = {};
  const seiten = [];
  const historie = ladeHistorie();

  const ausgeben = (datei, meta, inhalt) => {
    const basis = datei === "404.html" ? "/" : "";
    const ctx = { site, kat, daten, meta, datei, v, basis };
    let html = rahmen(ctx, bausteineEinsetzen(inhalt, ctx));
    html = bilderVeredeln(html, varianten, basis);
    schreib(datei, html);
    erzeugt.push(datei);
    erzeugtHash[datei] = hash256(html);
    seiten.push({ datei, index: meta.index !== false, titel: meta.titel, ...(meta.weiterleitung ? { weiterleitung: meta.weiterleitung } : {}) });
  };

  for (const d of seitenDateien) {
    const roh = fs.readFileSync(path.join(Q, "seiten", d), "utf8");
    const m = roh.match(/^<!--seite\s*([\s\S]*?)-->\s*/);
    if (!m) throw new Error("Kopfdaten fehlen in _quellen/seiten/" + d);
    const meta = JSON.parse(m[1]);
    const kategorieSeite = kat.kategorien.find((k) => k.url === d);
    if (kategorieSeite) meta.aktiveProdukte = daten.produkte.filter((p) => p.kategorie === kategorieSeite.id && p.status === "aktiv" && p.url);
    ausgeben(d, meta, roh.slice(m[0].length));
  }
  for (const p of daten.produkte.filter((x) => x.url)) {
    const s = produktSeite(p, { site, kat, daten });
    ausgeben(p.url, s, s.inhalt);
  }
  for (const w of weiterleitungen) {
    ausgeben(w.von, { titel: `Umgezogen: ${w.von.replace(/\.html$/, "")} → ${w.name} · Wuffgut`, beschreibung: `Die Seite ${w.von} ist umgezogen. Neue Adresse: ${w.nach}.`, index: false, weiterleitung: w.nach },
      `<section class="abschnitt"><div class="huelle text"><h1 class="seite">Diese Seite ist umgezogen</h1><p class="mt-16">Du wirst gleich weitergeleitet. Falls nicht: <a href="${esc(w.nach)}">${esc(w.name)}</a>.</p></div></section>`);
  }

  // Aufräumen: NUR Dateien entfernen, die ein früherer Build nachweislich selbst erzeugt hat (Eintrag in
  // _werkzeuge/build-historie.json) und die seitdem nicht von Hand verändert wurden (gleicher Inhalts-Hash).
  // Alles andere (manuell angelegte oder geänderte HTML-Dateien, unbekannte Dateien) bleibt unberührt.
  const behalten = [];
  for (const [d, h] of Object.entries(historie.dateien)) {
    if (erzeugt.includes(d)) continue;
    const pfad = path.join(WURZEL, d);
    if (!fs.existsSync(pfad)) continue;
    if (hash256(fs.readFileSync(pfad, "utf8")) === h) {
      fs.unlinkSync(pfad);
      log("entfernt (früher vom Build erzeugt, nicht mehr Teil der Seite): " + d);
    } else {
      behalten.push(d);
      log("BEHALTEN (früher erzeugt, aber von Hand verändert): " + d);
    }
  }
  const unbekannt = fs.readdirSync(WURZEL).filter((x) => x.endsWith(".html") && !erzeugt.includes(x) && !(x in historie.dateien));
  for (const d of unbekannt) log("unverändert gelassen (nicht vom Build erzeugt): " + d);
  schreib(HISTORIE, JSON.stringify({ _hinweis: "Vom Build erzeugte HTML-Dateien mit Inhalts-Hash. Nur diese darf der Build später entfernen, wenn sie nicht mehr erzeugt werden und unverändert sind. Nicht von Hand bearbeiten.", dateien: Object.fromEntries(Object.entries({ ...Object.fromEntries(behalten.map((d) => [d, historie.dateien[d]])), ...erzeugtHash }).sort(([a], [b]) => a.localeCompare(b))) }, null, 2) + "\n");

  // Sitemap: nur indexierbare Seiten (Platzhalter, Vorschauen, Warenkorb und interne Seiten bleiben draußen)
  const urls = seiten.filter((s) => s.index).map((s) => seitenUrl(site, s.datei)).sort((a, b) => (a === site.domain + "/" ? -1 : b === site.domain + "/" ? 1 : a.localeCompare(b)));
  schreib("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${u}</loc></url>`).join("\n")}\n</urlset>\n`);
  schreib("robots.txt", `User-agent: *\nAllow: /\nSitemap: ${site.domain}/sitemap.xml\n`);
  schreib("_werkzeuge/letzter-build.json", JSON.stringify({ seiten, assets: v, sitemap: urls }, null, 2) + "\n");
  log(`Build fertig: ${erzeugt.length} Seiten, ${urls.length} in der Sitemap.`);
  return { seiten, sitemap: urls, assets: v };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { bauen(); } catch (e) { console.error(e.message); process.exit(1); }
}
