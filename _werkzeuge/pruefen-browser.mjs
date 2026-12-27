// Wuffgut – Prüfungen im echten Browser (Edge/Chrome im Hintergrund).
// Prüft je Seite und Bildschirmgröße: Überlauf, Navigation, Tippflächen, JS-Fehler, 404, Schriften, Bilder,
// Sprungmarken unter dem Kopf, Kontraste, den Finder (Klicks, Adresse, Zurück, Zurücksetzen, null Treffer)
// und vergleicht Darstellung und berechnete Stile mit dem Stand vorher.
import fs from "node:fs";
import path from "node:path";
import { server } from "./browser.mjs";

export const GROESSEN = [
  [320, 568], [360, 740], [390, 844], [430, 932], [768, 1024], [1024, 768], [1440, 900], [1920, 1080],
  [568, 320], [740, 360], [844, 390], [932, 430], [1024, 1366], [640, 400]
];

// Läuft im Browser: misst die aktuelle Ansicht
export const MESSEN = `(() => {
  const vw = document.documentElement.clientWidth, sw = document.documentElement.scrollWidth;
  const ueber = [];
  if (sw > vw) for (const e of document.querySelectorAll("body *")) {
    const r = e.getBoundingClientRect();
    if (r.width && r.right > vw + 0.5 && !e.closest(".korb-rolle")) ueber.push((e.tagName + "." + [...e.classList].join(".")).slice(0, 60) + " bis " + Math.round(r.right));
  }
  const nav = [...document.querySelectorAll(".hauptmenue a, .korb-link, .marke")].filter(a => !a.closest(".fuss"));
  const navUnsichtbar = nav.filter(a => { const r = a.getBoundingClientRect(); return !r.width || r.left < -0.5 || r.right > vw + 0.5; }).map(a => a.textContent.trim());
  const klein = [];
  for (const e of document.querySelectorAll("a, button, input:not([type=hidden]), label, summary")) {
    if (e.closest(".falle") || e.closest(".sr") || e.classList.contains("sprunglink")) continue;
    if (e.tagName === "A" && e.parentElement.closest("p")) continue; /* Textlinks im Fließtext sind nach WCAG 2.5.8 ausgenommen */
    if (e.tagName === "INPUT" && e.closest(".filter")) continue;
    const r = e.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    if (r.width < 24 || r.height < 24) klein.push(e.tagName + " „" + (e.textContent || e.value || "").trim().slice(0, 30) + "“ " + Math.round(r.width) + "×" + Math.round(r.height));
  }
  const kopf = document.querySelector(".kopf");
  const kh = kopf ? kopf.getBoundingClientRect().height : 0;
  return { vw, sw, ueberlauf: sw > vw, ueber: [...new Set(ueber)].slice(0, 8), navUnsichtbar, klein: [...new Set(klein)].slice(0, 40), kopfHoehe: Math.round(kh), anteilKopf: Math.round(kh / innerHeight * 100) };
})()`;

const SCHRIFTEN = `(() => ({ dm400: document.fonts.check('400 16px "DM Sans"'), dm600: document.fonts.check('600 16px "DM Sans"'), co500: document.fonts.check('500 16px "Cormorant Garamond"'),
  geladen: [...document.fonts].filter(f => f.status === "loaded").map(f => f.family + " " + f.weight + " " + f.style) }))()`;

const BILDER = `(async () => {
  for (const i of document.images) i.loading = "eager";
  await Promise.all([...document.images].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })));
  return [...document.images].map(i => ({ src: i.currentSrc.replace(location.origin, ""), ok: i.complete && i.naturalWidth > 0, breite: i.naturalWidth, angezeigt: Math.round(i.getBoundingClientRect().width), lazy: i.getAttribute("loading") === "lazy", prio: i.getAttribute("fetchpriority") }));
})()`;

const SPRUNG = (id) => `(async () => {
  const z = document.getElementById(${JSON.stringify(id)}); if (!z) return null;
  window.scrollTo(0, 0); location.hash = ""; await new Promise(r => setTimeout(r, 20));
  location.hash = ${JSON.stringify("#" + id)};
  /* Weiches Scrollen (scroll-behavior: smooth, alter Stand) abwarten: erst messen, wenn die Position 200 ms still steht */
  let letzte = -1, still = 0, n = 0;
  while (still < 200 && n++ < 100) { await new Promise(r => setTimeout(r, 50)); if (Math.abs(scrollY - letzte) < 0.5) still += 50; else { still = 0; letzte = scrollY; } }
  const k = document.querySelector(".kopf").getBoundingClientRect(), t = z.getBoundingClientRect();
  const fix = getComputedStyle(document.querySelector(".kopf")).position === "sticky";
  return { id: ${JSON.stringify(id)}, zielOben: Math.round(t.top), kopfUnten: Math.round(k.bottom), verdeckt: fix && t.top < k.bottom - 1 };
})()`;

