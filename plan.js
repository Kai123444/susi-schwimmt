// Trainingslogik ohne Oberfläche und ohne Netzwerk. Alles wird aus dem Trainingslog
// neu berechnet, dadurch bleiben Korrekturen und Löschungen folgenlos konsistent.
// Zeiten in Sekunden, Tempo in Sekunden pro 100 m, Datum als "JJJJ-MM-TT" (Ortszeit).

export const RENNEN = {
  name: "Hölle von Q", datum: "2027-09-05", distanz: 2000,
  zielzeit: 2400, letzteZeit: 2675, zielpace: 118, // 1:58 -> 39:20, also 40 s Reserve
};
export const STUFEN = [50, 75, 100, 150, 200, 300, 400, 600, 800, 1000, 1500, 2000];
export const TEMPOSTUFEN = [50, 100, 200, 300, 400];
// Einordnung von 2026: 44:35 = 2:14/100 m im Schnitt. Der Neo hat geholfen (Studie: rund 3 % auf 1500 m),
// Pausen, Brust, Kälte, Wind und Umwege haben gebremst, und im See fehlen die Wenden. Wie viel genau, ist nicht
// messbar. Annahme: ohne Neo im Becken etwa 2:05 bis 2:15 auf Teilstücken. 2:12 ist ein vorsichtiger Start.
export const CSS_START = 132;

export const TYPEN = {
  strecke: { name: "Strecke", zweck: "Länger kraulen, ohne anzuhalten" },
  tempo: { name: "Tempo", zweck: "Dein Dauertempo schneller machen" },
  technik: { name: "Technik", zweck: "Mit weniger Kraft vorankommen" },
  standort: { name: "Erstes Mal", zweck: "Herausfinden, wie weit du gerade kraulen kannst" },
  test: { name: "Test", zweck: "400 m und 200 m auf Zeit" },
  frei: { name: "Frei geschwommen", zweck: "" },
};

export const UEBUNGEN = [
  { id: "abschlag", name: "Abschlag", wie: "Eine Hand wartet vorne gestreckt, bis die andere sie berührt. Erst dann zieht der nächste Arm.", wozu: "Lange Gleitphase, ruhiger Rhythmus" },
  { id: "seite", name: "6-Kick-Wechsel", wie: "Sechs Beinschläge auf der Seite, unterer Arm gestreckt, Blick zum Beckenboden. Dann ein Armzug und auf die andere Seite.", wozu: "Drehung um die Längsachse und stabile Lage" },
  { id: "faust", name: "Faustschwimmen", wie: "Mit geschlossenen Fäusten kraulen und mit dem Unterarm Druck aufbauen. Danach offen schwimmen und den Unterschied spüren.", wozu: "Hoher Ellbogen beim Zug" },
  { id: "finger", name: "Fingerspitzen schleifen", wie: "Die Fingerspitzen streifen beim Vorholen über das Wasser, der Ellbogen bleibt oben.", wozu: "Lockerer Arm über Wasser" },
  { id: "atmen", name: "Ausatmen unter Wasser", wie: "Sobald das Gesicht im Wasser ist, gleichmäßig ausblubbern. Alle drei Züge atmen, bei Luftnot alle zwei.", wozu: "Ruhige Atmung, damit du nicht pausieren musst" },
  { id: "zaehlen", name: "Züge zählen", wie: "Armzüge pro 25 m zählen. Auf der nächsten Bahn mit einem Zug weniger ankommen, ohne langsamer zu werden.", wozu: "Mehr Weg pro Zug" },
  { id: "blick", name: "Krokodilblick", wie: "Zweimal pro Bahn kurz nur die Augen über Wasser heben, nach vorne schauen, dann normal zur Seite atmen.", wozu: "Orientierung im See ohne Tempoverlust" },
];

// ---------- Datum ----------
export function heuteISO(d = new Date()) {
  const z = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}
