// Wuffgut – Hilfen für Browser-Tests ohne Zusatzpakete:
// kleiner lokaler Webserver (verhält sich wie GitHub Pages: _-Ordner, .md und Punktdateien gibt es nicht)
// und Steuerung eines installierten Edge/Chrome im Hintergrund über das DevTools-Protokoll (Node 22+ hat WebSocket eingebaut).
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import http from "node:http";
import { spawn } from "node:child_process";

const TYPEN = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".avif": "image/avif", ".svg": "image/svg+xml",
  ".woff2": "font/woff2", ".ico": "image/x-icon", ".xml": "application/xml", ".txt": "text/plain; charset=utf-8" };

const NAVIGATION = /navigated or closed|Cannot find context|Execution context was destroyed|Target closed|Inspected target/i;

export function server(wurzel) {
  return new Promise((fertig) => {
    const s = http.createServer((req, res) => {
      let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
      if (p.endsWith("/")) p += "index.html";
      const teile = p.split("/").filter(Boolean);
      const gesperrt = teile.some((t) => t.startsWith("_") || t.startsWith(".")) || /\.(md|mjs|yml)$/i.test(p);
      const datei = path.join(wurzel, ...teile);
      if (gesperrt || !datei.startsWith(wurzel) || !fs.existsSync(datei) || fs.statSync(datei).isDirectory()) {
        const nf = path.join(wurzel, "404.html");
        res.writeHead(404, { "content-type": TYPEN[".html"] });
        res.end(fs.existsSync(nf) ? fs.readFileSync(nf) : "404");
        return;
      }
      res.writeHead(200, { "content-type": TYPEN[path.extname(datei).toLowerCase()] || "application/octet-stream", "cache-control": "no-store" });
      fs.createReadStream(datei).pipe(res);
    });
    s.listen(0, "127.0.0.1", () => fertig({ url: `http://127.0.0.1:${s.address().port}`, schliessen: () => new Promise((r) => s.close(r)) }));
  });
}

export function browserFinden() {
  const kandidaten = [
    process.env.WUFFGUT_BROWSER,
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "/usr/bin/google-chrome", "/usr/bin/chromium", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
  ].filter(Boolean);
  return kandidaten.find((k) => fs.existsSync(k)) || null;
}

class CDP {
  constructor(ws) {
    this.ws = ws; this.n = 0; this.offen = new Map(); this.horcher = new Set();
    this.zu = false;
    ws.onclose = () => { this.zu = true; for (const [, o] of this.offen) o.rej(new Error("Verbindung zum Browser geschlossen")); this.offen.clear(); };
    ws.onmessage = (e) => {
      const m = JSON.parse(typeof e.data === "string" ? e.data : e.data.toString());
      if (m.id && this.offen.has(m.id)) { const o = this.offen.get(m.id); this.offen.delete(m.id); m.error ? o.rej(new Error(m.error.message)) : o.res(m.result); }
      else if (m.method) for (const h of this.horcher) h(m);
    };
  }
  senden(method, params = {}) {
    if (this.zu) return Promise.reject(new Error("Verbindung zum Browser geschlossen"));
    const id = ++this.n;
    // Zeitgrenze: eine Abfrage, auf die der Browser nie antwortet (z. B. Auswerten bei abgeschaltetem JavaScript),
    // wird zu einem Fehler statt den ganzen Lauf endlos aufzuhalten.
    return new Promise((res, rej) => {
      const t = setTimeout(() => { this.offen.delete(id); rej(new Error("Zeitüberschreitung: " + method)); }, 30000);
      this.offen.set(id, { res: (v) => { clearTimeout(t); res(v); }, rej: (e) => { clearTimeout(t); rej(e); } });
      try { this.ws.send(JSON.stringify({ id, method, params })); } catch (e) { clearTimeout(t); this.offen.delete(id); rej(e); }
    });
  }
  auf(h) { this.horcher.add(h); return () => this.horcher.delete(h); }
  warte(method, ms = 20000) {
    return new Promise((res, rej) => {
      const t = setTimeout(() => { weg(); rej(new Error("Zeitüberschreitung: " + method)); }, ms);
      const weg = this.auf((m) => { if (m.method === method) { clearTimeout(t); weg(); res(m.params); } });
    });
  }
}

