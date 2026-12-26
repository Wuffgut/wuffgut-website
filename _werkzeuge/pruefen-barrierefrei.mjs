// Wuffgut – Barrierefreiheit im echten Browser: Tastatur, Sprunglink, Fokus, Zoom 200 % und 400 %, Textabstände.
// Aufruf über: node _werkzeuge/pruefen.mjs --schritte barrierefrei
import { server } from "./browser.mjs";
import { MESSEN } from "./pruefen-browser.mjs";

const SEITEN = ["index.html", "kauspass.html", "kauartikel-finder.html", "kauartikel-beispiel-b.html", "gassi-set.html", "kontakt.html", "warenkorb.html", "impressum.html", "agb.html"];
// Ansicht = Bildschirm in CSS-Pixeln und Zoomfaktor. 1280×1024 bei 200 % ergibt 640×512, bei 400 % ergibt 320×256.
const ANSICHTEN = [
  { name: "1440×900 (100 %)", w: 1440, h: 900, z: 1 },
  { name: "390×844 (Handy)", w: 390, h: 844, z: 1 },
  { name: "640×512 (1280×1024 bei 200 % Zoom)", w: 640, h: 512, z: 2 },
  { name: "320×256 (1280×1024 bei 400 % Zoom)", w: 320, h: 256, z: 4 }
];

const AKTIV = `(() => {
  const e = document.activeElement;
  if (!e || e === document.body || e === document.documentElement) return null;
  const pos = [...document.querySelectorAll("*")].indexOf(e);
  const sicht = e.closest("label") && e.matches("input") ? e.closest("label") : e;
  const r = sicht.getBoundingClientRect();
  const kopf = document.querySelector(".kopf"); const k = kopf ? kopf.getBoundingClientRect() : null;
  const kopfFix = kopf && getComputedStyle(kopf).position === "sticky" && !e.closest(".kopf");
  const punkte = [[r.left + r.width / 2, r.top + r.height / 2], [r.left + 3, r.top + 3], [r.right - 3, r.bottom - 3]].filter(([x, y]) => x >= 0 && y >= 0 && x < innerWidth && y < innerHeight);
  const frei = punkte.filter(([x, y]) => { const h = document.elementFromPoint(x, y); return h && (sicht.contains(h) || h.contains(sicht) && h !== document.body && h !== document.documentElement && !h.matches("main, section, div.huelle, footer, header")); }).length;
  const s = getComputedStyle(sicht), s2 = getComputedStyle(e);
  const umriss = (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0) || (s2.outlineStyle !== "none" && parseFloat(s2.outlineWidth) > 0) || s.boxShadow !== "none";
  return { pos, sichtbarUnterKopf: Math.round(Math.min(r.bottom, innerHeight) - Math.max(r.top, kopfFix ? k.bottom : 0)), hoehe: Math.round(r.height), bez: e.tagName.toLowerCase() + (e.className && typeof e.className === "string" ? "." + e.className.split(" ")[0] : "") + " „" + (e.textContent || e.value || e.getAttribute("aria-label") || e.id || "").trim().slice(0, 28) + "“",
    tabindex: e.getAttribute("tabindex"), oben: Math.round(r.top), unten: Math.round(r.bottom), links: Math.round(r.left), rechts: Math.round(r.right), vh: innerHeight, vw: innerWidth, kopfUnten: kopfFix ? Math.round(k.bottom) : 0,
    imBild: r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth, ganzImBild: r.top >= -1 && r.bottom <= innerHeight + 1 && r.left >= -1 && r.right <= innerWidth + 1,
    verdecktVomKopf: !!(kopfFix && r.top < k.bottom - 1 && r.bottom > k.top), mitte: punkte.length ? frei > 0 : false, umriss, href: e.getAttribute("href") };
})()`;

async function taste(b, key, code, vk, mod = 0, text) {
  await b.cdp.senden("Input.dispatchKeyEvent", { type: text ? "keyDown" : "rawKeyDown", key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers: mod, ...(text ? { text } : {}) });
  await b.cdp.senden("Input.dispatchKeyEvent", { type: "keyUp", key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers: mod });
  await new Promise((r) => setTimeout(r, 40));
}