const tagNr = (iso) => { const [y, m, d] = iso.split("-").map(Number); return Date.UTC(y, m - 1, d) / 864e5; };
export const tageZwischen = (a, b) => tagNr(b) - tagNr(a);
export function plusTage(iso, n) { return new Date((tagNr(iso) + n) * 864e5).toISOString().slice(0, 10); }
export function wochenstart(iso) { return plusTage(iso, -((new Date(tagNr(iso) * 864e5).getUTCDay() + 6) % 7)); }

// ---------- Zeitformat ----------
export function fmt(sek) {
  const s = Math.round(sek), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${r}` : `${m}:${r}`;
}
export function parseZeit(text) { // "8:40", "44", "1:02:10" -> Sekunden; einzelne Zahl = Minuten
  const t = String(text ?? "").trim().replace(",", ".");
  if (/^\d+(\.\d+)?$/.test(t)) return Math.round(Number(t) * 60);
  const m = t.match(/^(?:(\d{1,2}):)?(\d{1,3}):([0-5]\d)$/);
  return m ? Number(m[1] || 0) * 3600 + Number(m[2]) * 60 + Number(m[3]) : null;
}

// ---------- Tests ----------
export function cssAusTest(t400, t200) {
  if (!t400 || !t200) return { fehler: "Bitte beide Zeiten eintragen." };
  const css = (t400 - t200) / 2;
  if (t400 < 2 * t200) return { fehler: "Die 400 m sind im Schnitt schneller als die 200 m. Bitte prüfe die Zeiten." };
  if (css < 65 || css > 240) return { fehler: "Das ergibt ein unrealistisches Tempo. Bitte prüfe die Zeiten." };
  return { css: Math.round(css * 10) / 10 };
}

// ---------- Aktueller Stand aus dem Log ----------
export function stand(log) {
  const l = [...log].sort((a, b) => a.datum.localeCompare(b.datum));
  let stufe = 1, tempo = 0, css = CSS_START, quelle = "annahme", cssDatum = null;
  let gutS = 0, hartS = 0, gutT = 0, hartT = 0, laengste = 0, vorher = null;
  const verlauf = [];
  for (const e of l) {
    if (vorher && tageZwischen(vorher, e.datum) >= 28) { // lange Pause: eine Stufe zurück
      stufe = Math.max(0, stufe - 1); tempo = Math.max(0, tempo - 1); gutS = gutT = 0;
    }
    vorher = e.datum;
    laengste = Math.max(laengste, e.laengste || 0);
    if (e.typ === "standort" && e.testDist && e.testZeit) {
      const ziel = e.testDist * 0.6;
      stufe = Math.max(0, STUFEN.findLastIndex((s) => s <= ziel));
      laengste = Math.max(laengste, e.testDist);
      const p = (e.testZeit / e.testDist) * 100;
      if (quelle !== "test" && e.testDist >= 100 && p >= 65 && p <= 240) { css = Math.round(p - 5); quelle = "schaetzung"; cssDatum = e.datum; verlauf.push({ datum: e.datum, css, quelle }); }
    } else if (e.typ === "test") {
      const r = cssAusTest(e.t400, e.t200);
      if (r.css) { css = r.css; quelle = "test"; cssDatum = e.datum; laengste = Math.max(laengste, 400); verlauf.push({ datum: e.datum, css, quelle }); }
    } else if (e.typ === "strecke" && e.gefuehl) {
      if (e.gefuehl === "hart" || e.gefuehl === "abbruch") {
        if (++hartS >= 2) { stufe = Math.max(0, stufe - 1); hartS = gutS = 0; } // eine harte Einheit bremst, löscht aber nichts
      } else if ((e.rep || 0) >= STUFEN[stufe]) {
        hartS = 0; gutS += e.gefuehl === "leicht" ? 2 : 1;
        if (gutS >= 2 && stufe < STUFEN.length - 1) { stufe++; gutS = 0; }
      }
    } else if (e.typ === "tempo" && e.gefuehl) {
      if (e.gefuehl === "hart" || e.gefuehl === "abbruch") {
        if (++hartT >= 2) { tempo = Math.max(0, tempo - 1); hartT = gutT = 0; }
      } else if ((e.rep || 0) >= TEMPOSTUFEN[tempo]) {
        hartT = 0; gutT += e.gefuehl === "leicht" ? 2 : 1;
        if (gutT >= 2 && tempo < TEMPOSTUFEN.length - 1) { tempo++; gutT = 0; }
      }
    }
    // Von Susi bestätigte längere Strecke hebt die Stufe direkt an
    if (!["standort", "test"].includes(e.typ) && e.laengste) {
      const i = STUFEN.findLastIndex((s) => s <= e.laengste);
      if (i > stufe) { stufe = i; gutS = 0; }
    }
  }
  return { stufe, strecke: STUFEN[stufe], tempo, css, quelle, cssDatum, laengste, verlauf, letzte: l.at(-1) || null, anzahl: l.length, log: l };
}

export function phase(heute) {
  const t = tageZwischen(heute, RENNEN.datum);
  if (t < 0) return { id: "nach", name: "Geschafft", tage: t, faktor: 1, minuten: 40 };
  if (t <= 7) return { id: "taper", name: "Rennwoche", tage: t, faktor: 0.45, minuten: 30 };
  if (t <= 14) return { id: "taper", name: "Zuspitzen", tage: t, faktor: 0.55, minuten: 35 };
  if (t <= 84) return { id: "rennen", name: "Rennspezifisch", tage: t, faktor: 1, minuten: 60 };
  if (t <= 168) return { id: "aufbau", name: "Aufbau", tage: t, faktor: 1, minuten: 50 };
  return { id: "fundament", name: "Fundament", tage: t, faktor: 1, minuten: 45 };
}
export const seeSaison = (heute) => { const m = Number(heute.slice(5, 7)); return m >= 5 && m <= 9; };

// ---------- Was ist als Nächstes dran? ----------
export function empfehlung(log, heute) {
  const s = stand(log), p = phase(heute);
  const woche = s.log.filter((e) => e.datum >= wochenstart(heute) && e.datum <= heute).length;
  const pause = s.letzte ? tageZwischen(s.letzte.datum, heute) : null;
  const hinweise = [];
  if (pause !== null && pause >= 14) hinweise.push(`Schön, dass du wieder da bist. Nach ${pause} Tagen Pause ist die Einheit heute etwas kürzer.`);
  if (pause === 0) hinweise.push("Heute bist du schon geschwommen. Morgen reicht auch.");
  const erg = (typ, warum) => ({ typ, warum, hinweise, woche, pause, stand: s, phase: p });

  if (s.letzte?.schulter && pause < 21) return erg("technik", "Deine Schulter hat beim letzten Mal gezwickt. Deshalb heute ohne Tempo. Bei Schmerzen lass es ganz, und wenn es bleibt, lass sie ärztlich oder physiotherapeutisch anschauen.");
  if (p.id !== "taper" && !s.log.some((e) => (e.typ === "standort" && e.testDist) || (e.typ === "test" && e.t400)))
    return erg("standort", "Damit der Plan zu dir passt, schauen wir zuerst, wie weit du ruhig kraulen kannst.");
  if (p.id === "taper") {
    const zuletzt = s.log.findLast((e) => ["strecke", "tempo"].includes(e.typ))?.typ;
    return erg(zuletzt === "tempo" ? "strecke" : "tempo", "Das Rennen ist nah: weniger Meter, aber das Tempo bleibt.");
  }
  const seitTest = s.log.slice(s.log.findLastIndex((e) => e.typ === "test" && e.t400) + 1).length;
  const letzterTest = s.log.findLast((e) => e.typ === "test" && e.t400);
  if (s.strecke >= 300 && (!letzterTest || (seitTest >= 8 && tageZwischen(letzterTest.datum, heute) >= 35)))
    return erg("test", letzterTest ? "Seit dem letzten Test hast du viel trainiert. Zeit zu sehen, was es gebracht hat." : "Du kommst jetzt weit genug für den ersten richtigen Tempotest.");
  if (woche >= 2) return erg("technik", "Zwei Einheiten hast du diese Woche schon. Diese hier ist Bonus und bleibt locker.");
  const m = Number(heute.slice(5, 7)), see = s.log.findLast((e) => e.ort === "see" && e.typ !== "frei");
  if (m >= 6 && m <= 8 && (!see || tageZwischen(see.datum, heute) >= 14)) hinweise.push("Wenn es passt, geh bald mal wieder mit Begleitung in den See. 2026 haben Kälte und Wind mitgeschwommen, daran gewöhnst du dich nur draußen.");
  const index = (typ) => s.log.findLastIndex((e) => e.typ === typ);
  // Solange die Ausdauer am Stück fehlt, kommen zwei Strecken-Einheiten auf eine Tempo-Einheit
  const seitTempo = s.log.slice(index("tempo") + 1).filter((e) => e.typ === "strecke").length;
  if (s.strecke < 400 && seitTempo < 2) return erg("strecke", "Du hast das Tempo auf kurzen Stücken eher als die Ausdauer am Stück. Deshalb kommt jetzt vor allem Strecke.");
  return index("tempo") < index("strecke")
    ? erg("tempo", "Zuletzt war Strecke dran, heute kommt Tempo dazu.")
    : erg("strecke", "Heute wird die Strecke länger, die du ohne Pause durchkraulst.");
}

// ---------- Einheit bauen ----------
const auf50 = (n) => Math.max(50, Math.round(n / 50) * 50);
export const dauerBlock = (b) => b.saetze.reduce((t, x) => t + x.n * (x.sek ?? (x.m * x.pace) / 100) + (x.n * (x.pause || 0)), 0);
export const meterVon = (bl) => bl.reduce((t, b) => t + b.saetze.reduce((u, x) => u + x.n * x.m, 0), 0);
export const dauerVon = (bl) => bl.reduce((t, b) => t + dauerBlock(b), 0) + (bl.length - 1) * 60;

export function baueEinheit({ typ, stand: s, phase: p, minuten, ort = "becken", pause = null, profil = {} }) {
  const css = s.css, ruhig = css + 10, locker = css + 14;
  const satz = (n, m, pace, pauseS, was) => ({ n, m, pace: Math.round(pace), pause: pauseS, was });
  let min = minuten || p.minuten;
  const faktor = p.faktor * (pause !== null && pause >= 14 ? 0.8 : 1);
  const budget = min * 60;
  const kurz = s.strecke < 200 || min <= 30;
  const ein = { titel: "Einschwimmen", saetze: [kurz ? satz(min <= 30 ? 2 : 4, 50, locker, 15, "locker, Kraul oder Brust") : satz(1, 200, locker, 30, "locker, Kraul oder Brust")] };
  const aus = { titel: "Ausschwimmen", saetze: [satz(1, 100, locker + 5, 0, "ganz locker, Lage egal")] };
  const u1 = UEBUNGEN[s.anzahl % UEBUNGEN.length], u2 = UEBUNGEN[(s.anzahl + 3) % UEBUNGEN.length];
  const technik = (n, u) => ({ ...satz(n, 50, locker + 10, 20, `25 m ${u.name}, 25 m normal kraulen`), uebung: u.id });
  const fertig = (name, blocks, rep = 0, tipps = []) => ({ typ, ort, name, blocks, rep, tipps, meter: meterVon(blocks), sekunden: dauerVon(blocks) });
  const passt = (fest, m, pace, ps, max) => {
    const frei = budget - dauerVon(fest) - 60;
    return Math.min(Math.floor(frei / ((m * pace) / 100 + ps)), Math.floor(max / m));
  };

  if (typ === "standort") return fertig("Erstes Schwimmen", [ein,
    { titel: "Technik", saetze: [technik(2, UEBUNGEN[4])] },
    { titel: "So weit du ruhig kommst", saetze: [satz(1, 400, ruhig, 120, "durchgehend kraulen, höchstens 400 m. Aufhören, wenn du anhalten musst")] },
    { titel: "Locker auffüllen", saetze: [satz(4, 50, locker, 25, "ruhig")] }, aus], 0,
    ["Einfach mit der Garmin aufzeichnen und bei jeder Pause die Lap-Taste drücken.", "Es ist kein Wettkampf. Ruhig losschwimmen zählt mehr als schnell."]);

  if (typ === "test") return fertig("Tempotest 400 und 200", [
    { titel: "Einschwimmen", saetze: [satz(1, 200, locker, 30, "locker"), satz(4, 50, css + 3, 20, "jede etwas schneller")] },
    { titel: "Test 1", saetze: [satz(1, 400, css + 2, 60, "so schnell du gleichmäßig durchhältst")] },
    { titel: "Erholen", saetze: [satz(2, 100, locker + 5, 120, "ganz locker, bis du frisch bist")] },
    { titel: "Test 2", saetze: [satz(1, 200, css - 4, 60, "so schnell du gleichmäßig durchhältst")] }, aus], 0,
    ["An der Wand abstoßen, nicht vom Block springen.", "Die ersten 100 m bewusst zurückhalten.", "Der Test hat eine feste Länge, egal welche Zeit du gewählt hast."]);

  if (ort === "see") {
    const start = { titel: "Ankommen", saetze: [satz(1, 100, locker + 10, 60, "Gesicht ins Wasser, ausatmen, Atem beruhigen"), { ...satz(1, 100, locker, 30, "Krokodilblick üben"), uebung: "blick" }] };
    const m = typ === "tempo" ? Math.min(TEMPOSTUFEN[s.tempo], s.strecke) : Math.max(100, s.strecke);
    const pace = typ === "tempo" ? css : ruhig, ps = typ === "tempo" ? 30 : 45;
    const max = typ === "tempo" ? 1600 : 2000;
    let d = m, n = passt([start, aus], d, pace, ps, max * faktor);
    while (n < 1 && d > 100) { d = STUFEN.findLast((x) => x < d) ?? 50; n = passt([start, aus], d, pace, ps, max * faktor); }
    n = Math.max(1, n);
    const was = typ === "tempo" ? "zügig und gleichmäßig" : typ === "technik" ? "locker, alle 10 Züge nach vorne schauen" : "ruhig am Stück, nach vorne schauen";
    return fertig(`See: ${TYPEN[typ]?.name || "Frei"}`, [start, { titel: "Hauptteil", saetze: [satz(n, d, pace, n > 1 ? ps : 0, was)] }, aus], typ === "technik" ? 0 : d, [
      "Nie allein in den See. Begleitung und Schwimmboje gehören dazu.",
      "Parallel zum Ufer schwimmen, damit du jederzeit stehen oder rausgehen kannst.",
      p.id === "rennen" || p.id === "taper" ? "Heute im Wettkampf-Neo schwimmen, damit sich am Renntag nichts neu anfühlt." : "Den Neo früh in der Saison mitnehmen und das An- und Ausziehen üben."]);
  }

  if (typ === "technik") {
    const je = min <= 30 ? 2 : 4;
    const saetze = [technik(je, u1), technik(je, u2)];
    const fest = [ein, { titel: "Technik", saetze }, aus];
    const sprint = !s.letzte?.schulter && p.id !== "taper" ? [{ titel: "Wach werden", saetze: [satz(4, 25, css - 8, 30, "flott, aber sauber")] }] : [];
    const n = Math.max(2, passt([...fest, ...sprint], 100, locker, 20, 1000 * faktor));
    const pull = profil.pullbuoy && !s.letzte?.schulter;
    return fertig("Technik und Gefühl", [ein, { titel: "Technik", saetze }, ...sprint,
      { titel: "Locker kraulen", saetze: [kurz ? satz(n * 2, 50, locker, 12, "Technik beibehalten") : satz(n, 100, locker, 20, pull ? "jede zweite mit Pullbuoy" : "Technik beibehalten")] }, aus], 0,
      ["Langsam ist hier richtig. Es geht um saubere Züge.", ...(profil.flossen ? ["Mit Flossen fallen die Übungen leichter."] : [])]);
  }

  // Strecke und Tempo im Becken
  const tempo = typ === "tempo";
  let m = tempo ? Math.min(TEMPOSTUFEN[s.tempo], Math.max(50, auf50(s.strecke))) : s.strecke;
  const rennpace = p.id === "rennen" || p.id === "taper";
  const pace = tempo ? (rennpace ? Math.max(RENNEN.zielpace, css - 2) : css) : ruhig;
  const ps = tempo ? (m <= 50 ? 15 : m <= 200 ? 20 : 30) : m >= 600 ? 60 : m >= 300 ? 30 : 20;
  const max = (tempo ? { fundament: 1000, aufbau: 1400, rennen: 2000, taper: 2000, nach: 1000 }[p.id] : Math.max(2000, m)) * faktor;
  const lang = !tempo && m >= 1000;
  const fest = lang ? [{ titel: "Einschwimmen", saetze: [satz(2, 50, locker, 15, "locker")] }, aus]
    : [ein, { titel: "Technik", saetze: [technik(min <= 30 ? 2 : 4, u1)] }, aus];
  let n = passt(fest, m, pace, ps, max);
  const liste = tempo ? TEMPOSTUFEN : STUFEN;
  while (n < 1 && m > 50) { m = liste.findLast((x) => x < m) ?? 50; n = passt(fest, m, pace, ps, max); }
  n = Math.max(1, n);
  const haupt = [{ titel: "Hauptteil", saetze: [satz(n, m, pace, n > 1 ? ps : 0, tempo ? "gleichmäßig, die letzte so schnell wie die erste" : "ruhig durchkraulen, lang ausatmen")] }];
  const rest = budget - dauerVon([...fest, ...haupt]) - 60;
  if (!tempo && faktor === 1 && rest > 240) {
    const k = Math.min(8, Math.floor(rest / (css / 2 + 20)));
    haupt.push({ titel: "Zum Schluss", saetze: [satz(k, 50, css, 20, "etwas zügiger")] });
  }
  return fertig(tempo ? (rennpace ? "Renntempo" : "Tempo") : "Strecke", [...fest.slice(0, -1), ...haupt, aus], m,
    tempo ? ["Wenn du langsamer wirst, lieber eine Wiederholung weglassen als kämpfen."]
      : ["Wenn die Luft knapp wird, nicht anhalten: zehn Züge ganz langsam kraulen und lang ausatmen. Genau das brauchst du im See.", ...(m < s.strecke ? [`Für ${s.strecke} m am Stück brauchst du etwas mehr Zeit. Heute zählt die Einheit als Grundlage.`] : [])]);
}

// ---------- Prognose und Text für die Uhr ----------
export function prognose(s) { // Dauertempo über 2000 m: CSS bis CSS + 4 %
  if (s.quelle !== "test") return null;
  return { von: s.css * 20, bis: s.css * 20 * 1.04 };
}
export function workoutText(e) { // intervals.icu: "mtr" = Meter, "m" = Minuten
  return e.blocks.map((b) => b.saetze.map((x) => {
    const zeilen = [`- ${x.m}mtr ${fmt(x.pace)}/100m Pace`];
    if (x.pause) zeilen.push(`- ${x.pause}s intensity=rest`);
    return `${b.titel}${x.n > 1 ? ` ${x.n}x` : ""}\n${zeilen.join("\n")}`;
  }).join("\n\n")).join("\n\n");
}