// Kontraste: für jedes Element mit eigenem Text Farbe und echten Hintergrund bestimmen
const KONTRAST = `(() => {
  const rgb = s => { const m = s.match(/rgba?\\(([^)]+)\\)/); if (!m) return null; const p = m[1].split(/[ ,\\/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const lum = c => [c.r, c.g, c.b].map(v => v / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const mix = (o, u) => ({ r: o.r * o.a + u.r * (1 - o.a), g: o.g * o.a + u.g * (1 - o.a), b: o.b * o.a + u.b * (1 - o.a), a: 1 });
  const grund = e => { const schichten = []; for (let x = e; x; x = x.parentElement) { const c = rgb(getComputedStyle(x).backgroundColor); if (c && c.a > 0) { schichten.push(c); if (c.a >= 1) break; } } let g = { r: 255, g: 255, b: 255, a: 1 }; for (const s of schichten.reverse()) g = mix(s, g); return g; };
  const hex = c => "#" + [c.r, c.g, c.b].map(v => Math.round(v).toString(16).padStart(2, "0")).join("").toUpperCase();
  const funde = {};
  for (const e of document.querySelectorAll("body *")) {
    if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
    const s = getComputedStyle(e); const r = e.getBoundingClientRect();
    if (!r.width || s.visibility === "hidden" || e.closest(".sr, .falle, [aria-hidden=true]")) continue;
    const gesperrt = e.closest("[disabled], [aria-disabled=true]");
    let v = rgb(s.color); const h = grund(e); v = mix(v, h);
    const k = (Math.max(lum(v), lum(h)) + 0.05) / (Math.min(lum(v), lum(h)) + 0.05);
    const gross = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.66 && Number(s.fontWeight) >= 600);
    const soll = gross ? 3 : 4.5;
    if (k < soll && !gesperrt) { const key = hex(v) + " auf " + hex(h); (funde[key] ||= { kontrast: Math.round(k * 100) / 100, soll, beispiele: [] }).beispiele.length < 3 && funde[key].beispiele.push((e.tagName + "." + [...e.classList].join(".")) + " „" + e.textContent.trim().slice(0, 25) + "“"); }
  }
  return funde;
})()`;

// Berechnete Stile und Lage aller sichtbaren Elemente (für den Vorher-nachher-Vergleich)
const STILE = `(() => {
  const props = ["font-family", "font-size", "font-weight", "font-style", "letter-spacing", "line-height", "text-transform", "color", "background-color", "border-top-color", "border-top-width", "border-radius", "box-shadow", "padding-top", "padding-left", "margin-top", "margin-bottom", "display", "opacity"];
  const out = [];
  for (const e of document.querySelectorAll("body *")) {
    if (e.closest("svg, picture source, script, .sprunglink")) continue;
    if (e.tagName === "PICTURE" || e.tagName === "SOURCE" || e.tagName === "SCRIPT") continue;
    const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const s = getComputedStyle(e);
    const text = [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join(" ").trim().slice(0, 40);
    out.push({ k: e.tagName + "|" + text, c: [...e.classList].sort().join("."), x: Math.round(r.left), y: Math.round(r.top + scrollY), w: Math.round(r.width), h: Math.round(r.height), s: props.map(p => s.getPropertyValue(p)) });
  }
  return { props, out, hoehe: document.documentElement.scrollHeight };
})()`;

function lcs(a, b) {
  const n = a.length, m = b.length, t = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) t[i][j] = a[i].k === b[j].k ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
  const paare = []; let i = 0, j = 0;
  while (i < n && j < m) { if (a[i].k === b[j].k) { paare.push([a[i], b[j]]); i++; j++; } else if (t[i + 1][j] >= t[i][j + 1]) i++; else j++; }
  return paare;
}

