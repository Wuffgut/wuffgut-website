// Wuffgut – alle Prüfungen in einem Lauf.
// Aufruf: node _werkzeuge/pruefen.mjs [--schritte bilder,build,statisch,regression,browser,barrierefrei,live] [--bericht <ordner>] [--vorher <ordner mit altem Stand>]
// Ohne --schritte laufen alle. Ergebnis: <bericht>/pruefung-<schritt>.json und eine Kurzfassung auf der Konsole.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { WURZEL, bauen } from "./build.mjs";
import { prueferStatisch } from "./pruefen-statisch.mjs";
import { bilderErzeugen } from "./bilder.mjs";
import { browserStarten } from "./browser.mjs";
import { prueferBrowser } from "./pruefen-browser.mjs";
import { prueferBarrierefrei } from "./pruefen-barrierefrei.mjs";

const arg = (n, std) => { const i = process.argv.indexOf("--" + n); return i > 0 ? process.argv[i + 1] : std; };
const schritte = (arg("schritte", "bilder,build,statisch,regression,browser,live")).split(",");
const bericht = path.resolve(arg("bericht", path.join(WURZEL, "..", "pruefung")));
const vorher = arg("vorher", null) ? path.resolve(arg("vorher")) : null;
fs.mkdirSync(bericht, { recursive: true });
const speichern = (n, d) => fs.writeFileSync(path.join(bericht, `pruefung-${n}.json`), JSON.stringify(d, null, 2));
const t0 = Date.now();
const zeit = () => Math.round((Date.now() - t0) / 100) / 10 + " s";

