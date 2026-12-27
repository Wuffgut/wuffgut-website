// Wuffgut – statische Prüfungen der fertigen Seiten (ohne Browser).
// Aufruf: node _werkzeuge/pruefen-statisch.mjs   (Ergebnis als JSON auf der Konsole; pruefen.mjs nutzt prueferStatisch())
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { WURZEL, ladeFinderLogik, ladeProdukte, CSP } from "./build.mjs";

const lies = (p) => fs.readFileSync(path.join(WURZEL, p), "utf8");
const da = (p) => fs.existsSync(path.join(WURZEL, p));

// Was GitHub Pages (Jekyll) veröffentlicht: alles außer _*, .*, und der exclude-Liste in _config.yml
export function veroeffentlichteDateien() {
  const aus = new Set(["AGENTS.md", "README.md", "package.json", "node_modules"]);
  const liste = [];
  const lauf = (rel) => {
    for (const d of fs.readdirSync(path.join(WURZEL, rel), { withFileTypes: true })) {
      if (d.name.startsWith("_") || d.name.startsWith(".") || aus.has(d.name) || d.name.endsWith(".md")) continue;
      const r = rel ? rel + "/" + d.name : d.name;
      if (d.isDirectory()) lauf(r); else liste.push(r);
    }
  };
  lauf("");
  return liste.sort();
}

const attrAlle = (html, tag, attr) => [...html.matchAll(new RegExp(`<${tag}\\b[^>]*?\\s${attr}="([^"]*)"`, "gi"))].map((m) => m[1]);
const ohneSkripte = (html) => html.replace(/<script\b[\s\S]*?<\/script>/gi, "");

