import test from "node:test";
import assert from "node:assert/strict";
import * as P from "../plan.js";
import { verschmelze } from "../sync.js";

const e = (datum, typ, x = {}) => ({ id: datum + typ, datum, typ, ...x });
const start = e("2027-01-02", "standort", { testDist: 200, testZeit: 280 });

test("Zeitformate", () => {
  assert.equal(P.parseZeit("8:40"), 520); assert.equal(P.parseZeit("44"), 2640);
  assert.equal(P.parseZeit("1:02:10"), 3730); assert.equal(P.parseZeit("8:75"), null); assert.equal(P.parseZeit(""), null);
  assert.equal(P.fmt(2360), "39:20"); assert.equal(P.fmt(119.6), "2:00");
});
test("Wochenstart ist Montag, auch über Zeitumstellung", () => {
  assert.equal(P.wochenstart("2027-01-03"), "2026-12-28"); assert.equal(P.wochenstart("2027-03-29"), "2027-03-29");
  assert.equal(P.tageZwischen("2027-03-27", "2027-03-29"), 2);
});
test("CSS-Test rechnet und lehnt Tippfehler ab", () => {
  assert.equal(P.cssAusTest(520, 250).css, 135); assert.ok(P.cssAusTest(400, 250).fehler); assert.ok(P.cssAusTest(520, null).fehler);
});
test("Start mit Standort, danach Wechsel Strecke/Tempo, dann Bonus", () => {
  assert.equal(P.empfehlung([], "2026-12-30").typ, "standort");
  assert.equal(P.empfehlung([start], "2027-01-05").typ, "strecke");
  const l = [start, e("2027-01-05", "strecke", { rep: 100, gefuehl: "passt" })];
  assert.equal(P.empfehlung(l, "2027-01-07").typ, "strecke");
  l.push(e("2027-01-07", "strecke", { rep: 100, gefuehl: "passt" }));
  assert.equal(P.empfehlung(l, "2027-01-09").typ, "technik");
  assert.equal(P.empfehlung(l, "2027-01-11").typ, "tempo");
});
test("Stufe steigt nach zwei guten und sinkt nach zwei harten Einheiten", () => {
  assert.equal(P.stand([start]).strecke, 100);
  const s = (g, r = 100) => [1, 2].map((d) => e(`2027-01-1${d}`, "strecke", { rep: r, gefuehl: g }));
  assert.equal(P.stand([start, ...s("passt")]).strecke, 150);
  assert.equal(P.stand([start, ...s("hart")]).strecke, 75);
  assert.equal(P.stand([start, ...s("passt", 50)]).strecke, 100);
  assert.equal(P.stand([start, ...s(null)]).strecke, 100);
});
test("Einzelne harte Einheiten bremsen, blockieren aber nicht", () => {
  const l = ["passt", "hart", "passt"].map((g, i) => e(`2027-01-1${i}`, "strecke", { rep: 100, gefuehl: g }));
  assert.equal(P.stand([start, ...l]).strecke, 150);
});
test("Schulter, lange Pause, Taper", () => {
  assert.equal(P.empfehlung([{ ...start, schulter: true }], "2027-01-05").typ, "technik");
  assert.match(P.empfehlung([start], "2027-01-20").hinweise[0], /18 Tagen/);
  assert.equal(P.stand([start, e("2027-03-01", "frei")]).strecke, 75);
  assert.equal(P.phase("2027-08-25").faktor, 0.55); assert.equal(P.phase("2027-09-05").tage, 0); assert.equal(P.phase("2027-09-06").id, "nach");
});
test("Jede Kombination ergibt eine schwimmbare Einheit im Zeitrahmen", () => {
  for (const typ of ["strecke", "tempo", "technik"]) for (const ort of ["becken", "see"]) for (const min of [30, 45, 60])
    for (let stufe = 0; stufe < P.STUFEN.length; stufe++) for (const css of [100, 118, 130, 160]) for (const tag of ["2027-01-10", "2027-05-01", "2027-07-20", "2027-08-24", "2027-09-02"]) {
      const s = { ...P.stand([start]), stufe, strecke: P.STUFEN[stufe], tempo: Math.min(4, stufe >> 1), css };
      const x = P.baueEinheit({ typ, stand: s, phase: P.phase(tag), minuten: min, ort });
      const info = JSON.stringify({ typ, ort, min, stufe, css, tag, m: x.meter, sek: x.sekunden });
      assert.ok(x.sekunden <= min * 60 * 1.1 + 60, "zu lang " + info); assert.ok(x.meter >= 400, "zu kurz " + info);
      for (const b of x.blocks) for (const z of b.saetze) { assert.ok(z.n >= 1 && z.m % 25 === 0 && z.pace > 60, info); }
    }
});
test("2000 m am Stück passen in 60 Minuten", () => {
  const s = { ...P.stand([start]), stufe: 11, strecke: 2000, css: 122 };
  assert.equal(P.baueEinheit({ typ: "strecke", stand: s, phase: P.phase("2027-07-20"), minuten: 60 }).rep, 2000);
});
test("Zwei gute Einheiten pro Woche: 2000 m am Stück und Tests vor dem Rennen", () => {
  const log = []; let d = "2027-01-04", tests = 0;
  while (d < "2027-09-05") {
    const em = P.empfehlung(log, d), x = P.baueEinheit({ ...em });
    if (em.typ === "test") tests++;
    log.push(e(d, em.typ, { rep: x.rep, gefuehl: "passt", testDist: 200, testZeit: 280, t400: 520, t200: 250 }));
    d = P.plusTage(d, log.length % 2 ? 3 : 4);
  }
  assert.equal(P.stand(log).strecke, 2000); assert.ok(tests >= 4, String(tests));
});
test("Garmin: verknüpft Plan, ergänzt Handeintrag, keine Doppelten", () => {
  const log = [e("2027-01-05", "tempo", { gefuehl: "passt" })];
  const a = [{ garminId: "1", datum: "2027-01-05", meter: 900, sekunden: 1200 }, { garminId: "2", datum: "2027-01-07", meter: 1000, sekunden: 1300 }, { garminId: "3", datum: "2027-01-07", meter: 200, sekunden: 300 }];
  const opt = { geplant: { datum: "2027-01-07", typ: "strecke", rep: 100 }, ignoriert: ["3"] };
  assert.equal(verschmelze(log, a, opt), 2); assert.equal(verschmelze(log, a, opt), 0);
  assert.equal(log.length, 2); assert.equal(log[0].gefuehl, "passt"); assert.equal(log[0].meter, 900); assert.equal(log[1].typ, "strecke");
});
test("Text für die Uhr", () => {
  const t = P.workoutText({ blocks: [{ titel: "Hauptteil", saetze: [{ n: 5, m: 100, pace: 130, pause: 20 }] }] });
  assert.equal(t, "Hauptteil 5x\n- 100mtr 2:10/100m Pace\n- 20s intensity=rest");
});
test("Garmin ohne vorheriges Antippen: Empfehlung des Tages, Standort bleibt offen bis bestätigt", () => {
  const log = [], a = [{ garminId: "9", datum: "2027-01-05", meter: 1000, sekunden: 1400 }];
  verschmelze(log, a, { empfohlen: (d) => P.empfehlung(log, d) });
  assert.equal(log[0].typ, "standort");
  assert.equal(P.empfehlung(log, "2027-01-07").typ, "standort");
  Object.assign(log[0], { testDist: 200, testZeit: 280 });
  assert.equal(P.empfehlung(log, "2027-01-07").typ, "strecke");
});