if (schritte.includes("bilder")) {
  console.log("== Bildvarianten");
  speichern("bilder", await bilderErzeugen());
}
if (schritte.includes("build")) {
  console.log("== Build");
  speichern("build", bauen());
}
if (schritte.includes("statisch")) {
  console.log("== Statische Prüfungen");
  const s = prueferStatisch();
  speichern("statisch", s);
  console.log(`bestanden: ${s.bestanden.length}, Fehler: ${s.fehler.length}, Hinweise: ${s.hinweise.length}`);
  for (const f of s.fehler) console.log("  FEHLER " + f);
  for (const h of s.hinweise) console.log("  Hinweis " + h);
}
if (schritte.includes("regression")) {
  console.log("== Regressionstests");
  try {
    const out = execFileSync(process.execPath, [path.join(WURZEL, "_werkzeuge/regressionstests.mjs"), "--bericht", path.join(bericht, "pruefung-regression.json")], { encoding: "utf8" });
    console.log(out.split("\n").slice(-3).join("\n"));
  } catch (e) { console.log((e.stdout || "").split("\n").filter((z) => /FEHLER|Regressionstests:/.test(z)).join("\n") || e.message); process.exitCode = 1; }
}
if (schritte.includes("browser")) {
  console.log("== Browser-Prüfungen (" + zeit() + ")");
  const b = await browserStarten();
  try {
    const build = JSON.parse(fs.readFileSync(path.join(WURZEL, "_werkzeuge/letzter-build.json"), "utf8"));
    const nur = arg("seiten", null);
    const seiten = nur ? nur.split(",") : build.seiten.filter((s) => !s.weiterleitung).map((s) => s.datei);
    const weiterleitungen = build.seiten.filter((s) => s.weiterleitung);
    const e = await prueferBrowser(b, { neuWurzel: WURZEL, vorherWurzel: vorher, seiten, weiterleitungen, berichtOrdner: bericht });
    console.log(`Ablauffehler im Prüfskript: ${e.ablauffehler.length ? "\n  " + e.ablauffehler.join("\n  ") : "keine"}`);
    if (e.ablauffehler.length) process.exitCode = 1;
    console.log(`Weiterleitungen: ${e.weiterleitungen.map((w) => `${w.von} -> ${w.ist} ${w.ok ? "ok" : "FALSCH"}`).join(", ")}`);
    speichern("browser", e);
    const ueber = Object.entries(e.seiten).flatMap(([d, s]) => Object.entries(s.ansichten).filter(([, v]) => v.ueberlauf).map(([a, v]) => `${d} @${a}: ${v.ueber.join("; ")}`));
    const nav = Object.entries(e.seiten).flatMap(([d, s]) => Object.entries(s.ansichten).filter(([, v]) => v.navUnsichtbar.length).map(([a, v]) => `${d} @${a}: ${v.navUnsichtbar.join(", ")}`));
    const bilder = Object.entries(e.seiten).flatMap(([d, s]) => s.bilder.filter((x) => !x.ok).map((x) => d + ": " + x.src));
    const verdeckt = e.sprungmarken.filter((x) => x.verdeckt);
    console.log(`Browser: ${e.browser}`);
    console.log(`Überlauf: ${ueber.length ? ueber.join("\n  ") : "keiner"}`);
    console.log(`Navigation nicht erreichbar: ${nav.length ? nav.join("\n  ") : "nie"}`);
    console.log(`Bilder nicht geladen: ${bilder.length ? bilder.join(", ") : "keine"}`);
    console.log(`Schriften: ${JSON.stringify(e.schriften)}`);
    console.log(`Sprungmarken geprüft: ${e.sprungmarken.length}, verdeckt: ${verdeckt.length} ${verdeckt.slice(0, 5).map((x) => x.seite + "#" + x.id + "@" + x.ansicht).join(", ")}`);
    if (e.sprungmarkenVorher) console.log(`Sprungmarken vorher verdeckt: ${e.sprungmarkenVorher.filter((x) => x.verdeckt).length} von ${e.sprungmarkenVorher.length}`);
    console.log(`Finder: ${e.finder.faelle.filter((f) => f.ok).length}/${e.finder.faelle.length} Kombinationen richtig; Fehler: ${e.finder.fehler.length ? e.finder.fehler.join("; ") : "keine"}`);
    console.log(`Finder direkt: ${JSON.stringify(e.finder.direkt)} | Vorschlag: ${JSON.stringify(e.finder.vorschlagKlick)} | Zurück: ${JSON.stringify(e.finder.zurueck)} | Reset: ${JSON.stringify(e.finder.zuruecksetzen)} | ohne JS: ${e.finder.ohneJs}`);
    console.log(`Finder Ziele: ${e.finder.ziele.map((z) => z.id + (z.ok ? " ok" : " FALSCH " + z.ziel)).join(", ")}`);
    console.log(`Probleme (JS, 404, CSP): ${e.probleme.length ? "\n  " + e.probleme.slice(0, 20).map((p) => `${p.seite}: ${p.art} ${p.text}`).join("\n  ") : "keine"}`);
    console.log(`Probleme vorher: ${e.problemeVorher.length}`);
    const kontr = {};
    for (const [d, f] of Object.entries(e.kontraste)) for (const [k, v] of Object.entries(f)) (kontr[k] ||= { ...v, seiten: [] }).seiten.push(d);
    console.log("Kontraste unter Soll: " + (Object.keys(kontr).length ? "\n  " + Object.entries(kontr).map(([k, v]) => `${k} ${v.kontrast}:1 (Soll ${v.soll}) z. B. ${v.beispiele[0]} auf ${v.seiten.length} Seiten`).join("\n  ") : "keine"));
    const klein = new Set(Object.values(e.seiten).flatMap((s) => Object.values(s.ansichten).flatMap((v) => v.klein)));
    console.log(`Kleine Tippflächen (<24 px): ${klein.size ? [...klein].slice(0, 15).join("; ") : "keine"}`);
    console.log(`Kopfanteil an der Bildschirmhöhe: ${Object.entries(e.seiten["index.html"]?.ansichten || {}).map(([a, v]) => a + " " + v.anteilKopf + "%").join(", ")}`);
    console.log(`CSS-Regeln ohne Treffer auf irgendeiner Seite: ${e.cssUngenutzt.length ? e.cssUngenutzt.join(" | ") : "keine"}`);
    for (const [d, v] of Object.entries(e.vergleich)) for (const [w, c] of Object.entries(v)) console.log(`Vergleich ${d} @${w}: ${c.zugeordnet}/${c.elementeVorher}→${c.elementeNachher} zugeordnet, Stil gleich ${c.stilGleich}, verschoben ${c.lageVerschoben}, Höhe ${c.hoeheVorher}→${c.hoeheNachher}, geändert: ${JSON.stringify(c.geaenderteEigenschaften)}`);
  } catch (err) {
    console.log("FEHLER im Browser-Lauf: " + (err && err.message || err));
    process.exitCode = 1;
  } finally { await b.beenden(); }
}
if (schritte.includes("barrierefrei")) {
  console.log("== Barrierefreiheit im Browser (" + zeit() + ")");
  const b = await browserStarten();
  try {
    const e = await prueferBarrierefrei(b, { wurzel: WURZEL });
    speichern("barrierefrei", e);
    console.log("Ablauffehler: " + (e.ablauffehler.length ? "\n  " + e.ablauffehler.join("\n  ") : "keine"));
    if (e.ablauffehler.length) process.exitCode = 1;
    console.log(JSON.stringify(e.zusammenfassung));
    console.log("Tastatur: " + (e.tastaturProbleme.length ? "\n  " + e.tastaturProbleme.join("\n  ") : "keine Probleme"));
    console.log("Zoom: " + (e.zoomProbleme.length ? "\n  " + e.zoomProbleme.join("\n  ") : "keine Probleme"));
    console.log("Textabstände: " + (e.textabstandProbleme.length ? "\n  " + e.textabstandProbleme.join("\n  ") : "keine Probleme"));
    const pro = b.probleme.filter((p) => !String(p.seite).startsWith("vorher:"));
    console.log("JS/404/CSP-Probleme: " + (pro.length ? pro.slice(0, 10).map((p) => p.seite + ": " + p.art + " " + p.text).join("\n  ") : "keine"));
  } catch (err) { console.log("FEHLER im Barrierefreiheits-Lauf: " + (err && err.message || err)); process.exitCode = 1; }
  finally { await b.beenden(); }
}
if (schritte.includes("live")) {
  console.log("== Live-Stand wuffgut.de (nur lesen)");
  const live = {};
  const LIVE_ADRESSEN = ["https://wuffgut.de/", "https://wuffgut.de/entwurf-stufe2/UEBERGABE.md", "https://wuffgut.de/entwurf-stufe2/UEBERGABE.html", "https://wuffgut.de/entwurf-stufe2/kauartikel-daten.json", "https://wuffgut.de/entwurf-stufe2/", "https://wuffgut.de/AGENTS.md", "https://wuffgut.de/README.md", "https://wuffgut.de/_quellen/daten/produkte.json", "https://wuffgut.de/_entwicklung/README.md", "https://wuffgut.de/_werkzeuge/build.mjs", "https://wuffgut.de/_archiv/entwurf-stufe2/kauartikel-daten.json", "https://wuffgut.de/package.json", "https://wuffgut.de/_config.yml", "https://wuffgut.de/sitemap.xml", "https://wuffgut.de/robots.txt", "http://wuffgut.de/"];
  for (const u of LIVE_ADRESSEN) {
    try {
      const r = await fetch(u, { redirect: "manual" });
      live[u] = { status: r.status, kopfzeilen: Object.fromEntries([...r.headers].filter(([k]) => /^(strict-transport|content-security|x-frame|x-content|referrer|permissions|cache-control|location|server|age|expires)/i.test(k))) };
    } catch (err) { live[u] = { fehler: err.message }; }
  }
  speichern("live", live);
  for (const [u, v] of Object.entries(live)) console.log(`${u}: ${v.status ?? v.fehler} ${JSON.stringify(v.kopfzeilen || {})}`);
}
console.log("Fertig nach " + zeit() + ". Bericht: " + bericht);
