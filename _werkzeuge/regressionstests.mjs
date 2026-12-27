// Wuffgut – Regressionstests (zweite Optimierungsrunde).
// Aufruf: node _werkzeuge/regressionstests.mjs [--ohne-browser] [--bericht <datei.json>]
// Prüft, dass Behobenes behoben bleibt:
//   1 Build erhält manuell angelegte Dateien (Build-Historie)           5 Kontaktseite ohne veraltete Hinweise
//   2 Alte Adressen führen auf bestehende Seiten (Vergleich alt/neu)    6 Platzhalter- und Altlasten-Texte
//   3 Finder-Logik: Alternativen auch mit mehreren Lockerungen           7 Browser: Finder → Produkt → Finder, alle Filter
//   4 Finder-Parameterliste auf Produktseiten passt zur Logik            8 Browser: Kontrast aller Knöpfe, auch Hover
// Ohne Browser laufen 1 bis 6, mit Browser (Edge/Chrome) zusätzlich 7 und 8. Ergebnis: Konsole und JSON, Exit-Code 1 bei Fehlern.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { execFileSync } from "node:child_process";
import { WURZEL, ladeFinderLogik } from "./build.mjs";

const arg = (n) => process.argv.indexOf("--" + n);
const ohneBrowser = arg("ohne-browser") > 0;
const berichtDatei = arg("bericht") > 0 ? path.resolve(process.argv[arg("bericht") + 1]) : null;
const lies = (p) => fs.readFileSync(path.join(WURZEL, p), "utf8");
const ergebnisse = [];
let aktuell = "";
const pruefe = (name, bedingung, detail = "") => { ergebnisse.push({ gruppe: aktuell, name, ok: !!bedingung, detail: bedingung ? "" : String(detail) }); };
const gruppe = (name) => { aktuell = name; };