export async function browserStarten() {
  const exe = browserFinden();
  if (!exe) throw new Error("Kein Edge oder Chrome gefunden");
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), "wuffgut-test-"));
  const proc = spawn(exe, ["--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check", "--disable-extensions",
    "--remote-debugging-port=0", `--user-data-dir=${profil}`, "about:blank"], { stdio: "ignore" });
  const portDatei = path.join(profil, "DevToolsActivePort");
  for (let i = 0; i < 100 && !fs.existsSync(portDatei); i++) await new Promise((r) => setTimeout(r, 100));
  if (!fs.existsSync(portDatei)) { proc.kill(); throw new Error("Browser startet nicht"); }
  const port = fs.readFileSync(portDatei, "utf8").split("\n")[0].trim();
  let ziele = [];
  for (let i = 0; i < 50 && !ziele.find((z) => z.type === "page"); i++) { ziele = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); if (!ziele.length) await new Promise((r) => setTimeout(r, 100)); }
  const seite = ziele.find((z) => z.type === "page");
  const ws = new WebSocket(seite.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  const cdp = new CDP(ws);
  const version = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
  await cdp.senden("Page.enable"); await cdp.senden("Runtime.enable"); await cdp.senden("Network.enable"); await cdp.senden("Log.enable");
  await cdp.senden("Network.setCacheDisabled", { cacheDisabled: true });

  const probleme = [];
  let aktuelleSeite = "";
  cdp.auf((m) => {
    if (m.method === "Runtime.exceptionThrown") probleme.push({ seite: aktuelleSeite, art: "JS-Fehler", text: m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text });
    if (m.method === "Runtime.consoleAPICalled" && (m.params.type === "error" || m.params.type === "warning")) probleme.push({ seite: aktuelleSeite, art: "Konsole " + m.params.type, text: m.params.args.map((a) => a.value ?? a.description).join(" ") });
    if (m.method === "Log.entryAdded" && m.params.entry.level === "error") probleme.push({ seite: aktuelleSeite, art: "Browser", text: m.params.entry.text + " " + (m.params.entry.url || "") });
    if (m.method === "Network.responseReceived" && m.params.response.status >= 400 && !m.params.response.url.includes("favicon")) probleme.push({ seite: aktuelleSeite, art: "HTTP " + m.params.response.status, text: m.params.response.url });
    if (m.method === "Network.loadingFailed" && !/ERR_ABORTED/.test(m.params.errorText)) probleme.push({ seite: aktuelleSeite, art: "Laden fehlgeschlagen", text: m.params.errorText });
  });

  const b = {
    cdp, version: version.Browser, probleme,
    // Wird die Seite mitten in der Abfrage gewechselt (Weiterleitung, Klick auf einen Link), meldet der Browser
    // „Inspected target navigated or closed“ oder „Cannot find context“. Das ist kein Fehler der Seite:
    // kurz warten, bis die neue Seite fertig geladen ist, und die Abfrage dort wiederholen.
    async auswerten(ausdruck, versuche = 4) {
      for (let i = 0; ; i++) {
        try {
          const r = await cdp.senden("Runtime.evaluate", { expression: ausdruck, awaitPromise: true, returnByValue: true });
          if (r.exceptionDetails) throw new Error("Auswertung: " + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
          return r.result.value;
        } catch (e) {
          if (!NAVIGATION.test(e.message) || i >= versuche) throw e;
          await b.beruhigen();
        }
      }
    },
    // Wartet, bis die Seite nach einem Wechsel fertig geladen ist und sich die Adresse 400 ms nicht mehr ändert.
    async beruhigen(maxMs = 8000) {
      const ende = Date.now() + maxMs; let zuletzt = null, seit = Date.now();
      while (Date.now() < ende) {
        let stand = null;
        try { const r = await cdp.senden("Runtime.evaluate", { expression: "document.readyState + '|' + location.href", returnByValue: true }); stand = r.result?.value ?? null; } catch { stand = null; }
        if (stand !== zuletzt) { zuletzt = stand; seit = Date.now(); }
        else if (stand && stand.startsWith("complete") && Date.now() - seit >= 400) return stand;
        await new Promise((r) => setTimeout(r, 80));
      }
      return zuletzt;
    },
    async groesse(breite, hoehe) {
      await cdp.senden("Emulation.setDeviceMetricsOverride", { width: breite, height: hoehe, deviceScaleFactor: 1, mobile: breite < 768, screenOrientation: { type: breite > hoehe ? "landscapePrimary" : "portraitPrimary", angle: breite > hoehe ? 90 : 0 } });
      await b.auswerten("new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 30))))");
    },
    async oeffnen(url, name, opt = {}) {
      aktuelleSeite = name || url;
      const geladen = cdp.warte("Page.loadEventFired");
      geladen.catch(() => {}); // wird unten abgewartet; verhindert eine unbehandelte Ausnahme, falls vorher etwas schiefgeht
      const r = await cdp.senden("Page.navigate", { url });
      if (r.errorText) { throw new Error("Seite nicht ladbar: " + url + " (" + r.errorText + ")"); }
      await geladen;
      // Bei abgeschaltetem JavaScript antwortet der Browser auf Auswerten nie: dann nur DOM-Abfragen (zaehleElemente) benutzen.
      if (!opt.ohneAuswerten) await b.auswerten("document.fonts.ready.then(() => new Promise(r => setTimeout(r, 50)))");
    },
    // Für Seiten, die selbst weiterleiten: öffnen, abwarten bis die Adresse stillsteht, Endadresse zurückgeben.
    async oeffnenMitWeiterleitung(url, name) {
      aktuelleSeite = name || url;
      await cdp.senden("Page.navigate", { url });
      await new Promise((r) => setTimeout(r, 300));
      const stand = await b.beruhigen(10000);
      return stand ? stand.slice(stand.indexOf("|") + 1) : null;
    },
    // Zählt Elemente über das DOM-Protokoll; funktioniert auch bei abgeschaltetem JavaScript (Runtime.evaluate nicht).
    async zaehleElemente(selektor) {
      const { root } = await cdp.senden("DOM.getDocument", { depth: 0 });
      const r = await cdp.senden("DOM.querySelectorAll", { nodeId: root.nodeId, selector: selektor });
      return r.nodeIds.length;
    },
    async bildschirmfoto(datei, ganz = true) {
      const r = await cdp.senden("Page.captureScreenshot", { format: "png", captureBeyondViewport: ganz });
      fs.writeFileSync(datei, Buffer.from(r.data, "base64"));
    },
    async beenden() { try { ws.close(); } catch {} proc.kill(); await new Promise((r) => setTimeout(r, 300)); try { fs.rmSync(profil, { recursive: true, force: true }); } catch {} }
  };
  await cdp.senden("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  return b;
}
