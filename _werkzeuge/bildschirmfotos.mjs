// Wuffgut – Bildschirmfotos zum Ansehen. Aufruf: node _werkzeuge/bildschirmfotos.mjs <Zielordner> [seite@breite ...]
// Beispiel: node _werkzeuge/bildschirmfotos.mjs C:/Temp/fotos index.html@390 kauspass.html@1440
import fs from "node:fs";
import path from "node:path";
import { WURZEL } from "./build.mjs";
import { server, browserStarten } from "./browser.mjs";
const [ziel, ...liste] = process.argv.slice(2);
if (!ziel) { console.log("Zielordner fehlt"); process.exit(1); }
fs.mkdirSync(ziel, { recursive: true });
const srv = await server(process.env.WURZEL_ALT || WURZEL); const b = await browserStarten();
try {
  for (const e of liste) {
    const [d, w] = e.split("@"); const breite = Number(w) || 390;
    await b.cdp.senden("Emulation.setDeviceMetricsOverride", { width: breite, height: breite < 700 ? 844 : 900, deviceScaleFactor: 1, mobile: breite < 700 });
    await b.oeffnen(`${srv.url}/${d === "index.html" ? "" : d}`, d);
    await b.auswerten("for (const i of document.images) i.loading='eager'; Promise.all([...document.images].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })))");
    await b.bildschirmfoto(path.join(ziel, d.replace(".html", "") + "-" + breite + ".png"));
    console.log("ok " + e);
  }
} finally { await b.beenden(); await srv.schliessen(); }
