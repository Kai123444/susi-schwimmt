import * as P from "./plan.js";
import * as S from "./sync.js";
import * as B from "./sicherung.js";
import { ICO } from "./bilder.js";
import { WISSEN } from "./wissen.js";

const $ = (s, r = document) => r.querySelector(s);
const esc = (x) => String(x ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const LEER = { v: 1, log: [], profil: {}, modus: "vorgabe", minuten: 45, ort: "becken", geplant: null, ignoriert: [], start: false };
const DB = "susi.daten", KEY = "susi.intervalsKey";
let db = lade(), tab = "heute", typWahl = null, laeuft = false, letzterSync = 0, syncFehler = "";

function lade() {
  try { return { ...structuredClone(LEER), ...JSON.parse(localStorage.getItem(DB) || "{}") }; } catch { return structuredClone(LEER); }
}
function sichern() { try { localStorage.setItem(DB, JSON.stringify(db)); } catch { toast("Speichern hat nicht geklappt. Ist der Speicher voll?"); } }
const key = () => localStorage.getItem(KEY);
const heute = () => P.heuteISO();
const datumText = (iso, opt = { weekday: "short", day: "numeric", month: "short" }) => new Date(iso + "T12:00:00").toLocaleDateString("de-DE", opt);
const m = (n) => Math.round(n).toLocaleString("de-DE") + " m";
let toastUhr; function toast(t) { $("#toast").textContent = t; clearTimeout(toastUhr); toastUhr = setTimeout(() => ($("#toast").textContent = ""), 4000); }

function aktuelleEinheit() {
  const e = P.empfehlung(db.log, heute());
  const typ = typWahl || e.typ;
  const einheit = P.baueEinheit({ typ, stand: e.stand, phase: e.phase, minuten: db.modus === "wahl" ? db.minuten : undefined, ort: db.ort, pause: e.pause, profil: db.profil });
  return { e, typ, einheit };
}

// ---------- Ansichten ----------
const TABS = { heute: ["Heute", vHeute], verlauf: ["Verlauf", vVerlauf], rennen: ["Rennen", vRennen], wissen: ["Wissen", vWissen], mehr: ["Mehr", vMehr] };

function zeige() {
  if (!db.start) { $("#nav").hidden = true; $("#app").innerHTML = vStart(); return; }
  $("#nav").hidden = false;
  $("#nav").innerHTML = Object.entries(TABS).map(([id, [n]]) => `<button data-a="tab" data-id="${id}" ${id === tab ? 'aria-current="page"' : ""}><span>${ICO[id]}</span>${n}</button>`).join("");
  $("#app").innerHTML = TABS[tab][1]();
}

function vStart() {
  return `<div class="seite stapel"><h1>Hallo Susi</h1><p>Dein Ziel: 2000 m unter 40 Minuten. Du schwimmst, wann du Zeit und Lust hast. Die App weiß immer, welche Einheit als Nächstes passt.</p>
  <form class="stapel" data-form="start"><h2>Was hast du an Ausrüstung?</h2><div>${ausruestung((i) => `name="${i}"`)}</div>
  <button class="knopf haupt-k ganz">Los geht's</button><p class="leise klein">Nichts davon ist Pflicht. Deine Angaben bleiben auf diesem Handy, bis du intervals.icu verbindest. Wenn du gerade Schmerzen hast oder länger krank warst, kläre den Einstieg bitte ärztlich ab.</p></form></div>`;
}
const ausruestung = (attr) => [["pullbuoy", "Pullbuoy"], ["flossen", "Flossen"], ["boje", "Schwimmboje für den See"]].map(([i, n]) => `<label class="haken"><input type="checkbox" ${attr(i)}>${n}</label>`).join("");

const HAUPT = ["Hauptteil", "Test 1", "Test 2", "So weit du ruhig kommst"];
const satzHTML = (z) => `<div class="satz"><span class="menge">${z.n > 1 ? z.n + " × " : ""}${z.m} m</span><span class="rechts">${z.uebung ? "" : P.fmt((z.pace * z.m) / 100)}</span><p>${esc(z.was)}${z.pause ? `, <span class="leise">${z.pause} s Pause</span>` : ""}</p>${z.uebung ? `<button class="link" data-a="uebung" data-id="${z.uebung}" data-von="ablauf">Übung ansehen</button>` : ""}</div>`;

function wochenleiste() {
  const w = P.wochenstart(heute());
  return `<div class="tage">${["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((n, i) => {
    const d = P.plusTage(w, i), e = db.log.find((x) => x.datum === d);
    return `<div class="${e ? "da t-" + e.typ : ""} ${d === heute() ? "heute" : ""}">${n}<i ${e ? `role="img" aria-label="${P.TYPEN[e.typ].name} geschwommen"` : ""}>${e ? ICO.haken : Number(d.slice(8))}</i></div>`;
  }).join("")}</div>`;
}

const kachel = (a, id, ico, wert, text) => `<button class="kachel" data-a="${a}" data-id="${esc(id)}">${ICO[ico]}<b>${wert}</b><span>${text}</span></button>`;
const hauptteil = (x) => x.blocks.find((b) => HAUPT.includes(b.titel)) || x.blocks.at(-2);

function vHeute() {
  const { e, typ, einheit: x } = aktuelleEinheit(), T = P.TYPEN[typ], s = e.stand, tage = e.phase.tage;
  if (tage === 0) return `<div class="seite stapel"><h1>Heute ist dein Rennen, Susi</h1><p>Die ersten 200 m bewusst ruhig. Du kannst das.</p>${pacing()}</div>`;
  const offen = db.log.filter((l) => !l.gefuehl && P.tageZwischen(l.datum, heute()) <= 7);
  const hinweise = [...e.hinweise];
  if (db.ort === "see" && !P.seeSaison(heute())) hinweise.push("Der See ist jetzt sehr kalt. Ich empfehle bis Mai das Becken.");
  if (db.ort === "see" && !db.profil.boje) hinweise.push("Du hast noch keine Schwimmboje angegeben. Bitte besorg dir vor dem ersten Mal im See eine.");
  const z = hauptteil(x).saetze[0], letzte = db.log.filter((l) => l.gefuehl).sort((a, b) => (a.datum < b.datum ? 1 : -1))[0], u = P.UEBUNGEN[s.anzahl % P.UEBUNGEN.length];
  return `<div class="seite stapel" style="gap:.75rem">
  <section class="tafel t-${typ}"><button class="oeffnen" data-a="ablauf"><span class="reihe zwischen"><span class="marke">${ICO[typ]}${typ === e.typ ? "Dein nächstes Training" : "Deine Wahl"}</span>${ICO.weiter}</span><h2>${esc(x.name)}</h2><p>${m(x.meter)}, etwa <span data-min>${Math.round(x.sekunden / 60)}</span> Minuten</p><p>Hauptteil: ${z.n > 1 ? z.n + " × " : ""}${z.m} m</p></button>
  <div class="stapel" style="gap:.5rem;margin-top:1rem">${key() ? `<button class="knopf ganz" data-a="uhr">${ICO.uhr}Auf die Uhr schicken</button>` : ""}<button class="knopf ganz ${key() ? "rand" : ""}" data-a="eintragen">Geschwommen, eintragen</button></div></section>
  ${offen.map((l) => `<button class="bewerten" data-a="bearbeiten" data-id="${esc(l.id)}"><span><strong>Wie war's?</strong><br>${datumText(l.datum)}, ${m(l.meter || 0)} in ${P.fmt(l.sekunden || 0)}</span>${ICO.weiter}</button>`).join("")}
  ${hinweise.map((h) => `<p class="hinweis">${esc(h)}</p>`).join("")}
  <section class="karte stapel"><div class="reihe zwischen"><h2>Diese Woche</h2><span class="leise">${e.woche > 2 ? e.woche + " Einheiten" : e.woche + " von 2"}</span></div>${wochenleiste()}</section>
  <div class="raster">
  ${kachel("anpassen", "", "ort", `${db.ort === "see" ? "See" : "Becken"}${db.modus === "wahl" ? `, ${db.minuten} min` : ""}`, "Training anpassen")}
  ${kachel("tab", "verlauf", "verlauf", s.laengste ? m(s.laengste) : "2000 m", s.laengste ? "am Stück geschafft" : "dein Weg dorthin")}
  ${kachel("tab", "rennen", "rennen", tage > 0 ? `${tage} Tage` : "Geschafft", tage > 0 ? "bis zum Rennen" : "Hölle von Q")}
  ${kachel("uebung", u.id, "technik", u.name, "Technikübung")}
  ${letzte ? kachel("bearbeiten", letzte.id, "haken", m(letzte.meter || 0), `zuletzt, ${datumText(letzte.datum)}`) : kachel("tab", "wissen", "wissen", "Wissen", "Tipps zum Training")}
  ${key() ? kachel("sync", "", "uhr", laeuft ? "Lädt …" : syncFehler ? "Fehler" : "Garmin", syncFehler ? esc(syncFehler) : "Jetzt abgleichen") : kachel("tab", "mehr", "uhr", "Garmin", "Uhr verbinden")}
  </div></div>`;
}
function blattAblauf() {
  const { e, typ, einheit: x } = aktuelleEinheit();
  dialog(`<div class="stapel"><h1>${esc(x.name)}</h1><p>${esc(typ !== e.typ ? P.TYPEN[typ].zweck + "." : e.warum)}</p>
  <div class="werte" style="margin:0"><div><b>${x.meter.toLocaleString("de-DE")}</b><span>Meter</span></div><div><b>${Math.round(x.sekunden / 60)}</b><span>Minuten</span></div><div><b>${P.fmt(hauptteil(x).saetze[0].pace)}</b><span>pro 100 m</span></div></div>
  <ol class="ablauf">${x.blocks.map((b) => `<li class="${HAUPT.includes(b.titel) ? "h" : ""}"><h3>${esc(b.titel)}</h3>${b.saetze.map(satzHTML).join("")}</li>`).join("")}</ol>
  ${x.tipps.length ? `<div class="hinweis"><h3>Denk dran</h3><ul style="margin-top:.4rem">${x.tipps.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></div>` : ""}
  <button class="knopf haupt-k ganz" data-a="zu">Schließen</button></div>`);
}
function blattAnpassen(fokus) {
  const { e, typ } = aktuelleEinheit();
  const taste = (a, id, an, n) => `<button data-a="${a}" data-id="${id}" aria-pressed="${an}">${n}</button>`;
  const typen = ["strecke", "tempo", "technik", ...(["test", "standort"].includes(e.typ) ? [e.typ] : [])];
  dialog(`<div class="stapel"><h1>Einheit anpassen</h1>
  <div class="eng"><p class="feldname">Wo schwimmst du?</p><div class="wahl" role="group" aria-label="Ort">${taste("ort", "becken", db.ort === "becken", "Becken")}${taste("ort", "see", db.ort === "see", "See")}</div></div>
  <div class="eng"><p class="feldname">Wie lange?</p><div class="wahl" role="group" aria-label="Dauer">${taste("dauer", "vorgabe", db.modus !== "wahl", "Vorgabe")}${[30, 45, 60].map((n) => taste("dauer", n, db.modus === "wahl" && db.minuten === n, n + " min")).join("")}</div></div>
  <div class="eng"><p class="feldname">Worauf hast du Lust?</p><div class="wahl" role="group" aria-label="Art der Einheit">${typen.map((t) => taste("typ", t, t === typ, P.TYPEN[t].name)).join("")}</div><p class="leise klein">${P.TYPEN[typ].zweck}.${typ === e.typ ? " Das empfiehlt dir die App heute." : ""}</p></div>
  <button class="knopf haupt-k ganz" data-a="zu">Fertig</button></div>`);
  if (fokus) $(fokus, $("#dialog"))?.focus();
}
const syncZeile = () => `<div class="reihe zwischen"><span class="klein ${syncFehler ? "fehler" : "leise"}">${esc(syncFehler || (laeuft ? "Garmin wird abgeglichen …" : letzterSync ? "Mit Garmin abgeglichen" : ""))}</span><button class="link" data-a="sync" ${laeuft ? "disabled" : ""}>Jetzt abgleichen</button></div>`;

function wochenDaten() {
  const w0 = P.wochenstart(heute());
  return Array.from({ length: 10 }, (_, i) => { const w = P.plusTage(w0, (i - 9) * 7), l = db.log.filter((e) => P.wochenstart(e.datum) === w); return { w, meter: l.reduce((t, e) => t + (e.meter || 0), 0), n: l.length }; });
}
function balken(d) {
  const max = Math.max(2000, ...d.map((x) => x.meter)), B = 340, H = 130, br = B / d.length;
  return `<svg class="chart" viewBox="0 0 ${B} ${H + 24}" role="img" aria-label="Meter pro Woche, letzte zehn Wochen"><line x1="0" x2="${B}" y1="${H}" y2="${H}" stroke="var(--linie)"/>${d.map((x, i) => {
    const h = (x.meter / max) * (H - 20), y = H - h, l = i * br + 5, r = l + br - 10, k = Math.min(4, h);
    const text = `Woche ab ${datumText(x.w, { day: "numeric", month: "short" })}: ${m(x.meter)}, ${x.n} ${x.n === 1 ? "Einheit" : "Einheiten"}`;
    return `<g data-tipp="${esc(text)}" tabindex="0" role="img" aria-label="${esc(text)}"><rect x="${i * br}" y="0" width="${br}" height="${H + 24}" fill="transparent"/>${h ? `<path d="M${l} ${H}V${y + k}q0-${k} ${k}-${k}H${r - k}q${k} 0 ${k} ${k}V${H}z" fill="var(--wasser)"/>` : ""}${i === 9 && x.meter ? `<text class="wert" x="${(l + r) / 2}" y="${y - 6}" text-anchor="middle">${(x.meter / 1000).toLocaleString("de-DE", { maximumFractionDigits: 1 })} km</text>` : ""}${i % 3 === 0 ? `<text x="${(l + r) / 2}" y="${H + 17}" text-anchor="middle">${datumText(x.w, { day: "numeric", month: "numeric" })}</text>` : ""}</g>`;
  }).join("")}</svg>`;
}
function linie(v) {
  const B = 340, H = 150, li = 38, re = 326, t0 = v[0].datum, sp = Math.max(1, P.tageZwischen(t0, v.at(-1).datum));
  const hi = Math.max(...v.map((x) => x.css), 124) + 3, lo = Math.min(...v.map((x) => x.css), 120) - 3;
  const X = (d) => li + 8 + (P.tageZwischen(t0, d) / sp) * (re - li - 8), Y = (c) => 12 + ((c - lo) / (hi - lo)) * (H - 24); // schneller = oben
  const pts = v.map((x) => [X(x.datum), Y(x.css), x]), [lx, ly, l] = pts.at(-1);
  return `<svg class="chart" viewBox="0 0 ${B} ${H + 24}" role="img" aria-label="Dauertempo im Verlauf"><line x1="${li}" x2="${B}" y1="${Y(120)}" y2="${Y(120)}" stroke="var(--leise)" stroke-dasharray="4 4"/><text x="0" y="${Y(120) + 4}">2:00</text><path d="M${pts.map((p) => p[0].toFixed(1) + " " + p[1].toFixed(1)).join("L")}" fill="none" stroke="var(--wasser)" stroke-width="2"/>${pts.map(([x, y, e]) => { const t = `${datumText(e.datum)}: ${P.fmt(e.css)} pro 100 m${e.quelle === "test" ? "" : " (geschätzt)"}`; return `<g data-tipp="${esc(t)}" tabindex="0" role="img" aria-label="${esc(t)}"><circle cx="${x}" cy="${y}" r="18" fill="transparent"/><circle cx="${x}" cy="${y}" r="5" fill="${e.quelle === "test" ? "var(--wasser)" : "var(--karte)"}" stroke="var(--wasser)" stroke-width="2"/></g>`; }).join("")}<text class="wert" x="${lx}" y="${ly > H - 40 ? ly - 12 : ly + 30}" text-anchor="end">${P.fmt(l.css)}</text><text x="${li}" y="${H + 18}">${datumText(t0, { day: "numeric", month: "short" })}</text>${v.length > 1 ? `<text x="${B}" y="${H + 18}" text-anchor="end">${datumText(l.datum, { day: "numeric", month: "short" })}</text>` : ""}</svg>`;
}
const GEF = { leicht: "leicht", passt: "genau richtig", hart: "sehr hart", abbruch: "abgebrochen" };

function vVerlauf() {
  const s = P.stand(db.log), w = wochenDaten(), l = [...s.log].reverse(), ab = db.startDatum || "0000";
  const seit = s.log.filter((e) => e.datum >= ab);
  return `<div class="seite stapel"><h1>Dein Weg zu 2000 m</h1>
  <section class="karte"><p class="gross zahl">${s.laengste ? m(s.laengste) : "Los geht's"}</p><p>${s.laengste ? "deine längste Strecke ohne Pause" : "Nach deinem ersten Schwimmen steht hier, wie weit du ohne Pause kommst."}</p><div class="leine" role="img" aria-label="Trainingsstufe ${s.stufe + 1} von ${P.STUFEN.length}">${P.STUFEN.map((_, i) => `<span class="${i < s.stufe ? "da" : i === s.stufe ? "jetzt" : ""}"></span>`).join("")}</div><div class="reihe zwischen klein"><span>Du übst gerade ${s.strecke}-m-Stücke</span><strong>2000 m</strong></div></section>
  <div class="kacheln"><div class="karte"><b class="zahl">${(seit.reduce((t, e) => t + (e.meter || 0), 0) / 1000).toLocaleString("de-DE", { maximumFractionDigits: 1 })} km</b>seit dem Start</div><div class="karte"><b class="zahl">${seit.length}</b>${seit.length === 1 ? "Einheit" : "Einheiten"}</div></div>
  <section class="karte"><h2 style="margin-bottom:.8rem">Dauertempo pro 100 m</h2>${s.verlauf.length ? linie(s.verlauf) + `<p class="tipp klein leise">Weiter oben ist schneller. Gestrichelt: dein Ziel.</p>` : `<p class="leise">Erscheint nach deinem ersten Schwimmen. Bis dahin rechnet die App mit angenommenen ${P.fmt(s.css)}.</p>`}</section>
  <section class="karte"><h2 style="margin-bottom:.8rem">Meter pro Woche</h2>${balken(w)}<p class="tipp klein leise">Tippe auf eine Woche für Details.</p></section>
  <section><div class="reihe zwischen"><h2>Einheiten</h2><button class="link" data-a="eintragen">Eintragen</button></div>${l.length ? l.map((e) => `<button class="eintrag t-${e.typ}" data-a="bearbeiten" data-id="${esc(e.id)}"><span class="punkt">${ICO[e.typ]}</span><span class="mitte"><strong>${P.TYPEN[e.typ]?.name || "Schwimmen"}${e.ort === "see" ? " im See" : ""}</strong><br><span class="leise klein">${datumText(e.datum)}${e.gefuehl ? ", " + GEF[e.gefuehl] : ""}</span></span><span class="zahl" style="text-align:right"><strong>${m(e.meter || 0)}</strong><br><span class="leise klein">${P.fmt(e.sekunden || 0)}</span></span></button>`).join("") : `<p class="leise">Noch nichts eingetragen. Deine erste Einheit wartet unter „Heute“.</p>`}</section></div>`;
}

const pacing = () => `<table><thead><tr><th>Strecke</th><th>Uhr bei 1:58 / 100 m</th></tr></thead><tbody>${[500, 1000, 1500, 2000].map((d) => `<tr><td>${m(d)}</td><td>${P.fmt((d / 100) * P.RENNEN.zielpace)}</td></tr>`).join("")}</tbody></table>`;
function vRennen() {
  const s = P.stand(db.log), p = P.phase(heute()), pr = P.prognose(s);
  const zeile = (n, sek, f, text) => `<div><span>${n}</span><strong class="zahl">${text || P.fmt(sek)}</strong><i style="--w:${(sek / 2800) * 100}%;--f:${f}"></i></div>`;
  return `<div class="seite stapel"><div class="eng"><h1>${p.tage > 0 ? `Noch ${p.tage} Tage` : p.tage === 0 ? "Heute!" : "Geschafft"}</h1><p class="leise">Hölle von Q, 5. September 2027</p></div>
  <section class="karte stapel"><h2>2000 m unter 40 Minuten</h2><div class="vergleich">${zeile("Deine Zeit 2026", P.RENNEN.letzteZeit, "var(--leise)")}${pr ? zeile("Prognose jetzt", (pr.von + pr.bis) / 2, "var(--wasser)", `${P.fmt(pr.von)} bis ${P.fmt(pr.bis)}`) : ""}${zeile("Dein Ziel", P.RENNEN.zielzeit, "var(--akzent)", "unter 40:00")}</div><p class="leise">${pr ? (pr.bis < 2400 ? "Du liegst auf Kurs für unter 40 Minuten." : pr.von < 2400 ? "Unter 40 ist in Reichweite." : `Bis zum Ziel fehlen noch etwa ${Math.ceil(s.css - 119)} Sekunden pro 100 m.`) + " Die Prognose ist eine grobe Rechnung für gleichmäßiges Schwimmen ohne Neo und Umwege." : "2026 waren es 2:14 pro 100 m, Pausen und Brust eingerechnet. Für unter 40 Minuten fehlen 14 Sekunden pro 100 m. Eine Prognose gibt es nach dem ersten Tempotest."}</p></section>
  <section class="karte"><h2 style="margin-bottom:.6rem">Was in deinen 44:35 steckt</h2><table><thead><tr><th>2026 im See</th><th>Wirkung</th></tr></thead><tbody>${[["Neo getragen", "hat geholfen"], ["Pausen und Brust", "hat gebremst"], ["Kaltes Wasser, Wind", "hat gebremst"], ["Orientierung, keine Wenden", "hat gebremst"]].map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join("")}</tbody></table><p style="margin-top:.7rem">Auf kurzen Stücken im Becken schwimmst du vermutlich schneller als 2:14 pro 100 m, etwa 2:05 bis 2:15. Was am meisten fehlt, ist die Ausdauer, das durchzuhalten.</p><p class="leise klein" style="margin-top:.4rem">Das ist eine Schätzung. Deine erste Einheit und der Tempotest ersetzen sie durch echte Werte.</p></section>
  <section class="karte"><h2 style="margin-bottom:.6rem">Dein Rennplan: 39:20</h2>${pacing()}<p class="leise klein" style="margin-top:.6rem">Mit 40 Sekunden Reserve für Bojen und Umwege.</p></section>
  <section class="karte stapel"><h2>So schwimmst du es</h2><ol><li>Vorher einschwimmen und Wasser in den Neo lassen.</li><li>Beim rollenden Start gehen immer vier Leute gleichzeitig ins Wasser. Deine Zeit beginnt erst mit dir, also stell dich ohne Stress im passenden Zeitblock an.</li><li>Die ersten 200 m bewusst ruhig, lang ausatmen.</li><li>Alle 6 bis 10 Züge nach vorne schauen. Such dir über der Boje einen Punkt an Land.</li><li>Ab 1500 m darfst du Druck machen.</li><li>Auf der letzten Geraden genau auf die Bojen achten. Wer sie falsch umschwimmt, riskiert eine Zeitstrafe.</li></ol></section>
  <section class="karte stapel"><h2>Gut zu wissen</h2><ul><li>Eine große Schleife von etwa 2 km im Kiessee Ditfurt, von Bäumen umgeben und mit blinkenden Bojen markiert.</li><li>Das kurze Stück bis zum ersten Bojentor schwimmst du zweimal. Der Ausstieg liegt woanders als der Start.</li><li>2026 beschrieben Teilnehmende kaltes Wasser und viel Wind. Morgens kann Nebel auf dem See liegen.</li><li>Ein Neo ist meist sinnvoll. Ob er erlaubt ist, wird am Renntag entschieden. Bisher war er immer erlaubt, sei trotzdem auf Schwimmen ohne vorbereitet. 2026 gab es keinen Verleih vor Ort.</li><li>2026 war Einschwimmen bis 6:25 Uhr möglich, Start zwischen etwa 6:40 und 6:50 Uhr, Zeitlimit 65 Minuten.</li></ul><p class="leise klein">Für 2027 bitte kurz vorher auf <a href="https://www.hoelle-von-q.de/" target="_blank" rel="noopener">hoelle-von-q.de</a> prüfen.</p></section></div>`;
}

function vWissen() {
  return `<div class="seite stapel"><h1>Technik und Wissen</h1><section class="karte"><h2 style="margin-bottom:.5rem">Übungen fürs Wasser</h2>${P.UEBUNGEN.map((u) => `<details><summary>${u.name}</summary><div class="eng"><p>${u.wie}</p><p class="leise">${u.wozu}</p></div></details>`).join("")}</section>
  <section class="karte"><h2 style="margin-bottom:.5rem">Hintergrund zum Plan</h2>${WISSEN.map((w) => `<details><summary>${w.titel}</summary><div class="stapel" style="gap:.6rem">${w.text.map((t) => `<p>${t}</p>`).join("")}<p class="klein">${w.quellen.map((q) => `<a href="${q.u}" target="_blank" rel="noopener">${q.t}</a>`).join("<br>")}</p></div></details>`).join("")}</section></div>`;
}

function vMehr() {
  return `<div class="seite stapel"><h1>Einstellungen</h1>
  <section class="karte stapel"><h2>Garmin</h2>${key() ? `<p>Verbunden über intervals.icu. Neue Einheiten kommen beim Öffnen der App automatisch an.</p>${syncZeile()}<button class="knopf" data-a="trennen">Verbindung trennen</button>` : `<ol><li>Auf <a href="https://intervals.icu" target="_blank" rel="noopener">intervals.icu</a> kostenlos ein eigenes Konto anlegen.</li><li>Dort unter Settings Garmin verbinden und den Upload geplanter Workouts erlauben.</li><li>Ganz unten bei Developer Settings den API-Key erzeugen und hier einfügen.</li></ol><form class="stapel" data-form="key"><div class="feld"><label for="key">API-Key</label><input id="key" name="key" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" required></div><p class="fehler" role="alert"></p><button class="knopf haupt-k">Verbinden</button><p class="leise klein">Der Schlüssel bleibt auf diesem Handy und geht nur an intervals.icu. Dort sichert die App dann auch automatisch deine Angaben, also Gefühl, Schulter, Tests und Ausrüstung.</p></form>`}</section>
  <section class="karte"><h2>Ausrüstung</h2>${ausruestung((i) => `data-profil="${i}" ${db.profil[i] ? "checked" : ""}`)}</section>
  <section class="karte stapel"><h2>Sicherung</h2>${key() ? `<p>Läuft automatisch in deinem intervals.icu-Konto${db.gesichert ? `, zuletzt am ${new Date(db.gesichert).toLocaleString("de-DE", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })} Uhr` : ""}. Auf einem neuen Handy gibst du nur den API-Key ein.</p>` : `<p class="leise">Sobald du intervals.icu verbindest, sichert die App von selbst. Bis dahin liegen deine Daten nur auf diesem Handy.</p>`}<details><summary>Zusätzlich als Datei</summary><div class="reihe"><button class="knopf" data-a="export">Sichern</button><button class="knopf" data-a="import">Wiederherstellen</button><input type="file" id="datei" accept="application/json,.json" hidden></div></details></section></div>`;
}

// ---------- Eintragen ----------
function dialog(html, klasse = "") { const d = $("#dialog"); d.className = klasse; d.innerHTML = html; if (!d.open) d.showModal(); d.scrollTop = 0; }
function formular(id) {
  const alt = db.log.find((e) => e.id === id);
  const { typ, einheit } = aktuelleEinheit();
  const e = alt || { datum: heute(), typ, ort: db.ort, meter: einheit.meter, rep: einheit.rep };
  const zeit = (n) => (n ? P.fmt(n) : "");
  dialog(`<form class="stapel" data-form="log" data-id="${esc(alt?.id || "")}"><h1>${alt && !alt.gefuehl ? "Wie war's?" : alt ? "Einheit bearbeiten" : "Einheit eintragen"}</h1>
  <fieldset class="gefuehl"><legend class="feldname">Wie hat es sich angefühlt?</legend>${[["leicht", "Leicht", 1], ["passt", "Genau richtig", 2], ["hart", "Sehr hart", 3], ["abbruch", "Abge&shy;brochen", 0]].map(([k, n, v]) => `<label><input type="radio" name="gefuehl" value="${k}" ${e.gefuehl === k ? "checked" : ""} required><i aria-hidden="true">${[1, 2, 3].map((h) => `<b class="${h <= v ? "v" : ""}" style="height:${h * 33}%"></b>`).join("")}</i>${n}</label>`).join("")}</fieldset>
  <label class="haken"><input type="checkbox" name="schulter" ${e.schulter ? "checked" : ""}>Schulter hat gezwickt</label>
  <div class="zwei"><div class="feld"><label for="f-typ">Einheit</label><select id="f-typ" name="typ">${Object.entries(P.TYPEN).map(([k, t]) => `<option value="${k}" ${k === e.typ ? "selected" : ""}>${t.name}</option>`).join("")}</select></div><div class="feld"><label for="f-dat">Datum</label><input id="f-dat" type="date" name="datum" value="${e.datum}" max="${heute()}" required></div>
  <div class="feld"><label for="f-m">Meter gesamt</label><input id="f-m" type="number" inputmode="numeric" name="meter" min="25" max="20000" value="${e.meter || ""}" required></div><div class="feld"><label for="f-z">Zeit (min:s)</label><input id="f-z" name="zeit" placeholder="45:00" value="${zeit(e.sekunden)}" required></div></div>
  <div class="stapel" data-nur="standort"><div class="zwei"><div class="feld"><label for="f-sd">Meter bis zur ersten Pause</label><input id="f-sd" type="number" inputmode="numeric" name="testDist" min="25" max="2000" value="${e.testDist || ""}"></div><div class="feld"><label for="f-sz">Zeit dafür (min:s)</label><input id="f-sz" name="testZeit" placeholder="4:40" value="${zeit(e.testZeit)}"></div></div></div>
  <div class="zwei" data-nur="test"><div class="feld"><label for="f-4">400 m (min:s)</label><input id="f-4" name="t400" placeholder="8:50" value="${zeit(e.t400)}"></div><div class="feld"><label for="f-2">200 m (min:s)</label><input id="f-2" name="t200" placeholder="4:10" value="${zeit(e.t200)}"></div></div>
  <div class="feld" data-nur="sonst"><label for="f-l">Längste Kraulstrecke ohne Pause (freiwillig)</label><input id="f-l" type="number" inputmode="numeric" name="laengste" min="25" max="5000" value="${e.laengste || ""}"></div>
  <p class="leise klein" id="garmin-tipp"></p>
  <p class="fehler" role="alert"></p><button class="knopf haupt-k">Speichern</button><div class="reihe zwischen"><button type="button" class="link" data-a="zu">Abbrechen</button>${alt ? `<button type="button" class="link" data-a="loeschen" data-id="${esc(alt.id)}">Löschen</button>` : ""}</div></form>`);
  typFelder();
  if (alt?.garminId && key()) vorausfuellen(alt);
}
function jubel(e, neues) {
  const woche = P.empfehlung(db.log, heute()).woche;
  dialog(`<div class="stapel"><h1>${{ leicht: "Das lief richtig gut", passt: "Genau richtig", hart: "Durchgezogen", abbruch: "Gut, dass du da warst." }[e.gefuehl]}</h1>
  <div class="werte" style="margin:0"><div><b>${e.meter.toLocaleString("de-DE")}</b><span>Meter</span></div><div><b>${P.fmt(e.sekunden)}</b><span>Zeit</span></div><div><b>${woche}</b><span>diese Woche</span></div></div>
  ${neues ? `<p class="hinweis"><strong>${neues}</strong></p>` : ""}<p>${e.gefuehl === "hart" || e.gefuehl === "abbruch" ? "Harte Tage gehören dazu. Erhol dich gut, der Plan läuft dir nicht weg." : woche >= 2 ? "Dein Wochenziel steht. Alles Weitere ist Bonus." : "Erhol dich gut. Die nächste Einheit wartet, bis du Lust hast."}</p>
  <button class="knopf haupt-k ganz" data-a="zu">Weiter</button></div>`, "jubel");
}
function typFelder() {
  const f = $("#dialog form"); if (!f?.typ) return; const t = f.typ.value;
  f.querySelectorAll("[data-nur]").forEach((x) => (x.hidden = x.dataset.nur !== (["test", "standort"].includes(t) ? t : "sonst")));
}
async function vorausfuellen(e, typ = e.typ) { // Abschnitte aus Garmin als Vorschlag, Susi bestätigt
  try {
    const a = await S.holeAbschnitte(key(), e.garminId), f = $("#dialog form");
    if (!f || f.dataset.id !== e.id || !a.length) return;
    const setze = (n, w) => { if (w && !f[n].value) f[n].value = w; };
    const best = a.reduce((x, y) => (y.m > x.m ? y : x)), t4 = a.findLast((x) => x.m === 400);
    if (typ === "test" && t4) { setze("t400", P.fmt(t4.s)); const t2 = a.slice(a.indexOf(t4) + 1).find((x) => x.m === 200); if (t2) setze("t200", P.fmt(t2.s)); }
    if (typ === "standort") { setze("testDist", best.m); setze("testZeit", P.fmt(best.s)); }
    $("#garmin-tipp").textContent = `Längster Abschnitt laut Garmin: ${best.m} m in ${P.fmt(best.s)}. Bitte kurz prüfen: Ohne Lap-Taste zählt Garmin Pausen mit.`;
  } catch { /* nur ein Vorschlag, das Formular geht auch ohne */ }
}

const FORM = {
  start(f) { for (const k of ["pullbuoy", "flossen", "boje"]) db.profil[k] = f[k].checked; db.start = true; db.startDatum = heute(); db.einstellungenZeit = 1; sichern(); // 1: eine vorhandene Sicherung hat Vorrang
    navigator.storage?.persist?.(); zeige(); },
  log(f) {
    const alt = db.log.find((e) => e.id === f.dataset.id), fehler = (t) => ($(".fehler", f).textContent = t), typ = f.typ.value;
    const sek = P.parseZeit(f.zeit.value); if (!sek) return fehler("Bitte die Zeit als Minuten:Sekunden eintragen, zum Beispiel 45:00.");
    const neu = { geaendert: Date.now(), datum: f.datum.value, typ, meter: +f.meter.value, sekunden: sek, gefuehl: f.gefuehl.value, schulter: f.schulter.checked, laengste: null, testDist: null, testZeit: null, t400: null, t200: null };
    if (typ === "standort") { neu.testDist = +f.testDist.value; neu.testZeit = P.parseZeit(f.testZeit.value); if (!neu.testDist || !neu.testZeit) return fehler("Bitte Strecke und Zeit bis zur ersten Pause eintragen."); }
    else if (typ === "test") { neu.t400 = P.parseZeit(f.t400.value); neu.t200 = P.parseZeit(f.t200.value); const r = P.cssAusTest(neu.t400, neu.t200); if (r.fehler) return fehler(r.fehler); }
    else { neu.laengste = +f.laengste.value || null; if (neu.laengste > neu.meter) return fehler("Die längste Strecke kann nicht länger als die ganze Einheit sein."); }
    const vorher = P.stand(db.log), erstmals = !alt?.gefuehl;
    const akt = aktuelleEinheit(), g = db.geplant;
    // rep = Länge der geübten Wiederholungen, entscheidet über den Stufenaufstieg
    neu.rep = alt?.typ === typ && alt.rep ? alt.rep : g?.typ === typ && g.datum === neu.datum ? g.rep : akt.typ === typ ? akt.einheit.rep : typ === "strecke" ? vorher.strecke : typ === "tempo" ? Math.min(P.TEMPOSTUFEN[vorher.tempo], Math.max(50, vorher.strecke)) : 0;
    if (alt) Object.assign(alt, neu); else db.log.push({ id: crypto.randomUUID(), ort: db.ort, ...neu });
    typWahl = null; sichern(); baldSichern(); $("#dialog").close();
    const n = P.stand(db.log);
    const neues = typ !== "standort" && n.strecke > vorher.strecke ? `Nächste Stufe: Ab jetzt übst du ${n.strecke}-m-Stücke.` : n.quelle === "test" && n.css < vorher.css ? `Dein Dauertempo ist jetzt ${P.fmt(n.css)} pro 100 m.` : "";
    zeige(); if (erstmals) jubel(neu, neues); else toast(neues || "Gespeichert");
  },
  async key(f) {
    const k = f.key.value.trim(), b = $("button", f); b.disabled = true; $(".fehler", f).textContent = "";
    try { await S.pruefeKey(k); localStorage.setItem(KEY, k); zeige(); await abgleich(true); } catch (x) { $(".fehler", f).textContent = x.message; b.disabled = false; }
  },
};

// Schwimmt Susi ohne vorher zu tippen, gilt die Einheit, die an dem Tag dran war. Sie kann es beim Bewerten ändern.
function empfohlenAm(datum) {
  if (datum < (db.startDatum || heute())) return null;
  const e = P.empfehlung(db.log.filter((x) => x.datum < datum), datum);
  return { typ: e.typ, rep: P.baueEinheit({ ...e, minuten: db.modus === "wahl" ? db.minuten : undefined, profil: db.profil }).rep };
}

// Reihenfolge: Sicherung lesen, Garmin holen, dann sichern. So ist auf einem neuen Handy zuerst alles Alte wieder da.
let nochmal = false, uhrSichern;
async function abgleich(laut, sofort) {
  if (!key()) return;
  if (laeuft) { nochmal ||= !!(laut || sofort); return; }
  if (!laut && !sofort && Date.now() - letzterSync < 3e5) return;
  laeuft = true; syncFehler = ""; if (laut) zeige();
  let n = 0;
  try {
    let notizen = null, fehler = null;
    try {
      notizen = await B.holen(key());
      let neu = false; for (const x of notizen) if (x.teil && B.einmischen(db, x.teil)) neu = true;
      if (neu) sichern();
    } catch (x) { fehler = x; }
    n = S.verschmelze(db.log, await S.holeSchwimmen(key(), db.log.some((e) => e.garminId) ? P.plusTage(heute(), -90) : "2026-08-01", P.plusTage(heute(), 1)), { ignoriert: db.ignoriert, geplant: db.geplant, empfohlen: empfohlenAm });
    if (n) sichern();
    if (fehler) throw fehler;
    await B.schreiben(key(), db, notizen);
    letzterSync = Date.now(); db.gesichert = letzterSync; sichern();
    if (n || laut) toast(n ? `${n} ${n === 1 ? "Einheit" : "Einheiten"} von Garmin übernommen` : "Alles aktuell und gesichert");
  } catch (x) { syncFehler = x.message; }
  laeuft = false; if (!$("#dialog").open && !document.activeElement?.matches("input:not([type=checkbox])")) zeige();
  if (nochmal) { nochmal = false; abgleich(false, true); }
}
function baldSichern() { clearTimeout(uhrSichern); uhrSichern = setTimeout(() => abgleich(false, true), 1500); }
function einstellungGeaendert() { db.einstellungenZeit = Date.now(); sichern(); baldSichern(); }

const AKTION = {
  tab(b) { tab = b.dataset.id; zeige(); scrollTo(0, 0); },
  ort(b) { db.ort = b.dataset.id; sichern(); zeige(); blattAnpassen(`[data-a=ort][data-id=${b.dataset.id}]`); },
  dauer(b) { const d = b.dataset.id; db.modus = d === "vorgabe" ? "vorgabe" : "wahl"; if (d !== "vorgabe") db.minuten = +d; einstellungGeaendert(); zeige(); blattAnpassen(`[data-a=dauer][data-id="${d}"]`); },
  typ(b) { typWahl = b.dataset.id; zeige(); blattAnpassen(`[data-a=typ][data-id=${b.dataset.id}]`); },
  uebung(b) { const u = P.UEBUNGEN.find((x) => x.id === b.dataset.id); dialog(`<div class="stapel"><h1>${u.name}</h1><p>${u.wie}</p><p class="leise">${u.wozu}</p>${b.dataset.von ? `<button class="knopf" data-a="ablauf">Zurück zum Ablauf</button>` : ""}<button class="knopf haupt-k" data-a="zu">Schließen</button></div>`); },
  ablauf() { blattAblauf(); }, anpassen() { blattAnpassen(); }, eintragen() { formular(); }, bearbeiten(b) { formular(b.dataset.id); }, zu() { $("#dialog").close(); },
  loeschen(b) {
    if (!confirm("Diese Einheit wirklich löschen?")) return;
    const e = db.log.find((x) => x.id === b.dataset.id); db.ignoriert.push(e.id, ...(e.garminId ? [e.garminId] : []));
    db.log = db.log.filter((x) => x !== e); sichern(); baldSichern(); $("#dialog").close(); zeige();
  },
  async uhr(b) {
    const { typ, einheit: x } = aktuelleEinheit(), d = heute(); b.disabled = true; b.textContent = "Wird geschickt …";
    try {
      const r = await S.sendeEinheit(key(), { datum: d, name: "Susi: " + x.name, text: P.workoutText(x), ort: db.ort, eventId: db.geplant?.datum === d ? db.geplant.eventId : null });
      db.geplant = { datum: d, typ, rep: x.rep, eventId: r.id }; sichern(); toast("Geplant. Jetzt kurz Garmin Connect öffnen, damit die Uhr es bekommt.");
    } catch (f) { toast(f.message); }
    zeige();
  },
  sync() { abgleich(true); },
  trennen() { if (confirm("Verbindung trennen? Deine Einheiten bleiben erhalten.")) { localStorage.removeItem(KEY); syncFehler = ""; zeige(); } },
  export() { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(db)], { type: "application/json" })); a.download = `susi-schwimmt-${heute()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e3); },
  import() { $("#datei").click(); },
};

