// Wuffgut – Bildvarianten erzeugen (WebP in mehreren Breiten, kleines Logo für die Navigation).
// Ohne Zusatzpakete: nutzt den Bild-Encoder des installierten Edge/Chrome (Canvas -> WebP/PNG).
// Originale in bilder/ bleiben unverändert; Varianten landen in bilder/web/<name>-<breite>w.<typ>.
// Aufruf: node _werkzeuge/bilder.mjs [--neu]   (--neu erzeugt auch vorhandene Varianten neu)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { server, browserStarten } from "./browser.mjs";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const AUFTRAEGE = [
  ...["holi-2", "holi-3", "holi-4", "holi-5"].flatMap((n) => [480, 800, 1200, 1600].map((b) => ({ quelle: `bilder/${n}.jpg`, name: n, breite: b, typ: "webp", qualitaet: 0.8 }))),
  { quelle: "bilder/logo-400.png", name: "logo-400", breite: 400, typ: "webp", qualitaet: 0.9 },
  { quelle: "bilder/logo-400.png", name: "logo", breite: 44, typ: "webp", qualitaet: 0.9 },
  { quelle: "bilder/logo-400.png", name: "logo", breite: 88, typ: "webp", qualitaet: 0.9 },
  { quelle: "bilder/logo-400.png", name: "logo", breite: 88, typ: "png" }
];

export async function bilderErzeugen({ neu = false, browser = null, log = console.log } = {}) {
  const offen = AUFTRAEGE.filter((a) => neu || !fs.existsSync(path.join(WURZEL, "bilder/web", `${a.name}-${a.breite}w.${a.typ}`)));
  if (!offen.length) { log("Bildvarianten: alle vorhanden."); return []; }
  fs.mkdirSync(path.join(WURZEL, "bilder/web"), { recursive: true });
  const srv = await server(WURZEL);
  const b = browser || await browserStarten();
  const fertig = [];
  try {
    await b.oeffnen(srv.url + "/robots.txt", "bilder");
    for (const a of offen) {
      // Schrittweise halbieren für saubere Verkleinerung, dann auf Zielbreite
      const data = await b.auswerten(`(async () => {
        const img = new Image(); img.src = ${JSON.stringify("/" + a.quelle)}; await img.decode();
        let w = img.naturalWidth, h = img.naturalHeight, quelle = img;
        const ziel = ${a.breite}, zh = Math.round(h * ziel / w);
        while (w / 2 >= ziel) { const c = document.createElement("canvas"); c.width = Math.round(w / 2); c.height = Math.round(h / 2);
          const x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(quelle, 0, 0, c.width, c.height); quelle = c; w = c.width; h = c.height; }
        const c = document.createElement("canvas"); c.width = ziel; c.height = zh;
        const x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(quelle, 0, 0, ziel, zh);
        return { url: c.toDataURL(${JSON.stringify("image/" + a.typ)}, ${a.qualitaet || 0.9}), w: ziel, h: zh, original: [img.naturalWidth, img.naturalHeight] };
      })()`);
      if (!data.url.startsWith("data:image/" + a.typ)) throw new Error("Browser kann " + a.typ + " nicht erzeugen");
      const datei = `bilder/web/${a.name}-${a.breite}w.${a.typ}`;
      const puffer = Buffer.from(data.url.split(",")[1], "base64");
      fs.writeFileSync(path.join(WURZEL, datei), puffer);
      fertig.push({ datei, breite: data.w, hoehe: data.h, bytes: puffer.length, quelleBytes: fs.statSync(path.join(WURZEL, a.quelle)).size });
      log(`  ${datei}: ${data.w}×${data.h}, ${Math.round(puffer.length / 1024)} KB`);
    }
  } finally {
    if (!browser) await b.beenden();
    await srv.schliessen();
  }
  return fertig;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  bilderErzeugen({ neu: process.argv.includes("--neu") }).catch((e) => { console.error(e.message); process.exit(1); });
}