// ---------------------------------------------------------------- 1 Build erhält manuell angelegte Dateien
function kopieren(ziel) {
  fs.cpSync(WURZEL, ziel, { recursive: true, filter: (q) => { const r = path.relative(WURZEL, q).split(path.sep)[0]; return !(r === ".git" || r === "node_modules" || r === "_archiv"); } });
}
function bauenIn(ordner) {
  return execFileSync(process.execPath, [path.join(ordner, "_werkzeuge", "build.mjs")], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
}
function testBuildHistorie() {
  gruppe("1 Build-Historie");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "wuffgut-build-"));
  try {
    kopieren(tmp);
    const hist = JSON.parse(fs.readFileSync(path.join(tmp, "_werkzeuge/build-historie.json"), "utf8"));
    pruefe("Historie enthält erzeugte Seiten mit Hash", Object.keys(hist.dateien).length >= 37 && Object.values(hist.dateien).every((h) => /^[0-9a-f]{64}$/.test(h)), Object.keys(hist.dateien).length);
    pruefe("Historie enthält keine Dateien, die der Build nicht erzeugt (Test-Datei fehlt)", !("handgemacht.html" in hist.dateien));

    // 1a manuelle Dateien bleiben bei normalem Build
    fs.writeFileSync(path.join(tmp, "handgemacht.html"), "<!doctype html><title>von Hand</title>");
    fs.writeFileSync(path.join(tmp, "notiz-zum-shop.html"), "<!doctype html><title>Notiz</title>");
    bauenIn(tmp);
    pruefe("Normaler Build erhält manuell angelegte HTML-Dateien", fs.existsSync(path.join(tmp, "handgemacht.html")) && fs.existsSync(path.join(tmp, "notiz-zum-shop.html")));
    const h2 = JSON.parse(fs.readFileSync(path.join(tmp, "_werkzeuge/build-historie.json"), "utf8"));
    pruefe("Manuelle Dateien tauchen nie in der Historie auf", !("handgemacht.html" in h2.dateien) && !("notiz-zum-shop.html" in h2.dateien));

    // 1b eine früher erzeugte, unveränderte Seite, die nicht mehr erzeugt wird, wird entfernt; manuelle bleiben
    const wp = path.join(tmp, "_quellen/daten/weiterleitungen.json");
    const w = JSON.parse(fs.readFileSync(wp, "utf8"));
    fs.writeFileSync(path.join(tmp, "training-2.html"), fs.readFileSync(path.join(tmp, "training-2.html"), "utf8") + "<!-- von Hand geändert -->");
    w.weiterleitungen = w.weiterleitungen.filter((x) => x.von !== "zubehoer-2.html" && x.von !== "training-2.html");
    fs.writeFileSync(wp, JSON.stringify(w, null, 2));
    const log = bauenIn(tmp);
    pruefe("Früher erzeugte, unveränderte, nicht mehr benötigte Seite wird entfernt", !fs.existsSync(path.join(tmp, "zubehoer-2.html")), log);
    pruefe("Früher erzeugte, aber von Hand geänderte Seite bleibt erhalten", fs.existsSync(path.join(tmp, "training-2.html")) && /BEHALTEN/.test(log), log);
    pruefe("Manuelle Dateien überleben auch den aufräumenden Build", fs.existsSync(path.join(tmp, "handgemacht.html")) && fs.existsSync(path.join(tmp, "notiz-zum-shop.html")));
    pruefe("Inhalt der manuellen Datei unverändert", fs.readFileSync(path.join(tmp, "handgemacht.html"), "utf8") === "<!doctype html><title>von Hand</title>");

    // 1c ohne Historie wird nichts gelöscht
    fs.rmSync(path.join(tmp, "_werkzeuge/build-historie.json"));
    w.weiterleitungen = w.weiterleitungen.filter((x) => x.von !== "pflege-2.html");
    fs.writeFileSync(wp, JSON.stringify(w, null, 2));
    bauenIn(tmp);
    pruefe("Ohne Historie löscht der Build nichts (pflege-2.html bleibt)", fs.existsSync(path.join(tmp, "pflege-2.html")));
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

// ---------------------------------------------------------------- 2 Alte und neue Adressen
function testAlteAdressen() {
  gruppe("2 Alte Adressen");
  const alt = JSON.parse(lies("_werkzeuge/testdaten/alte-adressen.json"));
  const build = JSON.parse(lies("_werkzeuge/letzter-build.json"));
  const weiter = Object.fromEntries(build.seiten.filter((s) => s.weiterleitung).map((s) => [s.datei, s.weiterleitung]));
  const normal = new Set(build.seiten.filter((s) => !s.weiterleitung).map((s) => s.datei));
  let fehlt = [], kaputt = [], falsch = [];
  for (const u of alt.html) {
    if (!fs.existsSync(path.join(WURZEL, u))) { fehlt.push(u); continue; }
    if (weiter[u] && !normal.has(weiter[u])) kaputt.push(`${u} -> ${weiter[u]}`);
    const soll = alt.erwartetesZiel[u];
    if (soll && weiter[u] !== soll) falsch.push(`${u}: ${weiter[u]} statt ${soll}`);
  }
  pruefe(`Alle ${alt.html.length} alten Adressen führen auf eine Seite oder Weiterleitung`, !fehlt.length, fehlt.join(", "));
  pruefe("Jede Weiterleitung zeigt auf eine bestehende, nicht weiterleitende Seite", !kaputt.length, kaputt.join(", "));
  pruefe("Weiterleitungsziele entsprechen der Vorgabe (Kategorie)", !falsch.length, falsch.join(", "));
  const alleW = Object.entries(weiter);
  pruefe("Jede Weiterleitungsseite hat meta refresh, Link und noindex", alleW.every(([d, z]) => { const h = lies(d); return h.includes(`http-equiv="refresh" content="0; url=${z}"`) && h.includes(`href="${z}"`) && /noindex/.test(h); }));
  const w = JSON.parse(lies("_quellen/daten/weiterleitungen.json")).weiterleitungen;
  for (const [datei, muster] of [["_entwicklung/vorlagen/_headers", (x) => `# /${x.von}  /${x.nach}  301`], ["_entwicklung/vorlagen/apache-htaccess.txt", (x) => `Redirect 301 /${x.von} /${x.nach}`], ["_entwicklung/vorlagen/nginx.conf", (x) => `location = /${x.von} { return 301 /${x.nach}; }`]]) {
    const t = lies(datei);
    pruefe(`Server-Vorlage ${datei.split("/").pop()} enthält alle ${w.length} Weiterleitungen wie weiterleitungen.json`, w.every((x) => t.includes(muster(x))), w.filter((x) => !t.includes(muster(x))).map((x) => x.von).join(", "));
  }
  pruefe("Weiterleitungsseiten stehen nicht in der Sitemap", !alleW.some(([d]) => lies("sitemap.xml").includes("/" + d)));
}

// ---------------------------------------------------------------- 3 Finder-Logik, Alternativen
function testFinderLogik() {
  gruppe("3 Finder-Alternativen");
  const F = ladeFinderLogik();
  const mk = (id, g, d, h) => ({ id, name: id, hundegroessen: g, kaudauer: d, haerte: h, zahnreinigung: 3, url: id + ".html" });
  const P = [mk("a", ["klein"], 2, 2), mk("b", ["mittel", "gross"], 4, 4), mk("c", ["gross"], 5, 5), mk("d", ["klein"], 4, 2)];
  const alle = { groesse: "", dauer: "", haerte: "" };
  // Einzel-Lockerung reicht nicht, ein Paar schon: klein + lang + hart -> kein klein-Artikel ist lang UND hart; ohne einen einzelnen Filter: ohne hart -> d (klein, lang) => einzeln reicht. Darum anderes Beispiel:
  const f1 = { groesse: "klein", dauer: "mittel", haerte: "mittel" }; // a ist kurz/weich, d ist lang/weich: keine Einzel-Lockerung hilft, beide zusammen schon
  const a1 = F.alternativen(P, f1);
  pruefe("Mehrere Lockerungen werden vorgeschlagen, wenn keine einzelne hilft", a1.length > 0 && a1.every((a) => a.ohne.length === 2), JSON.stringify(a1));
  pruefe("Hundegröße bleibt dabei erhalten", a1.every((a) => a.filter.groesse === "klein" && !a.groesseGelockert && a.filter.dauer === "" && a.filter.haerte === ""));
  pruefe("Vorgeschlagene Artikel passen alle zur gewählten Größe", a1.every((a) => F.filtern(P, a.filter).every((p) => p.hundegroessen.includes("klein"))));
  pruefe("Trefferzahl der Vorschläge stimmt", a1.every((a) => F.filtern(P, a.filter).length === a.treffer && a.treffer > 0));

  const f2 = { groesse: "klein", dauer: "kurz", haerte: "hart" }; // a ist kurz/weich, d lang/weich -> ohne haerte: a; ohne dauer: d
  const a2 = F.alternativen(P, f2);
  pruefe("Einzel-Lockerungen kommen vor Mehrfach-Lockerungen", a2.length > 0 && a2.every((a) => a.ohne.length === 1) && a2.every((a) => a.ohne[0] !== "groesse"), JSON.stringify(a2));

  const f3 = { groesse: "klein", dauer: "mittel", haerte: "mittel" };
  const nurGross = [mk("c", ["gross"], 3, 3)];
  const a3 = F.alternativen(nurGross, f3);
  pruefe("Gibt es für die Größe nichts, wird das offen als Größenlockerung markiert", a3.length > 0 && a3.every((a) => a.groesseGelockert && F.filtern(nurGross, a.filter).length === a.treffer), JSON.stringify(a3));
  pruefe("Größenlockerung wird nie vorgeschlagen, solange eine Lockerung mit Größe Treffer bringt", F.alternativen(P, { groesse: "klein", dauer: "lang", haerte: "hart" }).every((a) => !a.groesseGelockert));

  pruefe("Ohne aktive Filter keine Vorschläge", F.alternativen(P, alle).length === 0);
  pruefe("Treffer vorhanden → Alternativen werden nicht gebraucht, aber liefern nichts Falsches", F.alternativen(P, { groesse: "klein", dauer: "", haerte: "" }).every((a) => a.treffer > 0));

  // Vollständig: alle 64 Kombinationen mit den echten Artikeln und mit Testdaten
  const echte = JSON.parse(lies("_quellen/daten/produkte.json")).produkte.filter((p) => p.typ === "kauartikel");
  let fehler = 0, leere = 0, ohneVorschlag = 0, mehrfach = 0;
  for (const menge of [echte, P, nurGross]) for (const g of ["", "klein", "mittel", "gross"]) for (const d of ["", "kurz", "mittel", "lang"]) for (const h of ["", "weich", "mittel", "hart"]) {
    const f = { groesse: g, dauer: d, haerte: h };
    if (F.filtern(menge, f).length) continue;
    leere++;
    const a = F.alternativen(menge, f);
    if (!a.length) { ohneVorschlag++; if (menge.length) fehler++; continue; }
    if (a.some((x) => x.ohne.length > 1)) mehrfach++;
    for (const x of a) {
      if (F.filtern(menge, x.filter).length !== x.treffer) fehler++;
      if (!x.groesseGelockert && g && x.filter.groesse !== g) fehler++;
      if (!x.groesseGelockert) for (const p of F.filtern(menge, x.filter)) if (g && !p.hundegroessen.includes(g)) fehler++;
      for (const k of ["groesse", "dauer", "haerte"]) if (!x.ohne.includes(k) && x.filter[k] !== f[k]) fehler++;
    }
  }
  pruefe(`Alle ${leere} leeren Kombinationen (echte Artikel und Testdaten) haben stimmige Vorschläge (davon ${mehrfach} mit Mehrfach-Lockerung, ${ohneVorschlag} ohne Vorschlag)`, fehler === 0 && ohneVorschlag === 0, `Fehler ${fehler}, ohne Vorschlag ${ohneVorschlag}`);
}

// ---------------------------------------------------------------- 4 Parameterliste der Produktseiten
function testParameterliste() {
  gruppe("4 Finder-Parameter auf Produktseiten");
  const F = ladeFinderLogik();
  const js = lies("_quellen/js/seite.js");
  const m = js.match(/var ERLAUBT = (\{[^;]*\});/);
  pruefe("seite.js enthält die Liste erlaubter Filterwerte", !!m);
  if (!m) return;
  const liste = new Function("return " + m[1])();
  const soll = Object.fromEntries(Object.entries(F.FILTER).map(([k, v]) => [k, v.werte]));
  pruefe("Liste in seite.js stimmt mit FILTER in finder-logik.js überein", JSON.stringify(liste) === JSON.stringify(soll), JSON.stringify(liste) + " vs " + JSON.stringify(soll));
  const build = JSON.parse(lies("_werkzeuge/letzter-build.json"));
  const produktSeiten = build.seiten.filter((s) => /^kauartikel-beispiel-[abc]\.html$/.test(s.datei) || /^(kauspass-1|kauspass-probierpaket)\.html$/.test(s.datei)).map((s) => s.datei);
  pruefe("Kauartikel-Produktseiten verlinken den Finder in Zurück-Knopf und Brotkrumen", ["kauartikel-beispiel-a.html", "kauartikel-beispiel-b.html", "kauartikel-beispiel-c.html"].every((d) => (lies(d).match(/href="kauartikel-finder\.html"/g) || []).length >= 2), produktSeiten.join());
}

// ---------------------------------------------------------------- 5 Kontaktseite, 6 Platzhaltertexte
function testKontakt() {
  gruppe("5 Kontaktseite");
  const h = lies("kontakt.html");
  const site = JSON.parse(lies("_quellen/daten/site.json"));
  pruefe("Kein Hinweis auf fehlende Kontaktdaten mehr", !/Sobald Nummer, Adresse und Profil|Kontaktdaten sind Platzhalter|Kontaktdaten folgen/.test(h));
  pruefe("Keine Platzhalter-Box mehr auf der Kontaktseite", !/platzhalter-box/.test(h));
  pruefe("E-Mail-Adresse ist verlinkt", site.kontakt.email && h.includes(`href="mailto:${site.kontakt.email}"`));
  pruefe("Instagram-Link https://www.instagram.com/wuffgut/ vorhanden", h.includes('href="https://www.instagram.com/wuffgut/"'));
  pruefe("WhatsApp bleibt deaktiviert: kein wa.me-Link, Knopf gesperrt", site.kontakt.whatsapp === null && !/wa\.me/.test(h) && /aria-disabled="true">Chat starten/.test(h));
  pruefe("WhatsApp-Nummer folgt: Platzhalter nur für WhatsApp", (h.match(/class="platzhalter"/g) || []).length === 1 && /WhatsApp-Nummer folgt/.test(h));
  for (const d of ["index.html", "impressum.html"]) pruefe(`${d}: Kontakt-Hinweis nicht veraltet`, !/Kontaktdaten sind Platzhalter/.test(lies(d)));
}

function testPlatzhalter() {
  gruppe("6 Veraltete Platzhaltertexte");
  const build = JSON.parse(lies("_werkzeuge/letzter-build.json"));
  const verboten = [
    [/Sobald Nummer, Adresse und Profil/, "alter Kontakt-Hinweis"],
    [/Kontaktdaten sind Platzhalter|Kontaktdaten folgen|Kontaktdaten stehen noch nicht fest/, "Hinweis auf fehlende Kontaktdaten"],
    [/E-Mail-Adresse folgt|Instagram-Profil folgt/, "Platzhalter, obwohl E-Mail und Instagram feststehen"],
    [/Lorem ipsum/i, "Blindtext"],
    [/\b(TODO|FIXME|XXX)\b/, "Entwicklungsmarke"],
    [/\bundefined\b|\[object Object\]|\{\{|\}\}/, "Vorlagenrest"],
    [/Spielzeug &amp; Zubehör/, "alter Kategoriename (heute: Zubehör)"]
  ];
  const treffer = [];
  for (const s of build.seiten) {
    const h = lies(s.datei).replace(/<script\b[\s\S]*?<\/script>/gi, "");
    for (const [re, was] of verboten) if (re.test(h)) treffer.push(`${s.datei}: ${was}`);
  }
  pruefe(`Keine veralteten Texte in allen ${build.seiten.length} erzeugten Seiten`, !treffer.length, treffer.join("; "));
  const quellen = fs.readdirSync(path.join(WURZEL, "_quellen/seiten")).map((d) => lies("_quellen/seiten/" + d)).join("\n") + lies("_quellen/daten/site.json");
  pruefe("Auch die Quelldateien enthalten die alten Hinweise nicht mehr", !/Sobald Nummer, Adresse und Profil|Kontaktdaten sind Platzhalter/.test(quellen));
  pruefe("Hinweisband nennt nur noch Produkte und Preise als Platzhalter", /Produkte und Preise sind Platzhalter/.test(lies("index.html")));
  pruefe("Echte Platzhalter (Produkte/Preise/Rechtstexte) bleiben erhalten", /platzhalter/.test(lies("kauartikel-beispiel-a.html")) && /Platzhalter/.test(lies("agb.html")));
}

// ---------------------------------------------------------------- 7 und 8 Browser
const FILTER_NAMEN = ["groesse", "dauer", "haerte"];
const kombinationen = [];
for (const g of ["", "klein", "mittel", "gross"]) for (const d of ["", "kurz", "mittel", "lang"]) for (const h of ["", "weich", "mittel", "hart"]) kombinationen.push({ groesse: g, dauer: d, haerte: h });
const anfrage = (f) => { const t = FILTER_NAMEN.filter((k) => f[k]).map((k) => k + "=" + encodeURIComponent(f[k])); return t.length ? "?" + t.join("&") : ""; };

async function warteBis(b, ausdruck, ms = 6000) {
  const ende = Date.now() + ms; let letzt;
  while (Date.now() < ende) { try { letzt = await b.auswerten(ausdruck, 1); if (letzt) return letzt; } catch { /* Seite wechselt gerade */ } await new Promise((r) => setTimeout(r, 80)); }
  return letzt || false;
}

const ZUSTAND = `(() => ({ pfad: location.pathname.split("/").pop(), suche: location.search,
  gewaehlt: Object.fromEntries(["groesse", "dauer", "haerte"].map((k) => [k, (document.querySelector('#filter input[name="' + k + '"]:checked') || {}).value ?? null])),
  karten: [...document.querySelectorAll("#liste .produkt")].map((a) => a.dataset.id).join(","), zaehler: (document.getElementById("zaehler") || {}).textContent || "" }))()`;

async function testNavigation(b, url, F, produkte) {
  gruppe("7 Browser: Finder → Produkt → Finder");
  await b.groesse(390, 844);
  let eigeneOk = 0, backOk = 0, gesamt = 0; const fehler = [];
  const sollKarten = (f) => F.filtern(produkte, f).map((p) => p.id).join(",");
  for (const f of kombinationen) {
    if (!F.filtern(produkte, f).length) continue;
    gesamt++;
    for (const weg of ["knopf", "browser-zurueck", "brotkrume"]) {
      await b.oeffnen(`${url}/kauartikel-finder.html`, "regression-finder");
      // Filter per Klick wählen (wie ein Mensch)
      await b.auswerten(`(() => { const f = ${JSON.stringify(f)}; for (const k of Object.keys(f)) document.querySelector('#filter input[name="' + k + '"][value="' + f[k] + '"]').click(); })()`);
      const vorher = await b.auswerten(ZUSTAND);
      // Erste Karte öffnen
      await b.auswerten(`document.querySelector("#liste .produkt").click()`);
      const auf = await warteBis(b, `/kauartikel-beispiel-/.test(location.pathname) && document.readyState === "complete"`);
      if (!auf) { fehler.push(`${JSON.stringify(f)} ${weg}: Produktseite nicht geöffnet`); continue; }
      const link = await b.auswerten(`(() => { const sel = ${JSON.stringify(weg === "brotkrume" ? ".brotkrumen a[href^='kauartikel-finder']" : "a.knopf[href^='kauartikel-finder']")}; const a = document.querySelector(sel); return a ? a.getAttribute("href") : null; })()`);
      const sollHref = "kauartikel-finder.html" + anfrage(f);
      if (weg !== "browser-zurueck" && link !== sollHref) { fehler.push(`${JSON.stringify(f)} ${weg}: Link ${link} statt ${sollHref}`); continue; }
      if (weg === "browser-zurueck") await b.auswerten("history.back()");
      else await b.auswerten(`document.querySelector(${JSON.stringify(weg === "brotkrume" ? ".brotkrumen a[href^='kauartikel-finder']" : "a.knopf[href^='kauartikel-finder']")}).click()`);
      const zurueck = await warteBis(b, `location.pathname.endsWith("kauartikel-finder.html") && !!document.querySelector("#filter") && !!document.querySelector("#liste .produkt, #liste .finder-leer")`);
      if (!zurueck) { fehler.push(`${JSON.stringify(f)} ${weg}: Finder nicht wieder geöffnet`); continue; }
      await new Promise((r) => setTimeout(r, 120));
      const nachher = await b.auswerten(ZUSTAND);
      const gleich = JSON.stringify(nachher.gewaehlt) === JSON.stringify(vorher.gewaehlt) && nachher.karten === vorher.karten && nachher.karten === sollKarten(f) && nachher.zaehler === vorher.zaehler && nachher.suche === anfrage(f);
      if (!gleich) fehler.push(`${JSON.stringify(f)} ${weg}: nachher ${JSON.stringify(nachher)} statt ${JSON.stringify(vorher)}`);
      else if (weg === "browser-zurueck") backOk++; else if (weg === "knopf") eigeneOk++;
    }
  }
  pruefe(`Eigener Knopf „Zurück zum Finder“ stellt bei allen ${gesamt} Kombinationen mit Treffern alle Filter wieder her`, eigeneOk === gesamt && !fehler.length, fehler.slice(0, 3).join(" | "));
  pruefe(`Browser-Zurück stellt bei allen ${gesamt} Kombinationen alle Filter wieder her`, backOk === gesamt && !fehler.length, fehler.slice(0, 3).join(" | "));
  pruefe("Brotkrumen-Link zum Finder trägt die Filter ebenfalls zurück", !fehler.some((x) => x.includes("brotkrume")), fehler.filter((x) => x.includes("brotkrume")).slice(0, 2).join(" | "));
  // Adresse mit unsinnigen Parametern auf Produktseite darf nichts kaputt machen
  await b.oeffnen(`${url}/kauartikel-beispiel-a.html?groesse=riesig&dauer=%3Cscript%3E&haerte=hart`, "regression-produkt-unsinn");
  const href = await b.auswerten(`document.querySelector("a.knopf[href^='kauartikel-finder']").getAttribute("href")`);
  pruefe("Unbekannte Parameter werden auf der Produktseite verworfen, bekannte übernommen", href === "kauartikel-finder.html?haerte=hart", href);
  await b.oeffnen(`${url}/kauartikel-beispiel-a.html`, "regression-produkt-direkt");
  const direkt = await b.auswerten(`document.querySelector("a.knopf[href^='kauartikel-finder']").getAttribute("href")`);
  pruefe("Direkter Aufruf einer Produktseite ohne Filter: Link zum Finder bleibt sauber", direkt === "kauartikel-finder.html", direkt);
}

async function testLeereErgebnisse(b, url, F, produkte) {
  gruppe("7b Browser: Alternativen bei leeren Ergebnissen");
  await b.groesse(390, 844);
  const leere = kombinationen.filter((f) => !F.filtern(produkte, f).length);
  let ok = 0; const fehler = []; let mehrfach = 0;
  for (const f of leere) {
    await b.oeffnen(`${url}/kauartikel-finder.html${anfrage(f)}`, "regression-leer");
    const r = await b.auswerten(`(() => ({ knoepfe: [...document.querySelectorAll(".finder-leer button")].map(x => x.textContent), karten: document.querySelectorAll("#liste .produkt").length, zaehler: document.getElementById("zaehler").textContent }))()`);
    const alt = F.alternativen(produkte, f);
    if (r.karten !== 0 || !r.zaehler.startsWith("0 von")) { fehler.push(`${JSON.stringify(f)}: Karten ${r.karten}, ${r.zaehler}`); continue; }
    if (r.knoepfe.length !== alt.length) { fehler.push(`${JSON.stringify(f)}: ${r.knoepfe.length} Vorschläge statt ${alt.length}`); continue; }
    if (alt.some((a) => a.ohne.length > 1)) mehrfach++;
    // jeden Vorschlag anklicken
    for (let i = 0; i < alt.length; i++) {
      await b.oeffnen(`${url}/kauartikel-finder.html${anfrage(f)}`, "regression-leer-klick");
      const n = await b.auswerten(`(() => { document.querySelectorAll(".finder-leer button")[${i}].click(); return document.querySelectorAll("#liste .produkt").length; })()`);
      const such = await b.auswerten("location.search");
      if (n !== alt[i].treffer || such !== anfrage(alt[i].filter)) fehler.push(`${JSON.stringify(f)} Vorschlag ${i}: ${n} Treffer, Adresse ${such}`);
    }
    if (!fehler.some((x) => x.startsWith(JSON.stringify(f)))) ok++;
  }
  pruefe(`Alle ${leere.length} leeren Kombinationen zeigen Vorschläge, jeder Klick liefert die angekündigten Treffer (${mehrfach} Fälle mit mehreren Lockerungen)`, ok === leere.length, fehler.slice(0, 3).join(" | "));
}

const MESSE_KNOPF = `((el) => {
  const rgb = s => { const m = s.match(/rgba?\\(([^)]+)\\)/); if (!m) return null; const p = m[1].split(/[ ,\\/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const lum = c => [c.r, c.g, c.b].map(v => v / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const mix = (o, u) => ({ r: o.r * o.a + u.r * (1 - o.a), g: o.g * o.a + u.g * (1 - o.a), b: o.b * o.a + u.b * (1 - o.a), a: 1 });
  const schichten = []; for (let x = el; x; x = x.parentElement) { const c = rgb(getComputedStyle(x).backgroundColor); if (c && c.a > 0) { schichten.push(c); if (c.a >= 1) break; } }
  let g = { r: 255, g: 255, b: 255, a: 1 }; for (const s of schichten.reverse()) g = mix(s, g);
  const s = getComputedStyle(el); const v = mix(rgb(s.color), g);
  const k = (Math.max(lum(v), lum(g)) + 0.05) / (Math.min(lum(v), lum(g)) + 0.05);
  const hex = c => "#" + [c.r, c.g, c.b].map(x => Math.round(x).toString(16).padStart(2, "0")).join("").toUpperCase();
  return { kontrast: Math.round(k * 100) / 100, schrift: hex(v), grund: hex(g), groesse: parseFloat(s.fontSize), gewicht: Number(s.fontWeight) };
})`;

async function testKontraste(b, url) {
  gruppe("8 Browser: Kontrast aller Knöpfe");
  await b.groesse(1440, 900);
  const build = JSON.parse(lies("_werkzeuge/letzter-build.json"));
  const seiten = build.seiten.filter((s) => !s.weiterleitung).map((s) => s.datei);
  const funde = new Map(); const zuWenig = []; let gemessen = 0, hoverGemessen = 0;
  const messen = async (selektor, i) => {
    const pos = await b.auswerten(`(() => { const e = document.querySelectorAll(${JSON.stringify(selektor)})[${i}]; e.scrollIntoView({ block: "center" }); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, oben: e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)), gesperrt: !!e.closest("[disabled], [aria-disabled=true]"), klassen: e.className, kontext: e.parentElement ? e.parentElement.className : "", text: e.textContent.trim().slice(0, 30) }; })()`);
    const normal = await b.auswerten(`(${MESSE_KNOPF})(document.querySelectorAll(${JSON.stringify(selektor)})[${i}])`);
    return { pos, normal };
  };
  const pruefeKnopf = async (seite, selektor, i) => {
    const { pos, normal } = await messen(selektor, i);
    const soll = normal.groesse >= 24 || (normal.groesse >= 18.66 && normal.gewicht >= 600) ? 3 : 4.5;
    const key = `${pos.klassen} | ${pos.kontext}`;
    gemessen++;
    // Gesperrte Knöpfe sind von WCAG ausgenommen; sie werden trotzdem notiert und dürfen sich beim Hover nicht verändern.
    let hover = null;
    if (pos.oben) {
      await b.cdp.senden("Input.dispatchMouseEvent", { type: "mouseMoved", x: pos.x, y: pos.y });
      await new Promise((r) => setTimeout(r, 380));
      hover = await b.auswerten(`(${MESSE_KNOPF})(document.querySelectorAll(${JSON.stringify(selektor)})[${i}])`);
      hoverGemessen++;
      await b.cdp.senden("Input.dispatchMouseEvent", { type: "mouseMoved", x: 1, y: 1 });
    }
    const eintrag = funde.get(key) || { normal: normal.kontrast, hover: hover ? hover.kontrast : null, soll, seiten: new Set(), text: pos.text };
    eintrag.normal = Math.min(eintrag.normal, normal.kontrast);
    if (hover) eintrag.hover = eintrag.hover == null ? hover.kontrast : Math.min(eintrag.hover, hover.kontrast);
    eintrag.seiten.add(seite);
    funde.set(key, eintrag);
    if (!pos.gesperrt) {
      if (normal.kontrast < soll) zuWenig.push(`${seite} „${pos.text}“ (${key}): ${normal.schrift} auf ${normal.grund} = ${normal.kontrast}:1 < ${soll}`);
      if (hover && hover.kontrast < soll) zuWenig.push(`${seite} „${pos.text}“ (${key}) beim Hover: ${hover.schrift} auf ${hover.grund} = ${hover.kontrast}:1 < ${soll}`);
    } else if (hover && (hover.schrift !== normal.schrift || hover.grund !== normal.grund)) zuWenig.push(`${seite} gesperrter Knopf „${pos.text}“ ändert sich beim Hover`);
  };
  for (const d of seiten) {
    await b.oeffnen(`${url}/${d === "index.html" ? "" : d}`, "regression-knoepfe:" + d);
    const n = await b.auswerten(`document.querySelectorAll("a.knopf, button.knopf, span.knopf, .knopf").length`);
    for (let i = 0; i < n; i++) await pruefeKnopf(d, ".knopf", i);
  }
  // Varianten, die auf den heutigen Seiten (noch) nicht vorkommen, aber im CSS stehen: eingesetzt in eine Seite messen
  await b.oeffnen(`${url}/index.html`, "regression-knoepfe-varianten");
  await b.auswerten(`(() => { const m = document.querySelector("main") || document.body; const w = document.createElement("div"); w.id = "testvarianten";
    w.innerHTML = '<p><a class="knopf gold" href="#">Gold Test</a> <a class="knopf gold leise" href="#">Gold leise</a></p><div class="aussage"><a class="knopf" href="#">Aussage Test</a></div><p><button class="knopf" type="button">Standard</button> <button class="knopf leise" type="button">Leise</button></p>'; m.prepend(w); })()`);
  const nv = await b.auswerten(`document.querySelectorAll("#testvarianten .knopf").length`);
  for (let i = 0; i < nv; i++) await pruefeKnopf("Variantentest", "#testvarianten .knopf", i);
  const gold = [...funde.entries()].filter(([k]) => /gold/.test(k.split("|")[0]) || /aussage/.test(k.split("|")[1] || ""));
  pruefe(`Kontrast aller Knöpfe (${gemessen} gemessen, ${hoverGemessen} mit Hover) erreicht mindestens 4,5:1 bei normaler Schrift`, !zuWenig.length, zuWenig.slice(0, 4).join(" | "));
  pruefe("Goldene Knöpfe (weiße Schrift auf dunklem Gold) wurden gemessen, normal und Hover ≥ 4,5:1", gold.length >= 2 && gold.every(([, v]) => v.normal >= 4.5 && (v.hover == null || v.hover >= 4.5)), JSON.stringify(gold.map(([k, v]) => [k, v.normal, v.hover])));
  const css = lies("_quellen/css/components.css");
  pruefe("CSS verwendet für goldene Knöpfe das dunkle Gold #7A6238 und nicht mehr #A68B5B", /\.knopf\.gold \{ background: var\(--gold-dunkel\)/.test(css) && /\.aussage a\.knopf \{ background: var\(--gold-dunkel\)/.test(css) && lies("_quellen/css/variables.css").includes("--gold-dunkel: #7A6238"));
  return { knoepfe: [...funde.entries()].map(([k, v]) => ({ klassen: k, normal: v.normal, hover: v.hover, soll: v.soll, seiten: v.seiten.size })) };
}

async function testSeitenUndGroessen(b, url) {
  gruppe("10 Browser: Navigation und Warenkorbanzeige in vier Bildschirmgrößen");
  const build = JSON.parse(lies("_werkzeuge/letzter-build.json"));
  const seiten = build.seiten.filter((s) => !s.weiterleitung).map((s) => s.datei);
  const fehler = [];
  for (const d of seiten) {
    await b.oeffnen(`${url}/${d === "index.html" ? "" : d}`, "regression-groessen:" + d);
    for (const [w, h] of [[320, 568], [390, 844], [768, 1024], [1440, 900]]) {
      await b.groesse(w, h);
      const r = await b.auswerten(`(() => { const vw = document.documentElement.clientWidth;
        const sicht = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.left >= -0.5 && r.right <= vw + 0.5; };
        const korb = document.querySelector(".kopf .korb-link");
        const nav = [...document.querySelectorAll(".kopf .hauptmenue a")];
        return { korbSichtbar: !!korb && sicht(korb), korbText: korb ? korb.textContent.trim() : null, navAnzahl: nav.length, navSichtbar: nav.filter(sicht).length, ueberlauf: document.documentElement.scrollWidth > vw }; })()`);
      if (!r.korbSichtbar || !/^Warenkorb \(0\)$/.test(r.korbText || "")) fehler.push(`${d} @${w}: Warenkorbanzeige ${JSON.stringify(r.korbText)} sichtbar=${r.korbSichtbar}`);
      if (r.navSichtbar !== r.navAnzahl || r.navAnzahl < 7) fehler.push(`${d} @${w}: Navigation ${r.navSichtbar}/${r.navAnzahl} sichtbar`);
      if (r.ueberlauf) fehler.push(`${d} @${w}: waagerechter Überlauf`);
    }
  }
  pruefe(`Alle ${seiten.length} Seiten: Navigation vollständig erreichbar, Warenkorbanzeige „Warenkorb (0)“ sichtbar, kein Überlauf (320, 390, 768, 1440 px)`, !fehler.length, fehler.slice(0, 4).join(" | "));
}

// ---------------------------------------------------------------- Ablauf
const zusatz = {};
// ---------------------------------------------------------------- 12 Shop-Adapter (Shopify vorbereitet, aus)
function testShopAdapter() {
  gruppe("12 Shop-Adapter");
  const sk = JSON.parse(lies("_quellen/daten/shop-konfiguration.json"));
  pruefe("Shopify ist ausgeschaltet, Quelle ist die JSON-Testquelle", sk.quelle === "json" && sk.shopify.aktiv === false);
  pruefe("Keine Zugangsdaten in der Konfiguration", sk.shopify.storefrontToken === null && sk.shopify.shopDomain === null);
  pruefe("Preis, Verfügbarkeit, Bestand, Varianten sind Shopify-führend", ["preis", "verfuegbarkeit", "lagerbestand", "varianten"].every((f) => sk.shopify.fuehrend.includes(f)));
  const produkte = JSON.parse(lies("_quellen/daten/produkte.json")).produkte.filter((p) => p.typ === "kauartikel");
  pruefe("Testdaten enthalten keine echten Preise oder Bestände", produkte.every((p) => p.preis === null && p.lagerbestand === null), "Preis oder Bestand in produkte.json gesetzt");
  const ctx = { console, document: { getElementById: () => null } };
  ctx.globalThis = ctx;
  vm.runInNewContext(lies("_quellen/js/produkt-quelle.js"), ctx);
  const Q = ctx.WuffgutProduktQuelle;
  pruefe("Adapter ist vorhanden", !!Q && typeof Q.vonShopify === "function");
  const F = ladeFinderLogik();
  const node = {
    handle: "test-kauartikel", title: "Testartikel", description: "Nur Testdaten", productType: "kauspass",
    featuredImage: null,
    variants: { nodes: [{ id: "v1", title: "Standard", sku: "T-1", availableForSale: true, quantityAvailable: 3, price: { amount: "0.00", currencyCode: "EUR" } }] },
    metafields: [
      { namespace: "wuffgut", key: "hundegroessen", value: "[\"klein\",\"mittel\"]" },
      { namespace: "wuffgut", key: "kaudauer", value: "4" },
      { namespace: "wuffgut", key: "haerte", value: "2" },
      { namespace: "wuffgut", key: "zahnreinigung", value: "3" }, null
    ]
  };
  const p = Q.vonShopify(node, sk);
  const fehler = F.pruefeProdukt(p);
  pruefe("Shopify-Testknoten ergibt gültiges Produktmodell wie die JSON-Daten", fehler.length === 0, fehler.join(", "));
  const ungueltig = Q.vonShopify({ ...node, metafields: [{ namespace: "wuffgut", key: "kaudauer", value: "9" }] }, sk);
  pruefe("Ungültiger Metafeld-Wert wird null, nichts wird erfunden; fehlendes Feld wird vom Finder abgewiesen", ungueltig.kaudauer === null && F.pruefeProdukt(ungueltig).length > 0);
  pruefe("Metafelder werden richtig übersetzt", p.kaudauer === 4 && p.haerte === 2 && p.zahnreinigung === 3 && p.hundegroessen.join() === "klein,mittel", JSON.stringify(p));
  pruefe("Preis und Verfügbarkeit kommen aus den Shopify-Varianten", p.verfuegbarkeit === "lieferbar" && p.varianten.length === 1 && p.preis.waehrung === "EUR");
  const seite = lies("kauartikel-finder.html");
  pruefe("Gebaute Finder-Seite bettet nur Schalter ein, keinen Token", seite.includes('id="shop-konfiguration"') && !/storefrontToken|shpat_|X-Shopify-Storefront/.test(seite));
  pruefe("Ausgelieferter Finder-Code enthält den Adapter", lies("assets/finder.min.js").includes("WuffgutProduktQuelle"));
}

function testNewsletter() {
  gruppe("13 Newsletter bleibt deaktiviert");
  const nk = JSON.parse(lies("_quellen/daten/newsletter-konfiguration.json"));
  const site = JSON.parse(lies("_quellen/daten/site.json"));
  pruefe("Schalter in Konfiguration und site.json sind aus", nk.aktiv === false && site.newsletter.aktiv === false);
  pruefe("Keine Dienstadresse, kein Zugangsdatum, kein erfundener Einwilligungstext", nk.shopify.shopDomain === null && nk.shopify.anmeldeweg === null && nk.einwilligung.text === null && !site.newsletter.action);
  pruefe("Anbieter ist Shopify Messaging, kein eigenes Versandsystem", nk.anbieter === "shopify-messaging");
  const html = lies("index.html");
  const form = (html.match(/<form[^>]*data-newsletter[\s\S]*?<\/form>/) || [""])[0];
  pruefe("Formular ist im Design vorhanden", form.includes('class="formular"') && form.includes('name="email"'));
  pruefe("E-Mail-Feld und Knopf sind deaktiviert", /<input id="nl-mail"[^>]* disabled/.test(form) && /<button class="knopf" type="submit" disabled/.test(form));
  pruefe("Honigtopf und Datenschutzlink vorhanden", form.includes('name="website"') && form.includes('href="datenschutz.html"'));
  pruefe("Verständlicher Hinweis statt Platzhalter-Schild", form.includes("noch nicht freigeschaltet") && !form.includes("Platzhalter"));
  pruefe("Keine Dienstadresse im Formular", form.includes('action="#newsletter"'));
  pruefe("Gebaute Seite enthält keine Zugangsdaten", !/shpat_|shpss_|storefrontToken|apiKey/i.test(html));
  const ctx = { console, document: { getElementById: () => null, dispatchEvent: () => true }, CustomEvent: class { constructor(n, o) { this.type = n; this.detail = o && o.detail; } } };
  ctx.globalThis = ctx;
  vm.runInNewContext(lies("_quellen/js/newsletter-quelle.js"), ctx);
  const Q = ctx.WuffgutNewsletterQuelle;
  pruefe("Adapter ist vorhanden und nicht aktiv", !!Q && Q.istAktiv() === false);
  return Q.anmelden("test@example.invalid").then((r) => { pruefe("Adapter sendet nichts und meldet nicht angebunden", r.ok === false && r.zustand === "nicht-angebunden", JSON.stringify(r)); });
}

try {
  testBuildHistorie(); testAlteAdressen(); testFinderLogik(); testParameterliste(); testKontakt(); testPlatzhalter(); testShopAdapter(); await testNewsletter();
  if (!ohneBrowser) {
    const { browserStarten, server } = await import("./browser.mjs");
    const F = ladeFinderLogik();
    const produkte = JSON.parse(lies("_quellen/daten/produkte.json")).produkte.filter((p) => p.typ === "kauartikel");
    const srv = await server(WURZEL);
    const b = await browserStarten();
    try {
      await testNavigation(b, srv.url, F, produkte);
      await testLeereErgebnisse(b, srv.url, F, produkte);
      zusatz.kontraste = await testKontraste(b, srv.url);
      await testSeitenUndGroessen(b, srv.url);
      const pro = b.probleme.filter((p) => !String(p.seite).startsWith("vorher:"));
      gruppe("11 Browser: Konsole");
      pruefe("Keine JS-Fehler, 404 oder Konsolenmeldungen während der Regressionstests", !pro.length, pro.slice(0, 3).map((p) => p.seite + ": " + p.art + " " + p.text).join(" | "));
      zusatz.browser = b.version;
    } finally { await b.beenden(); await srv.schliessen(); }
  }
} catch (e) {
  ergebnisse.push({ gruppe: "Ablauf", name: "Lauf ohne Abbruch", ok: false, detail: e && e.stack || String(e) });
}

let letzte = "";
for (const r of ergebnisse) { if (r.gruppe !== letzte) { console.log("\n== " + r.gruppe); letzte = r.gruppe; } console.log((r.ok ? "  ok     " : "  FEHLER ") + r.name + (r.ok ? "" : "\n           " + r.detail)); }
const fehler = ergebnisse.filter((r) => !r.ok).length;
console.log(`\nRegressionstests: ${ergebnisse.length - fehler} bestanden, ${fehler} Fehler${ohneBrowser ? " (Browser-Teil übersprungen)" : ""}.`);
if (berichtDatei) fs.writeFileSync(berichtDatei, JSON.stringify({ stand: new Date().toISOString(), ohneBrowser, ergebnisse, ...zusatz }, null, 2));
process.exitCode = fehler ? 1 : 0;