export function vergleichen(vorher, nachher) {
  const paare = lcs(vorher.out, nachher.out);
  const props = nachher.props;
  const stil = {}, beispiele = [];
  let lage = 0, gleich = 0;
  for (const [a, b] of paare) {
    let anders = false;
    props.forEach((p, i) => { if (a.s[i] !== b.s[i]) { anders = true; stil[p] = (stil[p] || 0) + 1; if (beispiele.length < 25) beispiele.push(`${b.k.split("|")[0]}.${b.c} „${b.k.split("|")[1]}“ ${p}: ${a.s[i]} → ${b.s[i]}`); } });
    if (Math.abs(a.x - b.x) > 1 || Math.abs(a.y - b.y) > 1 || Math.abs(a.w - b.w) > 1 || Math.abs(a.h - b.h) > 1) lage++;
    if (!anders) gleich++;
  }
  return { elementeVorher: vorher.out.length, elementeNachher: nachher.out.length, zugeordnet: paare.length, stilGleich: gleich, lageVerschoben: lage, hoeheVorher: vorher.hoehe, hoeheNachher: nachher.hoehe, geaenderteEigenschaften: stil, beispiele };
}

const anfrage = (f) => { const t = Object.entries(f).filter(([, v]) => v).map(([k, v]) => k + "=" + encodeURIComponent(v)); return t.length ? "?" + t.join("&") : ""; };

