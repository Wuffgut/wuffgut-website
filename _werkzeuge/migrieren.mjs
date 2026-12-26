// Einmaliger Umzug (26.12.2026): bestehende HTML-Seiten -> _quellen/seiten/*.html
// Zieht Titel, Beschreibung, noindex, aktiven Menüpunkt und den Inhalt von <main> heraus,
// ersetzt style="…" durch Klassen und wiederkehrende Bausteine durch Platzhalter für den Build.
// Verschiebt interne Unterlagen und alte Seiten ins Archiv. Läuft nur einmal (bricht ab, wenn _quellen/seiten schon existiert).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ZIEL = path.join(WURZEL, "_quellen", "seiten");
if (fs.existsSync(path.join(ZIEL, "index.html"))) { console.error("Abbruch: _quellen/seiten/index.html gibt es schon (Umzug lief bereits)."); process.exit(1); }
fs.mkdirSync(ZIEL, { recursive: true });

const STIL_ZU_KLASSE = {
  "margin-top:0": "mt-0", "margin-top:8px;color:var(--leise)": "mt-8 leise", "margin-top:10px": "mt-10",
  "margin-top:12px": "mt-12", "margin-top:12px;color:var(--leise)": "mt-12 leise", "margin-top:14px;color:var(--leise)": "mt-14 leise",
  "margin-top:16px": "mt-16", "margin-top:20px": "mt-20", "margin-top:22px": "mt-22", "margin-top:24px": "mt-24",
  "margin-top:28px": "mt-28", "margin-top:32px": "mt-32", "margin-top:36px": "mt-36", "margin-top:40px": "mt-40",
  "margin-bottom:0": "mb-0", "margin-bottom:10px": "mb-10",
  "font-style:italic;color:var(--gruen)": "", "font:500 26px/1.15 var(--display)": "",
  "font:500 26px/1.2 var(--display);margin-top:14px": "box-titel mt-14", "font:500 24px/1.2 var(--display)": "legende-titel",
  "padding:0 0 18px": "in-buehne", "grid-column:2 / -1": "skala-wert", "font-size:14px;color:var(--leise)": "klein leise"
};

