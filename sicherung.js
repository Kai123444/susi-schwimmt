// Automatische Sicherung als Kalendernotizen im eigenen intervals.icu-Konto.
// Ablauf: lesen, zusammenführen (neuere Angabe gewinnt), nur bei Änderungen schreiben, Antwort prüfen.
import { anfrage } from "./sync.js";

export const TAG = "2026-01-01"; // festes Datum weit hinten im Kalender
const NAME = "Susi schwimmt: Sicherung";
const KOPF = "Automatische Sicherung der App. Bitte nicht löschen oder ändern.";
const JE_NOTIZ = 40; // rund 6000 Zeichen
const FELDER = ["id", "datum", "typ", "ort", "meter", "sekunden", "puls", "gefuehl", "schulter", "rep", "laengste", "testDist", "testZeit", "t400", "t200", "garminId", "geaendert"];

export function packen(db) {
  const log = [...db.log].sort((a, b) => a.datum.localeCompare(b.datum) || String(a.id).localeCompare(String(b.id)));
  const teile = [];
  for (let i = 0; i === 0 || i < log.length; i += JE_NOTIZ) {
    const d = { v: 1, log: log.slice(i, i + JE_NOTIZ).map((e) => FELDER.map((f) => e[f] || 0)) };
    if (i === 0) d.rest = { ignoriert: [...db.ignoriert].sort(), profil: { pullbuoy: !!db.profil.pullbuoy, flossen: !!db.profil.flossen, boje: !!db.profil.boje }, modus: db.modus, minuten: db.minuten, startDatum: db.startDatum || null, zeit: db.einstellungenZeit || 0 };
    teile.push(KOPF + "\n" + JSON.stringify(d));
  }
  return teile;
}
export function auspacken(text) {
  try {
    const d = JSON.parse(text.slice(text.indexOf("{")));
    if (d.v !== 1 || !Array.isArray(d.log)) return null;
    return { rest: d.rest || null, log: d.log.map((z) => Object.fromEntries(FELDER.map((f, i) => [f, z[i] || null]))) };
  } catch { return null; }
}

// Führt einen gesicherten Teil in db ein. Gibt true zurück, wenn sich lokal etwas geändert hat.
export function einmischen(db, teil) {
  const vorher = JSON.stringify([db.log, db.ignoriert, db.profil, db.modus, db.minuten, db.startDatum]);
  if (teil.rest) {
    const r = teil.rest;
    db.ignoriert = [...new Set([...db.ignoriert, ...(r.ignoriert || [])])];
    if (r.zeit > (db.einstellungenZeit || 0)) { db.profil = { ...r.profil }; db.modus = r.modus; db.minuten = r.minuten; db.einstellungenZeit = r.zeit; }
    if (r.startDatum && (!db.startDatum || r.startDatum < db.startDatum)) db.startDatum = r.startDatum;
  }
  for (const f of teil.log) {
    const e = db.log.find((x) => x.id === f.id || (f.garminId && x.garminId === f.garminId));
    if (!e) db.log.push(f);
    else if ((f.geaendert || 0) > (e.geaendert || 0)) Object.assign(e, f, { garminId: f.garminId || e.garminId || null });
    else if (!e.garminId && f.garminId) Object.assign(e, { garminId: f.garminId, puls: f.puls });
  }
  db.log = db.log.filter((e) => !db.ignoriert.includes(e.id) && !(e.garminId && db.ignoriert.includes(e.garminId)));
  return vorher !== JSON.stringify([db.log, db.ignoriert, db.profil, db.modus, db.minuten, db.startDatum]);
}

export async function holen(key) {
  const alle = await anfrage(key, `/athlete/0/events?oldest=${TAG}&newest=${TAG}&category=NOTE`);
  return alle.filter((e) => e.name?.startsWith(NAME)).map((e) => ({ id: e.id, name: e.name, text: (e.description || "").trim(), teil: auspacken(e.description || "") }));
}
export async function schreiben(key, db, notizen) {
  let n = 0;
  for (const [i, text] of packen(db).entries()) {
    const name = `${NAME} ${i + 1}`;
    const alt = notizen.find((x) => x.name === name && x.teil); // unlesbare Notizen bleiben unangetastet
    if (alt?.text === text) continue;
    const r = await anfrage(key, `/athlete/0/events${alt ? "/" + alt.id : ""}`, { method: alt ? "PUT" : "POST",
      body: JSON.stringify({ category: "NOTE", start_date_local: TAG + "T00:00:00", name, description: text }) });
    if ((r.description || "").trim() !== text) throw new Error("Die automatische Sicherung kam nicht vollständig an.");
    n++;
  }
  return n;
}
