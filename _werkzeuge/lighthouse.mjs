// Wuffgut – Lighthouse-Messung (optional, nur wenn Lighthouse über npx erreichbar ist).
// Aufruf: node _werkzeuge/lighthouse.mjs [--bericht <datei.json>] [--seiten index.html,kontakt.html]
// Startet den lokalen Testserver, ruft Lighthouse (npx, kein Eintrag im Projekt) je Seite für Smartphone und Desktop auf
// und schreibt NUR gemessene Werte in die Berichtsdatei. Gemessen wird gegen den lokalen Server, nicht gegen die Live-Seite:
// Hosting-Eigenschaften (HTTP-Kopfzeilen, Komprimierung, CDN) fehlen darum und können die Werte von der Live-Seite unterscheiden.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { WURZEL } from "./build.mjs";
import { server, browserFinden } from "./browser.mjs";

const arg = (n) => { const i = process.argv.indexOf("--" + n); return i > 0 ? process.argv[i + 1] : null; };
const seiten = (arg("seiten") || "index.html,kauspass.html,kauartikel-finder.html,kauartikel-beispiel-a.html,kontakt.html,warenkorb.html").split(",");
const berichtDatei = path.resolve(arg("bericht") || path.join(WURZEL, "..", "pruefung-lighthouse.json"));
const exe = browserFinden();
if (!exe) { console.log("Kein Edge/Chrome gefunden: Lighthouse nicht möglich."); process.exit(2); }
const srv = await server(WURZEL);
const arbeit = fs.mkdtempSync(path.join(os.tmpdir(), "wuffgut-lh-"));
const ergebnis = { stand: new Date().toISOString(), gemessenGegen: "lokaler Testserver (" + srv.url.replace(/:\d+$/, "") + ")", browser: exe, seiten: {}, fehler: [] };
try {
  for (const d of seiten) for (const modus of ["mobile", "desktop"]) {
    const ausgabe = path.join(arbeit, `${d}-${modus}.json`);
    const args = ["--yes", "lighthouse", `${srv.url}/${d === "index.html" ? "" : d}`, "--output=json", `--output-path=${ausgabe}`, "--quiet",
      `--chrome-flags=--headless=new --no-sandbox`, "--only-categories=performance,accessibility,best-practices,seo"];
    if (modus === "desktop") args.push("--preset=desktop");
    // Asynchron starten: der lokale Testserver läuft im selben Prozess und muss währenddessen antworten können.
    const r = await new Promise((fertig) => {
      const p = spawn("npx", args, { cwd: arbeit, shell: true, env: { ...process.env, CHROME_PATH: exe }, stdio: ["ignore", "pipe", "pipe"] });
      let err = ""; p.stderr.on("data", (c) => { err += c; }); p.stdout.on("data", () => {});
      const t = setTimeout(() => { p.kill(); fertig({ stderr: err + " (Zeitgrenze 240 s)" }); }, 240000);
      p.on("close", () => { clearTimeout(t); fertig({ stderr: err }); });
    });
    if (!fs.existsSync(ausgabe)) { ergebnis.fehler.push(`${d} ${modus}: keine Messung (${(r.stderr || r.error || "").toString().slice(0, 300)})`); continue; }
    const j = JSON.parse(fs.readFileSync(ausgabe, "utf8"));
    const k = j.categories, a = j.audits;
    (ergebnis.seiten[d] ||= {})[modus] = {
      performance: Math.round(k.performance.score * 100), accessibility: Math.round(k.accessibility.score * 100),
      bestPractices: Math.round(k["best-practices"].score * 100), seo: Math.round(k.seo.score * 100),
      fcp: a["first-contentful-paint"].displayValue, lcp: a["largest-contentful-paint"].displayValue, tbt: a["total-blocking-time"].displayValue, cls: a["cumulative-layout-shift"].displayValue,
      nichtBestanden: Object.values(a).filter((x) => x.score !== null && x.score < 1 && x.scoreDisplayMode !== "informative" && x.scoreDisplayMode !== "notApplicable" && x.scoreDisplayMode !== "manual").map((x) => x.id + (x.displayValue ? " (" + x.displayValue + ")" : ""))
    };
    ergebnis.lighthouseVersion = j.lighthouseVersion;
    console.log(`${d} ${modus}: Leistung ${k.performance.score * 100}, Barrierefreiheit ${k.accessibility.score * 100}, Best Practices ${k["best-practices"].score * 100}, SEO ${k.seo.score * 100}`);
  }
} finally { await srv.schliessen(); fs.rmSync(arbeit, { recursive: true, force: true }); }
fs.writeFileSync(berichtDatei, JSON.stringify(ergebnis, null, 2));
console.log("Bericht: " + berichtDatei + (ergebnis.fehler.length ? "\nFehler: " + ergebnis.fehler.join("\n") : ""));
