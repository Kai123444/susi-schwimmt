import test from "node:test";
import assert from "node:assert/strict";
import { packen, auspacken, einmischen } from "../sicherung.js";
const leer = () => ({ log: [], ignoriert: [], profil: {}, modus: "vorgabe", minuten: 45 });
const e = (id, x = {}) => ({ id, datum: "2027-01-05", typ: "strecke", ort: "becken", meter: 1000, sekunden: 1400, ...x });
const alles = (db, ziel) => { for (const t of packen(db)) einmischen(ziel, auspacken(t)); return ziel; };

test("Neues Handy bekommt alles zurück und schreibt danach nichts Neues", () => {
  const a = { ...leer(), profil: { boje: true }, modus: "wahl", minuten: 30, startDatum: "2027-01-01", einstellungenZeit: 5, ignoriert: ["x"],
    log: Array.from({ length: 95 }, (_, i) => e("id" + i, { gefuehl: "passt", schulter: i % 2 === 0, geaendert: i + 1, garminId: "g" + i })) };
  const b = alles(a, { ...leer(), startDatum: "2027-06-01", einstellungenZeit: 1 });
  assert.equal(packen(a).length, 3); assert.equal(b.log.length, 95); assert.equal(b.minuten, 30); assert.equal(b.startDatum, "2027-01-01"); assert.equal(b.profil.boje, true);
  assert.deepEqual(packen(b), packen(a)); assert.ok(packen(a).every((t) => t.length < 9000));
});
test("Neuere Angabe gewinnt in beide Richtungen", () => {
  const alt = { ...leer(), log: [e("1", { gefuehl: "hart", geaendert: 1 })] }, neu = { ...leer(), log: [e("1", { gefuehl: "leicht", geaendert: 2 })] };
  assert.equal(alles(neu, structuredClone(alt)).log[0].gefuehl, "leicht"); assert.equal(alles(alt, structuredClone(neu)).log[0].gefuehl, "leicht");
});
test("Dieselbe Garmin-Einheit wird nicht doppelt, Gelöschtes bleibt gelöscht", () => {
  const a = { ...leer(), log: [e("hand", { garminId: "7", gefuehl: "passt", geaendert: 3 })] };
  const b = alles(a, { ...leer(), log: [e("g7", { garminId: "7" })] });
  assert.equal(b.log.length, 1); assert.equal(b.log[0].gefuehl, "passt");
  assert.equal(alles({ ...leer(), ignoriert: ["hand", "7"] }, b).log.length, 0);
});
test("Kaputte Notiz wird erkannt", () => { assert.equal(auspacken("Quatsch"), null); assert.equal(auspacken('x {"v":1,"log":[['), null); });