function zielDatei(von, href) {
  let u = href.split("#")[0].split("?")[0];
  if (u === "" ) return von;
  if (u === "./" || u === "/") return "index.html";
  u = u.replace(/^\.\//, "").replace(/^\//, "");
  return u;
}

export function prueferStatisch() {
  const E = { bestanden: [], fehler: [], hinweise: [], zahlen: {} };
  const ok = (s) => E.bestanden.push(s), fail = (s) => E.fehler.push(s), info = (s) => E.hinweise.push(s);
  const build = JSON.parse(lies("_werkzeuge/letzter-build.json"));
  const seiten = build.seiten.map((s) => s.datei);
  const html = Object.fromEntries(seiten.map((d) => [d, lies(d)]));
  const ids = Object.fromEntries(seiten.map((d) => [d, new Set(attrAlle(html[d], "[a-z0-9]+", "id"))]));
  const pub = veroeffentlichteDateien();
  E.zahlen.seiten = seiten.length;
  E.zahlen.veroeffentlichteDateien = pub.length;

  // 1 Interne Links, Bilder, Sprungmarken
  let links = 0; const kaputt = [];
  for (const d of seiten) {
    const h = ohneSkripte(html[d]);
    const refs = [...attrAlle(h, "a", "href"), ...attrAlle(h, "link", "href"), ...attrAlle(h, "img", "src"), ...attrAlle(h, "script", "src"),
      ...attrAlle(h, "source", "srcset").flatMap((s) => s.split(",").map((x) => x.trim().split(" ")[0]))];
    for (const r of refs) {
      if (/^(https?:|mailto:|tel:)/.test(r)) continue;
      links++;
      const ziel = zielDatei(d, r);
      if (!da(ziel) || ziel.startsWith("_")) { kaputt.push(`${d} -> ${r}`); continue; }
      const anker = r.includes("#") ? r.split("#")[1] : "";
      if (anker && ziel.endsWith(".html") && ids[ziel] && !ids[ziel].has(anker)) kaputt.push(`${d} -> ${r} (Sprungmarke fehlt)`);
    }
  }
  E.zahlen.interneVerweise = links;
  kaputt.length ? kaputt.forEach((k) => fail("Verweis ins Leere: " + k)) : ok(`Alle ${links} internen Verweise (Links, Bilder, Skripte, CSS, Sprungmarken) zeigen auf vorhandene Dateien.`);

  // CSS-Verweise (Schriften, Bilder)
  const css = lies("assets/wuffgut.min.css");
  const cssUrls = [...css.matchAll(/url\("?([^")]+)"?\)/g)].map((m) => m[1]);
  const cssKaputt = cssUrls.filter((u) => !da(path.posix.normalize("assets/" + u)));
  cssKaputt.length ? fail("CSS verweist auf fehlende Dateien: " + cssKaputt.join(", ")) : ok(`Alle ${cssUrls.length} Datei-Verweise im CSS (5 Schriften, Tannen, Logo) sind vorhanden.`);

  // 2 Überschriften
  for (const d of seiten) {
    const h = ohneSkripte(html[d]).replace(/<footer[\s\S]*<\/footer>/, "");
    const h1 = (h.match(/<h1\b/g) || []).length;
    if (h1 !== 1) fail(`${d}: ${h1} h1-Überschriften (soll genau 1)`);
    const ebenen = [...h.matchAll(/<h([1-6])\b/g)].map((m) => Number(m[1]));
    for (let i = 1; i < ebenen.length; i++) if (ebenen[i] > ebenen[i - 1] + 1) { info(`${d}: Überschrift springt von h${ebenen[i - 1]} auf h${ebenen[i]}`); break; }
  }
  if (!E.fehler.some((f) => f.includes("h1-Überschriften"))) ok(`Jede der ${seiten.length} Seiten hat genau eine h1.`);

  // 3 Titel, Beschreibung, Canonical, Open Graph, noindex, Sitemap
  const titel = {}, beschr = {};
  const sitemap = [...lies("sitemap.xml").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const domain = "https://wuffgut.de";
  let indexiert = 0;
  for (const d of seiten) {
    const h = html[d];
    const t = (h.match(/<title>([^<]*)<\/title>/) || [])[1];
    const b = (h.match(/<meta name="description" content="([^"]*)"/) || [])[1];
    const noindex = /<meta name="robots" content="noindex">/.test(h);
    const url = domain + "/" + (d === "index.html" ? "" : d);
    if (!t) fail(`${d}: Titel fehlt`); else (titel[t] ||= []).push(d);
    if (!b) fail(`${d}: Meta-Beschreibung fehlt`); else (beschr[b] ||= []).push(d);
    for (const og of ["og:type", "og:title", "og:description", "og:url", "og:image", "og:image:alt", "og:site_name", "og:locale"]) if (!h.includes(`property="${og}"`)) fail(`${d}: ${og} fehlt`);
    if (!h.includes(`content="${CSP}"`)) fail(`${d}: Content-Security-Policy fehlt`);
    if (/\sstyle="/.test(ohneSkripte(h))) fail(`${d}: enthält style="…"`);
    for (const m of ohneSkripte(h).matchAll(/<img\b[^>]*>/g)) {
      if (!/\salt="/.test(m[0])) fail(`${d}: Bild ohne alt: ${m[0].slice(0, 80)}`);
      if (!/\swidth="/.test(m[0]) || !/\sheight="/.test(m[0])) fail(`${d}: Bild ohne Abmessungen: ${m[0].slice(0, 80)}`);
    }
    if (noindex) {
      if (sitemap.includes(url)) fail(`${d}: noindex, steht aber in der Sitemap`);
      if (h.includes('rel="canonical"')) info(`${d}: noindex mit canonical`);
    } else {
      indexiert++;
      const c = (h.match(/<link rel="canonical" href="([^"]+)">/) || [])[1];
      if (c !== url) fail(`${d}: canonical ${c} statt ${url}`);
      if (!sitemap.includes(url)) fail(`${d}: indexierbar, fehlt aber in der Sitemap`);
    }
  }
  for (const [t, ds] of Object.entries(titel)) if (ds.length > 1) fail(`Titel doppelt (${ds.join(", ")}): ${t}`);
  for (const [b, ds] of Object.entries(beschr)) if (ds.length > 1) info(`Meta-Beschreibung doppelt (${ds.join(", ")})`);
  for (const u of sitemap) { const d = u === domain + "/" ? "index.html" : u.slice(domain.length + 1); if (!seiten.includes(d)) fail("Sitemap nennt fehlende Seite " + u); }
  E.zahlen.indexierbar = indexiert; E.zahlen.noindex = seiten.length - indexiert; E.zahlen.sitemap = sitemap.length;
  ok(`${indexiert} indexierbare Seiten stehen alle in der Sitemap (${sitemap.length} Einträge), ${seiten.length - indexiert} Seiten tragen noindex und fehlen dort.`);
  if (!E.fehler.some((f) => /Titel (fehlt|doppelt)|canonical|og:/.test(f))) ok("Jede Seite hat einen eigenen Titel, eine Meta-Beschreibung, vollständige Open-Graph-Angaben; indexierbare Seiten ein passendes canonical.");
  if (!E.fehler.some((f) => /style=|Content-Security/.test(f))) ok("Keine style=\"…\"-Angaben im HTML; jede Seite trägt die Content-Security-Policy.");

  // 4 Externe Dienste
  const extern = new Set();
  for (const d of seiten) for (const r of [...attrAlle(ohneSkripte(html[d]), "[a-z]+", "href"), ...attrAlle(ohneSkripte(html[d]), "[a-z]+", "src")]) if (/^https?:/.test(r) && !r.startsWith(domain) && !r.startsWith("https://www.instagram.com/wuffgut/")) extern.add(r);
  for (const f of ["assets/wuffgut.min.css", "assets/finder.min.js", "assets/seite.min.js"]) for (const m of lies(f).matchAll(/https?:\/\/[^\s"')]+/g)) extern.add(f + ": " + m[0]);
  extern.size ? fail("Externe Adressen gefunden: " + [...extern].join(", ")) : ok("Keine externen Dienste: alle Schriften, Bilder, Skripte und Stile kommen von wuffgut.de selbst.");

  // 5 Keine internen Unterlagen öffentlich
  const verdaechtig = pub.filter((f) => /\.(md|mjs|yml|yaml|bundle|zip)$/i.test(f) || /entwurf|uebergabe|_archiv|_quellen|_werkzeuge/i.test(f) || (f.endsWith(".json") ));
  verdaechtig.length ? fail("Möglicherweise interne Dateien öffentlich: " + verdaechtig.join(", ")) : ok(`Veröffentlicht würden nur ${pub.length} Seiten-Dateien (HTML, CSS, JS, Bilder, Schriften, sitemap.xml, robots.txt, CNAME); keine Notizen, Entwürfe, Quell- oder Werkzeugdateien.`);
  E.veroeffentlicht = pub;

  // 6 Keine doppelten Produktdaten
  const daten = ladeProdukte();
  const namenImJs = daten.produkte.filter((p) => lies("assets/finder.min.js").includes(p.name));
  const jsonDateien = pub.filter((f) => f.endsWith(".json"));
  if (namenImJs.length || jsonDateien.length) fail("Produktdaten zusätzlich in " + [...namenImJs.map((p) => "finder.min.js: " + p.name), ...jsonDateien].join(", "));
  else ok("Produktdaten stehen nur in _quellen/daten/produkte.json; Finder-Skript enthält keine Produkte, die Seiten bekommen sie vom Build.");

  // 7 Produkte führen auf die richtige Detailseite
  const F = ladeFinderLogik();
  let geprueft = 0;
  const h1von = (d) => ((html[d] || "").match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1]?.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").trim();
  for (const p of daten.produkte.filter((x) => x.url)) {
    geprueft++;
    if (!seiten.includes(p.url)) { fail(`${p.id}: Detailseite ${p.url} fehlt`); continue; }
    if (h1von(p.url) !== p.name) fail(`${p.id}: Detailseite ${p.url} zeigt „${h1von(p.url)}“ statt „${p.name}“`);
  }
  const finder = html["kauartikel-finder.html"];
  const karten = [...finder.matchAll(/<a class="produkt" href="([^"]+)" data-id="([^"]+)">[\s\S]*?<h3>([^<]+)<\/h3>/g)];
  const kau = daten.produkte.filter((p) => p.typ === "kauartikel");
  if (karten.length !== kau.length) fail(`Finder zeigt ${karten.length} statt ${kau.length} Karten`);
  for (const [, href, id, name] of karten) {
    const p = kau.find((x) => x.id === id);
    if (!p || p.url !== href || p.name !== name) fail(`Finder-Karte ${id}: Link ${href} / Name ${name} passt nicht zu den Daten`);
    else if (h1von(href) !== name) fail(`Finder-Karte ${id}: Detailseite zeigt anderen Namen`);
  }
  const hrefs = new Set(karten.map((k) => k[1]));
  if (karten.length && hrefs.size !== karten.length) fail("Finder: mehrere Karten führen auf dieselbe Seite");
  // Produktkarten auf allen Seiten
  for (const d of seiten) for (const m of html[d].matchAll(/<a class="produkt" href="([^"]+)"[^>]*>[\s\S]*?<h3>([^<]+)<\/h3>/g)) {
    if (h1von(m[1]) !== m[2].replace(/&amp;/g, "&")) fail(`${d}: Karte „${m[2]}“ führt auf ${m[1]} mit anderer Überschrift`);
  }
  if (!E.fehler.some((f) => /Detailseite|Finder-Karte|Karte „/.test(f))) ok(`Alle ${geprueft} Produkte und Sets haben eine eigene Detailseite mit passendem Namen; jede Finder-Karte (${karten.length}) führt auf ihre eigene Seite.`);

  // 8 Filterlogik: alle Kombinationen
  const testdaten = [];
  let n = 0;
  for (const g of [["klein"], ["mittel"], ["gross"], ["klein", "mittel"], ["mittel", "gross"], ["klein", "mittel", "gross"]])
    for (let d = 1; d <= 5; d++) for (let hh = 1; hh <= 5; hh++) testdaten.push({ id: "t" + (n++), name: "T", hundegroessen: g, kaudauer: d, haerte: hh, zahnreinigung: 3, url: "t.html" });
  const stufeSoll = (x, namen) => x <= 2 ? namen[0] : x === 3 ? namen[1] : namen[2];
  const kombis = [];
  for (const g of ["", "klein", "mittel", "gross"]) for (const d of ["", "kurz", "mittel", "lang"]) for (const hh of ["", "weich", "mittel", "hart"]) kombis.push({ groesse: g, dauer: d, haerte: hh });
  let kombiFehler = 0;
  for (const f of kombis) {
    for (const menge of [testdaten, kau]) {
      const ist = F.filtern(menge, f).map((p) => p.id).sort().join();
      const soll = menge.filter((p) => (!f.groesse || p.hundegroessen.includes(f.groesse)) && (!f.dauer || stufeSoll(p.kaudauer, ["kurz", "mittel", "lang"]) === f.dauer) && (!f.haerte || stufeSoll(p.haerte, ["weich", "mittel", "hart"]) === f.haerte)).map((p) => p.id).sort().join();
      if (ist !== soll) { kombiFehler++; if (kombiFehler < 5) fail(`Filter ${JSON.stringify(f)} liefert falsche Treffer`); }
    }
    const q = F.filterAlsQuery(f);
    const zurueck = F.filterAusParametern(new URLSearchParams(q));
    if (JSON.stringify(zurueck) !== JSON.stringify(f)) { kombiFehler++; fail(`URL-Parameter für ${JSON.stringify(f)} gehen verloren (${q})`); }
    if (F.filtern(kau, f).length === 0) for (const a of F.alternativen(kau, f)) if (F.filtern(kau, a.filter).length !== a.treffer || !a.treffer) { kombiFehler++; fail("Alternative falsch bei " + JSON.stringify(f)); }
  }
  // Eindeutigkeit: kein Artikel gleichzeitig in zwei Stufen
  for (const p of testdaten) {
    const inDauer = ["kurz", "mittel", "lang"].filter((s) => F.filtern([p], { groesse: "", dauer: s, haerte: "" }).length);
    const inHaerte = ["weich", "mittel", "hart"].filter((s) => F.filtern([p], { groesse: "", dauer: "", haerte: s }).length);
    if (inDauer.length !== 1 || inHaerte.length !== 1) { kombiFehler++; fail(`Bewertung ${p.kaudauer}/${p.haerte} landet in ${inDauer.join("+")} bzw. ${inHaerte.join("+")}`); }
  }
  const unsinn = F.filterAusParametern(new URLSearchParams("?groesse=riesig&dauer=<script>&haerte=hart"));
  if (unsinn.groesse || unsinn.dauer || unsinn.haerte !== "hart") { kombiFehler++; fail("Ungültige URL-Parameter werden nicht verworfen"); }
  E.zahlen.filterKombinationen = kombis.length;
  if (!kombiFehler) ok(`Alle ${kombis.length} Filterkombinationen geprüft (mit den 3 Beispielartikeln und ${testdaten.length} Testartikeln für jede Bewertung 1 bis 5): richtige Treffer, Bewertung 3 nur in „Mittel“, 1–2 nur kurz/weich, 4–5 nur lang/hart; URL-Parameter hin und zurück verlustfrei, unsinnige Parameter werden verworfen, Vorschläge bei null Treffern stimmen.`);

  // 9 CSS: doppelte Selektoren, !important, ungenutzte Klassen (statisch)
  const quellCss = ["variables", "fonts", "base", "layout", "components", "shop", "finder", "hilfsklassen"].map((d) => lies(`_quellen/css/${d}.css`)).join("\n").replace(/\/\*[\s\S]*?\*\//g, "");
  const wichtig = (quellCss.match(/!important/g) || []).length;
  E.zahlen.important = wichtig;
  info(`!important im CSS: ${wichtig} (nur [hidden] und die Regel für reduzierte Bewegung)`);
  const regeln = {};
  // Nur Regeln der obersten Ebene (keine @media, @font-face, @keyframes); Klammertiefe zählen
  const oben = [];
  for (let i = 0, tiefe = 0, start = 0, sel = ""; i < quellCss.length; i++) {
    const z = quellCss[i];
    if (z === "{") { if (tiefe === 0) { sel = quellCss.slice(start, i).trim(); start = i + 1; } tiefe++; }
    else if (z === "}") { tiefe--; if (tiefe === 0) { if (!sel.startsWith("@")) oben.push([sel, quellCss.slice(start, i)]); start = i + 1; } }
  }
  for (const [selText, body] of oben) {
    for (const sel of selText.split(",").map((s) => s.trim()).filter(Boolean)) {
      if (sel === ":root") continue;
      for (const decl of body.split(";").map((s) => s.trim()).filter(Boolean)) {
        const prop = decl.split(":")[0].trim();
        const key = sel + " { " + prop;
        (regeln[key] ||= []).push(decl);
      }
    }
  }
  const doppelt = Object.entries(regeln).filter(([, v]) => v.length > 1);
  doppelt.length ? doppelt.forEach(([k, v]) => fail("CSS: Eigenschaft mehrfach gesetzt: " + k + " -> " + v.join(" | "))) : ok("CSS: keine Eigenschaft wird für denselben Selektor (außerhalb von Media Queries) doppelt gesetzt.");
  const klassenCss = new Set([...quellCss.matchAll(/\.([a-z][a-z0-9-]*)/g)].map((m) => m[1]).filter((k) => !/^\d/.test(k)));
  const alleTexte = Object.values(html).join("\n") + lies("assets/finder.min.js") + lies("assets/seite.min.js");
  const ungenutzt = [...klassenCss].filter((k) => !new RegExp(`(class="[^"]*\\b${k}\\b|"${k}"|'${k}'|\\.${k}\\b|"${k} |[ "]${k}")`).test(alleTexte));
  E.ungenutzteKlassen = ungenutzt;
  ungenutzt.length ? info("CSS-Klassen ohne Fundstelle im HTML/JS: " + ungenutzt.join(", ")) : ok("Jede CSS-Klasse kommt im HTML oder JavaScript vor.");

  // 10 Strukturierte Daten
  let ld = 0;
  for (const d of seiten) for (const m of html[d].matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    ld++;
    try {
      const j = JSON.parse(m[1]);
      const typen = (j["@graph"] || [j]).map((x) => x["@type"]);
      if (typen.some((t) => /Product|Offer|AggregateRating|Review/.test(t))) fail(`${d}: Produkt-/Bewertungsdaten in JSON-LD, obwohl es keine echten Produkte gibt`);
      E.zahlen["jsonld:" + d] = typen.join("+");
    } catch { fail(`${d}: JSON-LD ist kein gültiges JSON`); }
  }
  ok(`${ld} Blöcke strukturierte Daten (Organization, WebSite, BreadcrumbList) sind gültiges JSON; kein Product, Offer oder Bewertung, solange es keine echten Produkte gibt.`);

  // 11 Kontraste (statisch aus den Variablen)
  const farbe = (v) => (quellCss.match(new RegExp(`--${v}:\\s*(#[0-9A-Fa-f]{6})`)) || [])[1];
  const lum = (hex) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((x) => x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const kontrast = (a, b) => { const [x, y] = [lum(farbe(a)), lum(farbe(b))].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const paare = [["tinte", "creme", "Fließtext"], ["leise", "creme", "leiser Text"], ["leise", "weiss", "leiser Text auf Karten"], ["leise", "foto-grund", "Foto-Hinweis"], ["gold-dunkel", "creme", "Dachzeilen, Preise"], ["gold-dunkel", "weiss", "Preise auf Weiß"], ["gruen", "creme", "Überschriften"], ["gruen-mittel", "creme", "kursive Überschrift"], ["creme", "gruen", "Menü, Fuß"], ["gold-hell", "gruen", "Menü aktiv, Fuß-Überschriften"], ["weiss", "gruen", "Knopf"], ["weiss", "gruen-mittel", "Knopf Hover"], ["weiss", "gold-dunkel", "goldener Knopf"], ["weiss", "gold-hover", "goldener Knopf beim Hover"], ["gruen", "gold-hell", "Schild"], ["leise", "gruen-hell", "gesperrter Knopf"], ["gruen", "weiss", "Filter"]];
  E.kontraste = paare.map(([a, b, wo]) => ({ wo, vorne: a + " " + farbe(a), hinten: b + " " + farbe(b), wert: Math.round(kontrast(a, b) * 100) / 100 }));
  for (const k of E.kontraste) if (k.wert < 4.5) info(`Kontrast ${k.wert}:1 bei ${k.wo} (${k.vorne} auf ${k.hinten}) liegt unter 4,5:1`);

  return E;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const e = prueferStatisch();
  console.log(JSON.stringify(e, null, 2));
  process.exit(e.fehler.length ? 1 : 0);
}