export async function prueferBrowser(b, { neuWurzel, vorherWurzel, seiten, weiterleitungen = [], berichtOrdner, log = console.log }) {
  // Ein Schritt, der scheitert, bricht den Lauf nicht ab: der Fehler wird festgehalten, der Rest läuft weiter.
  const ablauffehler = [];
  const schritt = async (name, fn) => { try { return await fn(); } catch (e) { ablauffehler.push(name + ": " + (e && e.message || e)); log("  ABLAUFFEHLER " + name + ": " + (e && e.message || e)); return undefined; } };
  const E = { ablauffehler, browser: b.version, ansichten: GROESSEN.map(([w, h]) => `${w}×${h}`), seiten: {}, finder: {}, vergleich: {}, sprungmarken: [], kontraste: {}, probleme: [], bilder: {}, schriften: null, weiterleitungen: [] };
  const neu = await server(neuWurzel);
  const alt = vorherWurzel ? await server(vorherWurzel) : null;
  fs.mkdirSync(berichtOrdner, { recursive: true });
  try {
    for (const w of weiterleitungen) await schritt("Weiterleitung " + w.datei, async () => {
      const endadresse = await b.oeffnenMitWeiterleitung(`${neu.url}/${w.datei}`, "weiterleitung:" + w.datei);
      const ist = endadresse ? new URL(endadresse).pathname.slice(1) : "?";
      E.weiterleitungen.push({ von: w.datei, soll: w.weiterleitung, ist, ok: ist === w.weiterleitung });
    });
    for (const d of seiten) await schritt("Seite " + d, async () => {
      await b.groesse(1440, 900);
      await b.oeffnen(`${neu.url}/${d === "index.html" ? "" : d}`, d);
      const s = { ansichten: {} };
      for (const [w, h] of GROESSEN) { await b.groesse(w, h); s.ansichten[`${w}×${h}`] = await b.auswerten(MESSEN); }
      await b.groesse(390, 844);
      const ids = await b.auswerten(`[...document.querySelectorAll("main [id]")].map(e => e.id).filter(i => i !== "inhalt" && !document.getElementById(i).closest("form"))`);
      if (d === "index.html" || d === "kontakt.html" || d === "training.html") for (const [w, h] of [[320, 568], [390, 844], [768, 1024], [1440, 900]]) {
        await b.groesse(w, h);
        for (const id of ids.slice(0, 20)) { const r = await b.auswerten(SPRUNG(id)); if (r) E.sprungmarken.push({ seite: d, ansicht: `${w}×${h}`, ...r }); }
      }
      await b.groesse(1440, 900);
      if (!E.schriften) E.schriften = await b.auswerten(SCHRIFTEN);
      s.bilder = await b.auswerten(BILDER);
      E.kontraste[d] = await b.auswerten(KONTRAST);
      E.seiten[d] = s;
      log("  geprüft: " + d);
    });

    // Finder: echte Klicks
    const F = { faelle: [], fehler: [] };
    await schritt("Finder", async () => {
    await b.groesse(390, 844);
    await b.oeffnen(`${neu.url}/kauartikel-finder.html`, "finder");
    const kombis = [];
    for (const g of ["", "klein", "mittel", "gross"]) for (const dd of ["", "kurz", "mittel", "lang"]) for (const hh of ["", "weich", "mittel", "hart"]) kombis.push({ groesse: g, dauer: dd, haerte: hh });
    for (const f of kombis) {
      const r = await b.auswerten(`(() => {
        const f = ${JSON.stringify(f)};
        for (const k of Object.keys(f)) { const i = document.querySelector('#filter input[name="' + k + '"][value="' + f[k] + '"]'); i.click(); }
        const karten = [...document.querySelectorAll("#liste .produkt")].map(a => ({ id: a.dataset.id, href: a.getAttribute("href"), name: a.querySelector("h3").textContent }));
        const daten = JSON.parse(document.getElementById("produktdaten").textContent).produkte;
        const soll = WuffgutFinder.filtern(daten, f).map(p => p.id);
        return { karten, soll, zaehler: document.getElementById("zaehler").textContent, url: location.search, leer: !!document.querySelector(".finder-leer"), vorschlaege: [...document.querySelectorAll(".finder-leer button")].map(x => x.textContent), zuruecksetzenSichtbar: !document.getElementById("filter-zuruecksetzen").hidden };
      })()`);
      const ok = JSON.stringify(r.karten.map((k) => k.id)) === JSON.stringify(r.soll) && r.karten.every((k) => k.href === `kauartikel-beispiel-${k.id.split("-")[1]}.html` + anfrage(f));
      F.faelle.push({ filter: f, ok, treffer: r.karten.length, zaehler: r.zaehler, url: r.url, leer: r.leer, vorschlaege: r.vorschlaege });
      if (!ok) F.fehler.push(`Kombination ${JSON.stringify(f)}: Karten ${r.karten.map((k) => k.id)} statt ${r.soll}`);
      const aktiv = !!(f.groesse || f.dauer || f.haerte);
      if (aktiv !== r.zuruecksetzenSichtbar) F.fehler.push("Zurücksetzen-Knopf falsch sichtbar bei " + JSON.stringify(f));
      if (r.leer && !r.karten.length && !r.zaehler.startsWith("0 von")) F.fehler.push("Trefferzahl fehlt bei null Treffern " + JSON.stringify(f));
    }
    log("  Finder-Kombinationen fertig");
    // Adresse direkt öffnen, Zurück, Zurücksetzen, Vorschlag anklicken
    await b.oeffnen(`${neu.url}/kauartikel-finder.html?groesse=klein&haerte=hart`, "finder-url");
    F.direkt = await b.auswerten(`({ g: document.querySelector('#filter input[name=groesse]:checked').value, h: document.querySelector('#filter input[name=haerte]:checked').value, karten: document.querySelectorAll("#liste .produkt").length, vorschlaege: [...document.querySelectorAll(".finder-leer button")].map(x => x.textContent) })`);
    F.vorschlagKlick = await b.auswerten(`(() => { const v = document.querySelector(".finder-leer button"); if (!v) return null; v.click(); return { url: location.search, karten: [...document.querySelectorAll("#liste .produkt")].map(a => a.dataset.id) }; })()`);
    F.zurueck = await b.auswerten(`(async () => { history.back(); await new Promise(r => setTimeout(r, 150)); return { url: location.search, g: document.querySelector('#filter input[name=groesse]:checked').value, h: document.querySelector('#filter input[name=haerte]:checked').value, karten: document.querySelectorAll("#liste .produkt").length }; })()`);
    F.zuruecksetzen = await b.auswerten(`(() => { document.getElementById("filter-zuruecksetzen").click(); return { url: location.search, karten: document.querySelectorAll("#liste .produkt").length, zaehler: document.getElementById("zaehler").textContent }; })()`);
    log("  Finder direkt/zurück fertig");
    // Jede Karte anklicken und Zielseite prüfen
    F.ziele = [];
    for (const id of ["beispiel-a", "beispiel-b", "beispiel-c"]) {
      await b.oeffnen(`${neu.url}/kauartikel-finder.html`, "finder-klick");
      const geladen = b.cdp.warte("Page.loadEventFired");
      const name = await b.auswerten(`(() => { const a = document.querySelector('#liste .produkt[data-id="${id}"]'); const n = a.querySelector("h3").textContent; a.click(); return n; })()`);
      await geladen;
      const h1 = await b.auswerten(`document.querySelector("h1").textContent.trim() + " | " + location.pathname`);
      F.ziele.push({ id, name, ziel: h1, ok: h1.startsWith(name + " |") });
    }
    log("  Finder-Ziele fertig");
    // Ohne JavaScript: vorab erzeugte Karten
    await b.cdp.senden("Emulation.setScriptExecutionDisabled", { value: true });
    await b.oeffnen(`${neu.url}/kauartikel-finder.html`, "finder-ohne-js", { ohneAuswerten: true });
    F.ohneJs = await b.zaehleElemente("#liste a.produkt").catch((e) => { F.fehler.push("Lauf ohne JavaScript: " + e.message); return null; });
    });
    await b.cdp.senden("Emulation.setScriptExecutionDisabled", { value: false }).catch(() => {});
    E.finder = F;

    log("  Finder ohne JS fertig");
    // Bildschirmfotos und Stilvergleich vorher/nachher
    if (alt) {
      for (const d of seiten) await schritt("Vergleich " + d, async () => {
        const vorhanden = fs.existsSync(path.join(vorherWurzel, d));
        if (!vorhanden) return;
        E.vergleich[d] = {};
        for (const [w, h] of [[390, 844], [1440, 900]]) {
          await b.groesse(w, h);
          await b.oeffnen(`${alt.url}/${d === "index.html" ? "" : d}`, "vorher:" + d);
          const v = await b.auswerten(STILE);
          if (["index.html", "kauartikel-finder.html", "kauspass.html", "kontakt.html"].includes(d)) await b.bildschirmfoto(path.join(berichtOrdner, `vorher-${d.replace(".html", "")}-${w}.png`));
          await b.oeffnen(`${neu.url}/${d === "index.html" ? "" : d}`, d);
          const n = await b.auswerten(STILE);
          if (["index.html", "kauartikel-finder.html", "kauspass.html", "kontakt.html"].includes(d)) await b.bildschirmfoto(path.join(berichtOrdner, `nachher-${d.replace(".html", "")}-${w}.png`));
          E.vergleich[d][`${w}`] = vergleichen(v, n);
        }
      });
      // Sprungmarken vorher (zum Beleg des alten Fehlers)
      E.sprungmarkenVorher = [];
      await schritt("Sprungmarken vorher", async () => {
        await b.oeffnen(`${alt.url}/`, "vorher:index");
        for (const [w, h] of [[390, 844], [1440, 900]]) { await b.groesse(w, h); for (const id of ["kategorien", "sets", "newsletter"]) { const r = await b.auswerten(SPRUNG(id)); if (r) E.sprungmarkenVorher.push({ ansicht: `${w}×${h}`, ...r }); } }
      });
    }

    // Ungenutzte CSS-Regeln über alle Seiten
    const genutzt = new Set(); let alle = [];
    for (const d of seiten) await schritt("CSS " + d, async () => {
      await b.groesse(1440, 900);
      await b.oeffnen(`${neu.url}/${d === "index.html" ? "" : d}`, "css:" + d);
      const r = await b.auswerten(`(() => { const sel = []; const lauf = rs => { for (const r of rs) { if (r.selectorText) sel.push(r.selectorText); else if (r.cssRules) lauf(r.cssRules); } }; for (const s of document.styleSheets) { try { lauf(s.cssRules); } catch {} }
        const roh = [...new Set(sel)]; const treffer = roh.filter(s => s.split(",").some(t => { const x = t.replace(/::?(hover|focus-visible|focus|active|before|after|checked|disabled|-webkit-details-marker|empty)/g, "").replace(/:has\\([^)]*\\)/g, "").replace(/:not\\([^)]*\\)/g, "").trim() || "*"; try { return document.querySelector(x); } catch { return true; } }));
        return { roh, treffer }; })()`);
      alle = r.roh; r.treffer.forEach((s) => genutzt.add(s));
    });
    E.cssUngenutzt = alle.filter((s) => !genutzt.has(s));
  } finally {
    await neu.schliessen();
    if (alt) await alt.schliessen();
  }
  E.probleme = b.probleme.filter((p) => !String(p.seite).startsWith("vorher:"));
  E.problemeVorher = b.probleme.filter((p) => String(p.seite).startsWith("vorher:"));
  return E;
}
