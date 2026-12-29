import * as P from "./plan.js";
import * as S from "./sync.js";
import * as B from "./sicherung.js";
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

function zeige(fokus) {
  if (!db.start) { $("#nav").hidden = true; $("#app").innerHTML = vStart(); return; }
  $("#nav").hidden = false;
  $("#nav").innerHTML = Object.entries(TABS).map(([id, [n]]) => `<button data-a="tab" data-id="${id}" ${id === tab ? 'aria-current="page"' : ""}>${n}</button>`).join("");
  $("#app").innerHTML = TABS[tab][1]();
  if (fokus) document.querySelector(fokus)?.focus();
}

function vStart() {
  return `<div class="stapel"><div class="eng"><h1>Hallo Susi! 2000 m unter 40 Minuten.</h1><p class="leise">Du schwimmst, wann du Zeit und Lust hast. Die App weiß immer, welche Einheit als Nächstes passt. Feste Termine gibt es nicht.</p></div>
  <form class="karte stapel" data-form="start"><h2>Was hast du an Ausrüstung?</h2><div>${["pullbuoy:Pullbuoy", "flossen:Flossen", "boje:Schwimmboje für den See"].map((x) => { const [i, n] = x.split(":"); return `<label class="haken"><input type="checkbox" name="${i}">${n}</label>`; }).join("")}</div>
  <p class="leise klein">Nichts davon ist Pflicht. Deine Angaben bleiben auf diesem Handy, bis du intervals.icu verbindest. Wenn du gerade Schmerzen hast oder länger krank warst, kläre den Einstieg bitte ärztlich ab.</p>
  <button class="knopf haupt-k ganz">Los geht's</button></form></div>`;
}

const satzHTML = (x) => `<li><div class="menge">${x.n > 1 ? x.n + " × " : ""}${x.m} m</div><div><div>${esc(x.was)}</div><div class="leise klein zahl">${x.uebung ? "" : `${P.fmt((x.pace * x.m) / 100)} pro ${x.m} m`}${x.pause ? `${x.uebung ? "" : ", "}${x.pause} s Pause` : ""}</div>${x.uebung ? `<button class="link klein" data-a="uebung" data-id="${x.uebung}">Übung ansehen</button>` : ""}</div></li>`;

