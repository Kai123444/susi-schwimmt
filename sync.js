// intervals.icu: Garmin lädt automatisch dorthin, die App liest von dort (und schickt auf Wunsch Einheiten zurück).
const BASIS = "https://intervals.icu/api/v1";

export async function anfrage(key, pfad, opt = {}) {
  let r;
  try {
    r = await fetch(BASIS + pfad, { ...opt, headers: { Authorization: "Basic " + btoa("API_KEY:" + key), "Content-Type": "application/json" } });
  } catch { throw new Error("Keine Verbindung. Bist du online?"); }
  if (r.status === 401 || r.status === 403) throw new Error("Der Schlüssel wird nicht akzeptiert. Bitte prüfe ihn in den Einstellungen.");
  if (!r.ok) throw Object.assign(new Error(`intervals.icu antwortet gerade nicht (Fehler ${r.status}).`), { status: r.status });
  return r.json();
}

export const pruefeKey = (key) => anfrage(key, "/athlete/0");

export async function holeSchwimmen(key, von, bis) {
  const a = await anfrage(key, `/athlete/0/activities?oldest=${von}&newest=${bis}`);
  return a.filter((x) => (x.type === "Swim" || x.type === "OpenWaterSwim") && x.distance > 0).map((x) => ({
    garminId: String(x.id), datum: x.start_date_local.slice(0, 10), ort: x.type === "Swim" ? "becken" : "see",
    meter: Math.round(x.distance), sekunden: x.moving_time || x.elapsed_time, puls: x.average_heartrate ? Math.round(x.average_heartrate) : null,
  }));
}

export async function holeAbschnitte(key, id) {
  const d = await anfrage(key, `/activity/${encodeURIComponent(id)}/intervals`);
  return (d.icu_intervals || []).filter((x) => x.type === "WORK" && x.distance > 0).map((x) => ({ m: Math.round(x.distance), s: x.moving_time }));
}

// Neue Aktivitäten ins Log übernehmen. Gibt die Anzahl neuer oder ergänzter Einträge zurück.
export function verschmelze(log, neue, { ignoriert = [], geplant = null, empfohlen = () => null } = {}) {
  let n = 0;
  // älteste zuerst, damit die Empfehlung zum jeweiligen Tag stimmt; am selben Tag zählt die längste Einheit
  for (const a of [...neue].sort((x, y) => x.datum.localeCompare(y.datum) || y.meter - x.meter)) {
    if (ignoriert.includes(a.garminId) || log.some((e) => e.garminId === a.garminId)) continue;
    const hand = log.find((e) => e.datum === a.datum && !e.garminId);
    if (hand) Object.assign(hand, a);
    else {
      const plan = log.some((e) => e.datum === a.datum) ? null : geplant?.datum === a.datum ? geplant : empfohlen(a.datum);
      log.push({ id: "g" + a.garminId, typ: plan?.typ || "frei", rep: plan?.rep || 0, gefuehl: null, ...a });
    }
    n++;
  }
  return n;
}

export async function sendeEinheit(key, { datum, name, text, ort, eventId }) {
  const body = JSON.stringify({ category: "WORKOUT", type: ort === "see" ? "OpenWaterSwim" : "Swim", start_date_local: datum + "T00:00:00", name, description: text });
  if (eventId) {
    try { return await anfrage(key, `/athlete/0/events/${eventId}`, { method: "PUT", body }); }
    catch (x) { if (x.status !== 404) throw x; } // dort gelöscht: neu anlegen
  }
  return anfrage(key, "/athlete/0/events", { method: "POST", body });
}