const ENT = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": "\"", "&#39;": "'" };
const dekodieren = (s) => s.replace(/&(amp|lt|gt|quot|#39);/g, (m) => ENT[m]);
const unbekannt = [];

function stileErsetzen(html, datei) {
  return html.replace(/<([a-z0-9]+)(\s[^>]*?)?\sstyle="([^"]*)"([^>]*)>/gi, (alles, tag, vor = "", stil, nach) => {
    const k = STIL_ZU_KLASSE[stil.trim()];
    if (k === undefined) { unbekannt.push(datei + ": " + stil); return alles; }
    let attrs = (vor + nach);
    if (!k) return "<" + tag + attrs + ">";
    if (/\sclass="/.test(attrs)) attrs = attrs.replace(/\sclass="([^"]*)"/, (m, c) => ' class="' + (c + " " + k).trim() + '"');
    else attrs = ' class="' + k + '"' + attrs;
    return "<" + tag + attrs + ">";
  });
}

// Ausgewogenen Block ab einem Starttag finden (für verschachtelte <div>)
function blockEnde(html, start, tag) {
  const re = new RegExp("<(/?)" + tag + "\\b[^>]*>", "gi");
  re.lastIndex = start;
  let tiefe = 0, m;
  while ((m = re.exec(html))) {
    tiefe += m[1] ? -1 : 1;
    if (tiefe === 0) return re.lastIndex;
  }
  throw new Error("Block nicht geschlossen");
}
function blockErsetzen(html, startMuster, tag, ersatz) {
  const i = html.indexOf(startMuster);
  if (i < 0) return html;
  return html.slice(0, i) + ersatz + html.slice(blockEnde(html, i, tag));
}

const BILD_GROESSEN = {
  "foto-bild": "(max-width: 520px) calc(100vw - 40px), 460px",
  "zitat-bild": "(min-width: 960px) 420px, calc(100vw - 40px)",
  "logo-bild": "(max-width: 480px) calc(100vw - 40px), 420px"
};

const AUSLASSEN = new Set(["kauartikel-beispiel.html", "spielzeug-zubehoer.html", "spielzeug-1.html"]);
const dateien = fs.readdirSync(WURZEL).filter((d) => d.endsWith(".html") && !/-1\.html$/.test(d) && !AUSLASSEN.has(d));

for (const datei of dateien) {
  const html = fs.readFileSync(path.join(WURZEL, datei), "utf8");
  const titel = dekodieren((html.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || "");
  const beschreibung = dekodieren((html.match(/<meta name="description" content="([^"]*)"/) || [])[1] || "");
  const noindex = /<meta name="robots" content="noindex"/.test(html);
  const navAktiv = (html.match(/<nav class="hauptmenue"[\s\S]*?href="([a-z0-9-]+)\.html" aria-current="page"/) || [])[1] || null;
  const band = /<p class="band">/.test(html);
  let main = (html.match(/<main>([\s\S]*?)<\/main>/) || [])[1];
  if (!main) { console.error("Kein <main> in " + datei); continue; }

  const meta = { titel, beschreibung, index: !noindex, nav: navAktiv };
  if (!band) meta.band = false;
  if (datei === "warenkorb.html") meta.korbAktiv = true;

  // Brotkrumen -> Metadaten + Platzhalter
  main = main.replace(/<p class="brotkrumen"( style="padding:0 0 18px")?>([\s\S]*?)<\/p>/, (m, inBuehne, inhalt) => {
    const teile = inhalt.split(/\s*›\s*/);
    meta.brotkrumen = teile.map((t) => {
      const a = t.match(/<a href="([^"]+)">([\s\S]*?)<\/a>/);
      return a ? { name: dekodieren(a[2]), url: a[1] === "index.html" ? "./" : a[1] } : { name: dekodieren(t.trim()) };
    });
    return "<!-- @brotkrumen " + JSON.stringify(inBuehne ? { inBuehne: true } : {}) + " -->";
  });

  // Produktkarten -> aus den Produktdaten
  main = main.replace(/<a class="produkt" href="([a-z0-9-]+\.html)">[\s\S]*?<\/a>/g, (m, url) => "<!-- @produktkarte " + JSON.stringify({ url }) + " -->");

  if (datei === "index.html") {
    main = blockErsetzen(main, '<div class="kategorien">', "div", "<!-- @kategorien -->");
    main = blockErsetzen(main, '<div class="sets">', "div", "<!-- @sets -->");
    main = main.replace(/<form class="formular"[\s\S]*?<\/form>/, "<!-- @newsletter -->");
    main = blockErsetzen(main, '<div class="kanaele">', "div", "<!-- @kontakt-kurz -->");
  }
  if (datei === "kontakt.html") main = blockErsetzen(main, '<div class="kanaele">', "div", "<!-- @kontakt-karten -->");
  if (datei === "kauartikel-finder.html") {
    main = main.replace(/<form class="filter"[\s\S]*?<\/form>/, "<!-- @finder-filter -->");
    main = main.replace('<div class="raster" id="liste"></div>', "<!-- @finder-liste -->");
    meta.skripte = ["finder"];
  }
  if (datei === "warenkorb.html") main = main.replace(/<div class="korb">(\s*)<div>/, '<div class="korb">$1<div class="korb-rolle">');
  main = main.replace(/\r\n/g, "\n");

  // Bilder: sizes und Priorität für responsive Varianten (der Build ergänzt srcset, sobald Varianten existieren)
  main = main.replace(/<div class="buehne-bild ([a-z-]+)([^"]*)"><img ([^>]*)>/g, (m, art, rest, attrs) => {
    let a = attrs.replace(/\s*fetchpriority="high"/, "");
    if (BILD_GROESSEN[art]) a += ' sizes="' + BILD_GROESSEN[art] + '"';
    a += ' fetchpriority="high"';
    return '<div class="buehne-bild ' + art + rest + '"><img ' + a + ">";
  });
  main = main.replace(/<img class="zitat-bild" ([^>]*)>/g, (m, attrs) => '<img class="zitat-bild" ' + attrs + ' sizes="' + BILD_GROESSEN["zitat-bild"] + '" decoding="async">');

  main = stileErsetzen(main, datei);
  main = main.replace(/href="index\.html#/g, 'href="./#').replace(/href="index\.html"/g, 'href="./"');

  const kopf = "<!--seite\n" + JSON.stringify(meta, null, 2) + "\n-->\n";
  fs.writeFileSync(path.join(ZIEL, datei), kopf + main.replace(/^\n+/, "").replace(/\s+$/, "") + "\n");
  console.log("übernommen: " + datei);
}

// Interne Unterlagen und alte Seiten aus dem öffentlichen Verzeichnis nehmen (nichts wird gelöscht)
function verschieben(von, nach) {
  const a = path.join(WURZEL, von), b = path.join(WURZEL, nach);
  if (!fs.existsSync(a)) return;
  fs.mkdirSync(path.dirname(b), { recursive: true });
  fs.renameSync(a, b);
  console.log("verschoben: " + von + " -> " + nach);
}
verschieben("entwurf-stufe2/UEBERGABE.md", "_entwicklung/archiv/entwurf-stufe2-UEBERGABE.md");
verschieben("entwurf-stufe2/kauartikel-daten.json", "_archiv/entwurf-stufe2/kauartikel-daten.json");
try { fs.rmdirSync(path.join(WURZEL, "entwurf-stufe2")); } catch {}
for (const d of ["spielzeug-zubehoer.html", "spielzeug-1.html", "kauartikel-beispiel.html"]) verschieben(d, "_archiv/alte-seiten/" + d);
for (const d of ["style.css", "schriften.css", "bewertung.css"]) verschieben(d, "_archiv/css-alt/" + d);
for (const d of fs.readdirSync(WURZEL).filter((x) => /-1\.html$/.test(x))) verschieben(d, "_archiv/produktseiten-alt/" + d);

if (unbekannt.length) { console.log("Nicht zugeordnete style-Angaben:\n" + unbekannt.join("\n")); }
console.log("Fertig.");