async function ansicht(b, { w, h, z }) {
  await b.cdp.senden("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: z, mobile: false });
  await b.auswerten("new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 40))))");
}

export async function prueferBarrierefrei(b, { wurzel, log = console.log }) {
  const E = { ablauffehler: [], tastatur: [], zoom: [], textabstand: [], zusammenfassung: {} };
  const schritt = async (name, fn) => { try { return await fn(); } catch (e) { E.ablauffehler.push(name + ": " + (e && e.message || e)); log("  ABLAUFFEHLER " + name + ": " + (e && e.message || e)); } };
  const srv = await server(wurzel);
  try {
    await b.cdp.senden("Emulation.setFocusEmulationEnabled", { enabled: true });
    for (const d of SEITEN) for (const a of ANSICHTEN) await schritt(`Tastatur ${d} ${a.name}`, async () => {
      await ansicht(b, a);
      await b.oeffnen(`${srv.url}/${d}`, `tastatur:${d}`);
      await ansicht(b, a);
      await b.auswerten("window.scrollTo(0,0); document.activeElement && document.activeElement.blur && document.activeElement.blur(); 0");
      const f = { seite: d, ansicht: a.name, probleme: [], schritte: 0 };
      // 1. Tab: Sprunglink sichtbar?
      await taste(b, "Tab", "Tab", 9);
      const s1 = await b.auswerten(AKTIV);
      if (!s1 || !/Zum Inhalt springen/.test(s1.bez)) f.probleme.push("erster Tab landet nicht auf dem Sprunglink: " + (s1 && s1.bez));
      else {
        if (!s1.ganzImBild) f.probleme.push("Sprunglink nicht ganz im Bild");
        if (!s1.mitte) f.probleme.push("Sprunglink wird verdeckt");
        if (!s1.umriss) f.probleme.push("Sprunglink ohne sichtbaren Fokus");
        await taste(b, "Enter", "Enter", 13, 0, "\r");
        await new Promise((r) => setTimeout(r, 300));
        const nach = await b.auswerten(`({ hash: location.hash, aktiv: document.activeElement && document.activeElement.id, oben: Math.round(document.getElementById("inhalt").getBoundingClientRect().top), kopf: (() => { const k = document.querySelector(".kopf"); return k && getComputedStyle(k).position === "sticky" ? Math.round(k.getBoundingClientRect().bottom) : 0; })() })`);
        if (nach.hash !== "#inhalt" || nach.aktiv !== "inhalt") f.probleme.push(`Sprunglink springt nicht zum Inhalt (Hash ${nach.hash}, Fokus ${nach.aktiv})`);
        f.sprungziel = nach;
      }
      // Alle weiteren Tabs
      // Seite neu laden, damit die Tab-Reihenfolge wieder ganz oben beginnt
      await b.oeffnen(`${srv.url}/${d}`, `tastatur:${d}`);
      await ansicht(b, a);
      await b.auswerten("window.scrollTo(0,0); 0");
      const gesehen = new Set(); let erstes = null;
      for (let i = 0; i < 160; i++) {
        await taste(b, "Tab", "Tab", 9);
        const s = await b.auswerten(AKTIV);
        if (!s) break;
        const schluessel = String(s.pos);
        if (i === 0) erstes = schluessel;
        else if (schluessel === erstes && i > 3) break;
        f.schritte++;
        if (s.tabindex && Number(s.tabindex) > 0) f.probleme.push("tabindex > 0 bei " + s.bez);
        if (!s.imBild) f.probleme.push("Fokus außerhalb des Bildes: " + s.bez);
        else if (s.verdecktVomKopf && !/Zum Inhalt springen/.test(s.bez) && s.sichtbarUnterKopf < Math.min(s.hoehe, 24)) f.probleme.push(`Fokus fast ganz hinter dem fixierten Kopf: ${s.bez} (oben ${s.oben}, Kopf bis ${s.kopfUnten})`);
        if (!s.mitte && s.imBild) f.probleme.push("Fokus verdeckt: " + s.bez);
        if (!s.umriss) f.probleme.push("kein sichtbarer Fokusrahmen: " + s.bez);
        gesehen.add(schluessel);
      }
      f.erreichbar = gesehen.size;
      // Gibt es Bedienelemente, die per Tab nicht erreichbar sind?
      const alle = await b.auswerten(`[...document.querySelectorAll("a[href], button:not([disabled]), input:not([type=hidden]):not([disabled]), select, textarea, summary")].filter(e => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return !e.closest(".falle, [hidden]") && s.visibility !== "hidden" && s.display !== "none" && (r.width > 0 || e.matches("input")) && e.tabIndex >= 0; }).map(e => e.matches("input[type=radio]") ? "radio:" + e.name : String(Math.random())).filter((v, i, a) => !v.startsWith("radio:") || a.indexOf(v) === i).length`);
      f.bedienelemente = alle; f.hinweis = "Radiogruppen zählen als ein Tab-Halt (Pfeiltasten wechseln darin)";
      if (gesehen.size < alle - 2) f.probleme.push(`nur ${gesehen.size} von ${alle} Bedienelementen per Tab erreichbar`);
      E.tastatur.push(f);
    });
    log("  Tastatur geprüft: " + E.tastatur.length + " Durchläufe");

    // Zoom und Textabstände
    for (const d of SEITEN.concat(["kauspass-1.html", "pflege-1.html", "pflege.html", "zubehoer.html", "faq.html", "ueber-uns.html", "datenschutz.html", "versand.html", "widerruf.html", "pfoten-fellpflege-set.html", "kauspass-probierpaket.html", "404.html"])) for (const a of ANSICHTEN.slice(2)) await schritt(`Zoom ${d} ${a.name}`, async () => {
      await ansicht(b, a);
      await b.oeffnen(`${srv.url}/${d}`, `zoom:${d}`);
      await ansicht(b, a);
      const m = await b.auswerten(MESSEN);
      const abgeschnitten = await b.auswerten(`[...document.querySelectorAll("main *, .fuss *")].filter(e => { const s = getComputedStyle(e); return (s.overflow === "hidden" || s.overflowX === "hidden" || s.overflowX === "clip") && e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0 && !e.matches(".sr, .falle"); }).slice(0, 5).map(e => e.tagName + "." + [...e.classList].join("."))`);
      const kopfAnteil = m.anteilKopf;
      E.zoom.push({ seite: d, ansicht: a.name, ueberlauf: m.ueberlauf, ueber: m.ueber, navUnsichtbar: m.navUnsichtbar, kopfAnteil, abgeschnitten });
    });
    for (const d of ["index.html", "kauspass.html", "kauartikel-finder.html", "kauartikel-beispiel-b.html", "kontakt.html", "gassi-set.html"]) for (const a of [ANSICHTEN[0], ANSICHTEN[1]]) await schritt(`Textabstand ${d}`, async () => {
      await ansicht(b, a);
      await b.oeffnen(`${srv.url}/${d}`, `abstand:${d}`);
      await ansicht(b, a);
      const r = await b.auswerten(`(() => {
        const st = new CSSStyleSheet();
        st.replaceSync("*{line-height:1.5 !important;letter-spacing:.12em !important;word-spacing:.16em !important} p{margin-bottom:2em !important}");
        document.adoptedStyleSheets = [...document.adoptedStyleSheets, st];
        const vw = document.documentElement.clientWidth;
        const abgeschnitten = [...document.querySelectorAll("body *")].filter(e => { const s = getComputedStyle(e); return (s.overflow === "hidden" || s.overflowX === "hidden") && (e.scrollHeight > e.clientHeight + 2 || e.scrollWidth > e.clientWidth + 2) && e.clientHeight > 2 && e.clientWidth > 2 && !e.closest(".sr, .falle, .foto") && !e.matches("picture, img, svg"); }).slice(0, 5).map(e => e.tagName + "." + [...e.classList].join("."));
        const ueber = document.documentElement.scrollWidth > vw;
        document.adoptedStyleSheets = document.adoptedStyleSheets.filter(x => x !== st);
        return { ueber, abgeschnitten };
      })()`);
      E.textabstand.push({ seite: d, ansicht: a.name, ...r });
    });
  } finally { await srv.schliessen(); try { await b.cdp.senden("Emulation.clearDeviceMetricsOverride"); } catch {} }

  const tProbleme = E.tastatur.filter((f) => f.probleme.length);
  const zProbleme = E.zoom.filter((z) => z.ueberlauf || z.navUnsichtbar.length || z.abgeschnitten.length);
  const aProbleme = E.textabstand.filter((t) => t.ueber || t.abgeschnitten.length);
  E.zusammenfassung = { tastaturDurchlaeufe: E.tastatur.length, tastaturMitProblemen: tProbleme.length, zoomPruefungen: E.zoom.length, zoomMitProblemen: zProbleme.length, textabstandPruefungen: E.textabstand.length, textabstandMitProblemen: aProbleme.length };
  E.tastaturProbleme = tProbleme.map((f) => `${f.seite} @${f.ansicht}: ${[...new Set(f.probleme)].slice(0, 6).join("; ")}`);
  E.zoomProbleme = zProbleme.map((z) => `${z.seite} @${z.ansicht}: ${z.ueberlauf ? "Überlauf " + z.ueber.join(", ") : ""} ${z.navUnsichtbar.length ? "Menü nicht erreichbar: " + z.navUnsichtbar.join(", ") : ""} ${z.abgeschnitten.length ? "abgeschnitten: " + z.abgeschnitten.join(", ") : ""}`);
  E.textabstandProbleme = aProbleme.map((t) => `${t.seite} @${t.ansicht}: ${t.ueber ? "Überlauf " : ""}${t.abgeschnitten.join(", ")}`);
  return E;
}