function vHeute() {
  const { e, typ, einheit: x } = aktuelleEinheit();
  const offen = db.log.filter((l) => !l.gefuehl && P.tageZwischen(l.datum, heute()) <= 7);
  const kreise = [0, 1, 2].map((i) => `<span class="bahn ${i < e.woche ? "voll" : ""} ${i === 2 ? "bonus" : ""}">${i < e.woche ? "✓" : ""}</span>`).join("");
  const taste = (a, id, an, n) => `<button data-a="${a}" data-id="${id}" aria-pressed="${an}">${n}</button>`;
  const typen = ["strecke", "tempo", "technik", ...(["test", "standort"].includes(e.typ) ? [e.typ] : [])];
  const seeWarnung = db.ort === "see" && !P.seeSaison(heute()) ? `<p class="hinweis">Der See ist jetzt sehr kalt. Ich empfehle bis Mai das Becken.</p>` : "";
  const boje = db.ort === "see" && !db.profil.boje ? `<p class="hinweis">Du hast noch keine Schwimmboje angegeben. Bitte besorg dir vor dem ersten Mal im See eine.</p>` : "";
  if (e.phase.tage === 0) return `<div class="stapel"><h1>Heute ist dein Rennen, Susi.</h1>${pacing()}<p>Die ersten 200 m bewusst ruhig. Du kannst das.</p></div>`;
  return `<div class="stapel"><header class="kopf"><div class="eng"><p class="leise klein">${e.phase.tage > 0 ? `Noch ${e.phase.tage} Tage, Phase ${e.phase.name}` : "Nach dem Rennen"}</p><h1>${e.woche >= 3 ? "Starke Woche!" : e.woche === 2 ? "Wochenziel geschafft" : "Bereit, wenn du es bist"}</h1></div><div class="woche" role="img" aria-label="${e.woche} von 2 Einheiten diese Woche, die dritte ist Bonus">${kreise}</div></header>
  ${offen.map((l) => `<button class="karte eintrag" style="border:1px solid var(--linie);padding:1rem" data-a="bearbeiten" data-id="${esc(l.id)}"><span><strong>Wie war's?</strong><br><span class="leise">${datumText(l.datum)}, ${m(l.meter || 0)} in ${P.fmt(l.sekunden || 0)}</span></span><span aria-hidden="true">›</span></button>`).join("")}
  ${e.hinweise.map((h) => `<p class="hinweis">${esc(h)}</p>`).join("")}
  <div class="wahl" role="group" aria-label="Ort">${taste("ort", "becken", db.ort === "becken", "Becken")}${taste("ort", "see", db.ort === "see", "See")}</div>
  <div class="wahl" role="group" aria-label="Dauer">${taste("dauer", "vorgabe", db.modus !== "wahl", "Vorgabe")}${[30, 45, 60].map((n) => taste("dauer", n, db.modus === "wahl" && db.minuten === n, n + " min")).join("")}</div>
  ${seeWarnung}${boje}
  <section class="tafel"><div class="reihe zwischen"><h2>${esc(x.name)}</h2><span class="zahl">${m(x.meter)}, ca. ${Math.round(x.sekunden / 60)} min</span></div>
  <p class="leise">${esc(typWahl && typWahl !== e.typ ? P.TYPEN[typ].zweck + "." : e.warum)}</p>
  <ol class="satzliste">${x.blocks.map((b) => b.saetze.map((s) => satzHTML(s).replace("<li>", `<li class="${["Hauptteil", "Test 1", "Test 2", "So weit du ruhig kommst"].includes(b.titel) ? "haupt" : ""}">`)).join("")).join("")}</ol>
  ${x.tipps.length ? `<ul class="klein">${x.tipps.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
  <div class="stapel" style="margin-top:1.1rem;gap:.6rem">${key() ? `<button class="knopf haupt-k ganz" data-a="uhr">Auf die Uhr schicken</button>` : ""}<button class="knopf ${key() ? "" : "haupt-k"} ganz" data-a="eintragen">Geschwommen, eintragen</button></div></section>
  <div class="eng"><p class="feldname">Lust auf etwas anderes?</p><div class="wahl" role="group" aria-label="Art der Einheit">${typen.map((t) => taste("typ", t, t === typ, P.TYPEN[t].name)).join("")}</div></div>
  ${key() ? syncZeile() : `<button class="link" data-a="tab" data-id="mehr">Garmin verbinden</button>`}</div>`;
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
  return `<svg class="chart" viewBox="0 0 ${B} ${H + 24}" role="img" aria-label="Dauertempo im Verlauf"><line x1="${li}" x2="${B}" y1="${Y(120)}" y2="${Y(120)}" stroke="var(--leise)" stroke-dasharray="4 4"/><text x="0" y="${Y(120) + 4}">2:00</text><path d="M${pts.map((p) => p[0].toFixed(1) + " " + p[1].toFixed(1)).join("L")}" fill="none" stroke="var(--wasser)" stroke-width="2"/>${pts.map(([x, y, e]) => { const t = `${datumText(e.datum)}: ${P.fmt(e.css)} pro 100 m${e.quelle === "test" ? "" : " (geschätzt)"}`; return `<g data-tipp="${esc(t)}" tabindex="0" role="img" aria-label="${esc(t)}"><circle cx="${x}" cy="${y}" r="18" fill="transparent"/><circle cx="${x}" cy="${y}" r="5" fill="${e.quelle === "test" ? "var(--wasser)" : "var(--karte)"}" stroke="var(--wasser)" stroke-width="2"/></g>`; }).join("")}<text class="wert" x="${lx}" y="${ly > H - 30 ? ly - 12 : ly + 20}" text-anchor="end">${P.fmt(l.css)}</text><text x="${li}" y="${H + 18}">${datumText(t0, { day: "numeric", month: "short" })}</text>${v.length > 1 ? `<text x="${B}" y="${H + 18}" text-anchor="end">${datumText(l.datum, { day: "numeric", month: "short" })}</text>` : ""}</svg>`;
}
const GEF = { leicht: "leicht", passt: "genau richtig", hart: "sehr hart", abbruch: "abgebrochen" };

function vVerlauf() {
  const s = P.stand(db.log), w = wochenDaten(), l = [...s.log].reverse();
  return `<div class="stapel"><h1>Dein Verlauf</h1>
  <section class="karte"><h2>Am Stück kraulen</h2><p class="gross zahl" style="margin-top:.6rem">${s.laengste ? m(s.laengste) : "Noch offen"}</p><div class="leiter" role="img" aria-label="Trainingsstufe ${s.stufe + 1} von ${P.STUFEN.length}">${P.STUFEN.map((_, i) => `<span class="${i < s.stufe ? "da" : i === s.stufe ? "jetzt" : ""}"></span>`).join("")}</div><p class="leise klein">${s.laengste ? "Bisher längste Strecke ohne Pause. " : ""}Im Training übst du gerade ${s.strecke}-m-Stücke. Nach zwei guten Einheiten werden sie länger, bis 2000 m.</p></section>
  <section class="karte"><h2>Dauertempo pro 100 m</h2>${s.verlauf.length ? linie(s.verlauf) + `<p class="tipp klein leise">Weiter oben ist schneller. Gestrichelt: dein Ziel.</p>` : `<p class="leise" style="margin-top:.5rem">Erscheint nach deinem ersten Schwimmen. Bis dahin rechnet die App mit angenommenen ${P.fmt(s.css)}.</p>`}</section>
  <section class="karte"><h2>Meter pro Woche</h2>${balken(w)}<p class="tipp klein leise">Tippe auf eine Woche für Details.</p></section>
  <section class="karte"><div class="reihe zwischen"><h2>Einheiten</h2><button class="link" data-a="eintragen">Eintragen</button></div>${l.length ? l.map((e) => `<button class="eintrag" data-a="bearbeiten" data-id="${esc(e.id)}"><span><strong>${P.TYPEN[e.typ]?.name || "Schwimmen"}</strong>${e.ort === "see" ? ", See" : ""}<br><span class="leise klein">${datumText(e.datum)}${e.gefuehl ? ", " + GEF[e.gefuehl] : ""}</span></span><span class="zahl" style="text-align:right">${m(e.meter || 0)}<br><span class="leise klein">${P.fmt(e.sekunden || 0)}</span></span></button>`).join("") : `<p class="leise" style="margin-top:.5rem">Noch nichts eingetragen. Deine erste Einheit wartet unter „Heute“.</p>`}</section></div>`;
}

const pacing = () => `<table><thead><tr><th>Strecke</th><th>Uhr bei 1:58 / 100 m</th></tr></thead><tbody>${[500, 1000, 1500, 2000].map((d) => `<tr><td>${m(d)}</td><td>${P.fmt((d / 100) * P.RENNEN.zielpace)}</td></tr>`).join("")}</tbody></table>`;
function vRennen() {
  const s = P.stand(db.log), p = P.phase(heute()), pr = P.prognose(s);
  return `<div class="stapel"><header class="eng"><p class="leise">5. September 2027${p.tage > 0 ? `, noch ${p.tage} Tage` : ""}</p><h1>2000 m bei der Hölle von Q</h1></header>
  <section class="tafel"><p class="leise">${pr ? "Prognose aus deinem letzten Test" : "Deine Zeit 2026"}</p><p class="gross zahl">${pr ? `${P.fmt(pr.von)} bis ${P.fmt(pr.bis)}` : P.fmt(P.RENNEN.letzteZeit)}</p><p class="leise" style="margin-top:.5rem">${pr ? (pr.bis < 2400 ? "Du liegst auf Kurs für unter 40 Minuten." : pr.von < 2400 ? "Unter 40 ist in Reichweite." : `Bis zum Ziel fehlen noch etwa ${Math.ceil(s.css - 119)} Sekunden pro 100 m.`) + " Das ist eine grobe Rechnung für gleichmäßiges Schwimmen ohne Neo und Umwege." : "Das waren 2:14 pro 100 m, Pausen und Brust eingerechnet. Für unter 40 Minuten fehlen 14 Sekunden pro 100 m. Eine Prognose gibt es nach dem ersten Tempotest."}</p></section>
  <section class="karte"><h2 style="margin-bottom:.6rem">Was in deinen 44:35 steckt</h2><table><thead><tr><th>2026 im See</th><th>Wirkung</th></tr></thead><tbody>${[["Neo getragen", "hat geholfen"], ["Pausen und Brust", "hat gebremst"], ["Kaltes Wasser, Wind", "hat gebremst"], ["Orientierung, keine Wenden", "hat gebremst"]].map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join("")}</tbody></table><p style="margin-top:.7rem">Auf kurzen Stücken im Becken schwimmst du vermutlich schneller als 2:14 pro 100 m, etwa 2:05 bis 2:15. Was am meisten fehlt, ist die Ausdauer, das durchzuhalten.</p><p class="leise klein" style="margin-top:.4rem">Das ist eine Schätzung. Deine erste Einheit und der Tempotest ersetzen sie durch echte Werte.</p></section>
  <section class="karte"><h2 style="margin-bottom:.6rem">Dein Rennplan: 39:20</h2>${pacing()}<p class="leise klein" style="margin-top:.6rem">Mit 40 Sekunden Reserve für Bojen und Umwege.</p></section>
  <section class="karte stapel"><h2>So schwimmst du es</h2><ol><li>Vorher einschwimmen und Wasser in den Neo lassen.</li><li>Beim rollenden Start gehen immer vier Leute gleichzeitig ins Wasser. Deine Zeit beginnt erst mit dir, also stell dich ohne Stress im passenden Zeitblock an.</li><li>Die ersten 200 m bewusst ruhig, lang ausatmen.</li><li>Alle 6 bis 10 Züge nach vorne schauen. Such dir über der Boje einen Punkt an Land.</li><li>Ab 1500 m darfst du Druck machen.</li><li>Auf der letzten Geraden genau auf die Bojen achten. Wer sie falsch umschwimmt, riskiert eine Zeitstrafe.</li></ol></section>
  <section class="karte stapel"><h2>Gut zu wissen</h2><ul><li>Eine große Schleife von etwa 2 km im Kiessee Ditfurt, von Bäumen umgeben und mit blinkenden Bojen markiert.</li><li>Das kurze Stück bis zum ersten Bojentor schwimmst du zweimal. Der Ausstieg liegt woanders als der Start.</li><li>2026 beschrieben Teilnehmende kaltes Wasser und viel Wind. Morgens kann Nebel auf dem See liegen.</li><li>Ein Neo ist meist sinnvoll. Ob er erlaubt ist, wird am Renntag entschieden. Bisher war er immer erlaubt, sei trotzdem auf Schwimmen ohne vorbereitet. 2026 gab es keinen Verleih vor Ort.</li><li>2026 war Einschwimmen bis 6:25 Uhr möglich, Start zwischen etwa 6:40 und 6:50 Uhr, Zeitlimit 65 Minuten.</li></ul><p class="leise klein">Für 2027 bitte kurz vorher auf <a href="https://www.hoelle-von-q.de/" target="_blank" rel="noopener">hoelle-von-q.de</a> prüfen.</p></section></div>`;
}

function vWissen() {
  return `<div class="stapel"><h1>Wissen</h1><section class="karte"><h2 style="margin-bottom:.5rem">Technikübungen</h2>${P.UEBUNGEN.map((u) => `<details><summary>${u.name}</summary><div class="eng"><p>${u.wie}</p><p class="leise">${u.wozu}</p></div></details>`).join("")}</section>
  <section class="karte"><h2 style="margin-bottom:.5rem">Hintergrund zum Plan</h2>${WISSEN.map((w) => `<details><summary>${w.titel}</summary><div class="stapel" style="gap:.6rem">${w.text.map((t) => `<p>${t}</p>`).join("")}<p class="klein">${w.quellen.map((q) => `<a href="${q.u}" target="_blank" rel="noopener">${q.t}</a>`).join("<br>")}</p></div></details>`).join("")}</section></div>`;
}

function vMehr() {
  return `<div class="stapel"><h1>Einstellungen</h1>
  <section class="karte stapel"><h2>Garmin</h2>${key() ? `<p>Verbunden über intervals.icu. Neue Einheiten kommen beim Öffnen der App automatisch an.</p>${syncZeile()}<button class="knopf" data-a="trennen">Verbindung trennen</button>` : `<ol><li>Auf <a href="https://intervals.icu" target="_blank" rel="noopener">intervals.icu</a> kostenlos ein eigenes Konto anlegen.</li><li>Dort unter Settings Garmin verbinden und den Upload geplanter Workouts erlauben.</li><li>Ganz unten bei Developer Settings den API-Key erzeugen und hier einfügen.</li></ol><form class="stapel" data-form="key"><div class="feld"><label for="key">API-Key</label><input id="key" name="key" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" required></div><p class="fehler" role="alert"></p><button class="knopf haupt-k">Verbinden</button><p class="leise klein">Der Schlüssel bleibt auf diesem Handy und geht nur an intervals.icu. Dort sichert die App dann auch automatisch deine Angaben, also Gefühl, Schulter, Tests und Ausrüstung.</p></form>`}</section>
  <section class="karte"><h2>Ausrüstung</h2>${["pullbuoy:Pullbuoy", "flossen:Flossen", "boje:Schwimmboje"].map((x) => { const [i, n] = x.split(":"); return `<label class="haken"><input type="checkbox" data-profil="${i}" ${db.profil[i] ? "checked" : ""}>${n}</label>`; }).join("")}</section>
  <section class="karte stapel"><h2>Sicherung</h2>${key() ? `<p>Läuft automatisch in deinem intervals.icu-Konto${db.gesichert ? `, zuletzt am ${new Date(db.gesichert).toLocaleString("de-DE", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })} Uhr` : ""}. Auf einem neuen Handy gibst du nur den API-Key ein.</p>` : `<p class="leise">Sobald du intervals.icu verbindest, sichert die App von selbst. Bis dahin liegen deine Daten nur auf diesem Handy.</p>`}<details><summary>Zusätzlich als Datei</summary><div class="reihe"><button class="knopf" data-a="export">Sichern</button><button class="knopf" data-a="import">Wiederherstellen</button><input type="file" id="datei" accept="application/json,.json" hidden></div></details></section></div>`;
}

// ---------- Eintragen ----------
function dialog(html) { const d = $("#dialog"); d.innerHTML = html; if (!d.open) d.showModal(); d.scrollTop = 0; }
function formular(id) {
  const alt = db.log.find((e) => e.id === id);
  const { typ, einheit } = aktuelleEinheit();
  const e = alt || { datum: heute(), typ, ort: db.ort, meter: einheit.meter, rep: einheit.rep };
  const zeit = (n) => (n ? P.fmt(n) : "");
  dialog(`<form class="stapel" data-form="log" data-id="${esc(alt?.id || "")}"><h1>${alt && !alt.gefuehl ? "Wie war's?" : alt ? "Einheit bearbeiten" : "Einheit eintragen"}</h1>
  <fieldset style="border:0;padding:0;margin:0" class="eng"><legend class="feldname">Gefühl</legend>${Object.entries({ leicht: "Leicht, da ging noch was", passt: "Genau richtig", hart: "Sehr hart", abbruch: "Abgebrochen" }).map(([k, n]) => `<label class="haken"><input type="radio" style="min-height:0" name="gefuehl" value="${k}" ${e.gefuehl === k ? "checked" : ""} required>${n}</label>`).join("")}</fieldset>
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
    const vorher = P.stand(db.log);
    const akt = aktuelleEinheit(), g = db.geplant;
    // rep = Länge der geübten Wiederholungen, entscheidet über den Stufenaufstieg
    neu.rep = alt?.typ === typ && alt.rep ? alt.rep : g?.typ === typ && g.datum === neu.datum ? g.rep : akt.typ === typ ? akt.einheit.rep : typ === "strecke" ? vorher.strecke : typ === "tempo" ? Math.min(P.TEMPOSTUFEN[vorher.tempo], Math.max(50, vorher.strecke)) : 0;
    if (alt) Object.assign(alt, neu); else db.log.push({ id: crypto.randomUUID(), ort: db.ort, ...neu });
    typWahl = null; sichern(); baldSichern(); $("#dialog").close();
    const n = P.stand(db.log);
    zeige(); toast(typ !== "standort" && n.strecke > vorher.strecke ? `Nächste Stufe: ab jetzt ${n.strecke}-m-Stücke. Stark!` : n.quelle === "test" && n.css < vorher.css ? `Dein Dauertempo ist jetzt ${P.fmt(n.css)} pro 100 m.` : "Gespeichert");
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
  ort(b) { db.ort = b.dataset.id; sichern(); zeige(`[data-a=ort][data-id=${b.dataset.id}]`); },
  dauer(b) { const d = b.dataset.id; db.modus = d === "vorgabe" ? "vorgabe" : "wahl"; if (d !== "vorgabe") db.minuten = +d; einstellungGeaendert(); zeige(`[data-a=dauer][data-id="${d}"]`); },
  typ(b) { typWahl = b.dataset.id; zeige(`[data-a=typ][data-id=${b.dataset.id}]`); },
  uebung(b) { const u = P.UEBUNGEN.find((x) => x.id === b.dataset.id); dialog(`<div class="stapel"><h1>${u.name}</h1><p>${u.wie}</p><p class="leise">${u.wozu}</p><button class="knopf" data-a="zu">Schließen</button></div>`); },
  eintragen() { formular(); }, bearbeiten(b) { formular(b.dataset.id); }, zu() { $("#dialog").close(); },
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