$("#dialog").addEventListener("click", (ev) => { if (ev.target.id === "dialog" && ev.clientY < ev.target.getBoundingClientRect().top) ev.target.close(); });
$("#dialog").addEventListener("close", () => zeige());
document.addEventListener("click", (ev) => { const b = ev.target.closest("[data-a]"); if (b) AKTION[b.dataset.a](b); });
document.addEventListener("submit", (ev) => { ev.preventDefault(); FORM[ev.target.dataset.form]?.(ev.target); });
const tippe = (ev) => { const g = ev.target.closest?.("[data-tipp]"); if (g) g.closest("section").querySelector(".tipp").textContent = g.dataset.tipp; };
document.addEventListener("pointerover", tippe); document.addEventListener("focusin", tippe);
document.addEventListener("change", async (ev) => {
  const t = ev.target;
  if (t.name === "typ") { typFelder(); const e = db.log.find((x) => x.id === t.form.dataset.id); if (e?.garminId && key()) vorausfuellen(e, t.value); }
  if (t.dataset.profil) { db.profil[t.dataset.profil] = t.checked; einstellungGeaendert(); }
  if (t.id === "datei" && t.files[0]) {
    try {
      const n = JSON.parse(await t.files[0].text());
      if (n.v !== 1 || !Array.isArray(n.log) || !n.log.every((e) => /^\d{4}-\d\d-\d\d$/.test(e.datum) && P.TYPEN[e.typ])) throw 0;
      if (confirm(`${n.log.length} Einheiten laden? Der jetzige Stand auf diesem Handy wird ersetzt.`)) { db = { ...structuredClone(LEER), ...n }; sichern(); baldSichern(); zeige(); toast("Wiederhergestellt"); }
    } catch { toast("Das ist keine gültige Sicherung dieser App."); }
    t.value = "";
  }
});
document.addEventListener("visibilitychange", () => { if (!document.hidden) { if (!$("#dialog").open && !document.activeElement?.matches("input:not([type=checkbox])")) zeige(); abgleich(); } });

addEventListener("online", () => abgleich(false, true));
zeige(); abgleich();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
